# Chapter 19: Trees, heaps, and ordered data

Part 4: Build data structures in C. Teaching baseline: C17.

Follow binary-tree traversals and the ordering rule of binary search trees. Compare search paths, repair AVL balance with rotations, then use a separate min-heap invariant to choose the next pending task.

## Outcomes

- Traverse a tree and preserve BST ordering.
- Restore balance with rotations.
- Use a heap to select the next priority.

## 19.1 Binary trees and traversals

A binary tree gives a node at most two children, left and right. Traversal defines the visit order independently of physical addresses.

Inorder visits the left subtree, current node and right subtree. Preorder visits the current node before both children; postorder visits it after both. A null child returns immediately without a visit. A binary search tree with distinct keys has all left-subtree keys smaller than its root and all right-subtree keys larger. Inorder prints an increasing sequence under that invariant. In a valid acyclic tree of distinct nodes each traversal visits each node once. If height counts node levels along the longest path, the logical active depth is at most height plus one for a null invocation.

### main.c

```c
#include <stdio.h>

typedef struct Node {
  int key;
  struct Node *left, *right;
} Node;

void inorder(const Node *node) {
  if (!node) return;
  inorder(node->left);
  printf(" %d", node->key);
  inorder(node->right);
}

void preorder(const Node *node) {
  if (!node) return;
  printf(" %d", node->key);
  preorder(node->left);
  preorder(node->right);
}

void postorder(const Node *node) {
  if (!node) return;
  postorder(node->left);
  postorder(node->right);
  printf(" %d", node->key);
}

int main(void) {
  Node a = {1, NULL, NULL}, b = {3, NULL, NULL}, root = {2, &a, &b};
  printf("inorder:"); inorder(&root); puts("");
  printf("preorder:"); preorder(&root); puts("");
  printf("postorder:"); postorder(&root); puts("");
  return 0;
}
```

**Predict before running:** Which key will preorder visit first?

Output:

```text
inorder: 1 2 3
preorder: 2 1 3
postorder: 1 3 2
```

Root 2 has left leaf 1 and right leaf 3. Inorder visits 1, 2, 3; preorder visits 2, 1, 3; postorder visits 1, 3, 2. The local nodes remain alive during each traversal and no allocation is needed.

### Follow inorder visits

- Line 10. Start at root 2. Inorder visits its left child first. (Active nodes = 2, Printed keys = —)
- Line 10. Visit the left subtree root 1. Its left child is null. (Active nodes = 2 → 1, Printed keys = —)
- Line 11. Print the left leaf. There is no smaller live child. (Active nodes = 2 → 1, Printed keys = 1)
- Line 11. Return to the root, then print 2. All nodes in its left subtree have been visited. (Active nodes = 2, Printed keys = 1, 2)
- Line 12. Visit the right subtree root 3. Its left child is null. (Active nodes = 2 → 3, Printed keys = 1, 2)
- Line 11. Print the right leaf. The final traversal sequence is complete. (Active nodes = 2 → 3, Printed keys = 1, 2, 3)

**Watch for:** Tree traversal must not assume that every non-null pointer belongs to a validated acyclic tree.

**Check:** When is inorder output sorted?

1. When the BST ordering invariant holds
2. For every binary tree

<details><summary>Answer</summary>

When the BST ordering invariant holds. The left and right subtree key constraints establish the sorted concatenation.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/trees-heaps/1). Change the root key from 2 to 7. Predict all three traversal rows and run. Identify the violated ordering rule and explain why traversal still visits every node.

**Extend the example:** In main, add printf("empty:"); inorder(NULL); puts("");. Confirm that an empty tree generates no key output.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: binary search trees (included in the explanation above) — Identify the ordering invariant and how tree shape affects height.

**Optional further reading (internet required):**

- [NIST DADS: binary search trees](https://xlinux.nist.gov/dads/HTML/binarySearchTree.html)

Native source: `native/examples/trees-heaps-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=trees-heaps-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 19.2 Binary search trees

A binary search tree stores distinct keys under an all-descendants ordering rule. A search can follow a single child at each node.

A left subtree contains keys smaller than its root, and a right subtree contains larger keys. insert follows this rule for a distinct detached node with null children; equal keys leave the existing node. find begins at the root and returns the current node on equality. Otherwise choose left for a smaller target and right for a larger one. A null child means absence. With height h measured in node levels, search inspects at most h non-null nodes. The returned pointer is borrowed and needs a live tree.

### A search tree routes by ordered keys

For this tree, smaller keys go left and larger keys go right.

The root key is 20. Its left child has key 8 and its right child has key 32. Searching for 8 follows the less-than branch; searching for 32 follows the greater-than branch. This shows the ordering property, not a guarantee of balanced height.

A plain binary search tree can become a chain; the ordering rule alone does not bound its height.

### main.c

```c
#include <stdio.h>

typedef struct Node {
  int key;
  struct Node *left, *right;
} Node;

Node *insert(Node *root, Node *item) {
  if (!root) return item;
  if (item->key < root->key) root->left = insert(root->left, item);
  else if (item->key > root->key) root->right = insert(root->right, item);
  return root;
}

const Node *find(const Node *node, int key) {
  while (node && node->key != key)
    node = key < node->key ? node->left : node->right;
  return node;
}

int main(void) {
  Node nodes[] = {{2, NULL, NULL}, {1, NULL, NULL}, {3, NULL, NULL}};
  Node *root = NULL;
  for (size_t i = 0; i < 3; ++i) root = insert(root, &nodes[i]);
  printf("three=%d second_missing=%d\n", find(root, 3) != NULL,
         find(root, 7) == NULL);
  return 0;
}
```

**Predict before running:** Which branch is followed when searching for 1?

Output:

```text
three=1 second_missing=1
```

The starter inserts 2, then 1 and 3. To find 3, compare with 2 and take the right child. To find 7, take the right child of 2 and the missing right child of 3. The three field reports success; second_missing reports absence of 7.

**Watch for:** A BST is not automatically balanced, so its height need not be logarithmic.

**Check:** What determines the maximum number of levels visited by a binary-search-tree lookup?

1. Only the key’s numeric magnitude
2. Tree height

<details><summary>Answer</summary>

Tree height. Each step follows one level of the tree.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/trees-heaps/2). Change find(root, 7) to find(root, 2). Predict both Boolean fields and run. The second search succeeds, so second_missing is false.

**Extend the example:** Before return 0;, test find(root,1) == &nodes[1], find(root,3) == &nodes[2], and find(NULL,2) == NULL. Compare those Boolean results with the expected borrowed identities.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: binary search trees (included in the explanation above) — Identify the ordering invariant and how tree shape affects height.

**Optional further reading (internet required):**

- [NIST DADS: binary search trees](https://xlinux.nist.gov/dads/HTML/binarySearchTree.html)

Native source: `native/examples/trees-heaps-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=trees-heaps-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 19.3 Why balancing matters

A binary search tree can become tall and narrow even with correct ordering. Sorted insertions into an unbalanced tree can produce a chain.

Both example trees contain the same three keys. The first receives increasing keys and forms a right chain. The second receives 2 first and has two leaves. height computes node levels along the longest path from actual child links, with empty height zero and leaf height one. A plain BST receiving n increasing distinct keys reaches height n. An AVL tree keeps the child heights at every node within one level, giving logarithmic height. Cached heights may accelerate balancing but need separate consistency checks.

### main.c

```c
#include <stdio.h>

typedef struct Node {
  int key;
  struct Node *left, *right;
} Node;

Node *insert(Node *root, Node *item) {
  if (!root) return item;
  if (item->key < root->key) root->left = insert(root->left, item);
  else if (item->key > root->key) root->right = insert(root->right, item);
  return root;
}

int height(const Node *node) {
  if (!node) return 0;
  int left = height(node->left), right = height(node->right);
  return 1 + (left > right ? left : right);
}

size_t visits(const Node *node, int target) {
  size_t steps = 0;
  while (node) {
    ++steps;
    if (node->key == target) break;
    node = target < node->key ? node->left : node->right;
  }
  return steps;
}

int main(void) {
  Node chain_nodes[] = {{1, NULL, NULL}, {2, NULL, NULL}, {3, NULL, NULL}};
  Node balanced_nodes[] = {{2, NULL, NULL}, {1, NULL, NULL}, {3, NULL, NULL}};
  Node *chain = NULL, *balanced = NULL;
  for (size_t i = 0; i < 3; ++i) {
    chain = insert(chain, &chain_nodes[i]);
    balanced = insert(balanced, &balanced_nodes[i]);
  }
  printf("chain_height=%d balanced_height=%d\n", height(chain), height(balanced));
  printf("visits=%zu,%zu\n", visits(chain, 3), visits(balanced, 3));
  return 0;
}
```

**Predict before running:** How many nodes will each search inspect for key 1?

Output:

```text
chain_height=3 balanced_height=2
visits=3,2
```

The program builds both trees and computes heights 3 and 2. It counts non-null nodes visited while searching for key 3: three in the chain, two in the balanced tree. Each count uses the same key, and neither measures elapsed time.

### The same keys can have different heights

How many node levels must a root-to-leaf path cross?

The chain has root 1, right child 2, and right grandchild 3: height 3. The balanced tree has root 2, left child 1, and right child 3: height 2. Both have inorder traversal 1, 2, 3. In this program height counts node levels, and an empty tree has height zero.

These are the two shapes constructed by the starter. Height bounds a search path; this picture does not measure runtime.

**Watch for:** Testing only inorder output verifies order but does not verify balance or correct height metadata.

**Check:** Can two correct BSTs have different lookup costs?

1. Yes, their shapes may differ
2. No, ordering fixes the shape

<details><summary>Answer</summary>

Yes, their shapes may differ. Ordering constrains key placement relative to ancestors, not one unique structure.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/trees-heaps/3). Change both visits calls from target 3 to target 1. Predict the new counts and run. Compare the shape-dependent path lengths.

**Extend the example:** Change the insertion order in balanced_nodes to 3, 2, 1. Predict its independently computed height and the search count for key 3.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: binary search trees (included in the explanation above) — Identify the ordering invariant and how tree shape affects height.

**Optional further reading (internet required):**

- [NIST DADS: binary search trees](https://xlinux.nist.gov/dads/HTML/binarySearchTree.html)

**Use the documentation (optional):** What happens to search cost when a binary search tree degenerates into a chain?

<details><summary>Compare your answer</summary>

Its height can become linear in the number of nodes, and a search may visit that many nodes. The ordering invariant alone does not guarantee logarithmic height.

</details>

Native source: `native/examples/trees-heaps-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=trees-heaps-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 19.4 Rotations and a balanced-tree implementation

A rotation reconnects neighboring nodes while preserving the inorder key sequence. AVL insertion follows BST ordering and repairs balance on the return path.

Each fresh caller-owned Node is detached, with null children and height one. Equal keys leave the existing node in place. After inserting recursively, refresh the current node’s cached height, then calculate left height minus right height. When the difference exceeds one in magnitude, rotate toward the shorter side, first rotating the taller child in a double-rotation case. A right rotation promotes the original left child, transfers that child’s former right subtree to the original root’s left link, and makes the original root its new right child. Refresh the demoted node before the promoted node. A left rotation mirrors these operations. The precondition is a valid AVL subtree with consistent cached heights; rotation requires its promoted child to exist. Always assign the returned subtree root.

### main.c

```c
#include <stdio.h>

typedef struct Node {
  int key;
  struct Node *left, *right;
  int height;
} Node;
void inorder(const Node *n) {
  if (!n)
    return;
  inorder(n->left);
  printf(" %d", n->key);
  inorder(n->right);
}
int height(const Node *n) { return n ? n->height : 0; }
int maximum(int a, int b) { return a > b ? a : b; }
void refresh(Node *n) {
  n->height = 1 + maximum(height(n->left), height(n->right));
}
static size_t left_rotations, right_rotations;

Node *rotate_right(Node *root) {
  ++right_rotations;
  Node *next = root->left;
  root->left = next->right;
  next->right = root;
  refresh(root);
  refresh(next);
  return next;
}
Node *rotate_left(Node *root) {
  ++left_rotations;
  Node *next = root->right;
  root->right = next->left;
  next->left = root;
  refresh(root);
  refresh(next);
  return next;
}
Node *avl_insert(Node *root, Node *item) {
  if (!root)
    return item;
  if (item->key < root->key)
    root->left = avl_insert(root->left, item);
  else if (item->key > root->key)
    root->right = avl_insert(root->right, item);
  else
    return root;
  refresh(root);
  int balance = height(root->left) - height(root->right);
  if (balance > 1) {
    if (item->key > root->left->key)
      root->left = rotate_left(root->left);
    return rotate_right(root);
  }
  if (balance < -1) {
    if (item->key < root->right->key)
      root->right = rotate_right(root->right);
    return rotate_left(root);
  }
  return root;
}

int main(void) {
  Node nodes[] = {{3, NULL, NULL, 1}, {1, NULL, NULL, 1}, {2, NULL, NULL, 1}};
  Node *root = NULL;
  for (size_t i = 0; i < 3; ++i)
    root = avl_insert(root, &nodes[i]);
  printf("root=%d height=%d order:", root->key, root->height);
  inorder(root);
  puts("");
  printf("left_rotations=%zu right_rotations=%zu\n", left_rotations, right_rotations);
  return 0;
}
```

**Predict before running:** Which single rotation fixes the insertion order 1, 2, 3?

Output:

```text
root=2 height=2 order: 1 2 3
left_rotations=1 right_rotations=1
```

Insert 3, then 1 to its left, then 2 to the right of 1. Root 3 has balance +2. Rotate left at 1, promoting 2, then right at 3. The result has root 2 with children 1 and 3 and height 2. The two counters distinguish the two rotations even when another insertion order produces the same final tree.

### Rotations change links while preserving key order

How does inserting 2 rebalance the keys 3, 1, 2?

Immediately after linking the third key, root 3 has left child 1, whose right child is 2. This left-right shape is unbalanced. A left rotation at 1 followed by a right rotation at 3 gives root 2 with left child 1 and right child 3. Inorder traversal remains 1, 2, 3; the resulting height is 2 after height metadata is refreshed.

Rotate left at node 1, then right at node 3. The links change; inorder order stays 1, 2, 3. The first tree is an intermediate insertion state.

### Repair the left-right imbalance

- Line 50. Detect balance +2 at root 3. Its left subtree rooted at 1 has height 2. (Local tree links = 3.left=1; 1.right=2, Cached heights = 3:3; 1:2; 2:1, Rotations (L,R) = 0,0)
- Line 34. Begin left rotation of subtree 1. The promoted node 2 has an empty former left subtree. (Local tree links = 1.right=NULL; 2.left=NULL, Cached heights = 3:3; 1:2; 2:1, Rotations (L,R) = 1,0)
- Line 35. Attach 1 as left child of 2. Refresh the demoted node and then 2. (Local tree links = 2.left=1; 1.right=NULL, Cached heights = 3:3; 1:2; 2:1, Rotations (L,R) = 1,0)
- Line 53. Return the new subtree root to node 3. The cached heights are now 1 for node 1 and 2 for node 2. (Local tree links = 3.left=2; 2.left=1, Cached heights = 3:3; 1:1; 2:2, Rotations (L,R) = 1,0)
- Line 25. Begin right rotation of root 3. The former right subtree of node 2 is empty. (Local tree links = 3.left=NULL; 2.left=1, Cached heights = 3:3; 1:1; 2:2, Rotations (L,R) = 1,1)
- Line 26. Attach node 3 as right child of 2. Both children are now leaves. (Local tree links = 2.left=1; 2.right=3, Cached heights = 3:3; 1:1; 2:2, Rotations (L,R) = 1,1)
- Line 72. After both refreshes, print the final structure. The new root is 2 and the inorder ordering is preserved. (Local tree links = 2.left=1; 2.right=3, Cached heights = 3:1; 1:1; 2:2, Rotations (L,R) = 1,1)

**Watch for:** Fixing pointers but leaving stale heights can cause later insertions to choose incorrect rotations.

**Check:** What must a rotation preserve?

1. Every node’s original parent
2. The inorder key sequence

<details><summary>Answer</summary>

The inorder key sequence. Reparenting is the mechanism; ordering is the preserved invariant.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/trees-heaps/4). Change the initializer order to 1, 2, 3, keeping each fresh node detached with height 1. Predict the final output and rotation counts, then run.

**Extend the example:** Compare all four three-key insertion orders requiring repair: 3, 2, 1; 1, 2, 3; 3, 1, 2; 1, 3, 2. Check the counts and final inorder sequence.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: binary search trees (included in the explanation above) — Identify the ordering invariant and how tree shape affects height.

**Optional further reading (internet required):**

- [NIST DADS: binary search trees](https://xlinux.nist.gov/dads/HTML/binarySearchTree.html)

Native source: `native/examples/trees-heaps-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=trees-heaps-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 19.5 Binary heaps and priority queues

A min-heap is a complete binary tree where each parent is no greater than either child. The root holds a minimum while sibling values can be in any order.

The live array length is n. For index i, children are 2i+1 and 2i+2 when below n, and for i>0 the parent is (i−1)/2. Push inserts at the last logical slot and moves larger parents down until the new key fits. Pop saves the root, decreases the live length and moves the smaller child upward until the saved last key fits. Each path uses logarithmic levels. The fixed capacity of sixteen keeps index arithmetic bounded. Push rejects full storage, and pop rejects empty storage without modifying the caller’s output.

### main.c

```c
#include <stdbool.h>
#include <stdio.h>

typedef struct {
  int data[16];
  size_t n;
} Heap;
bool heap_push(Heap *h, int x) {
  if (h->n == 16)
    return false;
  size_t i = h->n++;
  while (i && h->data[(i - 1) / 2] > x) {
    h->data[i] = h->data[(i - 1) / 2];
    i = (i - 1) / 2;
  }
  h->data[i] = x;
  return true;
}
bool heap_pop(Heap *h, int *out) {
  if (!h->n)
    return false;
  *out = h->data[0];
  int x = h->data[--h->n];
  if (!h->n)
    return true;
  size_t i = 0;
  while (i * 2 + 1 < h->n) {
    size_t child = i * 2 + 1;
    if (child + 1 < h->n && h->data[child + 1] < h->data[child])
      ++child;
    if (h->data[child] >= x)
      break;
    h->data[i] = h->data[child];
    i = child;
  }
  h->data[i] = x;
  return true;
}

int main(void) {
  Heap h = {0};
  if (!heap_push(&h, 7) || !heap_push(&h, 2) || !heap_push(&h, 5))
    return 1;
  int x;
  while (heap_pop(&h, &x))
    printf("%d%s", x, h.n ? " " : "");
  puts("");
  return 0;
}
```

**Predict before running:** What sequence will two equal minimum keys produce?

Output:

```text
2 5 7
```

Insert 7 to obtain [7]. Insert 2 and move 7 down to obtain [2, 7]. Insert 5 to obtain [2, 7, 5]. Pop returns 2, saves the last key 5, and places 5 above 7. Repeated removal prints 2, 5, 7.

### Follow the min-heap array

- Line 41. Begin empty. There are no live keys. (Live array = —, Count = 0, Returned keys = —)
- Line 16. Insert 7 into index 0. It is the root. (Live array = 7, Count = 1, Returned keys = —)
- Line 13. Move 7 down for the incoming key 2. The saved key 2 is separate until the gap is filled. (Live array = 7, 7 (temporary gap at 0), Count = 2, Returned keys = —)
- Line 16. Fill the root gap with 2. The parent is no larger than its child. (Live array = 2, 7, Count = 2, Returned keys = —)
- Line 16. Insert 5 into index 2. It is already at least the root key. (Live array = 2, 7, 5, Count = 3, Returned keys = —)
- Line 23. Remove minimum 2 and save the last key 5. The logical length decreases. (Live array = 2, 7 (temporary gap at 0), Count = 2, Returned keys = 2)
- Line 36. Place 5 in the root gap. Child 7 is no smaller than 5. (Live array = 5, 7, Count = 2, Returned keys = 2)
- Line 46. Print the returned minimum. The pop has completed and the remaining heap is valid. (Live array = 5, 7, Count = 2, Returned keys = 2)
- Line 47. Finish the removal sequence. The remaining pops return 5 and 7. (Live array = —, Count = 0, Returned keys = 2, 5, 7)

**Watch for:** Binary-searching a heap array assumes an ordering it does not provide.

**Check:** In a min-heap, which element is guaranteed to be minimal?

1. The root
2. Every leftmost array prefix

<details><summary>Answer</summary>

The root. Only the ancestor-to-descendant ordering invariant is required.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/trees-heaps/5). Change heap_push(&h, 5) to heap_push(&h, 2). Predict and run the complete removal order.

**Extend the example:** Test full and empty operations using the returned Boolean. After each successful operation check every child against its parent. Drain the heap and compare with a separately sorted copy of the original values.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: binary heaps (included in the explanation above) — Read the heap-order and complete-tree properties used by a priority queue.

**Optional further reading (internet required):**

- [NIST DADS: binary heaps](https://xlinux.nist.gov/dads/HTML/binaryheap.html)

Native source: `native/examples/trees-heaps-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=trees-heaps-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 19.6 A task scheduler

A priority queue selects the next pending task using a stated ordering. Here smaller numeric priority comes first; equal priorities use admission order.

Each Task stores priority, identity and an admission sequence. submit assigns the next sequence only when capacity and sequence bounds allow admission. earlier compares priority first, then the unique increasing sequence. The min-heap uses that comparison for both insertion and removal. A rejected submission leaves the pending set and sequence counter unchanged. This fixture models selection order among pending tasks; actual execution, interruption, concurrency and fairness need additional policies.

### main.c

```c
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>

typedef struct { int priority, id; size_t sequence; } Task;
typedef struct { Task data[16]; size_t n, next_sequence; } Scheduler;

bool earlier(Task a, Task b) {
  if (a.priority != b.priority) return a.priority < b.priority;
  return a.sequence < b.sequence;
}

bool submit(Scheduler *h, int priority, int id) {
  if (h->n == 16 || h->next_sequence == SIZE_MAX) return false;
  Task value = {priority, id, h->next_sequence++};
  size_t i = h->n++;
  while (i && earlier(value, h->data[(i - 1) / 2])) {
    h->data[i] = h->data[(i - 1) / 2];
    i = (i - 1) / 2;
  }
  h->data[i] = value;
  return true;
}

bool take(Scheduler *h, Task *out) {
  if (!h->n) return false;
  *out = h->data[0];
  Task value = h->data[--h->n];
  if (!h->n) return true;
  size_t i = 0;
  while (i * 2 + 1 < h->n) {
    size_t child = i * 2 + 1;
    if (child + 1 < h->n && earlier(h->data[child + 1], h->data[child])) ++child;
    if (!earlier(h->data[child], value)) break;
    h->data[i] = h->data[child];
    i = child;
  }
  h->data[i] = value;
  return true;
}

int main(void) {
  Scheduler h = {0};
  if (!submit(&h, 2, 101) || !submit(&h, 1, 102) || !submit(&h, 1, 103)) return 1;
  Task task;
  while (take(&h, &task))
    printf("priority=%d sequence=%zu id=%d\n", task.priority, task.sequence, task.id);
  return 0;
}
```

**Predict before running:** Where will a fourth priority-1 task be selected?

Output:

```text
priority=1 sequence=1 id=102
priority=1 sequence=2 id=103
priority=2 sequence=0 id=101
```

Task 101 receives priority 2 and sequence 0. Tasks 102 and 103 receive priority 1 and sequences 1 and 2. The heap selects 102 then 103, then 101. The equal-priority tasks retain admission order.

**Original tasks and their selection order**

| Task ID | Priority | Admission sequence | Selection position |
| --- | --- | --- | --- |
| 101 | 2 | 0 | 3 |
| 102 | 1 | 1 | 1 |
| 103 | 1 | 2 | 2 |

**Watch for:** A strict priority policy may delay low-priority work indefinitely if higher-priority work keeps arriving. The heap alone specifies no fairness guarantee.

**Check:** Does a heap alone guarantee scheduler fairness?

1. Yes
2. No

<details><summary>Answer</summary>

No. It implements the ordering rule, which may permit starvation.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/trees-heaps/6). Add if (!submit(&h, 1, 104)) return 1; before the take loop. Predict and run the resulting priority, sequence and identity rows.

**Extend the example:** Test admission when full and when next_sequence reaches SIZE_MAX, and verify rejection preserves the next sequence and pending tasks. Check an empty take leaves an initialized Task output unchanged.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: binary heaps (included in the explanation above) — Read the heap-order and complete-tree properties used by a priority queue.

**Optional further reading (internet required):**

- [NIST DADS: binary heaps](https://xlinux.nist.gov/dads/HTML/binaryheap.html)

Native source: `native/examples/trees-heaps-6.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=trees-heaps-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

First try the independent graded transfer task on unfamiliar data, then keep extending your original workshop. Output checks and your explicit practice mark remain separate.

### Choose the next active task

Edit `native/exercises/task-choice.c`, then run:

```sh
make exercise EXERCISE=task-choice
```

## Build it yourself

Verify AVL invariants and priority selection with a stable tie-break.

1. In the rotations and balanced-tree lesson, test all four insertion directions. Add a recursive checker that independently computes child heights, checks each key against ancestor bounds, verifies cached height and balance, and counts each reachable node. Repeat after each insertion.
2. Use this supplied scheduler editor for admission and selection. Admit a fourth equal-priority task, then compare the complete identity sequence. Fill the capacity and check rejected admission leaves n and next_sequence unchanged.
3. Check sequence saturation and empty take without overflowing a counter or reading an uninitialized output. Compare popped tasks with an independent ordered sequence, including multiple equal priorities.

### Check your work

- Every inserted distinct AVL node is reachable, strictly ordered and balanced, and its cached height equals the computed height. Equal rejected keys leave the original tree unchanged.
- Priority selection is ascending numeric priority, then ascending admission sequence. A full or saturated scheduler preserves pending tasks and the next sequence.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=trees-heaps-6
```

Chapter workspace command: `make chapter CHAPTER=trees-heaps`.

Generated from dist/part4.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/trees-heaps
