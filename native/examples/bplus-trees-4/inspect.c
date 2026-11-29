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
