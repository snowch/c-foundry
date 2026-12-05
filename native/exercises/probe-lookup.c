#include <stdbool.h>
#include <stdio.h>

enum { CAPACITY = 8 };
typedef enum { EMPTY, LIVE, DELETED } State;
typedef struct { State state; unsigned key; } Slot;

bool probe_lookup(const Slot table[CAPACITY], unsigned key,
                  unsigned *index, unsigned *probes) {
    (void)table; (void)key; (void)index;
    // TODO: inspect at most CAPACITY slots, wrapping after the last slot.
    *probes = 0;
    return false;
}

int main(void) {
    int target;
    Slot table[CAPACITY], saved[CAPACITY];
    if (scanf("%d", &target) != 1 || target <= 0) return 1;
    for (unsigned i = 0; i < CAPACITY; ++i) {
        char state;
        int key;
        if (scanf(" %c %d", &state, &key) != 2 || key < 0 ||
            (state != 'E' && state != 'L' && state != 'D') ||
            (state != 'E' && key == 0)) return 1;
        table[i].state = state == 'E' ? EMPTY : state == 'L' ? LIVE : DELETED;
        table[i].key = (unsigned)key;
        saved[i] = table[i];
    }
    unsigned index = 99, probes = 99;
    bool found = probe_lookup(table, (unsigned)target, &index, &probes);
    bool unchanged = true;
    for (unsigned i = 0; i < CAPACITY; ++i)
        if (table[i].state != saved[i].state || table[i].key != saved[i].key) unchanged = false;
    printf("found=%d index=%u probes=%u table_unchanged=%d\n",
           found, index, probes, unchanged);
    return 0;
}
