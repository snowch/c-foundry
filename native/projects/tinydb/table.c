#include "table.h"

void db_init(DbTable *table) {
    *table = (DbTable){0};
}

DbStatus db_insert(DbTable *table, int id, const char *name, int score) {
    (void)table; (void)id; (void)name; (void)score;
    /* TODO: validate fields, check duplicate and capacity, then copy a row. */
    return DB_INVALID;
}

DbStatus db_find(const DbTable *table, int id, DbRow *out) {
    (void)table; (void)id; (void)out;
    /* TODO: search only initialized rows, then copy a matching row. */
    return DB_NOT_FOUND;
}

DbStatus db_update(DbTable *table, int id, const char *name, int score) {
    (void)table; (void)id; (void)name; (void)score;
    /* TODO: validate before changing a matching row. */
    return DB_NOT_FOUND;
}

DbStatus db_delete(DbTable *table, int id) {
    (void)table; (void)id;
    /* TODO: remove a matching row, shift remaining rows, adjust count. */
    return DB_NOT_FOUND;
}
