#include "persistence.h"
#include <limits.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

_Static_assert(CHAR_BIT == 8, "This format requires eight-bit bytes");
static const unsigned char magic[] = {0x54, 0x44, 0x42, 0x33, 1};

static int encodable(const DbTable *table) {
    if (table->count > DB_CAPACITY) return 0;
    for (size_t i = 0; i < table->count; ++i) {
        const DbRow *row = &table->rows[i];
        const char *end = memchr(row->name, 0, sizeof row->name);
        if (row->id <= 0 || (uintmax_t)row->id > UINT32_MAX ||
            row->score < 0 || row->score > 100 || !end || end == row->name)
            return 0;
        for (size_t j = 0; j < i; ++j)
            if (table->rows[j].id == row->id) return 0;
    }
    return 1;
}

static int write_bytes(FILE *file, const unsigned char *data, size_t n) {
    return fwrite(data, 1, n, file) == n && !ferror(file);
}

DbFileStatus db_save(const DbTable *table, const char *path) {
    if (!table || !path || !*path || !encodable(table)) return FILE_INVALID;
    FILE *file = fopen(path, "wb");
    if (!file) return FILE_IO;
    unsigned char count = (unsigned char)table->count;
    int ok = write_bytes(file, magic, sizeof magic) &&
             write_bytes(file, &count, 1);
    for (size_t i = 0; ok && i < table->count; ++i) {
        const DbRow *row = &table->rows[i];
        uint32_t id = (uint32_t)row->id;
        unsigned char fields[] = {
            (unsigned char)(id >> 24), (unsigned char)(id >> 16),
            (unsigned char)(id >> 8), (unsigned char)id,
            (unsigned char)row->score, (unsigned char)strlen(row->name)
        };
        ok = write_bytes(file, fields, sizeof fields) &&
             write_bytes(file, (const unsigned char *)row->name, fields[5]);
    }
    if (fclose(file) != 0) ok = 0;
    return ok ? FILE_OK : FILE_IO;
}

static DbFileStatus read_bytes(FILE *file, unsigned char *data, size_t n) {
    if (fread(data, 1, n, file) == n) return FILE_OK;
    return ferror(file) ? FILE_IO : FILE_FORMAT;
}

static DbFileStatus decode(FILE *file, DbTable *temporary) {
    unsigned char header[6];
    DbFileStatus status = read_bytes(file, header, sizeof header);
    if (status != FILE_OK) return status;
    if (memcmp(header, magic, sizeof magic) != 0 || header[5] > DB_CAPACITY)
        return FILE_FORMAT;
    for (size_t i = 0; i < header[5]; ++i) {
        unsigned char fields[6];
        status = read_bytes(file, fields, sizeof fields);
        if (status != FILE_OK) return status;
        uint32_t id = ((uint32_t)fields[0] << 24) |
                      ((uint32_t)fields[1] << 16) |
                      ((uint32_t)fields[2] << 8) | (uint32_t)fields[3];
        size_t length = fields[5];
        if (!id || (uintmax_t)id > (uintmax_t)INT_MAX ||
            fields[4] > 100 || !length || length > DB_NAME_MAX)
            return FILE_FORMAT;
        char name[DB_NAME_MAX + 1];
        status = read_bytes(file, (unsigned char *)name, length);
        if (status != FILE_OK) return status;
        if (memchr(name, 0, length)) return FILE_FORMAT;
        name[length] = '\0';
        if (db_insert(temporary, (int)id, name, fields[4]) != DB_OK)
            return FILE_FORMAT;
    }
    if (fgetc(file) != EOF) return FILE_FORMAT;
    return ferror(file) ? FILE_IO : FILE_OK;
}

DbFileStatus db_load(DbTable *table, const char *path) {
    if (!table || !path || !*path) return FILE_INVALID;
    FILE *file = fopen(path, "rb");
    if (!file) return FILE_IO;
    DbTable temporary;
    db_init(&temporary);
    DbFileStatus status = decode(file, &temporary);
    if (fclose(file) != 0) status = FILE_IO;
    if (status == FILE_OK) *table = temporary;
    return status;
}
