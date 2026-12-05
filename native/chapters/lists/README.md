# Chapter 16: Dynamic arrays and linked lists

Part 4: Build data structures in C. Teaching baseline: C17.

Compare a growable array with a chain of linked nodes. Learn how edits change a sequence, which saved access paths remain valid, and what each representation costs.

## Outcomes

- Grow a vector without losing its owner on failure.
- Reconnect and remove linked nodes while preserving the list’s relationships.
- Explain when saved references become invalid and compare logical access costs.

## 16.1 Capacity growth and amortized append

A vector is a growable array. Length counts elements in the sequence; capacity counts the allocated slots. Appending can fill an existing spare slot.

A valid Vector has length at most capacity and storage for capacity integers when capacity is positive. Start with Vector v = {0}. When length equals capacity, append checks the size_t doubling bound before computing the larger capacity, then checks the byte multiplication. It asks realloc for the new storage and saves the returned pointer in next. On failure all three fields and the existing values stay unchanged. On success replace data and capacity, write at the current length, then increment length. Across a sequence, doubling gives O(1) amortized modeled append work; a single growth may copy all existing elements. The caller releases the final allocation once.

### main.c

```c
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

typedef struct {
  int *data;
  size_t length, capacity;
} Vector;
bool append(Vector *v, int x) {
  if (v->length == v->capacity) {
    if (v->capacity > SIZE_MAX / 2) return false;
    size_t cap = v->capacity ? v->capacity * 2 : 2;
    if (cap > SIZE_MAX / sizeof *v->data) return false;
    int *next = realloc(v->data, cap * sizeof *next);
    if (!next)
      return false;
    v->data = next;
    v->capacity = cap;
  }
  v->data[v->length] = x;
  ++v->length;
  return true;
}

int main(void) {
  Vector v = {0};
  for (int i = 1; i <= 5; ++i)
    if (!append(&v, i)) {
      free(v.data);
      return 1;
    }
  printf("length=%zu capacity=%zu last=%d\n", v.length, v.capacity, v.data[4]);
  free(v.data);
  return 0;
}
```

**Predict before running:** Which append first grows capacity above four?

Output:

```text
length=5 capacity=8 last=5
```

The empty vector begins with length and capacity zero. Append 1 grows to capacity 2 and append 2 fills it. Append 3 grows to 4, and append 5 grows to 8. The final length is 5, and the element at index 4 is 5. The remaining slots are spare capacity.

### Follow length and capacity

- Line 27. Start with an empty vector. No allocation is required yet. (Length = 0, Capacity = 0, Live sequence = —)
- Line 19. Grow for the first append. Allocation has succeeded. (Length = 0, Capacity = 2, Live sequence = —)
- Line 22. Append value 1. One slot becomes part of the sequence. (Length = 1, Capacity = 2, Live sequence = 1)
- Line 22. Append value 2. The allocated slots are now full. (Length = 2, Capacity = 2, Live sequence = 1, 2)
- Line 19. Grow for value 3. The existing two values survive successful realloc. (Length = 2, Capacity = 4, Live sequence = 1, 2)
- Line 22. Append value 3. One of the new slots becomes live. (Length = 3, Capacity = 4, Live sequence = 1, 2, 3)
- Line 22. Append value 4. The newly allocated slots are now full. (Length = 4, Capacity = 4, Live sequence = 1, 2, 3, 4)
- Line 19. Grow for value 5. Capacity doubles to eight. (Length = 4, Capacity = 8, Live sequence = 1, 2, 3, 4)
- Line 22. Append value 5. Three slots remain spare. (Length = 5, Capacity = 8, Live sequence = 1, 2, 3, 4, 5)
- Line 33. Print the final state. The index 4 is within the live prefix. (Length = 5, Capacity = 8, Live sequence = 1, 2, 3, 4, 5)

**Watch for:** After successful realloc, old pointer values into the original allocation are invalid. Recompute element access from the current data pointer for an index that still exists.

**Check:** May code read unused capacity as initialized elements?

1. No
2. Yes

<details><summary>Answer</summary>

No. Capacity reserves storage; length defines which elements belong to the sequence.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/lists/1). Change i <= 5 to i <= 9 and replace v.data[4] with v.data[v.length - 1]. Predict the printed fields and run. The ninth append is the first needing capacity above 8.

**Extend the example:** Simulate a failed growth from capacity 2 by replacing int *next = realloc(v->data, cap * sizeof *next); with int *next = v->capacity == 2 ? NULL : realloc(v->data, cap * sizeof *next);. In main’s failure branch, print length, capacity and all live values before free(v.data). Change that branch to return 0 so the intentional simulation reports in Console. Verify that values 1 and 2 survive and length and capacity stay 2.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory
- Course notes: Big O (included in the explanation above) — Read an asymptotic bound as a growth claim, not an exact operation count.

**Optional further reading (internet required):**

- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)
- [NIST DADS: Big O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html)

Native source: `native/examples/lists-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=lists-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 16.2 Singly and doubly linked lists

A singly linked node points to its successor. A doubly linked node also points to its predecessor. Inserting a node must preserve both directions.

The starter uses three ordinary caller-owned Node objects with automatic storage duration. next is the successor, previous the predecessor, and NULL marks an absent neighbor. In link_after(a,b), a belongs to a consistent list and b is a distinct detached node. Set b’s next to a’s old successor and b’s previous to a. If the old successor exists, set its previous to b. Finally set a’s next to b. For every adjacent pair, x->next == y implies y->previous == x, and a non-null previous link implies the corresponding next link. The head has previous NULL and the tail has next NULL in this noncircular list. In a singly linked list, insertion after a known node requires only the two next assignments.

### main.c

```c
#include <stdio.h>

typedef struct Node {
  int value;
  struct Node *next, *previous;
} Node;
void link_after(Node *a, Node *b) {
  b->next = a->next;
  b->previous = a;
  if (a->next)
    a->next->previous = b;
  a->next = b;
}

int main(void) {
  Node a = {1, NULL, NULL}, b = {2, NULL, NULL}, middle = {9, NULL, NULL};
  link_after(&a, &b);
  link_after(&a, &middle);
  printf("forward=%d,%d,%d backward=%d\n", a.value, a.next->value,
         a.next->next->value, b.previous->value);
  return 0;
}
```

**Predict before running:** Which existing links will change when middle is placed between a and b?

Output:

```text
forward=1,9,2 backward=9
```

Link a to b, then insert middle after a. The forward sequence becomes 1, 9, 2; b.previous points to middle. The displayed backward value checks only one of the reverse links. Full invariant checking follows all reciprocal relationships.

### Reconnect the two directions

- Line 8. Set the detached middle’s successor to the original b. The original forward chain still skips middle. (a links (prev, next) = NULL, b, middle links = NULL, b, b links = a, NULL)
- Line 9. Set middle’s predecessor. The two links of middle now name its intended neighbors. (a links (prev, next) = NULL, b, middle links = a, b, b links = a, NULL)
- Line 11. Repair the original successor’s reverse link. The function parameter b names the new middle node. (a links (prev, next) = NULL, b, middle links = a, b, b links = middle, NULL)
- Line 12. Point a’s successor to middle. Both adjacent relationships now agree. (a links (prev, next) = NULL, middle, middle links = a, b, b links = middle, NULL)
- Line 19. Report the forward chain and one backward value. All three nodes are still alive. (a links (prev, next) = NULL, middle, middle links = a, b, b links = middle, NULL)

**Watch for:** A forward traversal alone can succeed with stale backward links. The borrowed objects belong to their caller and the linking operations never free them.

**Check:** When inserting a node immediately before b in a doubly linked list, which existing backward link must change?

1. Only the new node’s value
2. b.previous

<details><summary>Answer</summary>

b.previous. Before insertion b.previous points to a. Afterwards it must point back to middle, in agreement with the forward link.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/lists/2). Replace link_after(&a, &middle) with link_after(&b, &middle) and b.previous->value with middle.previous->value in printf. Predict the new forward and backward output, then run.

**Extend the example:** Before return 0;, add printf("reciprocal=%d\n", a.previous == NULL && a.next->previous == &a && a.next->next->previous == a.next && a.next->next->next == NULL);. Run this for the original and tail-insertion variants.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: linked lists (included in the explanation above) — Compare representation, traversal, and insertion costs.
- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory

**Optional further reading (internet required):**

- [NIST DADS: linked lists](https://xlinux.nist.gov/dads/HTML/linkedList.html)
- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)

Native source: `native/examples/lists-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=lists-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 16.3 Insertion, removal, and traversal

To remove a singly linked node, redirect the pointer slot that currently reaches it. A pointer-to-pointer handles the head pointer and an interior next member with the same code.

Start link at head, the address of the caller’s head pointer. If *link is non-null, it points to the current node. When the value does not match, advance link to &(*link)->next, the address of the live node’s next member. On a match, save *link as old, assign old->next to *link, then free old. The list owns the allocated nodes and authorizes removal to release them. Searching for the first match may take O(n) steps; redirecting a known incoming slot takes constant logical link operations.

### main.c

```c
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

typedef struct Node {
  int value;
  struct Node *next;
} Node;
bool remove_value(Node **head, int x) {
  for (Node **link = head; *link; link = &(*link)->next)
    if ((*link)->value == x) {
      Node *old = *link;
      *link = old->next;
      free(old);
      return true;
    }
  return false;
}

int main(void) {
  Node *head = NULL;
  for (int x = 3; x >= 1; --x) {
    Node *n = malloc(sizeof *n);
    if (!n) {
      while (head) {
        Node *next = head->next;
        free(head);
        head = next;
      }
      return 1;
    }
    *n = (Node){x, head};
    head = n;
  }
  bool removed = remove_value(&head, 2);
  printf("removed=%d\n", removed);
  for (Node *n = head; n; n = n->next)
    printf("%d%s", n->value, n->next ? " " : "");
  puts("");
  while (head) {
    Node *next = head->next;
    free(head);
    head = next;
  }
  return 0;
}
```

**Predict before running:** Which pointer slot will change when the first element is removed?

Output:

```text
removed=1
1 3
```

The successful allocations form head → 1 → 2 → 3 → NULL. After inspecting 1, link names the next member of node 1. On finding 2, old points to node 2. Redirect the incoming slot to node 3 before freeing node 2. The remaining traversal reports 1 3, and cleanup saves each successor before releasing its current node.

### Redirect a live incoming slot

- Line 10. Begin at the caller’s head pointer. The first node contains 1. (Incoming slot = head, Live sequence = 1 → 2 → 3, Removed node = —)
- Line 10. Advance to the next pointer field of node 1. Its successor holds the target value. (Incoming slot = node 1.next, Live sequence = 1 → 2 → 3, Removed node = —)
- Line 12. Save the node that will be released. It still owns a next member naming node 3. (Incoming slot = node 1.next, Live sequence = 1 → 2 → 3, Removed node = 2 (alive))
- Line 13. Redirect the incoming pointer to node 3. Node 2 is detached but still alive. (Incoming slot = node 1.next, Live sequence = 1 → 3, Removed node = 2 (detached))
- Line 14. Release the detached node. Its lifetime has ended. (Incoming slot = node 1.next, Live sequence = 1 → 3, Removed node = released)
- Line 36. Report a successful removal. The remaining sequence is printed by the next loop. (Incoming slot = —, Live sequence = 1 → 3, Removed node = released)
- Line 39. Finish the output row. The traversal followed live nodes only. (Incoming slot = —, Live sequence = 1 → 3, Removed node = released)

**Watch for:** This representation has only next links. A doubly linked removal must also repair previous links. Pass only owned heap nodes to this releasing helper.

**Check:** What is redirected before freeing the removed node?

1. The incoming link
2. The freed node’s value afterward

<details><summary>Answer</summary>

The incoming link. Read the successor and update the incoming slot while old is alive. After free, do not read old->next.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/lists/3). Replace remove_value(&head, 2) with remove_value(&head, 1). Predict removed=, the new head and traversal. Restore the original and repeat for 3 and an absent value.

**Extend the example:** Change the allocation loop to start at x=1 and remove 1. Verify removed=1 and an empty printed row. Change the loop to start at x=0 and confirm removal from an empty list returns zero.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: linked lists (included in the explanation above) — Compare representation, traversal, and insertion costs.
- [Read free(3)](../../manuals/free.3.txt) (included) — Check valid pointer arguments and access after deallocation.

**Optional further reading (internet required):**

- [NIST DADS: linked lists](https://xlinux.nist.gov/dads/HTML/linkedList.html)
- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)

**Use the documentation (optional):** Why is deleting the node after a known node different from locating a node by value in a singly linked list?

<details><summary>Compare your answer</summary>

Relinking after a known node can take constant pointer work. Finding that predecessor or value can require traversing the list, so the complete operation may be linear.

</details>

Native source: `native/examples/lists-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=lists-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 16.4 Ownership and iterator invalidation

A saved reference is an access path into a collection. Its validity depends on the operation contract: array growth and linked-node removal have different effects.

Appending to this vector preserves existing indexes. A successful growth through realloc invalidates pointers into the old allocation. Save a valid index and evaluate it with the current data pointer. Inserting or deleting before an index can change which logical value it denotes. Linked-node insertion elsewhere may preserve the identity of a live borrowed node; deleting it ends its lifetime. Borrowed access cannot outlive the relevant object.

### main.c

```c
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

typedef struct {
  int *data;
  size_t length, capacity;
} Vector;
bool append(Vector *v, int x) {
  if (v->length == v->capacity) {
    if (v->capacity > SIZE_MAX / 2) return false;
    size_t cap = v->capacity ? v->capacity * 2 : 2;
    if (cap > SIZE_MAX / sizeof *v->data) return false;
    int *next = realloc(v->data, cap * sizeof *next);
    if (!next)
      return false;
    v->data = next;
    v->capacity = cap;
  }
  v->data[v->length] = x;
  ++v->length;
  return true;
}

int main(void) {
  Vector v = {0};
  if (!append(&v, 10) || !append(&v, 20)) {
    free(v.data);
    return 1;
  }
  size_t selected = 1;
  if (!append(&v, 30)) {
    free(v.data);
    return 1;
  }
  printf("reacquired=%d\n", v.data[selected]);
  free(v.data);
  return 0;
}
```

**Predict before running:** What will selected=0 access after the third append?

Output:

```text
reacquired=20
```

Appending 10 and 20 fills capacity 2. selected=1 identifies 20. Appending 30 grows to 4. The expression v.data[selected] evaluates an index in the current allocation; no old pointer is stored or compared.

**Validity rules for the supplied vector and linked nodes**

| Edit | Saved access |
| --- | --- |
| Append within capacity | Existing live element pointers and indexes remain valid. |
| Successful growth | Old allocation pointers are invalid; recompute from a valid index. |
| Insertion, removal or reorder | An index may now refer to a different logical element. |
| Free or remove an owned node | Borrowed pointers to the ended object become invalid. |

**Watch for:** An index can also become stale after insertion or deletion changes logical positions.

**Check:** Why can a saved element index be reused after an append that preserves earlier positions but may relocate the vector?

1. Indices survive every possible edit
2. It does not contain an address into the old allocation

<details><summary>Answer</summary>

It does not contain an address into the old allocation. The guarantee is specific to append preserving earlier positions.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/lists/4). Change selected from 1 to 0. Predict reacquired= and run. Add printf calls of length and capacity before and after append(&v, 30). Explain why the index still refers to the first value.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: object lifetime (included in the explanation above) — Check when an object exists and when access through a pointer becomes invalid.
- Course notes: pointers (included in the explanation above) — Check pointer declarations, null pointers, and valid pointer operations.

**Optional further reading (internet required):**

- [C reference: object lifetime](https://en.cppreference.com/w/c/language/lifetime.html)
- [C reference: pointers](https://en.cppreference.com/w/c/language/pointer.html)

Native source: `native/examples/lists-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=lists-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 16.5 Locality, memory overhead, and operation costs

Two representations can have the same growth bound for a full traversal but different operation costs. Compare indexing with following successive links.

An array accesses a valid index i with a constant number of index operations. A singly linked list starting at its head follows i next links to reach index i. A full traversal of either visits n elements. Nodes also carry link fields and may have padding and allocator overhead. Contiguous layouts often improve cache locality, while separately allocated nodes may be scattered. This example uses contiguous Node array elements and counts logical link steps. It measures neither hardware cache events nor elapsed time.

### main.c

```c
#include <stdio.h>

typedef struct Node {
  int value;
  struct Node *next;
} Node;

int main(void) {
  Node nodes[] = {{4, NULL}, {5, NULL}, {6, NULL}};
  nodes[0].next = &nodes[1];
  nodes[1].next = &nodes[2];
  Node *n = nodes;
  size_t target = 2, steps = 0;
  while (steps < target) {
    n = n->next;
    ++steps;
  }
  printf("value=%d link_steps=%zu indexed=%d\n", n->value, steps,
         nodes[target].value);
  return 0;
}
```

**Predict before running:** How many successor links lead to the first element?

Output:

```text
value=6 link_steps=2 indexed=6
```

The three nodes are array elements linked in their array order. From the head, two successor operations reach value 6; nodes[target].value indexes the same array directly. The output confirms equal values and a link count of two.

**Watch for:** The sample’s contiguous node array must not be presented as evidence about scattered heap allocation performance.

**Check:** Which operation is O(1) for a vector but O(n) for a list?

1. Access by arbitrary index
2. Visiting every value

<details><summary>Answer</summary>

Access by arbitrary index. A list must follow links to find an index.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/lists/5). Change target to 1. Predict all fields and run. Repeat for target 0. Explain why moving one position closer changes the link count and why a complete traversal always visits all three values.

**Extend the example:** Add printf("node=%zu int=%zu\n", sizeof(Node), sizeof(int)); before return 0;. Compare sizes on the active target. The link field and any padding contribute to sizeof(Node); individual heap allocator overhead is outside that object size.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: linked lists (included in the explanation above) — Compare representation, traversal, and insertion costs.
- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory

**Optional further reading (internet required):**

- [NIST DADS: linked lists](https://xlinux.nist.gov/dads/HTML/linkedList.html)
- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)

Native source: `native/examples/lists-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=lists-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

First try the independent graded transfer task on unfamiliar data, then keep extending your original workshop. Output checks and your explicit practice mark remain separate.

### Detach one matching list node

Edit `native/exercises/list-extract.c`, then run:

```sh
make exercise EXERCISE=list-extract
```

## Build it yourself

Implement list operations and compare them with a dynamic array.

1. This editor shares your saved draft of Insertion, removal, and traversal (lesson 3). If you previously edited Locality, memory overhead, and operation costs (lesson 5), that draft remains available in lesson 5. Run head, middle, tail and missing-value removal by changing the target. Test the singleton and empty cases and a duplicate value, where only the first match is removed.
2. Use the local Node fixture and link_after from the doubly linked lesson as your second starter. Add a detach helper for local nodes: update the previous node’s next or the head pointer, update the successor’s previous or the tail pointer, then set both links of the detached node to NULL. This helper does not release caller-owned local objects.
3. Check forward and reverse traversals after each edit. Verify reciprocal links, empty head and tail, and endpoints. Compare a known-node splice with indexed lookup in the growable array.

### Check your work

- A missing value in the owned singly linked chain leaves the original sequence intact. Successful removal releases one node and preserves the order of the rest. The final owner frees the remaining nodes.
- In the doubly linked fixture each traversed next link agrees with the reverse link, and detaching the last node sets both head and tail to NULL. Detached local objects stay alive.
- State which saved access paths are invalidated by vector growth and node removal.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=lists-3
```

Chapter workspace command: `make chapter CHAPTER=lists`.

Generated from dist/part4.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/lists
