#include <stdio.h>
#include <stdlib.h>

enum { V = 4 };

int main(void) {
  const int edges[V][V] = {{0,1,1,0},{1,0,0,0},{1,0,0,1},{0,0,1,0}};
  size_t offset[V + 1] = {0};
  for (int u = 0; u < V; ++u) {
    for (int v = 0; v < V; ++v) {
      if (edges[u][v] != edges[v][u] || (u == v && edges[u][v]) ||
          (edges[u][v] != 0 && edges[u][v] != 1)) return 1;
      offset[u + 1] += edges[u][v] != 0;
    }
    offset[u + 1] += offset[u];
  }
  size_t entries = offset[V];
  int *neighbors = entries ? malloc(entries * sizeof *neighbors) : NULL;
  if (entries && !neighbors) return 1;
  for (int u = 0; u < V; ++u) {
    size_t at = offset[u];
    for (int v = 0; v < V; ++v)
      if (edges[u][v]) neighbors[at++] = v;
  }
  printf("vertices=%d undirected_edges=%zu matrix_cells=%d list_entries=%zu\n",
         V, entries / 2, V * V, entries);
  for (int u = 0; u < V; ++u) {
    printf("%d:", u);
    for (size_t i = offset[u]; i < offset[u + 1]; ++i) printf(" %d", neighbors[i]);
    puts("");
  }
  free(neighbors);
  return 0;
}
