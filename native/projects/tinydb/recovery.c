#include "recovery.h"

DbRecoveryStatus db_recover(DbTable *destination, const char *base_path,
                            const unsigned char *log, size_t length,
                            DbRecoveryResult *result)
{
    /* TODO: validate arguments, load the immutable base into a temporary
     * table, and decode TDL1 using the byte contract in RECOVERY.md.
     * Keep one staged table for the active transaction. Publish only on
     * the three documented success or recoverable-tail statuses. */
    (void)destination;
    (void)base_path;
    (void)log;
    (void)length;
    (void)result;
    return DB_RECOVERY_INVALID;
}
