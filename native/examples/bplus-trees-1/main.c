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
