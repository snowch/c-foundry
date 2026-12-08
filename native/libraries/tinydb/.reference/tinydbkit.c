#include "tinydbkit.h"
#include "query.h"
#include <stdlib.h>
#include <string.h>

struct TinyDbKit { DbTable table; };

static int public_status(DbStatus status) {
    switch (status) {
        case DB_OK: return TINYDBKIT_OK;
        case DB_INVALID: return TINYDBKIT_INVALID;
        case DB_DUPLICATE: return TINYDBKIT_DUPLICATE;
        case DB_FULL: return TINYDBKIT_FULL;
        case DB_NOT_FOUND: return TINYDBKIT_MISSING;
    }
    return TINYDBKIT_INVALID;
}
unsigned tinydbkit_abi(void) { return TINYDBKIT_ABI; }
int tinydbkit_open(TinyDbKit **out) {
    if (!out || *out) return TINYDBKIT_INVALID;
    TinyDbKit *db = malloc(sizeof *db);
    if (!db) return TINYDBKIT_NOMEM;
    db_init(&db->table);
    *out = db;
    return TINYDBKIT_OK;
}
int tinydbkit_statement(TinyDbKit *db, const char *statement,
                        int *id, char *name, size_t name_capacity, int *score) {
    if (!db || !statement) return TINYDBKIT_INVALID;
    DbQuery q;
    DbStatus status = db_parse(statement, &q);
    if (status != DB_OK) return public_status(status);
    if (q.kind == QUERY_INSERT)
        return public_status(db_execute(&db->table, &q, NULL));
    if (q.kind != QUERY_SELECT || !id || !name || !score)
        return TINYDBKIT_INVALID;
    DbRow row;
    status = db_execute(&db->table, &q, &row);
    if (status != DB_OK) return public_status(status);
    size_t bytes = strlen(row.name) + 1;
    if (bytes > name_capacity) return TINYDBKIT_INVALID;
    memcpy(name, row.name, bytes);
    *id = row.id;
    *score = row.score;
    return TINYDBKIT_OK;
}
void tinydbkit_close(TinyDbKit *db) { free(db); }
