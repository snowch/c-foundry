#include <stdbool.h>
#include <stdio.h>

enum { V = 4 };

bool bfs(const int edges[V][V], int start, int *distance) {
  if (start < 0 || start >= V) return false;
  int queue[V];
  size_t head = 0, count = 0;
  for (int i = 0; i < V; ++i) distance[i] = -1;
  distance[start] = 0;
  queue[count++] = start;
  printf("bfs:");
  while (head < count) {
    int u = queue[head++];
    printf(" %d", u);
    for (int v = 0; v < V; ++v)
      if (edges[u][v] && distance[v] < 0) {
        distance[v] = distance[u] + 1;
        queue[count++] = v;
      }
  }
  puts("");
  return true;
}

void dfs(const int edges[V][V], int u, bool *seen) {
  seen[u] = true;
  printf(" %d", u);
  for (int v = 0; v < V; ++v)
    if (edges[u][v] && !seen[v]) dfs(edges, v, seen);
}

int main(void) {
  const int edges[V][V] = {{0,1,1,0},{1,0,0,1},{1,0,0,0},{0,1,0,0}};
  int start = 0, distance[V];
  bool seen[V] = {0};
  if (!bfs(edges, start, distance)) { puts("invalid start"); return 0; }
  printf("dfs:"); dfs(edges, start, seen); puts("");
  printf("distance:");
  for (int i = 0; i < V; ++i) printf(" %d", distance[i]);
  puts("");
  return 0;
}
