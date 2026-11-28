#include <stdio.h>

enum { V = 4 };

int main(void) {
  int edges[V][V] = {{0,1,1,0},{0,0,0,1},{0,0,0,1},{0,0,0,0}};
  int degree[V] = {0}, queue[V];
  size_t head = 0, count = 0;
  for (int u = 0; u < V; ++u)
    for (int v = 0; v < V; ++v)
      degree[v] += edges[u][v] != 0;
  for (int u = 0; u < V; ++u)
    if (degree[u] == 0) queue[count++] = u;
  while (head < count) {
    int u = queue[head++];
    for (int v = 0; v < V; ++v)
      if (edges[u][v] && --degree[v] == 0) queue[count++] = v;
  }
  if (head == V) {
    printf("order:");
    for (size_t i = 0; i < head; ++i) printf(" %d", queue[i]);
    puts("");
  } else puts("no complete order");
  printf("acyclic=%d emitted=%zu\n", head == V, head);
  return 0;
}
