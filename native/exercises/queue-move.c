#include <stdbool.h>
#include <stdio.h>

enum { CAPACITY = 4 };
typedef struct {
    int values[CAPACITY];
    unsigned head, count;
} Ring;

bool move_front(Ring *source, Ring *destination, int *moved) {
    (void)source; (void)destination; (void)moved;
    // TODO: check both preconditions before changing either ring or output.
    return false;
}

static bool read_ring(Ring *ring, int head, int count) {
    if (head < 0 || head >= CAPACITY || count < 0 || count > CAPACITY) return false;
    ring->head = (unsigned)head;
    ring->count = (unsigned)count;
    for (unsigned i = 0; i < ring->count; ++i)
        if (scanf("%d", &ring->values[(ring->head + i) % CAPACITY]) != 1) return false;
    return true;
}

static bool same(const Ring *a, const Ring *b) {
    if (a->head != b->head || a->count != b->count) return false;
    for (unsigned i = 0; i < CAPACITY; ++i)
        if (a->values[i] != b->values[i]) return false;
    return true;
}

static bool valid(const Ring *ring) {
    return ring->head < CAPACITY && ring->count <= CAPACITY;
}

static void print_ring(const char *name, const Ring *ring) {
    printf(" %s_head=%u %s_count=%u %s=", name, ring->head, name, ring->count, name);
    if (!valid(ring)) { printf("invalid"); return; }
    if (!ring->count) printf("-");
    for (unsigned i = 0; i < ring->count; ++i)
        printf("%s%d", i ? "," : "", ring->values[(ring->head + i) % CAPACITY]);
}

int main(void) {
    int sh, sc, dh, dc, moved = -999;
    Ring source = {0}, destination = {0};
    if (scanf("%d %d %d %d", &sh, &sc, &dh, &dc) != 4 ||
        !read_ring(&source, sh, sc) || !read_ring(&destination, dh, dc)) return 1;
    Ring saved_source = source, saved_destination = destination;
    bool ok = move_front(&source, &destination, &moved);
    bool preserved = ok || (moved == -999 && same(&source, &saved_source) &&
                            same(&destination, &saved_destination));
    printf("ok=%d moved=%d", ok, moved);
    print_ring("src", &source);
    print_ring("dst", &destination);
    printf(" rejected_unchanged=%d valid=%d\n", preserved,
           valid(&source) && valid(&destination));
    return 0;
}
