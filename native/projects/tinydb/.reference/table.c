#include "table.h"
#include <string.h>

void db_init(DbTable *table) {
    *table = (DbTable){0};
}

static int valid_fields(int id, const char *name, int score) {
    return id > 0 && name && name[0] && strlen(name) <= DB_NAME_MAX
        && score >= 0 && score <= 100;
}

static size_t locate(const DbTable *table, int id) {
    for (size_t i = 0; i < table->count; ++i)
        if (table->rows[i].id == id) return i;
    return table->count;
}

static DbRow row_value(int id, const char *name, int score) {
    DbRow row = {.id = id, .score = score};
    memcpy(row.name, name, strlen(name) + 1);
    return row;
}

DbStatus db_insert(DbTable *table, int id, const char *name, int score) {
    if (!valid_fields(id, name, score)) return DB_INVALID;
    if (locate(table, id) != table->count) return DB_DUPLICATE;
    if (table->count == DB_CAPACITY) return DB_FULL;
    table->rows[table->count++] = row_value(id, name, score);
    return DB_OK;
}

DbStatus db_find(const DbTable *table, int id, DbRow *out) {
    if (id <= 0 || !out) return DB_INVALID;
    size_t i = locate(table, id);
    if (i == table->count) return DB_NOT_FOUND;
    *out = table->rows[i];
    return DB_OK;
}

DbStatus db_update(DbTable *table, int id, const char *name, int score) {
    if (!valid_fields(id, name, score)) return DB_INVALID;
    size_t i = locate(table, id);
    if (i == table->count) return DB_NOT_FOUND;
    table->rows[i] = row_value(id, name, score);
    return DB_OK;
}

DbStatus db_delete(DbTable *table, int id) {
    if (id <= 0) return DB_INVALID;
    size_t i = locate(table, id);
    if (i == table->count) return DB_NOT_FOUND;
    for (; i + 1 < table->count; ++i) table->rows[i] = table->rows[i + 1];
    table->rows[--table->count] = (DbRow){0};
    return DB_OK;
}
