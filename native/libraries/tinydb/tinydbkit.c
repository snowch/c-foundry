#include "tinydbkit.h"
#include "query.h"
#include <stdlib.h>

struct TinyDbKit { DbTable table; };

unsigned tinydbkit_abi(void) { return TINYDBKIT_ABI; }
int tinydbkit_open(TinyDbKit **out) {
    /* TODO: reject NULL/occupied slot, allocate, initialize, publish only on success. */
    (void)out;
    return TINYDBKIT_INVALID;
}
int tinydbkit_statement(TinyDbKit *db, const char *statement,
                        int *id, char *name, size_t name_capacity, int *score) {
    /* TODO: parse, map status, delegate INSERT/SELECT, copy only after
       a successful SELECT and a capacity check. Use your own CP1/CP2. */
    (void)db; (void)statement; (void)id; (void)name; (void)name_capacity;
    (void)score;
    return TINYDBKIT_INVALID;
}
void tinydbkit_close(TinyDbKit *db) { free(db); }
