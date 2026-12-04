#include "transaction.h"
#include <string.h>

static DbStatus validate_app(const DbApp *app) {
    DbColumnSnapshot copy = {0};
    return db_column_snapshot(&app->table, &copy);
}

DbStatus db_versioned_init(const DbApp *initial, DbVersionedApp *out) {
    if (!initial || !out) return DB_INVALID;
    DbStatus status = validate_app(initial);
    if (status != DB_OK) return status;
    DbVersionedApp candidate = {*initial, 0};
    *out = candidate;
    return DB_OK;
}

DbStatus db_txn_apply(DbVersionedApp *state, const DbTransaction *request,
                      uintmax_t *success_generation) {
    if (!state || !request || !success_generation || !request->count ||
        request->count > DB_TXN_CAPACITY || state->generation == UINTMAX_MAX)
        return DB_INVALID;
    DbStatus status = validate_app(&state->app);
    if (status != DB_OK) return status;
    DbApp candidate = state->app;
    for (size_t i = 0; i < request->count; ++i) {
        const DbTxnOp *op = &request->ops[i];
        if (op->kind == DB_TXN_DELETE)
            status = db_delete(&candidate.table, op->id);
        else {
            if (op->kind != DB_TXN_INSERT && op->kind != DB_TXN_UPDATE)
                return DB_INVALID;
            if (!memchr(op->name, '\0', sizeof op->name)) return DB_INVALID;
            status = op->kind == DB_TXN_INSERT
                ? db_insert(&candidate.table, op->id, op->name, op->score)
                : db_update(&candidate.table, op->id, op->name, op->score);
        }
        if (status != DB_OK) return status;
    }
    uintmax_t next = state->generation + 1;
    state->app = candidate;
    state->generation = next;
    *success_generation = next;
    return DB_OK;
}

DbStatus db_txn_snapshot(const DbVersionedApp *state, DbOwnedSnapshot *out) {
    if (!state || !out) return DB_INVALID;
    DbStatus status = validate_app(&state->app);
    if (status != DB_OK) return status;
    DbOwnedSnapshot snapshot = {state->app, state->generation};
    *out = snapshot;
    return DB_OK;
}
