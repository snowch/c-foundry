#include "sample.h"
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

/* Only the library implementation is compiled with renamed calloc/free. */
static void *live[2];
static unsigned attempts, allocations, releases, invalid_release;
static int fail_allocation;

void *library_probe_calloc(size_t count, size_t size) {
    ++attempts;
    if (fail_allocation) return NULL;
    for (size_t i = 0; i < 2; ++i) {
        if (!live[i]) {
            void *p = calloc(count, size);
            if (p) { live[i] = p; ++allocations; }
            return p;
        }
    }
    return NULL;
}
void library_probe_free(void *p) {
    if (!p) return;
    for (size_t i = 0; i < 2; ++i) {
        if (live[i] == p) {
            live[i] = NULL; ++releases; free(p); return;
        }
    }
    ++invalid_release;
}
#define CHECK(x) do { if (!(x)) { fprintf(stderr,"Sample ownership line %d: %s\n",__LINE__,#x); goto done; } } while (0)
int main(void) {
    Sample *owner = NULL, *empty = NULL;
    int rc = 1;
    unsigned char value = 99;
    CHECK(sample_create(2, &owner) == 1 && owner != NULL);
    CHECK(sample_set(owner, 0, 7) == 1);
    Sample *held = owner;
    int occupied = sample_create(1, &owner);
    if (owner != held) {
        sample_free(owner); owner = held; goto done;
    }
    CHECK(occupied == 0 && attempts == 1 && allocations == 1);
    CHECK(sample_get(owner, 0, &value) == 1 && value == 7);
    CHECK(sample_set(NULL, 0, 1) == 0);
    CHECK(sample_get(NULL, 0, &value) == 0 && value == 7);
    CHECK(sample_get(owner, 0, NULL) == 0);
    CHECK(sample_create(1, NULL) == 0 && attempts == 1);
    CHECK(sample_create(SIZE_MAX, &empty) == 0 && empty == NULL && attempts == 1);
    fail_allocation = 1;
    CHECK(sample_create(1, &empty) == 0 && empty == NULL && attempts == 2);
    fail_allocation = 0;
    CHECK(sample_create(0, &empty) == 1 && empty != NULL && attempts == 3);
    CHECK(sample_get(empty, 0, &value) == 0 && value == 7);
    rc = 0;
done:
    sample_free(owner); sample_free(empty); sample_free(NULL);
    if (rc || attempts != 3 || allocations != 2 || releases != 2 ||
        invalid_release || live[0] || live[1]) return 1;
    puts("PASS Sample ownership: occupied/NULL/overflow refusal before allocation; attempts=3 allocations=2 releases=2");
    return 0;
}
