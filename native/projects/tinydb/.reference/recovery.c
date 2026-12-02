#include "recovery.h"
#include <limits.h>
#include <string.h>

enum { BEGIN = 1, INSERT = 2, UPDATE = 3, DELETE = 4, COMMIT = 5 };
typedef enum { RECORD_OK, RECORD_SHORT, RECORD_INVALID } RecordStatus;

typedef struct {
    unsigned int opcode, transaction;
    int id, score;
    char name[DB_NAME_MAX + 1];
} Record;

static unsigned long decode_le(const unsigned char *bytes, size_t count)
{
    unsigned long value = 0;

    while (count > 0) {
        --count;
        value = (value << 8) | bytes[count];
    }
    return value;
}

static RecordStatus read_record(const unsigned char *bytes, size_t remaining,
                                Record *record, size_t *consumed)
{
    if (bytes[0] < BEGIN || bytes[0] > COMMIT) return RECORD_INVALID;
    if (remaining < 3) return RECORD_SHORT;
    record->opcode = bytes[0];
    record->transaction = (unsigned int)decode_le(bytes + 1, 2);
    if (record->transaction == 0) return RECORD_INVALID;
    *consumed = 3;
    if (record->opcode == BEGIN || record->opcode == COMMIT) return RECORD_OK;

    if (remaining < 7) return RECORD_SHORT;
    unsigned long id = decode_le(bytes + 3, 4);
    if (id == 0 || id > (unsigned long)INT_MAX) return RECORD_INVALID;
    record->id = (int)id;
    *consumed = 7;
    if (record->opcode == DELETE) return RECORD_OK;

    if (remaining < 9) return RECORD_SHORT;
    record->score = bytes[7];
    size_t name_length = bytes[8];
    if (record->score > 100 || name_length == 0 || name_length > DB_NAME_MAX)
        return RECORD_INVALID;
    if (name_length > remaining - 9) return RECORD_SHORT;
    if (memchr(bytes + 9, 0, name_length)) return RECORD_INVALID;
    memcpy(record->name, bytes + 9, name_length);
    record->name[name_length] = '\0';
    *consumed = 9 + name_length;
    return RECORD_OK;
}

static DbStatus apply_operation(DbTable *table, const Record *record)
{
    switch (record->opcode) {
    case INSERT: return db_insert(table, record->id, record->name, record->score);
    case UPDATE: return db_update(table, record->id, record->name, record->score);
    case DELETE: return db_delete(table, record->id);
    default: return DB_INVALID;
    }
}

DbRecoveryStatus db_recover(DbTable *destination, const char *base_path,
                            const unsigned char *log, size_t length,
                            DbRecoveryResult *result)
{
    const unsigned char magic[] = { 0x54, 0x44, 0x4c, 0x31 };

    if (!destination || !base_path || !*base_path || !log || !result ||
        length > DB_RECOVERY_LOG_MAX) return DB_RECOVERY_INVALID;
    if (CHAR_BIT != 8 || length < sizeof magic || memcmp(log, magic, sizeof magic))
        return DB_RECOVERY_LOG_FORMAT;

    DbTable committed, staged;
    db_init(&committed);
    switch (db_load(&committed, base_path)) {
    case FILE_OK: break;
    case FILE_FORMAT: return DB_RECOVERY_BASE_FORMAT;
    case FILE_IO: return DB_RECOVERY_BASE_IO;
    default: return DB_RECOVERY_INVALID;
    }
    db_init(&staged);
    unsigned int active = 0, last_committed = 0;
    DbRecoveryResult work = { 0, sizeof magic };
    DbRecoveryStatus status = DB_RECOVERY_OK;
    while (work.stop_offset < length) {
        Record record;
        size_t consumed;
        RecordStatus decoded = read_record(log + work.stop_offset,
                                           length - work.stop_offset,
                                           &record, &consumed);
        if (decoded == RECORD_SHORT) {
            status = DB_RECOVERY_SHORT_TAIL;
            break;
        }
        if (decoded != RECORD_OK) return DB_RECOVERY_LOG_FORMAT;
        if (record.opcode == BEGIN) {
            if (active || record.transaction <= last_committed) return DB_RECOVERY_LOG_FORMAT;
            active = record.transaction;
            staged = committed;
        } else {
            if (!active || record.transaction != active) return DB_RECOVERY_LOG_FORMAT;
            if (record.opcode == COMMIT) {
                committed = staged;
                last_committed = active;
                active = 0;
                ++work.commits;
            } else if (apply_operation(&staged, &record) != DB_OK) {
                return DB_RECOVERY_LOG_FORMAT;
            }
        }
        work.stop_offset += consumed;
    }
    if (status == DB_RECOVERY_OK && active) status = DB_RECOVERY_OPEN_TAIL;
    *destination = committed;
    *result = work;
    return status;
}
