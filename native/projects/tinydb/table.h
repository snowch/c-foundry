#ifndef TINYDB_TABLE_H
#define TINYDB_TABLE_H
#include <stddef.h>

enum { DB_CAPACITY = 16, DB_NAME_MAX = 31 };
typedef enum { DB_OK, DB_INVALID, DB_DUPLICATE, DB_FULL, DB_NOT_FOUND } DbStatus;
typedef struct { int id; char name[DB_NAME_MAX + 1]; int score; } DbRow;
typedef struct { DbRow rows[DB_CAPACITY]; size_t count; } DbTable;

/* Initialize a valid table object with db_init before other calls.
 * Other calls require that initialized table and valid pointers as documented.
 * IDs are positive, scores 0..100, names terminated 1..31 byte strings.
 * The table owns inline row values, not the caller's string or output object.
 * Failed operations leave the table and any output row unchanged. */
void db_init(DbTable *table);
/* Reject invalid input, then duplicate ID, then full capacity. */
DbStatus db_insert(DbTable *table, int id, const char *name, int score);
/* Reject invalid ID or null output, then search. Copy to a separate caller-owned
 * output row; no borrowed pointer escapes. */
DbStatus db_find(const DbTable *table, int id, DbRow *out);
/* Reject invalid fields before search. Replace name and score only, keeping ID
 * and insertion order. */
DbStatus db_update(DbTable *table, int id, const char *name, int score);
/* Reject invalid ID before search. Remove the matching row and preserve the
 * relative order of remaining rows. A missing valid ID returns DB_NOT_FOUND. */
DbStatus db_delete(DbTable *table, int id);
#endif
