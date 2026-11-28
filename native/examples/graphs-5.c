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

bool distances(const Edge edges[V][V], int start, int *dist) {
  if (!valid(edges, start)) return false;
  bool done[V] = {0};
  for (int i = 0; i < V; ++i) dist[i] = INF;
  dist[start] = 0;
  for (int step = 0; step < V; ++step) {
    int u = -1;
    for (int i = 0; i < V; ++i)
      if (!done[i] && dist[i] != INF && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0) break;
    done[u] = true;
    for (int v = 0; v < V; ++v) {
      if (!edges[u][v].present) continue;
      int weight = edges[u][v].weight;
      if (dist[u] > INF - 1 - weight) return false;
      int candidate = dist[u] + weight;
      if (candidate < dist[v]) dist[v] = candidate;
    }
  }
  return true;
}

int main(void) {
  const Edge edges[V][V] = {
    {{0},{true,1},{true,5},{0}},
    {{0},{0},{true,2},{true,7}},
    {{0},{0},{0},{true,1}},
    {{0},{0},{0},{0}}
  };

  int dist[V];
  if (!distances(edges, 0, dist)) { puts("rejected"); return 0; }
  print_distances(dist);
  return 0;
}
