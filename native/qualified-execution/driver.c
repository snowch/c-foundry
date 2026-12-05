#define _GNU_SOURCE
#include "packed.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <unistd.h>
#if defined(__aarch64__) && !defined(CF_SCALAR_ONLY)
#include <asm/hwcap.h>
#include <linux/prctl.h>
#include <sys/auxv.h>
#include <sys/prctl.h>
#endif

static size_t count_scalar(const int32_t *p, size_t n, int32_t limit) {
    size_t total = 0;
    for (size_t i = 0; i < n; ++i) total += p[i] >= limit;
    return total;
}

int main(int argc, char **argv) {
    if (argc != 2 || (strcmp(argv[1], "neon") && strcmp(argv[1], "sve")
                      && strcmp(argv[1], "scalar"))) return 2;
    const char *route = argv[1];
    size_t lanes = 0;
#if defined(__aarch64__) && !defined(CF_SCALAR_ONLY)
    unsigned long caps = getauxval(AT_HWCAP);
    if (!strcmp(route, "neon") && (caps & HWCAP_ASIMD)) lanes = 4;
    if (!strcmp(route, "sve") && (caps & HWCAP_SVE)) {
        int vl = prctl(PR_SVE_GET_VL, 0, 0, 0, 0);
        if (vl >= 0) lanes = (size_t)(vl & PR_SVE_VL_LEN_MASK) / sizeof(int32_t);
    }
#endif
    if (strcmp(route, "scalar") && !lanes) {
        printf("unsupported route=%s\n", route);
        return 77;
    }
    if (lanes > 64) return 3;
    printf("route=%s runtime_lanes=%zu\n", route, lanes);
    /* Place logical input against an inaccessible following page.
       Prefix lengths 0..131 cover all architected SVE lanes (4..64),
       exact vectors, odd tails and 2*VL+3.
       A second placement starts at a 16-byte-aligned address. */
    long page = sysconf(_SC_PAGESIZE);
    if (page < 1024) return 3;
    size_t size = (size_t)page;
    unsigned char *mapping = mmap(NULL, 2 * size, PROT_READ | PROT_WRITE,
                                 MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (mapping == MAP_FAILED) return 3;
    if (mprotect(mapping + size, size, PROT_NONE)) return 3;
    const int32_t pattern[] = {-7, 0, 8, -1, 3, 0, -4, 5, 8};
    for (int placement = 0; placement < 2; ++placement) {
        for (size_t n = 0; n <= 131; ++n) {
            int32_t *p = (int32_t *)(placement ? mapping : mapping + size - n * sizeof(int32_t));
            for (size_t i = 0; i < n; ++i) p[i] = pattern[i % 9];
            const int32_t limits[] = {-8, 0, 4, 9};
            for (size_t k = 0; k < sizeof limits / sizeof limits[0]; ++k) {
                int32_t limit = limits[k];
                size_t scalar = count_scalar(p, n, limit);
                PackedResult r = {scalar, 0, 0};
#if defined(__aarch64__) && !defined(CF_SCALAR_ONLY)
                if (!strcmp(route, "neon")) r = count_neon(p, n, limit);
                if (!strcmp(route, "sve")) r = count_sve(p, n, limit);
#endif
                printf("%d %zu %zu %d %zu %zu %zu %zu\n",
                       placement, n, (size_t)((uintptr_t)p % 16),
                       limit, scalar, r.selected, r.vectors, r.lanes);
            }
        }
    }
    return munmap(mapping, 2 * size) != 0;
}
