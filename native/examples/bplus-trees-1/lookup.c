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
