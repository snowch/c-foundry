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
