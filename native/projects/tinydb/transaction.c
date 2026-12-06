#include "transaction.h"

DbStatus db_versioned_init(const DbApp *initial, DbVersionedApp *out) {
    /* TODO: validate the actual initialized app, then copy it at generation 0. */
    (void)initial; (void)out;
    return DB_INVALID;
}
DbStatus db_txn_apply(DbVersionedApp *state, const DbTransaction *request,
                      uintmax_t *success_generation) {
    /* TODO: validate bounded request, stage operations into an owned candidate,
       propagate the first error, publish all rows and new generation only on success. */
    (void)state; (void)request; (void)success_generation;
    return DB_INVALID;
}
DbStatus db_txn_snapshot(const DbVersionedApp *state, DbOwnedSnapshot *out) {
    /* TODO: copy validated app and generation as separate caller-owned values. */
    (void)state; (void)out;
    return DB_INVALID;
}
