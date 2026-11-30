#ifndef TINYDB_PERSISTENCE_H
#define TINYDB_PERSISTENCE_H
#include "table.h"

typedef enum {
    FILE_OK, FILE_INVALID, FILE_FORMAT, FILE_IO
} DbFileStatus;

/* See PERSISTENCE.md for the byte format. Save requires an initialized,
 * valid table and a nonempty path. The destination may be created/truncated;
 * FILE_IO can leave a partial file. A successful close is not a durability
 * guarantee. Reject an unencodable row before opening the file. */
DbFileStatus db_save(const DbTable *table, const char *path);

/* Load into a temporary initialized table. Only after the entire file is
 * validated and closed successfully, replace the initialized destination.
 * Every failure leaves its logical rows and count unchanged. */
DbFileStatus db_load(DbTable *table, const char *path);
#endif
