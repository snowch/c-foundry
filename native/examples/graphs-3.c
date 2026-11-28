#include <stdbool.h>
#include <stdio.h>

enum { V = 4 };

bool visit(const int edges[V][V], int u, int parent, bool *seen) {
  seen[u] = true;
  bool cycle = false;
  for (int v = 0; v < V; ++v) {
    if (!edges[u][v]) continue;
    if (!seen[v]) {
      if (visit(edges, v, u, seen)) cycle = true;
    } else if (v != parent) cycle = true;
  }
  return cycle;
}

int main(void) {
  const int edges[V][V] = {{0,1,0,0},{1,0,0,0},{0,0,0,1},{0,0,1,0}};
  bool seen[V] = {0}, cycle = false;
  unsigned components = 0;
  for (int u = 0; u < V; ++u)
    if (!seen[u]) {
      ++components;
      if (visit(edges, u, -1, seen)) cycle = true;
    }
  printf("components=%u cycle=%d\n", components, cycle);
  return 0;
}
