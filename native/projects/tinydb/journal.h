#ifndef TINYDB_JOURNAL_H
#define TINYDB_JOURNAL_H
#include "versions.h"

enum { DB_JOURNAL_PATH_MAX=255 };
typedef struct {
    DbVersions versions; /* sole live owner; journal is not a second table */
    char base_path[DB_JOURNAL_PATH_MAX+1];
    uintmax_t base_generation;
    unsigned char log[DB_RECOVERY_LOG_MAX];
    size_t length,log_limit;
    uint32_t next_txid; /* 1..65535, 65536 means exhausted, never wrap */
} DbJournal;
typedef enum {
    JOURNAL_OK, JOURNAL_ARGUMENT, JOURNAL_VERSION, JOURNAL_FULL,
    JOURNAL_EXHAUSTED, JOURNAL_ENCODING, JOURNAL_REPLAY, JOURNAL_MISMATCH,
    JOURNAL_CANDIDATE, JOURNAL_SAVE, JOURNAL_LOAD
} DbJournalCode;
typedef struct {
    DbJournalCode code;
    DbVersionStatus version_status;
    DbRecoveryStatus recovery_status;
    DbFileStatus file_status;
} DbJournalStatus;
typedef struct {
    char base_path[DB_JOURNAL_PATH_MAX+1];
    uintmax_t base_generation;
    unsigned char log[DB_RECOVERY_LOG_MAX];
    size_t length;
} DbRetiredJournal;
/* F4 portable exclusive-owner milestone. Start only from a quiescent owned
 * F3 snapshot and separately saved immutable TDB3 base with exact rows.
 * Generation is owner metadata, not encoded in TDB3. log_limit in 4..4096
 * enables deterministic capacity exercises. Caller provides separate valid
 * storage, no concurrent mutation or direct edits to internal fields. */
DbJournalStatus db_journal_init(const DbOwnedSnapshot *initial,const char *base_path,
                                size_t log_limit,uintmax_t token_limit,DbJournal *out);
/* Stage full history/current generation via actual F3 and complete encoded
 * TDL1 transaction (BEGIN/ops/COMMIT). No publication on any failure.
 * Per-log transaction IDs distinct from monotonic owner generation. */
DbJournalStatus db_journal_apply(DbJournal *state,const DbTransaction *txn,uintmax_t *generation);
DbVersionStatus db_journal_pin(DbJournal *state,DbPinHandle *out);
DbVersionStatus db_journal_read(const DbJournal *state,DbPinHandle pin,DbOwnedSnapshot *out);
DbVersionStatus db_journal_release(DbJournal *state,DbPinHandle pin);
DbVersionStatus db_journal_reclaim(DbJournal *state,size_t *removed);
DbVersionStatus db_journal_current(const DbJournal *state,DbOwnedSnapshot *out);
/* Quiesced exclusive owner. Caller chooses a fresh scratch candidate path
 * with no alias/symlink/competing writer, distinct from selected immutable
 * base. Reserve it exclusively; actual save/load may leave a partial
 * candidate on failure, NEVER overwrite selected base or reset log.
 * Require complete actual db_recover, full named-row and generation equality,
 * actual db_save and independent db_load with matching copied rows. Only then
 * select new candidate base, reset in-memory log to magic/next_txid=1, and
 * return the retired immutable base path/log copy. No disk log truncation,
 * atomic rename, checksum, persisted generation or physical durability claim. */
DbJournalStatus db_journal_checkpoint(DbJournal *state,const char *candidate_path,DbRetiredJournal *retired);
#endif
