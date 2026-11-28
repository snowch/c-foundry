#include <stdbool.h>
#include <stdio.h>

enum { V = 4, INF = 10000, MAX_WEIGHT = 1000 };
typedef struct { bool present; int weight; } Edge;

bool valid(const Edge edges[V][V], int start) {
  if (start < 0 || start >= V) return false;
  for (int u = 0; u < V; ++u)
    for (int v = 0; v < V; ++v)
      if (edges[u][v].present &&
          (edges[u][v].weight < 0 || edges[u][v].weight > MAX_WEIGHT)) return false;
  return true;
}

void print_distances(const int *dist) {
  printf("distances=");
  for (int i = 0; i < V; ++i) {
    if (i) printf(",");
    if (dist[i] == INF) printf("unreachable");
    else printf("%d", dist[i]);
  }
  puts("");
}

typedef struct { int to, weight; } Arc;
typedef struct { size_t offset[V + 1]; Arc arcs[V * V]; } Graph;

void build_graph(const Edge edges[V][V], Graph *g) {
  size_t n = 0;
  for (int u = 0; u < V; ++u) {
    g->offset[u] = n;
    for (int v = 0; v < V; ++v)
      if (edges[u][v].present) g->arcs[n++] = (Arc){v, edges[u][v].weight};
  }
  g->offset[V] = n;
}

typedef struct {
  int vertex, distance;
} Pending;
typedef struct {
  Pending a[32];
  size_t n;
} MinQueue;
bool offer(MinQueue *q, Pending x) {
  if (q->n == 32)
    return false;
  size_t i = q->n++;
  while (i && q->a[(i - 1) / 2].distance > x.distance) {
    q->a[i] = q->a[(i - 1) / 2];
    i = (i - 1) / 2;
  }
  q->a[i] = x;
  return true;
}
Pending take(MinQueue *q) {
  Pending result = q->a[0], x = q->a[--q->n];
  if (!q->n)
    return result;
  size_t i = 0;
  while (i * 2 + 1 < q->n) {
    size_t child = i * 2 + 1;
    if (child + 1 < q->n && q->a[child + 1].distance < q->a[child].distance)
      ++child;
    if (q->a[child].distance >= x.distance)
      break;
    q->a[i] = q->a[child];
    i = child;
  }
  q->a[i] = x;
  return result;
}

typedef struct { size_t processed, stale, inspections; } Work;

bool routes(const Edge edges[V][V], int start, int *dist,
            int *parent, Work *work) {
  if (!valid(edges, start)) return false;
  Graph g;
  build_graph(edges, &g);
  *work = (Work){0};
  for (int i = 0; i < V; ++i) { dist[i] = INF; parent[i] = -1; }
  dist[start] = 0;
  MinQueue q = {0};
  if (!offer(&q, (Pending){start, 0})) return false;
  while (q.n) {
    Pending x = take(&q);
    if (x.distance != dist[x.vertex]) { ++work->stale; continue; }
    ++work->processed;
    for (size_t i = g.offset[x.vertex]; i < g.offset[x.vertex + 1]; ++i) {
      ++work->inspections;
      Arc edge = g.arcs[i];
      int v = edge.to;
      if (x.distance > INF - 1 - edge.weight) return false;
      int candidate = x.distance + edge.weight;
      if (candidate < dist[v]) {
        dist[v] = candidate;
        parent[v] = x.vertex;
        if (!offer(&q, (Pending){v, candidate})) return false;
      }
    }
  }
  return true;
}

bool print_route(const int *dist, const int *parent, int start, int target) {
  if (start < 0 || start >= V || target < 0 || target >= V) return false;
  if (dist[target] == INF) { puts("unreachable"); return true; }
  int path[V], v = target;
  size_t n = 0;
  while (n < V && v >= 0 && v < V) {
    path[n++] = v;
    if (v == start) break;
    v = parent[v];
  }
  if (!n || path[n - 1] != start) return false;
  printf("cost=%d reverse_path=", dist[target]);
  for (size_t i = 0; i < n; ++i) printf("%s%d", i ? "," : "", path[i]);
  puts("");
  return true;
}

int main(void) {
  const Edge edges[V][V] = {
    {{0},{true,1},{true,5},{0}},
    {{0},{0},{true,2},{true,7}},
    {{0},{0},{0},{true,1}},
    {{0},{0},{0},{0}}
  };

  int start = 0, target = 3, dist[V], parent[V];
  Work work;
  if (target < 0 || target >= V || !routes(edges, start, dist, parent, &work)) { puts("rejected"); return 0; }
  print_distances(dist);
  if (!print_route(dist, parent, start, target)) { puts("invalid path"); return 0; }
  printf("processed=%zu stale=%zu inspections=%zu\n",
         work.processed, work.stale, work.inspections);
  return 0;
}
