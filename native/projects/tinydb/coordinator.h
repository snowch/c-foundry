#ifndef TINYDB_COORDINATOR_H
#define TINYDB_COORDINATOR_H
#include "transaction.h"

/* POSIX-only service. The opaque handle owns all live mutable state.
 * No direct access to it is provided. A single lifecycle controller calls
 * start/close/join/destroy; admission, collection and snapshot can be used
 * by multiple threads while the service exists. The caller ensures all
 * calls are finished before destroy. Do NOT pass a shared mutable request or
 * output object without synchronization. All outputs have separate storage. */
typedef struct DbCoordinator DbCoordinator;
enum { DB_COORD_CAPACITY = 4 };
typedef enum {
    COORD_OK, COORD_ARGUMENT, COORD_FULL, COORD_CLOSED, COORD_PENDING,
    COORD_NOT_FOUND, COORD_STATE, COORD_EXHAUSTED, COORD_NO_MEMORY,
    COORD_SYSTEM, COORD_DB
} DbCoordCode;
typedef struct {
    DbCoordCode code;
    int pthread_error; /* nonzero POSIX return code only for COORD_SYSTEM */
    DbStatus db_status; /* actual collaborator status only for COORD_DB */
} DbCoordStatus;
typedef struct {
    uintmax_t ticket, generation;
    DbStatus status; /* transaction outcome, not admission outcome */
} DbCoordReply;

/* Create from a copied valid initial app. ticket_limit > 0 (usually
 * UINTMAX_MAX); tickets start at 1 and are never reused. The explicit
 * limit permits a small exhaustion exercise without integer wrap. */
DbCoordStatus db_coordinator_create(const DbApp *initial, uintmax_t ticket_limit,
                                     DbCoordinator **out);
/* Separate start lets a caller fill the bounded queue deterministically.
 * Failed start leaves the handle and admitted requests available for retry.
 * Only one worker may start. */
DbCoordStatus db_coordinator_start(DbCoordinator *service);
/* Nonblocking admission policy (no wait for capacity). Copy the request into
 * a reserved slot; capacity includes completed, uncollected replies.
 * Bad count is an invalid envelope; invalid operations in a valid-size
 * request become a transaction error in its reply. Full/closed/exhausted
 * admission does not change the caller's ticket. */
DbCoordStatus db_coordinator_offer(DbCoordinator *service,
                                    const DbTransaction *request, uintmax_t *ticket);
/* Try collection or wait for this admitted ticket to complete. Pending with
 * wait=false returns COORD_PENDING; wait=true requires a started service
 * if still pending. One successful collection copies the reply and recycles
 * its slot. Unknown/stale ticket returns COORD_NOT_FOUND, not another reply.
 * Wait is a predicate wait, not a wall-clock guarantee. All failures leave
 * out unchanged. Concurrent collectors of the same ticket: one succeeds. */
DbCoordStatus db_coordinator_collect(DbCoordinator *service, uintmax_t ticket,
                                      bool wait, DbCoordReply *out);
/* A complete app+generation copy under the same mutex as publication. */
DbCoordStatus db_coordinator_snapshot(DbCoordinator *service, DbOwnedSnapshot *out);
/* Close admissions; started worker drains queued work and exits. Closing
 * before start is permitted only with zero reserved slots. Closing twice
 * is harmless. Join requires closed+started and not already joined.
 * A failed join does NOT prove termination; retain handle and resources. */
DbCoordStatus db_coordinator_close(DbCoordinator *service);
DbCoordStatus db_coordinator_join(DbCoordinator *service);
/* Require closed, no outstanding replies, and worker joined (or never
 * started); caller guarantees no other active calls. On success set *handle
 * NULL. Unexpected internal synchronization errors under valid preconditions
 * fail fast rather than publish uncertain state or free a possibly live worker. */
DbCoordStatus db_coordinator_destroy(DbCoordinator **handle);

typedef struct {
    DbAnalyticsResult analytics;
    uintmax_t generation;
    size_t cut;
    bool used_two_jobs;
} DbParallelAnalytics;
/* POSIX parallel read of one caller-owned immutable snapshot. Build a
 * validated copied column snapshot, split at floor((count/2)/4)*4.
 * If cut=0 execute ordinary analytics and report used_two_jobs=false.
 * Otherwise two joined jobs own disjoint copied slices; compose full ordered
 * masks, positions, IDs and aggregates. Output only after both succeed.
 * On partial create failure join the created job. If an actual join fails,
 * retain heap context rather than freeing possibly live worker storage;
 * return COORD_SYSTEM. No timing or new ISA claim. For non-POSIX targets,
 * use db_app_analytics on the owned snapshot's app (no fake worker path). */
DbCoordStatus db_parallel_analytics(const DbOwnedSnapshot *snapshot, int lo, int hi,
                                     DbColumnMode mode, DbParallelAnalytics *out);
#endif
