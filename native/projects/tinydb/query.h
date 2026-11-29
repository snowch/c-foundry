#ifndef TINYDB_QUERY_H
#define TINYDB_QUERY_H
#include "table.h"

typedef enum { QUERY_INSERT, QUERY_SELECT } DbQueryKind;
typedef struct {
    DbQueryKind kind;
    int id;
    char name[DB_NAME_MAX + 1];
    int score;
} DbQuery;

/* Parse one complete NUL-terminated statement; NULL arguments are invalid.
 * The grammar in QUERY.md is deliberately small. On DB_INVALID, leave out
 * unchanged. On DB_OK, copy the parsed statement into caller-owned storage.
 * SELECT sets the unused name to an empty string and score to zero.
 * Parsing never touches a table. */
DbStatus db_parse(const char *text, DbQuery *out);

/* Require an initialized table and a query obtained from successful parsing.
 * INSERT delegates to db_insert and leaves out unchanged (NULL is allowed).
 * SELECT delegates to db_find; out must be a separate caller-owned row.
 * Preserve the table API's duplicate/full/missing/invalid status and failure
 * invariants. A NULL query or unsupported kind returns DB_INVALID. */
DbStatus db_execute(DbTable *table, const DbQuery *query, DbRow *out);
#endif
