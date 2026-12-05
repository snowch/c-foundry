#include <stdbool.h>
#include <stdio.h>

enum { MAX_VERTICES = 6 };
typedef struct { bool edge[MAX_VERTICES][MAX_VERTICES]; } Graph;
bool ready_order(unsigned n, const Graph *graph, unsigned out[MAX_VERTICES]);

// Enumerate complete permutations in lexical order; validate every edge
// against positions independently of any ready-set/indegree machinery.
static bool valid(const Graph *g, unsigned n, const unsigned order[]) {
    unsigned position[MAX_VERTICES] = {0};
    for (unsigned i = 0; i < n; ++i) position[order[i]] = i;
    for (unsigned u = 0; u < n; ++u)
        for (unsigned v = 0; v < n; ++v)
            if (g->edge[u][v] && position[u] >= position[v]) return false;
    return true;
}
static bool oracle(const Graph *g, unsigned n, unsigned used, unsigned pos,
                   unsigned order[MAX_VERTICES]) {
    if (pos == n) return valid(g, n, order);
    for (unsigned v = 0; v < n; ++v) {
        if (used & (1u << v)) continue;
        order[pos] = v;
        if (oracle(g, n, used | (1u << v), pos + 1, order)) return true;
    }
    return false;
}
static bool verify(Graph *g, unsigned n) {
    Graph saved = *g;
    unsigned expected[MAX_VERTICES], out[] = {90,91,92,93,94,95};
    bool want = oracle(&saved, n, 0, 0, expected);
    if (ready_order(n, g, out) != want) return false;
    for (unsigned i = 0; i < MAX_VERTICES; ++i)
        if (out[i] != (want && i < n ? expected[i] : 90 + i)) return false;
    for (unsigned u = 0; u < MAX_VERTICES; ++u)
        for (unsigned v = 0; v < MAX_VERTICES; ++v)
            if (g->edge[u][v] != saved.edge[u][v]) return false;
    return true;
}
int main(void) {
    unsigned cases = 0;
    for (unsigned n = 0; n <= 4; ++n)
        for (unsigned mask = 0; mask < (1u << (n*n)); ++mask) {
            Graph g = {0};
            for (unsigned u = 0; u < n; ++u)
                for (unsigned v = 0; v < n; ++v)
                    g.edge[u][v] = (mask & (1u << (u*n+v))) != 0;
            if (!verify(&g,n)) return 1;
            ++cases;
        }
    Graph larger = {0};
    larger.edge[4][1] = larger.edge[2][3] = larger.edge[0][5] = true;
    if (!verify(&larger,6)) return 1;
    larger.edge[1][4] = true;
    if (!verify(&larger,6)) return 1;
    printf("%u all directed graphs n=0..4 and two n=6; full order, suffix, rejection and graph checked\n", cases);
    return 0;
}
