#ifndef TINYDB_TRANSACTION_H
#define TINYDB_TRANSACTION_H
#include "operators.h"
#include <stdint.h>

enum { DB_TXN_CAPACITY = 4 };
typedef enum { DB_TXN_INSERT, DB_TXN_UPDATE, DB_TXN_DELETE } DbTxnKind;
typedef struct {
    DbTxnKind kind;
    int id;
    char name[DB_NAME_MAX + 1];
    int score;
} DbTxnOp;
typedef struct { size_t count; DbTxnOp ops[DB_TXN_CAPACITY]; } DbTransaction;

typedef struct { DbApp app; uintmax_t generation; } DbVersionedApp;
typedef struct { DbApp app; uintmax_t generation; } DbOwnedSnapshot;

/* Sequential portable operations, initialized distinct objects in separate
 * storage; no unsynchronized concurrent access. Initialize from a valid
 * existing app by value, generation zero. Validate using the copied column
 * helper; no borrowed row pointer. Failed calls preserve output bytes. */
DbStatus db_versioned_init(const DbApp *initial, DbVersionedApp *out);
/* One to four typed operations, in supplied order. INSERT/UPDATE name must
 * terminate within its inline array and score/ID obey the table contract.
 * DELETE uses ID only; its name/score are ignored. Reject unknown kinds,
 * generation saturation or invalid input. Stage using actual table
 * operations. On first failure discard the entire candidate; the live
 * app, generation and caller's success-generation output stay unchanged.
 * On success publish the complete candidate and generation+1. This is
 * logical in-memory publication, not concurrent atomicity or durability. */
DbStatus db_txn_apply(DbVersionedApp *state, const DbTransaction *request,
                      uintmax_t *success_generation);
/* Copy the complete initialized app and generation. The copy is independent
 * and does not refresh when the original changes. No retention/MVCC claim. */
DbStatus db_txn_snapshot(const DbVersionedApp *state, DbOwnedSnapshot *out);
#endif
