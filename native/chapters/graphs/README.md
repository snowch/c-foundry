# Chapter 20: Graphs

Part 4: Build data structures in C. Teaching baseline: C17.

Represent objects as vertices and relationships as edges. Choose a representation, explore reachable vertices, find components and ordering constraints, then compute shortest paths under an explicit weight contract.

## Outcomes

- Traverse without enqueuing the same vertex repeatedly.
- Find undirected components and cycles, then produce or reject a topological ordering of a directed graph.
- Apply Dijkstra to bounded nonnegative edge weights, distinguishing absent edges and unreachable vertices.

## 20.1 Adjacency matrices and adjacency lists

A graph has vertices and edges connecting them. The storage representation determines how connections are found.

For V vertices and E edges, a matrix has V rows and V columns. edges[u][v] selects the cell from u to v. This simple undirected graph has symmetric 0/1 entries and no self-loops. Matrix storage is Θ(V²) cells and one pair is tested with a constant number of accesses. The compact adjacency list stores one actual neighbor for each directed entry, plus V+1 offsets; neighbors of u occupy offset[u] through offset[u+1] exclusive. For an undirected edge there are two list entries. This representation uses Θ(V+E) logical storage. Its allocation holds exactly the six entries for the starter. A weighted graph later uses a separate presence field so an edge with cost zero can still exist.

### main.c

```c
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
```

**Predict before running:** Why does one added undirected edge add two neighbor entries?

Output:

```text
vertices=4 undirected_edges=3 matrix_cells=16 list_entries=6
0: 1 2
1: 0
2: 0 3
3: 2
```

Vertices are 0, 1, 2 and 3. Edges 0–1, 0–2 and 2–3 produce six directed matrix entries and six list entries. The matrix has sixteen cells including zeroes. The printed rows show each actual neighbor list, including isolated vertices as empty rows.

**One undirected edge corresponds to two entries**

| Edge | Matrix cells | List entries |
| --- | --- | --- |
| 0–1 | [0][1], [1][0] | 0 lists 1; 1 lists 0 |
| 0–2 | [0][2], [2][0] | 0 lists 2; 2 lists 0 |
| 2–3 | [2][3], [3][2] | 2 lists 3; 3 lists 2 |

**Watch for:** Dividing by two assumes symmetry and no special self-loop counting; it is not a generic directed-edge count.

**Check:** Which representation is usually smaller for a sparse graph?

1. An adjacency list
2. A full adjacency matrix

<details><summary>Answer</summary>

An adjacency list. It stores actual edges rather than every possible pair.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/graphs/1). Set edges[0][3] and edges[3][0] to 1. Predict and run the counts and all neighbor lists. The matrix still has sixteen cells.

**Extend the example:** Restore the original matrix before this experiment. Remove edge 2–3 by changing edges[2][3] and edges[3][2] to zero. Predict vertex 3’s empty neighbor row and run.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: graphs (included in the explanation above) — Identify vertices, edges, and directed versus undirected representations.

**Optional further reading (internet required):**

- [NIST DADS: graphs](https://xlinux.nist.gov/dads/HTML/graph.html)

**Use the documentation (optional):** Does an adjacency matrix use space proportional to the number of edges or to all possible vertex pairs?

<details><summary>Compare your answer</summary>

A full matrix has a position for every vertex pair, using quadratic space in the vertex count. A sparse adjacency list can instead use space proportional to vertices plus edges.

</details>

Native source: `native/examples/graphs-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=graphs-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 20.2 Breadth-first and depth-first search

Breadth-first search explores reachable vertices by increasing edge-count distance using a FIFO queue. Depth-first search follows a branch before backtracking.

The unweighted matrix uses 0/1 presence. distance starts at −1 for every unseen vertex. On enqueue, assign the vertex its distance before appending it. head is the next vertex to process; count counts all enqueued vertices, including processed ones. Each vertex enters once, so the append-only V-slot queue suffices. Neighbors are considered in increasing index order. A discovered vertex can still be pending. BFS computes minimum numbers of edges, and −1 denotes unreachable. DFS marks a vertex before recursively following unseen neighbors. This matrix scans V potential neighbors per visited vertex, costing O(V²) worst-case work. A list traversal uses O(V+E) logical work.

### main.c

```c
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
```

**Predict before running:** Why can DFS visit 3 before the vertex 2 at distance one?

Output:

```text
bfs: 0 1 2 3
dfs: 0 1 3 2
distance: 0 1 1 2
```

This graph connects 0 to 1 and 2, and 1 to 3. BFS starting at 0 discovers 1 and 2, then 3 from 1, producing 0,1,2,3. DFS follows 0,1,3 before returning to visit 2. The distance vector reports 0,1,1,2 in vertex-index order.

### Watch the breadth-first queue

- Line 12. Enqueue start vertex 0. Assign its distance before enqueuing. (Pending FIFO = 0, Head / total = 0 / 1, Distances by vertex = 0, −1, −1, −1, Printed order = —)
- Line 16. Process vertex 0. Advance head before inspecting neighbors. (Pending FIFO = —, Head / total = 1 / 1, Distances by vertex = 0, −1, −1, −1, Printed order = 0)
- Line 20. Discover and enqueue vertex 1. Its distance is 1. (Pending FIFO = 1, Head / total = 1 / 2, Distances by vertex = 0, 1, −1, −1, Printed order = 0)
- Line 20. Discover and enqueue vertex 2. Both children are one edge away. (Pending FIFO = 1, 2, Head / total = 1 / 3, Distances by vertex = 0, 1, 1, −1, Printed order = 0)
- Line 16. Process vertex 1. Vertex 2 remains pending. (Pending FIFO = 2, Head / total = 2 / 3, Distances by vertex = 0, 1, 1, −1, Printed order = 0, 1)
- Line 20. Discover vertex 3 through vertex 1. Its distance is 2. (Pending FIFO = 2, 3, Head / total = 2 / 4, Distances by vertex = 0, 1, 1, 2, Printed order = 0, 1)
- Line 16. Process vertex 2. No new neighbor remains. (Pending FIFO = 3, Head / total = 3 / 4, Distances by vertex = 0, 1, 1, 2, Printed order = 0, 1, 2)
- Line 16. Process vertex 3. The queue is exhausted after all four vertices. (Pending FIFO = —, Head / total = 4 / 4, Distances by vertex = 0, 1, 1, 2, Printed order = 0, 1, 2, 3)

**Watch for:** BFS minimizes edge count on unweighted graphs, not total cost on arbitrary weighted graphs.

**Check:** In the BFS queue algorithm, when should a vertex be marked seen?

1. Only after all its neighbors are processed
2. When it is enqueued

<details><summary>Answer</summary>

When it is enqueued. Early marking prevents duplicate pending copies.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/graphs/2). Change start to 3. Predict both orders and all distances, then run. Next disconnect vertex 2 by removing both directions of edge 0–2. The unreachable distance is −1.

**Extend the example:** Add both directions of edge 2–3 to the original graph. Predict when the shared neighbor is first discovered and why no vertex appears twice in either traversal.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: graphs (included in the explanation above) — Identify vertices, edges, and directed versus undirected representations.

**Optional further reading (internet required):**

- [NIST DADS: graphs](https://xlinux.nist.gov/dads/HTML/graph.html)

Native source: `native/examples/graphs-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=graphs-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 20.3 Connected components and cycle detection

An undirected connected component groups vertices that can reach each other. A cycle returns to its starting vertex without repeating the other vertices.

Keep seen across traversals. The outer loop launches a traversal from each unseen vertex, counting one component. The DFS carries its parent vertex. In this simple symmetric graph with no self-loops or parallel edges, encountering a previously discovered neighbor other than the parent identifies a cycle. Continue visiting even after finding a cycle so all components are counted. An isolated vertex is one component. Visiting each vertex and scanning its complete matrix row needs O(V²) worst-case work. Directed graphs need a different cycle policy, such as topological sorting or tracking active and finished DFS states.

### main.c

```c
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
```

**Predict before running:** Can an added edge create a cycle without changing the component count?

Output:

```text
components=2 cycle=0
```

The starter has separate edges 0–1 and 2–3. The first traversal marks vertices 0 and 1. The second marks 2 and 3. Each return follows the expected parent edge; there is no cycle.

**Watch for:** The edge back to a DFS node’s parent is expected in an undirected graph and is not by itself a cycle.

**Check:** What starts a new component?

1. An unseen vertex after earlier traversals finish
2. Every edge between two seen vertices

<details><summary>Answer</summary>

An unseen vertex after earlier traversals finish. A completed traversal already reached every vertex in its component.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/graphs/3). Set edges[1][2] and edges[2][1] to 1. Predict the component and cycle flags, then run. Also set edges[3][0] and edges[0][3] to 1; predict which field changes.

**Extend the example:** Restore the original and remove both directions of edge 2–3. Predict the two isolated components in addition to the connected pair.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: graphs (included in the explanation above) — Identify vertices, edges, and directed versus undirected representations.

**Optional further reading (internet required):**

- [NIST DADS: graphs](https://xlinux.nist.gov/dads/HTML/graph.html)

Native source: `native/examples/graphs-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=graphs-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 20.4 Topological sorting

A topological order places u before v for every directed edge u→v. A finite directed graph has such an order exactly when it has no directed cycle.

Kahn’s algorithm counts incoming edges, called indegrees. Enqueue each vertex with indegree zero. When processing a vertex, subtract one from the remaining indegree of each outgoing neighbor; enqueue a neighbor when its count reaches zero. The matrix uses presence entries and degree counts nonzero cells. Each vertex enters the queue at most once. If head reaches V after draining, the queue array is a complete valid order. Otherwise the remaining graph contains a directed cycle and no complete order is reported. Different zero-indegree choices can produce different valid orders. The matrix implementation scans O(V²) cells.

### main.c

```c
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
```

**Predict before running:** What initial indegree changes if edge 3→0 is added?

Output:

```text
order: 0 1 2 3
acyclic=1 emitted=4
```

Initial indegrees for 0→1, 0→2, 1→3 and 2→3 are 0,1,1,2. Queue 0, then processing 0 unlocks 1 and 2. Processing 1 leaves degree 3 equal to one; processing 2 reduces it to zero. Queue and process 3. All four vertices were emitted.

### Follow remaining indegrees

- Line 13. Enqueue vertex 0. Only 0 has no incoming edge. (Pending queue = 0, Indegrees = 0,1,1,2, Emitted vertices = —)
- Line 15. Process 0. Its outgoing edges allow two vertices to become ready. (Pending queue = —, Indegrees = 0,1,1,2, Emitted vertices = 0)
- Line 17. Finish its outgoing updates. Both 1 and 2 are now ready. (Pending queue = 1,2, Indegrees = 0,0,0,2, Emitted vertices = 0)
- Line 15. Process 1 and reduce degree 3. Vertex 3 still has one unprocessed prerequisite. (Pending queue = 2, Indegrees = 0,0,0,1, Emitted vertices = 0,1)
- Line 17. Process 2 and unlock vertex 3. Its remaining indegree is now zero. (Pending queue = 3, Indegrees = 0,0,0,0, Emitted vertices = 0,1,2)
- Line 15. Process vertex 3. All vertices are emitted. (Pending queue = —, Indegrees = 0,0,0,0, Emitted vertices = 0,1,2,3)
- Line 24. Report success after printing the order. The complete order meets every directed edge constraint. (Pending queue = —, Indegrees = 0,0,0,0, Emitted vertices = 0,1,2,3)

**Watch for:** Returning a partial ordering as a full solution hides cycles.

**Check:** What indicates a cycle in the indegree-based topological-sort algorithm?

1. Two vertices are initially available
2. Fewer than V emitted vertices

<details><summary>Answer</summary>

Fewer than V emitted vertices. A cycle retains positive indegrees after removable vertices are exhausted.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/graphs/4). Change edges[3][0] from 0 to 1. Predict the initial indegrees and whether the queue can start. Run and inspect the explicit rejection.

**Extend the example:** Use a directed cycle between vertices 0 and 1, and an edge 2→3. Predict emitted=2 despite rejection of a complete order. For any successful result, check the positions of both ends of every edge.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: graphs (included in the explanation above) — Identify vertices, edges, and directed versus undirected representations.

**Optional further reading (internet required):**

- [NIST DADS: graphs](https://xlinux.nist.gov/dads/HTML/graph.html)

Native source: `native/examples/graphs-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=graphs-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 20.5 Dijkstra’s shortest-path algorithm

Dijkstra finds shortest weighted paths when edges have nonnegative costs. It repeatedly settles the reachable vertex with the smallest tentative distance.

An Edge has separate presence and weight fields, so a present zero-cost edge is valid. This bounded four-vertex graph accepts weights 0 through 1000 and validates all represented edges and the start before using them. INF is an internal marker for an unknown distance, larger than the possible finite shortest-path costs here. Initialize the start to zero, then choose the unsettled vertex with the smallest known cost. If none remains, every reachable vertex is settled. Check candidate arithmetic and relax a represented edge by replacing a larger tentative cost. Nonnegative weights ensure a settled minimum cannot later improve. Scanning vertices and complete rows costs O(V²) logical operations.

### main.c

```c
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
```

**Predict before running:** What will the distance to vertex 2 be if the weight from 0 to 1 becomes six?

Output:

```text
distances=0,1,3,4
```

Settle 0, giving tentative costs 1 to vertex 1 and 5 to vertex 2. Settle 1, improving 2 to cost 3 and discovering 3 at cost 8. Settle 2, improving 3 to cost 4. Settle 3. The resulting distances by vertex are 0,1,3,4.

### A cheaper route replaces a previous distance

Why are the final distances to vertices 2 and 3 smaller than the first candidates?

Starting at vertex 0, the direct edge to vertex 2 costs 5. Going through vertex 1 costs 1 plus 2, or 3, so distance[2] becomes 3. A route to vertex 3 through vertex 1 costs 1 plus 7, or 8. Going through vertices 1 and 2 costs 1 plus 2 plus 1, or 4, so distance[3] becomes 4. The output distances for vertices 0 through 3 are 0, 1, 3, 4.

Weights are nonnegative costs, not measured time. A zero matrix entry means no edge in this fixture; these are selected relaxation steps, not every loop iteration.

### Settle and relax

- Line 30. Initialize the start cost. Other vertices are unknown. (Settled vertices = —, Distances 0–3 = 0,∞,∞,∞, Current vertex = —)
- Line 36. Settle vertex 0. It is the reachable minimum. (Settled vertices = 0, Distances 0–3 = 0,∞,∞,∞, Current vertex = 0)
- Line 42. Relax outgoing edges from 0. Costs to 1 and 2 become 1 and 5. (Settled vertices = 0, Distances 0–3 = 0,1,5,∞, Current vertex = 0)
- Line 42. Settle 1 and relax its outgoing edges. Cost 3 improves vertex 2 and cost 8 reaches vertex 3. (Settled vertices = 0,1, Distances 0–3 = 0,1,3,8, Current vertex = 1)
- Line 42. Settle 2 and improve vertex 3. The new candidate 3 + 1 is 4. (Settled vertices = 0,1,2, Distances 0–3 = 0,1,3,4, Current vertex = 2)
- Line 36. Settle vertex 3. Every vertex is now finalized. (Settled vertices = 0,1,2,3, Distances 0–3 = 0,1,3,4, Current vertex = 3)
- Line 58. Print all final costs. No vertex is unreachable in this fixture. (Settled vertices = 0,1,2,3, Distances 0–3 = 0,1,3,4, Current vertex = —)

**Watch for:** Negative represented edges violate Dijkstra’s assumptions and this implementation explicitly rejects them. Absent edges have present=false. Unreachable distances are displayed as unreachable.

**Check:** Can Dijkstra’s algorithm safely accept arbitrary negative edge weights?

1. No
2. Yes

<details><summary>Answer</summary>

No. A settled distance may later decrease through a negative edge, breaking the proof.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/graphs/5). Change {true,1} in row 0 to {true,6}. Predict all four distances and run. Then restore it and replace the two present edges into vertex 3 with {0}. Predict the unreachable field.

**Extend the example:** Restore the original and change the edge 0→1 to {true,0}; a zero-weight edge remains present. Then try {true,-1} and confirm that validation rejects it instead of silently skipping it.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: graphs (included in the explanation above) — Identify vertices, edges, and directed versus undirected representations.

**Optional further reading (internet required):**

- [NIST DADS: graphs](https://xlinux.nist.gov/dads/HTML/graph.html)

Native source: `native/examples/graphs-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=graphs-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 20.6 Route finding with a priority queue

A min-heap can choose the next candidate by tentative cost. Store new candidates when a shorter route is discovered; older candidates can remain pending until removed.

A Pending contains a vertex and the distance at admission. The heap orders candidates by distance; take is called only when nonempty. The input matrix validates presence/weight and is converted into a compact neighbor list with offsets. This small fixture reserves V² arc slots but only scans stored neighbors. If an extracted distance differs from the current distance, skip that stale candidate. Otherwise relax actual outgoing arcs, record parent on every strict improvement and admit the new candidate. Failure to admit or represent a cost rejects the run. For an already supplied adjacency list, lazy-duplicate heap processing uses O((V+E) log(V+E)) work under the bounded-weight assumptions, plus matrix construction’s O(V²) scan here. The work fields count processed candidates, stale candidates and inspected actual arcs.

### main.c

```c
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
```

**Predict before running:** Which stale candidate will be skipped first in the original example?

Output:

```text
distances=0,1,3,4
cost=4 reverse_path=3,2,1,0
processed=4 stale=2 inspections=5
```

Admit (0,0). Processing it offers (1,1) and (2,5). Processing (1,1) improves 2 to 3 and discovers 3 at 8. Processing (2,3) improves 3 to 4. Process (3,4); older (2,5) and (3,8) are stale and skipped. The final route follows parents 3,2,1,0 back to the start, with cost 4. An unreachable destination produces no path.

### Follow pending distances and predecessors

- Line 86. Admit start vertex 0. All parents are initially unset. (Pending (vertex:cost) = 0:0, Distances by vertex = 0,∞,∞,∞, Parents by vertex = −,−,−,−)
- Line 100. Process 0, adding 1 and 2. Record parent 0 for both improvements. (Pending (vertex:cost) = 1:1, 2:5, Distances by vertex = 0,1,5,∞, Parents by vertex = −,0,0,−)
- Line 100. Process 1, improving 2 and discovering 3. The earlier candidate 2:5 remains pending. (Pending (vertex:cost) = 2:3, 2:5, 3:8, Distances by vertex = 0,1,3,8, Parents by vertex = −,0,1,1)
- Line 100. Process 2 at cost 3, improving 3 to 4. The old cost 8 remains pending. (Pending (vertex:cost) = 3:4, 2:5, 3:8, Distances by vertex = 0,1,3,4, Parents by vertex = −,0,1,2)
- Line 90. Process 3 at cost 4. There are no outgoing arcs. (Pending (vertex:cost) = 2:5, 3:8, Distances by vertex = 0,1,3,4, Parents by vertex = −,0,1,2)
- Line 89. Skip old candidate 2:5. Its recorded cost is no longer current. (Pending (vertex:cost) = 3:8, Distances by vertex = 0,1,3,4, Parents by vertex = −,0,1,2)
- Line 89. Skip old candidate 3:8. The queue is now empty. (Pending (vertex:cost) = —, Distances by vertex = 0,1,3,4, Parents by vertex = −,0,1,2)
- Line 137. Report distances, route and observed work. The checked parent chain reaches the source. (Pending (vertex:cost) = —, Distances by vertex = 0,1,3,4, Parents by vertex = −,0,1,2)

**Watch for:** An older candidate is stale if its recorded cost differs from the current distance. Validate weights and endpoints, and bound predecessor traversal so an unreachable or broken chain cannot be presented as a valid route.

**Check:** What makes an older pending entry stale?

1. Its vertex number is larger than the start
2. Its distance differs from the current best distance

<details><summary>Answer</summary>

Its distance differs from the current best distance. A newer relaxation established a better candidate for that vertex.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/graphs/6). In row 0, change the present edge to vertex 1 from {true,1} to {true,6}. Predict the cost and reverse route to target 3, then run. Make the identical weight edit in the matrix-scan lesson and compare all four distances. Restore both original examples before the extension.

**Extend the example:** Start each experiment from the original matrix (including {true,1} in row 0, column 1), start=0 and target=3, restoring these settings after each run. To disconnect vertex 3, replace row 1, column 3 ({true,7}) and row 2, column 3 ({true,1}) with {0}; verify no route appears, and make the same edits in the matrix-scan lesson. Restore both edges, then set target=0 to test the zero-cost singleton. Restore target=3 and change row 0, column 1 to {true,0} to test a present zero-cost edge; compare the same edit in the matrix-scan lesson. Restore the original again and change that edge to {true,-1}; confirm rejection in both lessons.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: graphs (included in the explanation above) — Identify vertices, edges, and directed versus undirected representations.

**Optional further reading (internet required):**

- [NIST DADS: graphs](https://xlinux.nist.gov/dads/HTML/graph.html)

Native source: `native/examples/graphs-6.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=graphs-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

First try the independent graded transfer task on unfamiliar data, then keep extending your original workshop. Output checks and your explicit practice mark remain separate.

### Publish a canonical prerequisite order

Edit `native/exercises/ready-order.c`, then run:

```sh
make exercise EXERCISE=ready-order
```

## Build it yourself

Verify route finding with an independent bounded reference.

1. Use the supplied neighbor-list and heap editor. Compare the full distance vector with the scanning Dijkstra example for the same represented edges. Count actual inspected arcs and stale candidates separately.
2. Create an independent small reference for four vertices by repeatedly relaxing every present edge for V−1 passes, starting at cost zero for the source. Compare the final distances and unreachable marker on the original, changed-weight, zero-cost and disconnected fixtures.
3. Check each reconstructed reverse route: its first vertex is the target, its last is the start, every directed edge in the forward route is present, and their weights sum to the reported optimal cost. Handle source=target, ties and unreachable targets.
4. Test rejection for a represented negative weight or out-of-range endpoint before using any result. Check that candidate-capacity failure cannot be reported as success.

### Check your work

- The original vector is 0,1,3,4; the reverse route 3,2,1,0 has forward edge costs 1,2,1. The changed 0→1 weight of six gives route 3,2,0 at cost six.
- An unreachable target produces no route. A zero-cost edge is still present. A valid route to the start contains one vertex and costs zero. Equal minimum routes may differ in parent choice.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=graphs-6
```

Chapter workspace command: `make chapter CHAPTER=graphs`.

Generated from dist/part4.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/graphs
