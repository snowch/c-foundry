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
