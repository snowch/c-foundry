#ifndef TINYDBKIT_H
#define TINYDBKIT_H
#include <stddef.h>
#ifdef __cplusplus
extern "C" {
#endif

/* Public ABI major on the supported Linux ELF target only. */
#define TINYDBKIT_ABI 1u
typedef struct TinyDbKit TinyDbKit;
enum {
    TINYDBKIT_OK = 0, TINYDBKIT_INVALID = 1, TINYDBKIT_DUPLICATE = 2,
    TINYDBKIT_FULL = 3, TINYDBKIT_MISSING = 4, TINYDBKIT_NOMEM = 5
};
unsigned tinydbkit_abi(void);
/* out must point to an initialized handle slot. A NULL out or an
 * occupied slot is rejected with TINYDBKIT_INVALID, before allocation.
 * On any failure, preserve *out. On success into an empty (NULL) slot,
 * caller owns the handle; release it exactly once with tinydbkit_close. */
int tinydbkit_open(TinyDbKit **out);
/* INSERT leaves all output pointers/objects untouched (NULL allowed).
 * SELECT requires separate nonoverlapping caller-owned id, name, score;
 * name_capacity is the size in bytes of the provided name buffer.
 * Every failed operation preserves table and outputs. */
int tinydbkit_statement(TinyDbKit *db, const char *statement,
                        int *id, char *name, size_t name_capacity, int *score);
/* Accepts NULL; release exactly once per successful open. Reset your
 * caller handle slot to NULL before using it for another open. */
void tinydbkit_close(TinyDbKit *db);
#ifdef __cplusplus
}
#endif
#endif
