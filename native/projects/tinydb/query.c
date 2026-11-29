#include "query.h"

DbStatus db_parse(const char *text, DbQuery *out) {
    (void)text; (void)out;
    /* TODO: validate one complete statement in a local temporary object;
     * copy to out only after all syntax and domain checks succeed. */
    return DB_INVALID;
}

DbStatus db_execute(DbTable *table, const DbQuery *query, DbRow *out) {
    (void)table; (void)query; (void)out;
    /* TODO: dispatch INSERT and SELECT through the existing table API. */
    return DB_INVALID;
}
