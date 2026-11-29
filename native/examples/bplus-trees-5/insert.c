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
