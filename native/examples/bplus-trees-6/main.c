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
