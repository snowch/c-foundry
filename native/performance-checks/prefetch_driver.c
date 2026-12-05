#ifdef PREFETCH_MEASURE
#define _POSIX_C_SOURCE 200809L
#endif
#include "prefetch.h"
#include <errno.h>
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#ifdef PREFETCH_MEASURE
#include <time.h>
static bool clock_ns(uint64_t *out) {
    struct timespec ts;
    if (clock_gettime(CLOCK_MONOTONIC, &ts) || ts.tv_sec < 0 ||
        ts.tv_nsec < 0 || ts.tv_nsec >= 1000000000L ||
        (uintmax_t)ts.tv_sec > (UINT64_MAX - (uint64_t)ts.tv_nsec) / UINT64_C(1000000000))
        return false;
    *out = (uint64_t)ts.tv_sec * UINT64_C(1000000000) + (uint64_t)ts.tv_nsec;
    return true;
}
#endif
static bool parse(const char *text, size_t max, size_t *out) {
    if (!text || *text < '0' || *text > '9') return false;
    char *end;
    errno = 0;
    uintmax_t value = strtoumax(text, &end, 10);
    if (errno || *end || value > max) return false;
    *out = (size_t)value;
    return true;
}
typedef bool (*Scan)(const uint32_t *, size_t, size_t, PrefetchResult *);
int main(int argc, char **argv) {
    size_t n, distance, seed, repetitions;
    if (argc != 5 || !parse(argv[1], PREFETCH_LIMIT, &n) ||
        !parse(argv[2], PREFETCH_LIMIT, &distance) || !distance ||
        !parse(argv[3], 96, &seed) || !parse(argv[4], 20, &repetitions) || !repetitions ||
        n > SIZE_MAX / sizeof(uint32_t)) {
        fputs("invalid bounded input\n", stderr);
        return 2;
    }
    uint32_t *data = n ? malloc(n * sizeof *data) : NULL;
    if (n && !data) {
        fputs("allocation failed\n", stderr);
        return 2;
    }
    for (size_t i = 0; i < n; ++i)
        data[i] = (uint32_t)((i + seed) % 97);
    const Scan scan[] = {scan_without_hint, scan_with_hint};
    const char *const name[] = {"none", "hint"};
    /* Contract probes do not belong in measured intervals. */
    for (size_t k = 0; k < 2; ++k) {
        PrefetchResult sentinel = {UINT64_C(123), 45};
        if (scan[k](NULL, 1, distance, &sentinel) ||
            scan[k](data, n, 0, &sentinel) ||
            scan[k](data, n, PREFETCH_LIMIT + 1, &sentinel) ||
            scan[k](data, PREFETCH_LIMIT + 1, distance, &sentinel) ||
            scan[k](data, n, distance, NULL) ||
            sentinel.sum != UINT64_C(123) || sentinel.visits != 45) {
            free(data);
            fputs("contract failure\n", stderr);
            return 1;
        }
        /* Arbitrary uint32_t input requires a result wider than 32 bits. */
        const uint32_t wide[] = {UINT32_MAX, UINT32_MAX, 1};
        PrefetchResult wide_result;
        if (!scan[k](wide, 3, 1, &wide_result) ||
            wide_result.sum != UINT64_C(8589934591) || wide_result.visits != 3) {
            free(data);
            fputs("wide checksum failure\n", stderr);
            return 1;
        }
        PrefetchResult warm;
        if (!scan[k](data, n, distance, &warm)) {
            free(data);
            return 1;
        }
        printf("warm=%s visits=%zu sum=%" PRIu64 "\n", name[k], warm.visits, warm.sum);
    }
    for (size_t trial = 0; trial < repetitions; ++trial) {
        /* Equal position counts when repetitions is even; identical source allocation. */
        for (size_t pos = 0; pos < 2; ++pos) {
            size_t k = (trial + pos) % 2;
            PrefetchResult result;
#ifdef PREFETCH_MEASURE
            uint64_t start, finish;
            if (!clock_ns(&start)) { free(data); return 3; }
#endif
            bool ok = scan[k](data, n, distance, &result);
#ifdef PREFETCH_MEASURE
            if (!clock_ns(&finish) || finish < start) { free(data); return 3; }
#endif
            if (!ok) { free(data); return 1; }
            printf("trial=%zu variant=%s visits=%zu sum=%" PRIu64,
                   trial, name[k], result.visits, result.sum);
#ifdef PREFETCH_MEASURE
            printf(" elapsed_ns=%" PRIu64, finish - start);
#endif
            putchar('\n');
        }
    }
    free(data);
    return 0;
}
