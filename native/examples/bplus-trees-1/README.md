# Why databases use page-oriented trees

Complete Linux example, ready to edit and run in the browser terminal.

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

