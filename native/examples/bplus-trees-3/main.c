#include "btree.h"
#include <stdio.h>

int main(void) {
  BTree t; tree_init(&t);
  for (int key=1; key<=7; ++key)
    if (!tree_put(&t,key,key*10)) return 1;
  if (!tree_valid(&t)) return 1;
  int value=-1;
  bool found=tree_find(&t,6,&value);
  int before=value;
  bool missing=!tree_find(&t,99,&value);
  printf("found=%d value=%d missing=%d retained=%d\n",found,before,missing,value==before);
  return 0;
}
