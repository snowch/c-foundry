#include "pager.h"
#include <limits.h>
#include <stdint.h>
#include <string.h>

_Static_assert(CHAR_BIT == 8, "Page encoding requires eight-bit bytes");

void db_page_init(DbPage *page) {
    *page = (DbPage){0};
}

static int row_length(const DbRow *row, size_t *length) {
    const char *end = memchr(row->name, 0, sizeof row->name);
    if (row->id <= 0 || (uintmax_t)row->id > UINT32_MAX ||
        row->score < 0 || row->score > 100 || !end || end == row->name)
        return 0;
    *length = (size_t)(end - row->name);
    return 1;
}

/* Decode one canonical page into an initialized temporary table. */
static int decode_page(const DbPage *page, DbTable *table) {
    const unsigned char *bytes = page->bytes;
    size_t count = bytes[0];
    if (count > DB_CAPACITY || count > (DB_PAGE_BYTES - 1) / 2)
        return 0;
    size_t directory = 1 + 2 * count;
    size_t end = DB_PAGE_BYTES;
    for (size_t slot = 0; slot < count; ++slot) {
        size_t offset = bytes[1 + 2 * slot];
        size_t length = bytes[2 + 2 * slot];
        /* Bounds, directory separation and canonical contiguous packing. */
        if (offset < directory || offset > end ||
            length < 7 || length > end - offset || offset + length != end)
            return 0;
        const unsigned char *record = bytes + offset;
        uint32_t id = ((uint32_t)record[0] << 24) |
                      ((uint32_t)record[1] << 16) |
                      ((uint32_t)record[2] << 8) | (uint32_t)record[3];
        size_t name_length = record[5];
        if (!id || (uintmax_t)id > (uintmax_t)INT_MAX ||
            record[4] > 100 || !name_length || name_length > DB_NAME_MAX ||
            name_length != length - 6)
            return 0;
        if (memchr(record + 6, 0, name_length)) return 0;
        char name[DB_NAME_MAX + 1];
        memcpy(name, record + 6, name_length);
        name[name_length] = '\0';
        if (db_insert(table, (int)id, name, record[4]) != DB_OK)
            return 0;
        end = offset;
    }
    return 1;
}

DbPageStatus db_page_add(DbPage *page, const DbRow *row, size_t *slot) {
    if (!page || !row || !slot) return PAGER_INVALID;
    DbTable existing;
    db_init(&existing);
    size_t name_length;
    if (!decode_page(page, &existing) || !row_length(row, &name_length) ||
        db_insert(&existing, row->id, row->name, row->score) != DB_OK)
        return PAGER_INVALID;
    size_t count = page->bytes[0];
    size_t end = count ? page->bytes[1 + 2 * (count - 1)] : DB_PAGE_BYTES;
    size_t length = 6 + name_length;
    size_t directory = 1 + 2 * (count + 1);
    if (length > end || directory > end - length) return PAGER_FULL;
    size_t offset = end - length;
    uint32_t id = (uint32_t)row->id;
    unsigned char fields[] = {
        (unsigned char)(id >> 24), (unsigned char)(id >> 16),
        (unsigned char)(id >> 8), (unsigned char)id,
        (unsigned char)row->score, (unsigned char)name_length
    };
    memcpy(page->bytes + offset, fields, sizeof fields);
    memcpy(page->bytes + offset + sizeof fields, row->name, name_length);
    page->bytes[1 + 2 * count] = (unsigned char)offset;
    page->bytes[2 + 2 * count] = (unsigned char)length;
    page->bytes[0] = (unsigned char)(count + 1);
    *slot = count;
    return PAGER_OK;
}

DbPageStatus db_unpack_pages(const DbPager *pager, DbTable *out) {
    if (!pager || !out || pager->count > DB_PAGE_LIMIT) return PAGER_INVALID;
    DbTable temporary;
    db_init(&temporary);
    for (size_t page = 0; page < pager->count; ++page) {
        if (!pager->pages[page].bytes[0] ||
            !decode_page(&pager->pages[page], &temporary))
            return PAGER_INVALID;
    }
    *out = temporary;
    return PAGER_OK;
}

DbPageStatus db_pack_pages(const DbTable *table, DbPager *out) {
    if (!table || !out || table->count > DB_CAPACITY) return PAGER_INVALID;
    DbPager temporary = {0};
    for (size_t i = 0; i < table->count; ++i) {
        if (!temporary.count) temporary.count = 1;
        size_t slot;
        DbPageStatus status = db_page_add(&temporary.pages[temporary.count - 1],
                                          &table->rows[i], &slot);
        if (status == PAGER_FULL) {
            if (temporary.count == DB_PAGE_LIMIT) return PAGER_FULL;
            status = db_page_add(&temporary.pages[temporary.count++],
                                 &table->rows[i], &slot);
        }
        if (status != PAGER_OK) return status;
    }
    DbTable checked;
    db_init(&checked);
    if (db_unpack_pages(&temporary, &checked) != PAGER_OK)
        return PAGER_INVALID;
    *out = temporary;
    return PAGER_OK;
}

DbPageStatus db_pager_get(const DbPager *pager, DbLocator locator,
                          DbRow *out, size_t *offset) {
    if (!pager || !out || !offset) return PAGER_INVALID;
    DbTable decoded;
    db_init(&decoded);
    if (db_unpack_pages(pager, &decoded) != PAGER_OK ||
        locator.page >= pager->count ||
        locator.slot >= pager->pages[locator.page].bytes[0])
        return PAGER_INVALID;
    size_t index = locator.slot;
    for (size_t page = 0; page < locator.page; ++page)
        index += pager->pages[page].bytes[0];
    size_t payload = pager->pages[locator.page].bytes[1 + 2 * locator.slot];
    *out = decoded.rows[index];
    *offset = locator.page * DB_PAGE_BYTES + payload;
    return PAGER_OK;
}
