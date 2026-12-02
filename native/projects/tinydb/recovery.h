#ifndef TINYDB_RECOVERY_H
#define TINYDB_RECOVERY_H

#include "persistence.h"

enum { DB_RECOVERY_LOG_MAX = 4096 };

typedef enum {
    DB_RECOVERY_OK,
    DB_RECOVERY_SHORT_TAIL,
    DB_RECOVERY_OPEN_TAIL,
    DB_RECOVERY_INVALID,
    DB_RECOVERY_LOG_FORMAT,
    DB_RECOVERY_BASE_FORMAT,
    DB_RECOVERY_BASE_IO
} DbRecoveryStatus;

typedef struct {
    size_t commits;
    size_t stop_offset;
} DbRecoveryResult;

/* Load an immutable TDB3 base and replay an in-memory TDL1 log. The initialized
 * destination, result storage and log byte buffer must be separate objects.
 * OK, SHORT_TAIL and OPEN_TAIL publish the base plus complete transactions;
 * stop_offset is the first incomplete record byte, or length when all supplied
 * records are complete. Other statuses preserve the destination and result.
 * IDs in BEGIN strictly increase. This model describes bytes already available
 * to the caller and provides no physical persistence or crash guarantee. */
DbRecoveryStatus db_recover(DbTable *destination, const char *base_path,
                            const unsigned char *log, size_t length,
                            DbRecoveryResult *result);
#endif
