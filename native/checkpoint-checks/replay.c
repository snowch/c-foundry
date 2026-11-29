/* Exercise the actual teaching replay function without changing its starter. */
#define main teaching_replay_main
#include "../examples/maintenance-1/main.c"
#undef main
#include <stdlib.h>

static void check(const char *name, const LogRecord *records, size_t n,
                  Checkpoint base, ReplayStatus status, Checkpoint expected,
                  size_t skipped, size_t processed) {
    Replay r = replay(records, n, base);
    if (r.status != status || r.state.applied != expected.applied ||
        r.state.value != expected.value || r.skipped != skipped ||
        r.processed != processed) {
        fprintf(stderr, "FAIL %s: value=%" PRIu32 " applied=%" PRIu64
                " status=%d skipped=%zu processed=%zu\n", name, r.state.value,
                r.state.applied, r.status, r.skipped, r.processed);
        exit(EXIT_FAILURE);
    }
    printf("PASS %s\n", name);
}

int main(void) {
    Checkpoint base = {3, 10};
    LogRecord zero[] = {{4, BEGIN_REC, 0, 0}};
    LogRecord nested[] = {{4, BEGIN_REC, 2, 0}, {5, BEGIN_REC, 3, 0}};
    LogRecord wrong[] = {{4, BEGIN_REC, 2, 0}, {5, SET_REC, 3, 20}};
    LogRecord misaligned[] = {{4, BEGIN_REC, 2, 0}, {5, SET_REC, 2, 20},
                              {6, COMMIT_REC, 2, 0}};
    check("zero transaction", zero, 1, base, INVALID_SUFFIX, base, 0, 0);
    check("nested begin", nested, 2, base, INVALID_SUFFIX, base, 0, 1);
    check("wrong transaction", wrong, 2, base, INVALID_SUFFIX, base, 0, 1);
    check("checkpoint inside retained transaction", misaligned, 3,
          (Checkpoint){5, 10}, INVALID_SUFFIX, (Checkpoint){5, 10}, 2, 0);
    LogRecord end[] = {{UINT64_MAX-2, BEGIN_REC, 1, 0},
                       {UINT64_MAX-1, SET_REC, 1, 20},
                       {UINT64_MAX, COMMIT_REC, 1, 0},
                       {0, BEGIN_REC, 2, 0}};
    check("last representable commit", end, 3, (Checkpoint){UINT64_MAX-3, 10},
          COMPLETE, (Checkpoint){UINT64_MAX, 20}, 0, 3);
    check("overflow is not a new suffix", end, 4,
          (Checkpoint){UINT64_MAX-3, 10}, INVALID_SUFFIX,
          (Checkpoint){UINT64_MAX, 20}, 0, 3);
    return 0;
}
