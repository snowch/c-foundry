#include "persistence.h"

DbFileStatus db_save(const DbTable *table, const char *path) {
    /* TODO: validate, encode named fields, check writes and close. */
    (void)table;
    (void)path;
    return FILE_INVALID;
}

DbFileStatus db_load(DbTable *table, const char *path) {
    /* TODO: decode into a temporary table, check the complete file and
     * close, then commit the logical table. */
    (void)table;
    (void)path;
    return FILE_INVALID;
}
