#include <stdbool.h>
#include <limits.h>
#include <stdio.h>

typedef struct { int id, priority; unsigned sequence; bool active; } Task;
bool choose_task(const Task tasks[], unsigned count, Task *out);

static bool same(Task a, Task b) {
    return a.id == b.id && a.priority == b.priority &&
           a.sequence == b.sequence && a.active == b.active;
}
static bool verify(Task tasks[], unsigned n, const Task *expected) {
    Task saved[6] = {0}, sentinel = {-999, 999, 101, false}, out = sentinel;
    for (unsigned i = 0; i < n; ++i) saved[i] = tasks[i];
    bool found = choose_task(tasks, n, &out);
    if (found != (expected != NULL) || !same(out, expected ? *expected : sentinel))
        return false;
    for (unsigned i = 0; i < n; ++i)
        if (!same(tasks[i], saved[i])) return false;
    return true;
}
int main(void) {
    // Independently pre-ranked records; no copy of the selection algorithm.
    Task ranked[] = {{41,INT_MIN,99,true},{72,-3,0,true},
                     {13,-3,12,true},{95,INT_MAX,1,true}};
    unsigned cases = 0;
    for (unsigned mask = 0; mask < 16; ++mask) {
        const Task *expected = NULL;
        for (unsigned i = 0; i < 4; ++i) {
            ranked[i].active = (mask & (1u << i)) != 0;
            if (!expected && ranked[i].active) expected = &ranked[i];
        }
        for (unsigned a = 0; a < 4; ++a)
            for (unsigned b = 0; b < 4; ++b)
                for (unsigned c = 0; c < 4; ++c)
                    for (unsigned d = 0; d < 4; ++d) {
                        if (a==b || a==c || a==d || b==c || b==d || c==d) continue;
                        Task tasks[] = {ranked[a],ranked[b],ranked[c],ranked[d]};
                        if (!verify(tasks, 4, expected)) return 1;
                        ++cases;
                    }
    }
    Task empty[1] = {0};
    if (!verify(empty, 0, NULL)) return 1;
    printf("%u masks/permutations and empty; full record, rejection and input checked\n", cases);
    return 0;
}
