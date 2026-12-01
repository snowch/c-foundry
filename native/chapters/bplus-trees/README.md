# Chapter 27: B+ tree indexes

Part 6: Make the database faster and more reliable. Teaching baseline: C17.

Build a bounded in-memory B+ tree model: one root directory routes keys through at most eight leaf pointers into a fixed pool. Leaves hold at most four unique key/value pairs, copying values; multiple leaves require at least two entries each. Ordered leaf links support ranges. There is no disk I/O, recursive internal split or encoded page representation. The root remains a directory even with one leaf. A BTree contains pointers into its own pool: initialize it in its final location and never copy or move an initialized tree by struct assignment. In TinyDB checkpoint 5, use integer IDs for leaves and store locators into an owned packed snapshot.

## Outcomes

- Route point lookups through separator keys.
- Split full leaves and maintain ordered sibling links.
- Restore occupancy through borrowing or merging after deletion.

## 27.1 Why databases use page-oriented trees

Internal nodes route searches; ordered leaves store keys and values or record references. Larger fanout can reduce the number of levels traversed. The checkpoint directory stores minima and leaf IDs in memory.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

In a general balanced B+ tree, normal occupancy and branching bounds make height logarithmic in entry count. A storage page can hold many routing separators; comparisons still happen within nodes. Here child is a single root directory over up to eight in-memory leaves, each holding four entries. It never creates another internal level and rejects splits when the directory or pool is full. Insertion order may exhaust leaves before all 32 entry slots are occupied; these objects are not disk pages or measured page reads.

### main.c

```c
#include "btree.h"
#include <stdio.h>

int main(void) {
  BTree t; tree_init(&t);
  for (int key=1; key<=7; ++key)
    if (!tree_put(&t,key,key*10)) return 1;
  if (!tree_valid(&t)) return 1;
  printf("root_children=%zu leaf_capacity=%d splits=%zu\n",t.n,LEAF_MAX,t.n-1);
  print_leaves(&t);
  return 0;
}
```

### btree.h

```c
#ifndef BTREE_H
#define BTREE_H
#include <stdbool.h>
#include <stddef.h>
enum { LEAF_MAX = 4, LEAF_POOL = 8 };
typedef struct Leaf {
  int key[LEAF_MAX], value[LEAF_MAX];
  size_t n;
  bool used;
  struct Leaf *next;
} Leaf;
typedef struct {
  Leaf pages[LEAF_POOL];
  Leaf *child[LEAF_POOL];
  size_t n;
} BTree;

typedef struct { int key,value; } Pair;
typedef struct { Pair pairs[LEAF_POOL*LEAF_MAX]; size_t count; } TreeResult;
void tree_init(BTree *t);
size_t route(const BTree *t,int key);
bool tree_find(const BTree *t,int key,int *out);
bool tree_put(BTree *t,int key,int value);
bool tree_erase(BTree *t,int key);
TreeResult tree_range(const BTree *t,int lo,int hi);
bool tree_valid(const BTree *t);
void print_leaves(const BTree *t);
void print_keys(const BTree *t);
#endif
```

### insert.c

```c
#include "btree.h"

void tree_init(BTree *t) {
  *t = (BTree){.n = 1};
  t->pages[0].used = true;
  t->child[0] = &t->pages[0];
}
bool tree_put(BTree *t, int key, int value) {
  size_t at = route(t, key);
  Leaf *p = t->child[at];
  int old;
  if (tree_find(t, key, &old))
    return false;
  if (p->n < LEAF_MAX) {
    size_t i = p->n++;
    while (i && p->key[i - 1] > key) {
      p->key[i] = p->key[i - 1];
      p->value[i] = p->value[i - 1];
      --i;
    }
    p->key[i] = key;
    p->value[i] = value;
    return true;
  }
  if (t->n == LEAF_POOL)
    return false;
  Leaf *right = NULL;
  for (size_t i = 0; i < LEAF_POOL; ++i)
    if (!t->pages[i].used) {
      right = &t->pages[i];
      break;
    }
  if (!right)
    return false;
  int keys[5], values[5];
  size_t j = 0;
  bool added = false;
  for (size_t i = 0; i < 5; ++i) {
    if (!added && (j == p->n || key < p->key[j])) {
      keys[i] = key;
      values[i] = value;
      added = true;
    } else {
      keys[i] = p->key[j];
      values[i] = p->value[j++];
    }
  }
  *right = (Leaf){0};
  right->used = true;
  p->n = 2;
  right->n = 3;
  for (size_t i = 0; i < 2; ++i) {
    p->key[i] = keys[i];
    p->value[i] = values[i];
  }
  for (size_t i = 0; i < 3; ++i) {
    right->key[i] = keys[i + 2];
    right->value[i] = values[i + 2];
  }
  right->next = p->next;
  p->next = right;
  for (size_t i = t->n; i > at + 1; --i)
    t->child[i] = t->child[i - 1];
  t->child[at + 1] = right;
  ++t->n;
  return true;
}
```

### erase.c

```c
#include "btree.h"

bool tree_erase(BTree *t, int key) {
  size_t at = route(t, key);
  Leaf *p = t->child[at];
  size_t pos = 0;
  while (pos < p->n && p->key[pos] != key)
    ++pos;
  if (pos == p->n)
    return false;
  for (size_t i = pos + 1; i < p->n; ++i) {
    p->key[i - 1] = p->key[i];
    p->value[i - 1] = p->value[i];
  }
  --p->n;
  if (t->n == 1 || p->n >= 2)
    return true;
  Leaf *left = at ? t->child[at - 1] : NULL,
       *right = at + 1 < t->n ? t->child[at + 1] : NULL;
  if (left && left->n > 2) {
    for (size_t i = p->n; i > 0; --i) {
      p->key[i] = p->key[i - 1];
      p->value[i] = p->value[i - 1];
    }
    --left->n;
    p->key[0] = left->key[left->n];
    p->value[0] = left->value[left->n];
    ++p->n;
    return true;
  }
  if (right && right->n > 2) {
    p->key[p->n] = right->key[0];
    p->value[p->n++] = right->value[0];
    for (size_t i = 1; i < right->n; ++i) {
      right->key[i - 1] = right->key[i];
      right->value[i - 1] = right->value[i];
    }
    --right->n;
    return true;
  }
  size_t removed;
  if (left) {
    for (size_t i = 0; i < p->n; ++i) {
      left->key[left->n] = p->key[i];
      left->value[left->n++] = p->value[i];
    }
    left->next = p->next;
    p->used = false;
    removed = at;
  } else {
    for (size_t i = 0; i < right->n; ++i) {
      p->key[p->n] = right->key[i];
      p->value[p->n++] = right->value[i];
    }
    p->next = right->next;
    right->used = false;
    removed = at + 1;
  }
  for (size_t i = removed + 1; i < t->n; ++i)
    t->child[i - 1] = t->child[i];
  --t->n;
  t->child[t->n] = NULL;
  return true;
}
```

### lookup.c

```c
#include "btree.h"

size_t route(const BTree *t, int key) {
  size_t i = 0;
  while (i + 1 < t->n && t->child[i + 1]->key[0] <= key)
    ++i;
  return i;
}
bool tree_find(const BTree *t, int key, int *out) {
  const Leaf *p = t->child[route(t, key)];
  for (size_t i = 0; i < p->n; ++i)
    if (p->key[i] == key) {
      *out = p->value[i];
      return true;
    }
  return false;
}

TreeResult tree_range(const BTree *t,int lo,int hi) {
  TreeResult result={.count=0};
  if (lo>=hi) return result;
  const Leaf *p=t->child[route(t,lo)];
  for (;p;p=p->next)
    for (size_t i=0;i<p->n;++i) {
      if (p->key[i]>=hi) return result;
      if (p->key[i]>=lo)
        result.pairs[result.count++]=(Pair){p->key[i],p->value[i]};
    }
  return result;
}
```

### inspect.c

```c
#include "btree.h"
#include <stdio.h>

/* Validate an initialized object; never dereference a child before membership check. */
bool tree_valid(const BTree *t) {
  if (!t->n || t->n>LEAF_POOL) return false;
  bool seen[LEAF_POOL]={false};
  for (size_t i=0;i<t->n;++i) {
    size_t id=LEAF_POOL;
    for (size_t j=0;j<LEAF_POOL;++j)
      if (t->child[i]==&t->pages[j]) {id=j;break;}
    if (id==LEAF_POOL || seen[id]) return false;
    seen[id]=true;
    const Leaf *p=&t->pages[id];
    if (!p->used || p->n>LEAF_MAX || (t->n>1 && p->n<2)) return false;
    for (size_t j=1;j<p->n;++j)
      if (p->key[j-1]>=p->key[j]) return false;
    if (i && t->child[i-1]->key[t->child[i-1]->n-1]>=p->key[0]) return false;
    if (p->next!=(i+1<t->n?t->child[i+1]:NULL)) return false;
  }
  for (size_t i=0;i<LEAF_POOL;++i) if(t->pages[i].used!=seen[i]) return false;
  return true;
}
void print_leaves(const BTree *t) {
  for (size_t i=0;i<t->n;++i) {
    printf("leaf%zu:",i);
    for (size_t j=0;j<t->child[i]->n;++j) printf(" %d",t->child[i]->key[j]);
    puts("");
  }
}
void print_keys(const BTree *t) {
  bool first=true;
  for (size_t i=0;i<t->n;++i)
    for (size_t j=0;j<t->child[i]->n;++j) {
      printf("%s%d",first?"":" ",t->child[i]->key[j]);
      first=false;
    }
  puts("");
}
```

**Predict before running:** How many children and splits are present after the seven ascending inserts?

Output:

```text
root_children=3 leaf_capacity=4 splits=2
leaf0: 1 2
leaf1: 3 4
leaf2: 5 6 7
```

Keys 1–4 fill the first leaf; key 5 splits it into [1,2] and [3,4,5]. Key 6 fits in the right leaf. Key 7 splits that leaf into [3,4] and [5,6,7]. The root now has three children. For this insertion-only run there were two splits; leaf capacity stays four.

**Original directory order and linked leaves**

| Directory entry | Live keys | Next leaf |
| --- | --- | --- |
| 0 | 1, 2 | 1 |
| 1 | 3, 4 | 2 |
| 2 | 5, 6, 7 | none |

**Watch for:** This in-memory pointer model is not a serialized index; disk pages need stable page IDs and checked encoding.

**Check:** Why does a large fanout help storage lookup?

1. It reduces the number of page levels visited
2. It eliminates all comparisons

<details><summary>Answer</summary>

It reduces the number of page levels visited. Many routing choices fit within each fetched page.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/bplus-trees/1). Change key<=7 to key<=5. Predict root_children=2 leaf_capacity=4 splits=1 and the two leaves. Run and draw their ordered contents; the capacity is a fixed parameter.

**Extend the example:** Restore the starter; key<=18 fills all eight directory entries with this ascending sequence. The next split is rejected even though not all leaf entry arrays are full. Use the independent fixture to verify unchanged state on rejection rather than assuming capacity 32.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- Course notes: binary search trees (included in the explanation above) — Identify the ordering invariant and how tree shape affects height.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [NIST DADS: binary search trees](https://xlinux.nist.gov/dads/HTML/binarySearchTree.html)

Native source: `native/examples/bplus-trees-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=bplus-trees-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 27.2 Leaf pages and internal pages

A separator identifies the next child’s inclusive lower routing boundary. In checkpoint 5, the independent fixture tests equality at separators 30 and 45.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

route starts at directory index zero. While the next child exists and its first key is <= the search key, advance. The result is the rightmost eligible child; if the key is below every stored key, child 0 is the candidate. Separators are derived from minima of children after the first. With multiple leaves each is sorted/nonempty and ranges increase without overlap. The sole leaf may be empty; route never reads its first entry to find another child. inspect.c has an independent membership/occupancy/link validator; lookup.c has the routing code.

### main.c

```c
#include "btree.h"
#include <stdio.h>

int main(void) {
  BTree t; tree_init(&t);
  for (int key=1; key<=7; ++key)
    if (!tree_put(&t,key,key*10)) return 1;
  if (!tree_valid(&t)) return 1;
  for (size_t i=0;i<t.n;++i) {
    const Leaf *p=t.child[i];
    if (p->n) printf("leaf%zu min=%d count=%zu\n",i,p->key[0],p->n);
    else printf("leaf%zu empty\n",i);
  }
  printf("route5=%zu route4=%zu route0=%zu\n",route(&t,5),route(&t,4),route(&t,0));
  return 0;
}
```

### btree.h

```c
#ifndef BTREE_H
#define BTREE_H
#include <stdbool.h>
#include <stddef.h>
enum { LEAF_MAX = 4, LEAF_POOL = 8 };
typedef struct Leaf {
  int key[LEAF_MAX], value[LEAF_MAX];
  size_t n;
  bool used;
  struct Leaf *next;
} Leaf;
typedef struct {
  Leaf pages[LEAF_POOL];
  Leaf *child[LEAF_POOL];
  size_t n;
} BTree;

typedef struct { int key,value; } Pair;
typedef struct { Pair pairs[LEAF_POOL*LEAF_MAX]; size_t count; } TreeResult;
void tree_init(BTree *t);
size_t route(const BTree *t,int key);
bool tree_find(const BTree *t,int key,int *out);
bool tree_put(BTree *t,int key,int value);
bool tree_erase(BTree *t,int key);
TreeResult tree_range(const BTree *t,int lo,int hi);
bool tree_valid(const BTree *t);
void print_leaves(const BTree *t);
void print_keys(const BTree *t);
#endif
```

### insert.c

```c
#include "btree.h"

void tree_init(BTree *t) {
  *t = (BTree){.n = 1};
  t->pages[0].used = true;
  t->child[0] = &t->pages[0];
}
bool tree_put(BTree *t, int key, int value) {
  size_t at = route(t, key);
  Leaf *p = t->child[at];
  int old;
  if (tree_find(t, key, &old))
    return false;
  if (p->n < LEAF_MAX) {
    size_t i = p->n++;
    while (i && p->key[i - 1] > key) {
      p->key[i] = p->key[i - 1];
      p->value[i] = p->value[i - 1];
      --i;
    }
    p->key[i] = key;
    p->value[i] = value;
    return true;
  }
  if (t->n == LEAF_POOL)
    return false;
  Leaf *right = NULL;
  for (size_t i = 0; i < LEAF_POOL; ++i)
    if (!t->pages[i].used) {
      right = &t->pages[i];
      break;
    }
  if (!right)
    return false;
  int keys[5], values[5];
  size_t j = 0;
  bool added = false;
  for (size_t i = 0; i < 5; ++i) {
    if (!added && (j == p->n || key < p->key[j])) {
      keys[i] = key;
      values[i] = value;
      added = true;
    } else {
      keys[i] = p->key[j];
      values[i] = p->value[j++];
    }
  }
  *right = (Leaf){0};
  right->used = true;
  p->n = 2;
  right->n = 3;
  for (size_t i = 0; i < 2; ++i) {
    p->key[i] = keys[i];
    p->value[i] = values[i];
  }
  for (size_t i = 0; i < 3; ++i) {
    right->key[i] = keys[i + 2];
    right->value[i] = values[i + 2];
  }
  right->next = p->next;
  p->next = right;
  for (size_t i = t->n; i > at + 1; --i)
    t->child[i] = t->child[i - 1];
  t->child[at + 1] = right;
  ++t->n;
  return true;
}
```

### erase.c

```c
#include "btree.h"

bool tree_erase(BTree *t, int key) {
  size_t at = route(t, key);
  Leaf *p = t->child[at];
  size_t pos = 0;
  while (pos < p->n && p->key[pos] != key)
    ++pos;
  if (pos == p->n)
    return false;
  for (size_t i = pos + 1; i < p->n; ++i) {
    p->key[i - 1] = p->key[i];
    p->value[i - 1] = p->value[i];
  }
  --p->n;
  if (t->n == 1 || p->n >= 2)
    return true;
  Leaf *left = at ? t->child[at - 1] : NULL,
       *right = at + 1 < t->n ? t->child[at + 1] : NULL;
  if (left && left->n > 2) {
    for (size_t i = p->n; i > 0; --i) {
      p->key[i] = p->key[i - 1];
      p->value[i] = p->value[i - 1];
    }
    --left->n;
    p->key[0] = left->key[left->n];
    p->value[0] = left->value[left->n];
    ++p->n;
    return true;
  }
  if (right && right->n > 2) {
    p->key[p->n] = right->key[0];
    p->value[p->n++] = right->value[0];
    for (size_t i = 1; i < right->n; ++i) {
      right->key[i - 1] = right->key[i];
      right->value[i - 1] = right->value[i];
    }
    --right->n;
    return true;
  }
  size_t removed;
  if (left) {
    for (size_t i = 0; i < p->n; ++i) {
      left->key[left->n] = p->key[i];
      left->value[left->n++] = p->value[i];
    }
    left->next = p->next;
    p->used = false;
    removed = at;
  } else {
    for (size_t i = 0; i < right->n; ++i) {
      p->key[p->n] = right->key[i];
      p->value[p->n++] = right->value[i];
    }
    p->next = right->next;
    right->used = false;
    removed = at + 1;
  }
  for (size_t i = removed + 1; i < t->n; ++i)
    t->child[i - 1] = t->child[i];
  --t->n;
  t->child[t->n] = NULL;
  return true;
}
```

### lookup.c

```c
#include "btree.h"

size_t route(const BTree *t, int key) {
  size_t i = 0;
  while (i + 1 < t->n && t->child[i + 1]->key[0] <= key)
    ++i;
  return i;
}
bool tree_find(const BTree *t, int key, int *out) {
  const Leaf *p = t->child[route(t, key)];
  for (size_t i = 0; i < p->n; ++i)
    if (p->key[i] == key) {
      *out = p->value[i];
      return true;
    }
  return false;
}

TreeResult tree_range(const BTree *t,int lo,int hi) {
  TreeResult result={.count=0};
  if (lo>=hi) return result;
  const Leaf *p=t->child[route(t,lo)];
  for (;p;p=p->next)
    for (size_t i=0;i<p->n;++i) {
      if (p->key[i]>=hi) return result;
      if (p->key[i]>=lo)
        result.pairs[result.count++]=(Pair){p->key[i],p->value[i]};
    }
  return result;
}
```

### inspect.c

```c
#include "btree.h"
#include <stdio.h>

/* Validate an initialized object; never dereference a child before membership check. */
bool tree_valid(const BTree *t) {
  if (!t->n || t->n>LEAF_POOL) return false;
  bool seen[LEAF_POOL]={false};
  for (size_t i=0;i<t->n;++i) {
    size_t id=LEAF_POOL;
    for (size_t j=0;j<LEAF_POOL;++j)
      if (t->child[i]==&t->pages[j]) {id=j;break;}
    if (id==LEAF_POOL || seen[id]) return false;
    seen[id]=true;
    const Leaf *p=&t->pages[id];
    if (!p->used || p->n>LEAF_MAX || (t->n>1 && p->n<2)) return false;
    for (size_t j=1;j<p->n;++j)
      if (p->key[j-1]>=p->key[j]) return false;
    if (i && t->child[i-1]->key[t->child[i-1]->n-1]>=p->key[0]) return false;
    if (p->next!=(i+1<t->n?t->child[i+1]:NULL)) return false;
  }
  for (size_t i=0;i<LEAF_POOL;++i) if(t->pages[i].used!=seen[i]) return false;
  return true;
}
void print_leaves(const BTree *t) {
  for (size_t i=0;i<t->n;++i) {
    printf("leaf%zu:",i);
    for (size_t j=0;j<t->child[i]->n;++j) printf(" %d",t->child[i]->key[j]);
    puts("");
  }
}
void print_keys(const BTree *t) {
  bool first=true;
  for (size_t i=0;i<t->n;++i)
    for (size_t j=0;j<t->child[i]->n;++j) {
      printf("%s%d",first?"":" ",t->child[i]->key[j]);
      first=false;
    }
  puts("");
}
```

**Predict before running:** At key 5, which comparisons advance the route and which child wins?

Output:

```text
leaf0 min=1 count=2
leaf1 min=3 count=2
leaf2 min=5 count=3
route5=2 route4=1 route0=0
```

Children contain [1,2], [3,4], [5,6,7]. Minima are 1,3,5; only 3 and 5 divide the directory ranges. Equality at 5 moves to child 2; 4 stops at child 1; 0 falls back to child 0 but is absent.

### A boundary key belongs to the right-hand leaf

Which leaf does the routing rule choose for key 5?

After inserting keys 1 through 7, the root points to leaves containing 1,2; 3,4; and 5,6,7. The child minima are 1, 3, and 5. The loop advances while the next child minimum is at most the search key. Key 5 therefore passes the boundary 3 and then the boundary 5, selecting child 2, whose leaf contains 5,6,7.

The starter derives boundaries from leaf minima rather than storing a separate separator array. It is a bounded in-memory model with at most eight leaves.

**Watch for:** Mixing left-inclusive and right-inclusive separator rules can lose keys exactly at boundaries.

**Check:** When each separator is the next child’s minimum, where must a search for that exact key go?

1. Always to the preceding child
2. To that next child

<details><summary>Answer</summary>

To that next child. This model uses the child’s minimum as an inclusive lower boundary.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/bplus-trees/2). Change key<=7 to key<=6. Predict both minima/counts and route fields. The second leaf is full [3,4,5,6]; no third child is allocated. route5 and route4 are both 1, route0 stays 0.

**Extend the example:** Restore; change route5= and route(&t,5) to route3= and route(&t,3). It routes to child 1. Then change the loop to key<=0 in a separate run; leaf0 is explicitly empty and every key routes to candidate child 0 without a meaningful minimum.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- Course notes: binary search trees (included in the explanation above) — Identify the ordering invariant and how tree shape affects height.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [NIST DADS: binary search trees](https://xlinux.nist.gov/dads/HTML/binarySearchTree.html)

**Use the documentation (optional):** Does SQLite’s documented B-tree page layout define the exact layout of the course’s B+ tree?

<details><summary>Compare your answer</summary>

No. Use it to compare interior/leaf pages, keys, and page references. The course defines an in-memory B+ model with its own occupancy and routing rules. A serialized version would need a separate specified page format.

</details>

Native source: `native/examples/bplus-trees-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=bplus-trees-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 27.3 Searching and ordered traversal

A point lookup routes to one candidate leaf and scans its live entries. Range traversal is separate. A checkpoint entry stores a page/slot locator; the pager verifies and copies the actual row.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

route checks at most eight ordered children in this fixed model; tree_find scans up to four live entries. A match copies the int value through a valid writable output pointer and returns true. A miss returns false without writing. The tree must be initialized and valid. A general B+ tree may traverse multiple internal levels and use searches within large nodes; this bounded model does not measure logarithmic height or actual page reads.

### main.c

```c
#include "btree.h"
#include <stdio.h>

int main(void) {
  BTree t; tree_init(&t);
  for (int key=1; key<=7; ++key)
    if (!tree_put(&t,key,key*10)) return 1;
  if (!tree_valid(&t)) return 1;
  int value=-1;
  bool found=tree_find(&t,6,&value);
  int before=value;
  bool missing=!tree_find(&t,99,&value);
  printf("found=%d value=%d missing=%d retained=%d\n",found,before,missing,value==before);
  return 0;
}
```

### btree.h

```c
#ifndef BTREE_H
#define BTREE_H
#include <stdbool.h>
#include <stddef.h>
enum { LEAF_MAX = 4, LEAF_POOL = 8 };
typedef struct Leaf {
  int key[LEAF_MAX], value[LEAF_MAX];
  size_t n;
  bool used;
  struct Leaf *next;
} Leaf;
typedef struct {
  Leaf pages[LEAF_POOL];
  Leaf *child[LEAF_POOL];
  size_t n;
} BTree;

typedef struct { int key,value; } Pair;
typedef struct { Pair pairs[LEAF_POOL*LEAF_MAX]; size_t count; } TreeResult;
void tree_init(BTree *t);
size_t route(const BTree *t,int key);
bool tree_find(const BTree *t,int key,int *out);
bool tree_put(BTree *t,int key,int value);
bool tree_erase(BTree *t,int key);
TreeResult tree_range(const BTree *t,int lo,int hi);
bool tree_valid(const BTree *t);
void print_leaves(const BTree *t);
void print_keys(const BTree *t);
#endif
```

### insert.c

```c
#include "btree.h"

void tree_init(BTree *t) {
  *t = (BTree){.n = 1};
  t->pages[0].used = true;
  t->child[0] = &t->pages[0];
}
bool tree_put(BTree *t, int key, int value) {
  size_t at = route(t, key);
  Leaf *p = t->child[at];
  int old;
  if (tree_find(t, key, &old))
    return false;
  if (p->n < LEAF_MAX) {
    size_t i = p->n++;
    while (i && p->key[i - 1] > key) {
      p->key[i] = p->key[i - 1];
      p->value[i] = p->value[i - 1];
      --i;
    }
    p->key[i] = key;
    p->value[i] = value;
    return true;
  }
  if (t->n == LEAF_POOL)
    return false;
  Leaf *right = NULL;
  for (size_t i = 0; i < LEAF_POOL; ++i)
    if (!t->pages[i].used) {
      right = &t->pages[i];
      break;
    }
  if (!right)
    return false;
  int keys[5], values[5];
  size_t j = 0;
  bool added = false;
  for (size_t i = 0; i < 5; ++i) {
    if (!added && (j == p->n || key < p->key[j])) {
      keys[i] = key;
      values[i] = value;
      added = true;
    } else {
      keys[i] = p->key[j];
      values[i] = p->value[j++];
    }
  }
  *right = (Leaf){0};
  right->used = true;
  p->n = 2;
  right->n = 3;
  for (size_t i = 0; i < 2; ++i) {
    p->key[i] = keys[i];
    p->value[i] = values[i];
  }
  for (size_t i = 0; i < 3; ++i) {
    right->key[i] = keys[i + 2];
    right->value[i] = values[i + 2];
  }
  right->next = p->next;
  p->next = right;
  for (size_t i = t->n; i > at + 1; --i)
    t->child[i] = t->child[i - 1];
  t->child[at + 1] = right;
  ++t->n;
  return true;
}
```

### erase.c

```c
#include "btree.h"

bool tree_erase(BTree *t, int key) {
  size_t at = route(t, key);
  Leaf *p = t->child[at];
  size_t pos = 0;
  while (pos < p->n && p->key[pos] != key)
    ++pos;
  if (pos == p->n)
    return false;
  for (size_t i = pos + 1; i < p->n; ++i) {
    p->key[i - 1] = p->key[i];
    p->value[i - 1] = p->value[i];
  }
  --p->n;
  if (t->n == 1 || p->n >= 2)
    return true;
  Leaf *left = at ? t->child[at - 1] : NULL,
       *right = at + 1 < t->n ? t->child[at + 1] : NULL;
  if (left && left->n > 2) {
    for (size_t i = p->n; i > 0; --i) {
      p->key[i] = p->key[i - 1];
      p->value[i] = p->value[i - 1];
    }
    --left->n;
    p->key[0] = left->key[left->n];
    p->value[0] = left->value[left->n];
    ++p->n;
    return true;
  }
  if (right && right->n > 2) {
    p->key[p->n] = right->key[0];
    p->value[p->n++] = right->value[0];
    for (size_t i = 1; i < right->n; ++i) {
      right->key[i - 1] = right->key[i];
      right->value[i - 1] = right->value[i];
    }
    --right->n;
    return true;
  }
  size_t removed;
  if (left) {
    for (size_t i = 0; i < p->n; ++i) {
      left->key[left->n] = p->key[i];
      left->value[left->n++] = p->value[i];
    }
    left->next = p->next;
    p->used = false;
    removed = at;
  } else {
    for (size_t i = 0; i < right->n; ++i) {
      p->key[p->n] = right->key[i];
      p->value[p->n++] = right->value[i];
    }
    p->next = right->next;
    right->used = false;
    removed = at + 1;
  }
  for (size_t i = removed + 1; i < t->n; ++i)
    t->child[i - 1] = t->child[i];
  --t->n;
  t->child[t->n] = NULL;
  return true;
}
```

### lookup.c

```c
#include "btree.h"

size_t route(const BTree *t, int key) {
  size_t i = 0;
  while (i + 1 < t->n && t->child[i + 1]->key[0] <= key)
    ++i;
  return i;
}
bool tree_find(const BTree *t, int key, int *out) {
  const Leaf *p = t->child[route(t, key)];
  for (size_t i = 0; i < p->n; ++i)
    if (p->key[i] == key) {
      *out = p->value[i];
      return true;
    }
  return false;
}

TreeResult tree_range(const BTree *t,int lo,int hi) {
  TreeResult result={.count=0};
  if (lo>=hi) return result;
  const Leaf *p=t->child[route(t,lo)];
  for (;p;p=p->next)
    for (size_t i=0;i<p->n;++i) {
      if (p->key[i]>=hi) return result;
      if (p->key[i]>=lo)
        result.pairs[result.count++]=(Pair){p->key[i],p->value[i]};
    }
  return result;
}
```

### inspect.c

```c
#include "btree.h"
#include <stdio.h>

/* Validate an initialized object; never dereference a child before membership check. */
bool tree_valid(const BTree *t) {
  if (!t->n || t->n>LEAF_POOL) return false;
  bool seen[LEAF_POOL]={false};
  for (size_t i=0;i<t->n;++i) {
    size_t id=LEAF_POOL;
    for (size_t j=0;j<LEAF_POOL;++j)
      if (t->child[i]==&t->pages[j]) {id=j;break;}
    if (id==LEAF_POOL || seen[id]) return false;
    seen[id]=true;
    const Leaf *p=&t->pages[id];
    if (!p->used || p->n>LEAF_MAX || (t->n>1 && p->n<2)) return false;
    for (size_t j=1;j<p->n;++j)
      if (p->key[j-1]>=p->key[j]) return false;
    if (i && t->child[i-1]->key[t->child[i-1]->n-1]>=p->key[0]) return false;
    if (p->next!=(i+1<t->n?t->child[i+1]:NULL)) return false;
  }
  for (size_t i=0;i<LEAF_POOL;++i) if(t->pages[i].used!=seen[i]) return false;
  return true;
}
void print_leaves(const BTree *t) {
  for (size_t i=0;i<t->n;++i) {
    printf("leaf%zu:",i);
    for (size_t j=0;j<t->child[i]->n;++j) printf(" %d",t->child[i]->key[j]);
    puts("");
  }
}
void print_keys(const BTree *t) {
  bool first=true;
  for (size_t i=0;i<t->n;++i)
    for (size_t j=0;j<t->child[i]->n;++j) {
      printf("%s%d",first?"":" ",t->child[i]->key[j]);
      first=false;
    }
  puts("");
}
```

**Predict before running:** Which output value must remain unchanged after the missing second query?

Output:

```text
found=1 value=60 missing=1 retained=1
```

Key 6 routes to leaf 2, which stores value 60. The separate lookup of 99 routes to the last leaf and fails; the saved value remains 60. The two operations and output are separate statements, making preservation explicit.

**Watch for:** A pointer to a leaf entry may be invalidated by a split, merge, or compaction; copied results simplify the caller’s lifetime contract.

**Check:** If tree_find returns false, may the caller treat its output value as a found result?

1. No
2. Yes

<details><summary>Answer</summary>

No. A false return reports no match. Check that Boolean before interpreting the output value; a value left from an earlier successful lookup is not a new match.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/bplus-trees/3). Change tree_find(&t,6,&value) to tree_find(&t,3,&value). Predict found=1 value=30 missing=1 retained=1. Equality at separator 3 routes to the second leaf.

**Extend the example:** Restore; test first query keys 0, 1, 7 and 99 in separate runs. Value starts at -1 and stays there on a miss. Change key<=7 to key<=0 in a separate run and check the empty sole leaf. The independent fixture compares every key/value after mutations.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- Course notes: binary search trees (included in the explanation above) — Identify the ordering invariant and how tree shape affects height.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [NIST DADS: binary search trees](https://xlinux.nist.gov/dads/HTML/binarySearchTree.html)

Native source: `native/examples/bplus-trees-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=bplus-trees-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 27.4 Inserting keys and splitting pages

A fifth distinct pair overflows a four-entry leaf. Split sorted temporary entries into two leaves and repair both directory and links. Checkpoint 5 uses the same two-and-three split while constructing its snapshot.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

tree_put first rejects duplicate keys. If the target leaf has room, insert in order. Otherwise check directory capacity and an unused pool leaf before changing entries. Merge old four and new pair into temporary arrays of five; first two stay left, last three go right. Link right to the old successor, left to right, and shift later directory entries before inserting right. The new right minimum is the inclusive separator. Both leaves meet occupancy; capacity/duplicate rejection preserves the valid tree. Inspect insert.c for the split implementation.

### main.c

```c
#include "btree.h"
#include <stdio.h>

int main(void) {
  BTree t; tree_init(&t);
  for (int key=1; key<=5; ++key)
    if (!tree_put(&t,key,key*10)) return 1;
  if (!tree_valid(&t)) return 1;
  if (t.n<2) { puts("no split"); return 0; }
  printf("leaves=%zu left=%zu right=%zu boundary=%d\n",
         t.n,t.child[0]->n,t.child[1]->n,t.child[1]->key[0]);
  print_leaves(&t);
  return 0;
}
```

### btree.h

```c
#ifndef BTREE_H
#define BTREE_H
#include <stdbool.h>
#include <stddef.h>
enum { LEAF_MAX = 4, LEAF_POOL = 8 };
typedef struct Leaf {
  int key[LEAF_MAX], value[LEAF_MAX];
  size_t n;
  bool used;
  struct Leaf *next;
} Leaf;
typedef struct {
  Leaf pages[LEAF_POOL];
  Leaf *child[LEAF_POOL];
  size_t n;
} BTree;

typedef struct { int key,value; } Pair;
typedef struct { Pair pairs[LEAF_POOL*LEAF_MAX]; size_t count; } TreeResult;
void tree_init(BTree *t);
size_t route(const BTree *t,int key);
bool tree_find(const BTree *t,int key,int *out);
bool tree_put(BTree *t,int key,int value);
bool tree_erase(BTree *t,int key);
TreeResult tree_range(const BTree *t,int lo,int hi);
bool tree_valid(const BTree *t);
void print_leaves(const BTree *t);
void print_keys(const BTree *t);
#endif
```

### insert.c

```c
#include "btree.h"

void tree_init(BTree *t) {
  *t = (BTree){.n = 1};
  t->pages[0].used = true;
  t->child[0] = &t->pages[0];
}
bool tree_put(BTree *t, int key, int value) {
  size_t at = route(t, key);
  Leaf *p = t->child[at];
  int old;
  if (tree_find(t, key, &old))
    return false;
  if (p->n < LEAF_MAX) {
    size_t i = p->n++;
    while (i && p->key[i - 1] > key) {
      p->key[i] = p->key[i - 1];
      p->value[i] = p->value[i - 1];
      --i;
    }
    p->key[i] = key;
    p->value[i] = value;
    return true;
  }
  if (t->n == LEAF_POOL)
    return false;
  Leaf *right = NULL;
  for (size_t i = 0; i < LEAF_POOL; ++i)
    if (!t->pages[i].used) {
      right = &t->pages[i];
      break;
    }
  if (!right)
    return false;
  int keys[5], values[5];
  size_t j = 0;
  bool added = false;
  for (size_t i = 0; i < 5; ++i) {
    if (!added && (j == p->n || key < p->key[j])) {
      keys[i] = key;
      values[i] = value;
      added = true;
    } else {
      keys[i] = p->key[j];
      values[i] = p->value[j++];
    }
  }
  *right = (Leaf){0};
  right->used = true;
  p->n = 2;
  right->n = 3;
  for (size_t i = 0; i < 2; ++i) {
    p->key[i] = keys[i];
    p->value[i] = values[i];
  }
  for (size_t i = 0; i < 3; ++i) {
    right->key[i] = keys[i + 2];
    right->value[i] = values[i + 2];
  }
  right->next = p->next;
  p->next = right;
  for (size_t i = t->n; i > at + 1; --i)
    t->child[i] = t->child[i - 1];
  t->child[at + 1] = right;
  ++t->n;
  return true;
}
```

### erase.c

```c
#include "btree.h"

bool tree_erase(BTree *t, int key) {
  size_t at = route(t, key);
  Leaf *p = t->child[at];
  size_t pos = 0;
  while (pos < p->n && p->key[pos] != key)
    ++pos;
  if (pos == p->n)
    return false;
  for (size_t i = pos + 1; i < p->n; ++i) {
    p->key[i - 1] = p->key[i];
    p->value[i - 1] = p->value[i];
  }
  --p->n;
  if (t->n == 1 || p->n >= 2)
    return true;
  Leaf *left = at ? t->child[at - 1] : NULL,
       *right = at + 1 < t->n ? t->child[at + 1] : NULL;
  if (left && left->n > 2) {
    for (size_t i = p->n; i > 0; --i) {
      p->key[i] = p->key[i - 1];
      p->value[i] = p->value[i - 1];
    }
    --left->n;
    p->key[0] = left->key[left->n];
    p->value[0] = left->value[left->n];
    ++p->n;
    return true;
  }
  if (right && right->n > 2) {
    p->key[p->n] = right->key[0];
    p->value[p->n++] = right->value[0];
    for (size_t i = 1; i < right->n; ++i) {
      right->key[i - 1] = right->key[i];
      right->value[i - 1] = right->value[i];
    }
    --right->n;
    return true;
  }
  size_t removed;
  if (left) {
    for (size_t i = 0; i < p->n; ++i) {
      left->key[left->n] = p->key[i];
      left->value[left->n++] = p->value[i];
    }
    left->next = p->next;
    p->used = false;
    removed = at;
  } else {
    for (size_t i = 0; i < right->n; ++i) {
      p->key[p->n] = right->key[i];
      p->value[p->n++] = right->value[i];
    }
    p->next = right->next;
    right->used = false;
    removed = at + 1;
  }
  for (size_t i = removed + 1; i < t->n; ++i)
    t->child[i - 1] = t->child[i];
  --t->n;
  t->child[t->n] = NULL;
  return true;
}
```

### lookup.c

```c
#include "btree.h"

size_t route(const BTree *t, int key) {
  size_t i = 0;
  while (i + 1 < t->n && t->child[i + 1]->key[0] <= key)
    ++i;
  return i;
}
bool tree_find(const BTree *t, int key, int *out) {
  const Leaf *p = t->child[route(t, key)];
  for (size_t i = 0; i < p->n; ++i)
    if (p->key[i] == key) {
      *out = p->value[i];
      return true;
    }
  return false;
}

TreeResult tree_range(const BTree *t,int lo,int hi) {
  TreeResult result={.count=0};
  if (lo>=hi) return result;
  const Leaf *p=t->child[route(t,lo)];
  for (;p;p=p->next)
    for (size_t i=0;i<p->n;++i) {
      if (p->key[i]>=hi) return result;
      if (p->key[i]>=lo)
        result.pairs[result.count++]=(Pair){p->key[i],p->value[i]};
    }
  return result;
}
```

### inspect.c

```c
#include "btree.h"
#include <stdio.h>

/* Validate an initialized object; never dereference a child before membership check. */
bool tree_valid(const BTree *t) {
  if (!t->n || t->n>LEAF_POOL) return false;
  bool seen[LEAF_POOL]={false};
  for (size_t i=0;i<t->n;++i) {
    size_t id=LEAF_POOL;
    for (size_t j=0;j<LEAF_POOL;++j)
      if (t->child[i]==&t->pages[j]) {id=j;break;}
    if (id==LEAF_POOL || seen[id]) return false;
    seen[id]=true;
    const Leaf *p=&t->pages[id];
    if (!p->used || p->n>LEAF_MAX || (t->n>1 && p->n<2)) return false;
    for (size_t j=1;j<p->n;++j)
      if (p->key[j-1]>=p->key[j]) return false;
    if (i && t->child[i-1]->key[t->child[i-1]->n-1]>=p->key[0]) return false;
    if (p->next!=(i+1<t->n?t->child[i+1]:NULL)) return false;
  }
  for (size_t i=0;i<LEAF_POOL;++i) if(t->pages[i].used!=seen[i]) return false;
  return true;
}
void print_leaves(const BTree *t) {
  for (size_t i=0;i<t->n;++i) {
    printf("leaf%zu:",i);
    for (size_t j=0;j<t->child[i]->n;++j) printf(" %d",t->child[i]->key[j]);
    puts("");
  }
}
void print_keys(const BTree *t) {
  bool first=true;
  for (size_t i=0;i<t->n;++i)
    for (size_t j=0;j<t->child[i]->n;++j) {
      printf("%s%d",first?"":" ",t->child[i]->key[j]);
      first=false;
    }
  puts("");
}
```

**Predict before running:** After the fifth insert, which two keys stay in the original leaf?

Output:

```text
leaves=2 left=2 right=3 boundary=3
leaf0: 1 2
leaf1: 3 4 5
```

The full original leaf [1,2,3,4] plus key 5 creates sorted temporary [1,2,3,4,5]. Left becomes [1,2], right [3,4,5] and boundary 3; left.next names right. Directory order follows leaf links.

### A leaf split creates two searchable key ranges

Five entries become two in the left leaf and three in the right leaf.

The full original leaf [1,2,3,4] combines with new key 5 in sorted temporary arrays [1,2,3,4,5]. Split into left [1,2] and right [3,4,5], and derive the new inclusive separator 3 from the right minimum. Repair next links and root directory pointers.

Exact original fifth insertion. The model is bounded to one root directory level.

**Watch for:** A real multi-level implementation must propagate an internal-page overflow upward, including root growth.

**Check:** Before splitting a leaf in the bounded two-level tree, which resources must be available?

1. Only whether the new key is positive
2. Root-child capacity and a free leaf page

<details><summary>Answer</summary>

Root-child capacity and a free leaf page. A split needs both a new leaf and a new routing entry.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/bplus-trees/4). Change key<=5 to key<=6. Predict leaves=2 left=2 right=4 boundary=3 and both key sequences; the extra key fits the right leaf.

**Extend the example:** Restore. Replace the for loop with int keys[]={1,3,4,5,2}; then for (size_t i=0;i<5;++i) if (!tree_put(&t,keys[i],keys[i]*10)) return 1;. The overflowing key belongs in the middle; predict the same sorted leaves. Try key<=4 in a separate restored run to see no split. The independent fixture verifies duplicate and exhausted split preservation.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- Course notes: binary search trees (included in the explanation above) — Identify the ordering invariant and how tree shape affects height.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [NIST DADS: binary search trees](https://xlinux.nist.gov/dads/HTML/binarySearchTree.html)

Native source: `native/examples/bplus-trees-4/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=bplus-trees-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 27.5 Range queries and linked leaves

A range returns ordered pairs with keys at or above the lower bound and below the upper bound. Route once, then follow leaf links. The original exercise uses [lo, hi); the TinyDB checkpoint caller instead checks [lo, hi], including the ending key.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

tree_range uses [lo,hi); empty or inverted bounds return an empty result. From the candidate leaf for lo, skip smaller keys, copy matching key/value pairs into a bounded result, and stop at the first key >= hi. Ordered nonoverlapping leaves make later keys too large. The typed result is separate from output and always prints complete lines. A general balanced tree with node search and links can provide logical O(log n+k) work for k entries; physical I/O depends on storage/cache and is not modeled here.

### main.c

```c
#include "btree.h"
#include <stdio.h>

int main(void) {
  BTree t; tree_init(&t);
  for (int key=1; key<=7; ++key)
    if (!tree_put(&t,key,key*10)) return 1;
  if (!tree_valid(&t)) return 1;
  TreeResult result=tree_range(&t,2,8);
  printf("keys=");
  for (size_t i=0;i<result.count;++i) printf("%s%d",i?" ":"",result.pairs[i].key);
  printf("\nvalues=");
  for (size_t i=0;i<result.count;++i) printf("%s%d",i?" ":"",result.pairs[i].value);
  printf("\ncount=%zu\n",result.count);
  return 0;
}
```

### btree.h

```c
#ifndef BTREE_H
#define BTREE_H
#include <stdbool.h>
#include <stddef.h>
enum { LEAF_MAX = 4, LEAF_POOL = 8 };
typedef struct Leaf {
  int key[LEAF_MAX], value[LEAF_MAX];
  size_t n;
  bool used;
  struct Leaf *next;
} Leaf;
typedef struct {
  Leaf pages[LEAF_POOL];
  Leaf *child[LEAF_POOL];
  size_t n;
} BTree;

typedef struct { int key,value; } Pair;
typedef struct { Pair pairs[LEAF_POOL*LEAF_MAX]; size_t count; } TreeResult;
void tree_init(BTree *t);
size_t route(const BTree *t,int key);
bool tree_find(const BTree *t,int key,int *out);
bool tree_put(BTree *t,int key,int value);
bool tree_erase(BTree *t,int key);
TreeResult tree_range(const BTree *t,int lo,int hi);
bool tree_valid(const BTree *t);
void print_leaves(const BTree *t);
void print_keys(const BTree *t);
#endif
```

### insert.c

```c
#include "btree.h"

void tree_init(BTree *t) {
  *t = (BTree){.n = 1};
  t->pages[0].used = true;
  t->child[0] = &t->pages[0];
}
bool tree_put(BTree *t, int key, int value) {
  size_t at = route(t, key);
  Leaf *p = t->child[at];
  int old;
  if (tree_find(t, key, &old))
    return false;
  if (p->n < LEAF_MAX) {
    size_t i = p->n++;
    while (i && p->key[i - 1] > key) {
      p->key[i] = p->key[i - 1];
      p->value[i] = p->value[i - 1];
      --i;
    }
    p->key[i] = key;
    p->value[i] = value;
    return true;
  }
  if (t->n == LEAF_POOL)
    return false;
  Leaf *right = NULL;
  for (size_t i = 0; i < LEAF_POOL; ++i)
    if (!t->pages[i].used) {
      right = &t->pages[i];
      break;
    }
  if (!right)
    return false;
  int keys[5], values[5];
  size_t j = 0;
  bool added = false;
  for (size_t i = 0; i < 5; ++i) {
    if (!added && (j == p->n || key < p->key[j])) {
      keys[i] = key;
      values[i] = value;
      added = true;
    } else {
      keys[i] = p->key[j];
      values[i] = p->value[j++];
    }
  }
  *right = (Leaf){0};
  right->used = true;
  p->n = 2;
  right->n = 3;
  for (size_t i = 0; i < 2; ++i) {
    p->key[i] = keys[i];
    p->value[i] = values[i];
  }
  for (size_t i = 0; i < 3; ++i) {
    right->key[i] = keys[i + 2];
    right->value[i] = values[i + 2];
  }
  right->next = p->next;
  p->next = right;
  for (size_t i = t->n; i > at + 1; --i)
    t->child[i] = t->child[i - 1];
  t->child[at + 1] = right;
  ++t->n;
  return true;
}
```

### erase.c

```c
#include "btree.h"

bool tree_erase(BTree *t, int key) {
  size_t at = route(t, key);
  Leaf *p = t->child[at];
  size_t pos = 0;
  while (pos < p->n && p->key[pos] != key)
    ++pos;
  if (pos == p->n)
    return false;
  for (size_t i = pos + 1; i < p->n; ++i) {
    p->key[i - 1] = p->key[i];
    p->value[i - 1] = p->value[i];
  }
  --p->n;
  if (t->n == 1 || p->n >= 2)
    return true;
  Leaf *left = at ? t->child[at - 1] : NULL,
       *right = at + 1 < t->n ? t->child[at + 1] : NULL;
  if (left && left->n > 2) {
    for (size_t i = p->n; i > 0; --i) {
      p->key[i] = p->key[i - 1];
      p->value[i] = p->value[i - 1];
    }
    --left->n;
    p->key[0] = left->key[left->n];
    p->value[0] = left->value[left->n];
    ++p->n;
    return true;
  }
  if (right && right->n > 2) {
    p->key[p->n] = right->key[0];
    p->value[p->n++] = right->value[0];
    for (size_t i = 1; i < right->n; ++i) {
      right->key[i - 1] = right->key[i];
      right->value[i - 1] = right->value[i];
    }
    --right->n;
    return true;
  }
  size_t removed;
  if (left) {
    for (size_t i = 0; i < p->n; ++i) {
      left->key[left->n] = p->key[i];
      left->value[left->n++] = p->value[i];
    }
    left->next = p->next;
    p->used = false;
    removed = at;
  } else {
    for (size_t i = 0; i < right->n; ++i) {
      p->key[p->n] = right->key[i];
      p->value[p->n++] = right->value[i];
    }
    p->next = right->next;
    right->used = false;
    removed = at + 1;
  }
  for (size_t i = removed + 1; i < t->n; ++i)
    t->child[i - 1] = t->child[i];
  --t->n;
  t->child[t->n] = NULL;
  return true;
}
```

### lookup.c

```c
#include "btree.h"

size_t route(const BTree *t, int key) {
  size_t i = 0;
  while (i + 1 < t->n && t->child[i + 1]->key[0] <= key)
    ++i;
  return i;
}
bool tree_find(const BTree *t, int key, int *out) {
  const Leaf *p = t->child[route(t, key)];
  for (size_t i = 0; i < p->n; ++i)
    if (p->key[i] == key) {
      *out = p->value[i];
      return true;
    }
  return false;
}

TreeResult tree_range(const BTree *t,int lo,int hi) {
  TreeResult result={.count=0};
  if (lo>=hi) return result;
  const Leaf *p=t->child[route(t,lo)];
  for (;p;p=p->next)
    for (size_t i=0;i<p->n;++i) {
      if (p->key[i]>=hi) return result;
      if (p->key[i]>=lo)
        result.pairs[result.count++]=(Pair){p->key[i],p->value[i]};
    }
  return result;
}
```

### inspect.c

```c
#include "btree.h"
#include <stdio.h>

/* Validate an initialized object; never dereference a child before membership check. */
bool tree_valid(const BTree *t) {
  if (!t->n || t->n>LEAF_POOL) return false;
  bool seen[LEAF_POOL]={false};
  for (size_t i=0;i<t->n;++i) {
    size_t id=LEAF_POOL;
    for (size_t j=0;j<LEAF_POOL;++j)
      if (t->child[i]==&t->pages[j]) {id=j;break;}
    if (id==LEAF_POOL || seen[id]) return false;
    seen[id]=true;
    const Leaf *p=&t->pages[id];
    if (!p->used || p->n>LEAF_MAX || (t->n>1 && p->n<2)) return false;
    for (size_t j=1;j<p->n;++j)
      if (p->key[j-1]>=p->key[j]) return false;
    if (i && t->child[i-1]->key[t->child[i-1]->n-1]>=p->key[0]) return false;
    if (p->next!=(i+1<t->n?t->child[i+1]:NULL)) return false;
  }
  for (size_t i=0;i<LEAF_POOL;++i) if(t->pages[i].used!=seen[i]) return false;
  return true;
}
void print_leaves(const BTree *t) {
  for (size_t i=0;i<t->n;++i) {
    printf("leaf%zu:",i);
    for (size_t j=0;j<t->child[i]->n;++j) printf(" %d",t->child[i]->key[j]);
    puts("");
  }
}
void print_keys(const BTree *t) {
  bool first=true;
  for (size_t i=0;i<t->n;++i)
    for (size_t j=0;j<t->child[i]->n;++j) {
      printf("%s%d",first?"":" ",t->child[i]->key[j]);
      first=false;
    }
  puts("");
}
```

**Predict before running:** How many key/value pairs are returned by [2,8)?

Output:

```text
keys=2 3 4 5 6 7
values=20 30 40 50 60 70
count=6
```

Route 2 to leaf 0 and skip 1; copy 2, then 3,4 and 5,6,7 across links. Upper bound 8 is excluded. The output includes the copied values and exact count, not just keys.

**Original range traversal across the leaf chain**

| Leaf | Live keys | Returned pairs (key:value) |
| --- | --- | --- |
| 0 | 1 2 | 2:20; skip 1 |
| 1 | 3 4 | 3:30, 4:40 |
| 2 | 5 6 7 | 5:50, 6:60, 7:70 |

**Watch for:** A range ending exactly at a separator must not duplicate or skip boundary keys.

**Check:** For the range-query contract [lo,hi), is the upper endpoint hi included?

1. No
2. Yes

<details><summary>Answer</summary>

No. The API uses a half-open [lo,hi) range.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/bplus-trees/5). Change tree_range(&t,2,8) to tree_range(&t,3,6). Predict keys 3 4 5, corresponding values 30 40 50, count 3. Explain why 6 is excluded.

**Extend the example:** Restore between runs and try [5,5), [8,2), [−2,0) by using -2 in C, and [8,10). Expect empty keys/values lines and count=0. The independent fixture compares complete ordered pairs, not merely displayed endpoints.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- Course notes: binary search trees (included in the explanation above) — Identify the ordering invariant and how tree shape affects height.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [NIST DADS: binary search trees](https://xlinux.nist.gov/dads/HTML/binarySearchTree.html)

Native source: `native/examples/bplus-trees-5/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=bplus-trees-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 27.6 Deletion, redistribution, and merging

A deletion may underfill a leaf. With multiple leaves each needs at least two entries; borrow or merge adjacent leaves to restore occupancy. In checkpoint 5 the finished index is immutable, so use a new packed snapshot to reflect changed rows.

Also editable and runnable inline in the browser course. Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft.

tree_erase routes and locates the key, then shifts later entries. Missing keys reject unchanged. If the only leaf remains or occupancy is at least two, stop. Otherwise prefer a left sibling with more than two pairs (move its largest pair to the front), else a right sibling with more than two (move its smallest pair to the end). If neither lends, merge with left if present, otherwise merge right into current. The underfilled one plus minimum two pairs fits four. Repair next links, mark the released pool leaf unused, shift root directory pointers and clear the unused last entry. Minima derive separators; reuse initializes released leaves. The sole leaf may be empty, but the root directory remains separate.

### main.c

```c
#include "btree.h"
#include <stdio.h>

int main(void) {
  BTree t; tree_init(&t);
  for (int key=1; key<=5; ++key)
    if (!tree_put(&t,key,key*10)) return 1;
  if (!tree_valid(&t)) return 1;
  puts("start:"); print_leaves(&t);
  if (!tree_erase(&t,1) || !tree_valid(&t)) return 1;
  puts("after delete 1:"); print_leaves(&t);
  if (!tree_erase(&t,2) || !tree_valid(&t)) return 1;
  puts("after delete 2:"); print_leaves(&t);
  printf("leaves=%zu remaining=",t.n);
  print_keys(&t);
  return 0;
}
```

### btree.h

```c
#ifndef BTREE_H
#define BTREE_H
#include <stdbool.h>
#include <stddef.h>
enum { LEAF_MAX = 4, LEAF_POOL = 8 };
typedef struct Leaf {
  int key[LEAF_MAX], value[LEAF_MAX];
  size_t n;
  bool used;
  struct Leaf *next;
} Leaf;
typedef struct {
  Leaf pages[LEAF_POOL];
  Leaf *child[LEAF_POOL];
  size_t n;
} BTree;

typedef struct { int key,value; } Pair;
typedef struct { Pair pairs[LEAF_POOL*LEAF_MAX]; size_t count; } TreeResult;
void tree_init(BTree *t);
size_t route(const BTree *t,int key);
bool tree_find(const BTree *t,int key,int *out);
bool tree_put(BTree *t,int key,int value);
bool tree_erase(BTree *t,int key);
TreeResult tree_range(const BTree *t,int lo,int hi);
bool tree_valid(const BTree *t);
void print_leaves(const BTree *t);
void print_keys(const BTree *t);
#endif
```

### insert.c

```c
#include "btree.h"

void tree_init(BTree *t) {
  *t = (BTree){.n = 1};
  t->pages[0].used = true;
  t->child[0] = &t->pages[0];
}
bool tree_put(BTree *t, int key, int value) {
  size_t at = route(t, key);
  Leaf *p = t->child[at];
  int old;
  if (tree_find(t, key, &old))
    return false;
  if (p->n < LEAF_MAX) {
    size_t i = p->n++;
    while (i && p->key[i - 1] > key) {
      p->key[i] = p->key[i - 1];
      p->value[i] = p->value[i - 1];
      --i;
    }
    p->key[i] = key;
    p->value[i] = value;
    return true;
  }
  if (t->n == LEAF_POOL)
    return false;
  Leaf *right = NULL;
  for (size_t i = 0; i < LEAF_POOL; ++i)
    if (!t->pages[i].used) {
      right = &t->pages[i];
      break;
    }
  if (!right)
    return false;
  int keys[5], values[5];
  size_t j = 0;
  bool added = false;
  for (size_t i = 0; i < 5; ++i) {
    if (!added && (j == p->n || key < p->key[j])) {
      keys[i] = key;
      values[i] = value;
      added = true;
    } else {
      keys[i] = p->key[j];
      values[i] = p->value[j++];
    }
  }
  *right = (Leaf){0};
  right->used = true;
  p->n = 2;
  right->n = 3;
  for (size_t i = 0; i < 2; ++i) {
    p->key[i] = keys[i];
    p->value[i] = values[i];
  }
  for (size_t i = 0; i < 3; ++i) {
    right->key[i] = keys[i + 2];
    right->value[i] = values[i + 2];
  }
  right->next = p->next;
  p->next = right;
  for (size_t i = t->n; i > at + 1; --i)
    t->child[i] = t->child[i - 1];
  t->child[at + 1] = right;
  ++t->n;
  return true;
}
```

### erase.c

```c
#include "btree.h"

bool tree_erase(BTree *t, int key) {
  size_t at = route(t, key);
  Leaf *p = t->child[at];
  size_t pos = 0;
  while (pos < p->n && p->key[pos] != key)
    ++pos;
  if (pos == p->n)
    return false;
  for (size_t i = pos + 1; i < p->n; ++i) {
    p->key[i - 1] = p->key[i];
    p->value[i - 1] = p->value[i];
  }
  --p->n;
  if (t->n == 1 || p->n >= 2)
    return true;
  Leaf *left = at ? t->child[at - 1] : NULL,
       *right = at + 1 < t->n ? t->child[at + 1] : NULL;
  if (left && left->n > 2) {
    for (size_t i = p->n; i > 0; --i) {
      p->key[i] = p->key[i - 1];
      p->value[i] = p->value[i - 1];
    }
    --left->n;
    p->key[0] = left->key[left->n];
    p->value[0] = left->value[left->n];
    ++p->n;
    return true;
  }
  if (right && right->n > 2) {
    p->key[p->n] = right->key[0];
    p->value[p->n++] = right->value[0];
    for (size_t i = 1; i < right->n; ++i) {
      right->key[i - 1] = right->key[i];
      right->value[i - 1] = right->value[i];
    }
    --right->n;
    return true;
  }
  size_t removed;
  if (left) {
    for (size_t i = 0; i < p->n; ++i) {
      left->key[left->n] = p->key[i];
      left->value[left->n++] = p->value[i];
    }
    left->next = p->next;
    p->used = false;
    removed = at;
  } else {
    for (size_t i = 0; i < right->n; ++i) {
      p->key[p->n] = right->key[i];
      p->value[p->n++] = right->value[i];
    }
    p->next = right->next;
    right->used = false;
    removed = at + 1;
  }
  for (size_t i = removed + 1; i < t->n; ++i)
    t->child[i - 1] = t->child[i];
  --t->n;
  t->child[t->n] = NULL;
  return true;
}
```

### lookup.c

```c
#include "btree.h"

size_t route(const BTree *t, int key) {
  size_t i = 0;
  while (i + 1 < t->n && t->child[i + 1]->key[0] <= key)
    ++i;
  return i;
}
bool tree_find(const BTree *t, int key, int *out) {
  const Leaf *p = t->child[route(t, key)];
  for (size_t i = 0; i < p->n; ++i)
    if (p->key[i] == key) {
      *out = p->value[i];
      return true;
    }
  return false;
}

TreeResult tree_range(const BTree *t,int lo,int hi) {
  TreeResult result={.count=0};
  if (lo>=hi) return result;
  const Leaf *p=t->child[route(t,lo)];
  for (;p;p=p->next)
    for (size_t i=0;i<p->n;++i) {
      if (p->key[i]>=hi) return result;
      if (p->key[i]>=lo)
        result.pairs[result.count++]=(Pair){p->key[i],p->value[i]};
    }
  return result;
}
```

### inspect.c

```c
#include "btree.h"
#include <stdio.h>

/* Validate an initialized object; never dereference a child before membership check. */
bool tree_valid(const BTree *t) {
  if (!t->n || t->n>LEAF_POOL) return false;
  bool seen[LEAF_POOL]={false};
  for (size_t i=0;i<t->n;++i) {
    size_t id=LEAF_POOL;
    for (size_t j=0;j<LEAF_POOL;++j)
      if (t->child[i]==&t->pages[j]) {id=j;break;}
    if (id==LEAF_POOL || seen[id]) return false;
    seen[id]=true;
    const Leaf *p=&t->pages[id];
    if (!p->used || p->n>LEAF_MAX || (t->n>1 && p->n<2)) return false;
    for (size_t j=1;j<p->n;++j)
      if (p->key[j-1]>=p->key[j]) return false;
    if (i && t->child[i-1]->key[t->child[i-1]->n-1]>=p->key[0]) return false;
    if (p->next!=(i+1<t->n?t->child[i+1]:NULL)) return false;
  }
  for (size_t i=0;i<LEAF_POOL;++i) if(t->pages[i].used!=seen[i]) return false;
  return true;
}
void print_leaves(const BTree *t) {
  for (size_t i=0;i<t->n;++i) {
    printf("leaf%zu:",i);
    for (size_t j=0;j<t->child[i]->n;++j) printf(" %d",t->child[i]->key[j]);
    puts("");
  }
}
void print_keys(const BTree *t) {
  bool first=true;
  for (size_t i=0;i<t->n;++i)
    for (size_t j=0;j<t->child[i]->n;++j) {
      printf("%s%d",first?"":" ",t->child[i]->key[j]);
      first=false;
    }
  puts("");
}
```

**Predict before running:** After deleting 1, what pair is borrowed and what is the new separator?

Output:

```text
start:
leaf0: 1 2
leaf1: 3 4 5
after delete 1:
leaf0: 2 3
leaf1: 4 5
after delete 2:
leaf0: 3 4 5
leaves=1 remaining=3 4 5
```

Delete 1 from [1,2] makes [2]. Right [3,4,5] can lend 3, leaving [2,3] and [4,5], separator 4. Delete 2 makes [3]; right has only two, so merge right into left [3,4,5]. Root still contains one directory entry and next is NULL. This fixture exercises right borrowing and merging; the independent contract also covers left cases.

### Deletion can borrow first, then merge

Why do these two deletions leave one leaf?

After inserting keys 1 through 5, the leaves contain 1,2 and 3,4,5. Deleting 1 leaves the first leaf below the two-key minimum, so it borrows 3 from the right leaf: 2,3 and 4,5. Deleting 2 leaves the first leaf short again; the right leaf cannot lend while retaining two keys. The leaves merge into 3,4,5, the right pool slot is released, and the root has one child.

Leaf positions stay aligned across the three states. The released pool slot is reusable, not zeroed or freed. When multiple leaves exist, each must have at least two keys; the sole leaf may be empty.

**Watch for:** Deleting a key without repairing separators or sibling links can leave point queries passing while ranges fail.

**Check:** When may this model retain an empty leaf?

1. Any leaf after deletion
2. Only when it is the sole leaf in the root directory

<details><summary>Answer</summary>

Only when it is the sole leaf in the root directory. The two-entry minimum is waived for the only remaining leaf.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/bplus-trees/6). Remove both the checked tree_erase(&t,2) line and the following puts("after delete 2:"); print_leaves(&t); line. Predict the retained two leaves and remaining 2 3 4 5. Run, then Reset to observe the later merge again.

**Extend the example:** Use the independent fixture to check left borrow/merge, non-underfull deletion, missing keys, final deletion and pool reuse. After every operation compare all key/value pairs, occupancy, reachability, next links and used flags. A pointer to a released pool leaf is no longer a valid logical locator.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: database file format (included in the explanation above) — Compare explicit headers, page layouts, and encoding rules with the teaching format.
- Course notes: binary search trees (included in the explanation above) — Identify the ordering invariant and how tree shape affects height.

**Optional further reading (internet required):**

- [SQLite documentation: database file format](https://www.sqlite.org/fileformat.html)
- [NIST DADS: binary search trees](https://xlinux.nist.gov/dads/HTML/binarySearchTree.html)

Native source: `native/examples/bplus-trees-6/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=bplus-trees-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Test the bounded ordered index against a separate key/value reference and structural oracle.

1. Choose Open Browser Linux below and run make check-examples PART=6. Inspect native/chapters/bplus-trees/contract.c in the source editor: it independently compares child membership, occupancy, ordering, leaf links, pool ownership and actual key/value pairs. Look for PASS B+ tree contract; operations=10240.
2. To run the same fixture inline below, replace main.c with the contents of that file, leave all helper tabs intact, Run code and expect B+ tree contract passed; operations=10240, then Reset. The fixture tests both borrow/merge directions, duplicates, missing keys, capacity and pool reuse plus deterministic generated sequences.
3. Extend the sequence tests or change the leaf capacities deliberately; maintain the documented root directory and occupancy contract. Do not copy an initialized BTree by ordinary struct assignment.

### Check your work

- Compare complete pairs and all directory/pool states, not just successful lookups. Rejected duplicate, capacity and missing-key operations preserve the original logical state.
- Compare typed ordered ranges against an independent sorted reference; test empty/inverted bounds.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=6
```

Chapter workspace command: `make chapter CHAPTER=bplus-trees`.

Generated from dist/part6.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/bplus-trees
