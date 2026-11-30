#include "pager.h"

void db_page_init(DbPage *page) {
    /* TODO: initialize the empty page's full byte array. */
    *page = (DbPage){0};
}

DbPageStatus db_page_add(DbPage *page, const DbRow *row, size_t *slot) {
    /* TODO: validate metadata and row, calculate free space, append. */
    (void)page;
    (void)row;
    (void)slot;
    return PAGER_INVALID;
}

DbPageStatus db_pack_pages(const DbTable *table, DbPager *out) {
    /* TODO: pack ordered rows into a temporary snapshot. */
    (void)table;
    (void)out;
    return PAGER_INVALID;
}

DbPageStatus db_unpack_pages(const DbPager *pager, DbTable *out) {
    /* TODO: validate every page and decode into a temporary table. */
    (void)pager;
    (void)out;
    return PAGER_INVALID;
}

DbPageStatus db_pager_get(const DbPager *pager, DbLocator locator,
                          DbRow *out, size_t *offset) {
    /* TODO: validate snapshot and locator, copy row and calculate offset. */
    (void)pager;
    (void)locator;
    (void)out;
    (void)offset;
    return PAGER_INVALID;
}
