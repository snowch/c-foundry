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
