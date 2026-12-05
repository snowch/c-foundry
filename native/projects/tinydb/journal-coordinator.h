#ifndef TINYDB_JOURNAL_COORDINATOR_H
#define TINYDB_JOURNAL_COORDINATOR_H
#include "coordinator.h"
#include "journal.h"
/* Optional F4 mode of the SAME F3 queue, worker and lock. Compile the
 * preceding learner coordinator with DB_COORDINATOR_JOURNAL. The live
 * state is a union: plain F3 or one journal owner, never two live apps.
 * Existing offer/start/close/join/destroy retain their original meanings.
 * Legacy collect rejects journal mode; collect_journal returns exact
 * journal outcomes separately from admission/system errors. */
typedef struct { DbCoordStatus coordination; DbJournalStatus journal; DbVersionStatus version; } DbJournalOwnerStatus;
typedef struct { uintmax_t ticket,generation; DbJournalStatus status; } DbJournalReply;
DbJournalOwnerStatus db_coordinator_create_journal(const DbOwnedSnapshot *initial,const char *base,size_t log_limit,uintmax_t token_limit,uintmax_t ticket_limit,DbCoordinator **out);
DbCoordStatus db_coordinator_collect_journal(DbCoordinator *service,uintmax_t ticket,bool wait,DbJournalReply *out);
DbJournalOwnerStatus db_coordinator_journal_pin(DbCoordinator *service,DbPinHandle *out);
DbJournalOwnerStatus db_coordinator_journal_read(DbCoordinator *service,DbPinHandle pin,DbOwnedSnapshot *out);
DbJournalOwnerStatus db_coordinator_journal_release(DbCoordinator *service,DbPinHandle pin);
DbJournalOwnerStatus db_coordinator_journal_reclaim(DbCoordinator *service,size_t *removed);
/* Owned diagnostic copy of the active immutable base/log, under same lock. */
DbJournalOwnerStatus db_coordinator_journal_log_copy(DbCoordinator *service,DbRetiredJournal *out);
/* Only closed/drained/joined with no outstanding replies (or never-started
 * closed owner); use actual verified journal checkpoint under same lock. */
DbJournalOwnerStatus db_coordinator_journal_checkpoint(DbCoordinator *service,const char *candidate,DbRetiredJournal *retired);
#endif
