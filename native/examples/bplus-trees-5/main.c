#include "btree.h"
#include <stdio.h>

int main(void) {
  BTree t; tree_init(&t);
  for (int key=1; key<=7; ++key)
    if (!tree_put(&t,key,key*10)) return 1;
  if (!tree_valid(&t)) return 1;
  TreeResult result=tree_range(&t,2,8);
  printf("keys=");
  for (size_t i=0;i<result.count;++i) printf("%s%d",i?" ":"",result.pairs[i].key);
  printf("\nvalues=");
  for (size_t i=0;i<result.count;++i) printf("%s%d",i?" ":"",result.pairs[i].value);
  printf("\ncount=%zu\n",result.count);
  return 0;
}
