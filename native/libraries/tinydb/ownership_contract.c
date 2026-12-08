#include "tinydbkit.h"
#include <stdio.h>
#include <stdlib.h>

/* Compile only the wrapper with malloc/calloc/free renamed; the independent
 * adapter uses real allocators and records exactly which pointers are live. */
static void *live[2];
static unsigned attempts, allocations, releases, invalid_release;
static int fail_allocation;

static void *record(void *p) {
    if (!p) return NULL;
    for (size_t i = 0; i < 2; ++i) {
        if (!live[i]) { live[i] = p; ++allocations; return p; }
    }
    free(p); return NULL;
}
void *kit_probe_malloc(size_t n) {
    ++attempts;
    return fail_allocation ? NULL : record(malloc(n));
}
void *kit_probe_calloc(size_t n, size_t size) {
    ++attempts;
    return fail_allocation ? NULL : record(calloc(n, size));
}
void kit_probe_free(void *p) {
    if (!p) return;
    for (size_t i = 0; i < 2; ++i) {
        if (live[i] == p) {
            live[i] = NULL; ++releases; free(p); return;
        }
    }
    ++invalid_release;
}
#define CHECK(x) do { if (!(x)) { fprintf(stderr,"TinyDB ownership line %d: %s\n",__LINE__,#x); goto done; } } while (0)
int main(void) {
    TinyDbKit *a = NULL, *b = NULL;
    int rc = 1;
    CHECK(tinydbkit_open(NULL) == TINYDBKIT_INVALID && attempts == 0);
    CHECK(tinydbkit_open(&a) == TINYDBKIT_OK && a != NULL);
    CHECK(attempts == 1 && allocations == 1);
    TinyDbKit *old = a;
    int occupied = tinydbkit_open(&a);
    if (a != old) { tinydbkit_close(a); a = old; goto done; }
    CHECK(occupied == TINYDBKIT_INVALID && attempts == 1);
    fail_allocation = 1;
    CHECK(tinydbkit_open(&b) == TINYDBKIT_NOMEM && b == NULL && attempts == 2);
    fail_allocation = 0;
    CHECK(tinydbkit_open(&b) == TINYDBKIT_OK && b != NULL && b != a);
    CHECK(attempts == 3 && allocations == 2);
    rc = 0;
done:
    tinydbkit_close(a); tinydbkit_close(b); tinydbkit_close(NULL);
    if (rc || attempts != 3 || allocations != 2 || releases != 2 ||
        invalid_release || live[0] || live[1]) return 1;
    puts("PASS TinyDB ownership: occupied/NULL refusal before allocation; NOMEM preserves output; allocations=2 releases=2");
    return 0;
}
