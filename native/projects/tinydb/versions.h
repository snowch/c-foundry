#ifndef TINYDB_VERSIONS_H
#define TINYDB_VERSIONS_H
#include "transaction.h"

enum { DB_VERSION_CAPACITY=3, DB_PIN_CAPACITY=2 };
typedef struct { size_t slot; uintmax_t token,generation; } DbPinHandle;
typedef struct { bool active; uintmax_t token,generation; } DbVersionPin;
typedef struct {
    DbVersionedApp current; /* sole mutable current app; entries are owned retained copies */
    DbOwnedSnapshot entries[DB_VERSION_CAPACITY];
    size_t count;
    DbVersionPin pins[DB_PIN_CAPACITY];
    uintmax_t last_token,token_limit;
} DbVersions;
typedef enum {
    VERSION_OK, VERSION_ARGUMENT, VERSION_TXN, VERSION_FULL,
    VERSION_PIN_FULL, VERSION_STALE, VERSION_EXHAUSTED
} DbVersionCode;
typedef struct { DbVersionCode code; DbStatus db_status; } DbVersionStatus;

/* Sequential/exclusive-owner contract. Start from one valid owned F3
 * snapshot, including its generation. All objects have separate valid
 * storage; no direct mutation of fields after initialization. A token
 * limit >0 permits deterministic exhaustion; tokens never wrap/reuse.
 * Every rejected call preserves live state and output bytes. */
DbVersionStatus db_versions_init(const DbOwnedSnapshot *initial,uintmax_t token_limit,DbVersions *out);
/* Stage F3 transaction and private eligible reclamation before publication.
 * With pins, retain all generations >= minimum active generation;
 * without pins retain at least newest. Reject full history rather than
 * evicting a pinned/current entry. No publication on failure. */
DbVersionStatus db_versions_apply(DbVersions *state,const DbTransaction *request,uintmax_t *generation);
/* Pin current generation, return a checked slot+token+generation handle.
 * Reads return full copied snapshot; never a borrowed slot or row pointer.
 * Release invalidates that handle; explicit reclaim or a later successful
 * transaction removes eligible entries. Stale handles always reject. */
DbVersionStatus db_versions_pin(DbVersions *state,DbPinHandle *out);
DbVersionStatus db_versions_read(const DbVersions *state,DbPinHandle handle,DbOwnedSnapshot *out);
DbVersionStatus db_versions_release(DbVersions *state,DbPinHandle handle);
DbVersionStatus db_versions_reclaim(DbVersions *state,size_t *removed);
DbVersionStatus db_versions_current(const DbVersions *state,DbOwnedSnapshot *out);
#endif
