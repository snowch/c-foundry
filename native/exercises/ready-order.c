#include <stdbool.h>
#include <stdio.h>

enum { MAX_VERTICES = 6 };
typedef struct {
    bool edge[MAX_VERTICES][MAX_VERTICES];
} Graph;

bool ready_order(unsigned n, const Graph *graph, unsigned out[MAX_VERTICES]) {
    (void)n; (void)graph; (void)out;
    // TODO: compute indegrees, choose the smallest ready vertex, and
    // publish the temporary complete order only when all vertices emit.
    return false;
}

// Check the full permutation and edge order, independent of ready selection.
static bool valid_order(unsigned n, const Graph *graph, const unsigned out[]) {
    bool seen[MAX_VERTICES] = {false};
    unsigned position[MAX_VERTICES] = {0};
    for (unsigned i = 0; i < n; ++i) {
        if (out[i] >= n || seen[out[i]]) return false;
        seen[out[i]] = true;
        position[out[i]] = i;
    }
    for (unsigned u = 0; u < n; ++u)
        for (unsigned v = 0; v < n; ++v)
            if (graph->edge[u][v] && position[u] >= position[v]) return false;
    return true;
}

int main(void) {
    int vertices, edges;
    Graph graph = {.edge = {{false}}};
    unsigned out[MAX_VERTICES] = {90,91,92,93,94,95};
    if (scanf("%d %d", &vertices, &edges) != 2 ||
        vertices < 0 || vertices > MAX_VERTICES ||
        edges < 0 || edges > vertices * vertices) return 1;
    for (int i = 0; i < edges; ++i) {
        int u, v;
        if (scanf("%d %d", &u, &v) != 2 || u < 0 || u >= vertices ||
            v < 0 || v >= vertices || graph.edge[u][v]) return 1;
        graph.edge[u][v] = true;
    }
    Graph saved = graph;
    unsigned n = (unsigned)vertices;
    bool ok = ready_order(n, &graph, out);
    bool guard = true, unchanged = true;
    // The unused output suffix on success, or every slot on failure,
    // must retain the sentinel.
    for (unsigned i = ok ? n : 0; i < MAX_VERTICES; ++i)
        if (out[i] != 90 + i) guard = false;
    for (unsigned u = 0; u < MAX_VERTICES; ++u)
        for (unsigned v = 0; v < MAX_VERTICES; ++v)
            if (graph.edge[u][v] != saved.edge[u][v]) unchanged = false;
    printf("ok=%d order=", ok);
    if (!ok || n == 0) printf("-");
    else for (unsigned i = 0; i < n; ++i)
        printf("%s%u", i ? "," : "", out[i]);
    printf(" order_valid=%d guard_unchanged=%d graph_unchanged=%d\n",
           ok && valid_order(n, &saved, out), guard, unchanged);
    return 0;
}
