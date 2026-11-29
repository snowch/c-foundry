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
