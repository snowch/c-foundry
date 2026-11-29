#include "join.h"
#include <stdio.h>

int main(void) {
  Person people[]={{1,"Ada"},{2,"Grace"}};
  Order orders[]={{2,50},{1,20},{1,30}};
  size_t n=sizeof people/sizeof people[0],m=sizeof orders/sizeof orders[0];
  Join a,b;
  if(!nested(people,n,orders,m,&a)||!indexed_join(people,n,orders,m,&b))return 1;
  for(size_t i=0;i<a.count;++i){
    Match q=a.rows[i];
    printf("%s %d\n",people[q.person].name,orders[q.order].total);
  }
  printf("pairs=%zu matches=%zu index_probes=%zu build_comparisons=%zu equal=%d\n",
         a.probes,a.count,b.probes,b.build_comparisons,same_join(&a,&b));
  return !same_join(&a,&b);
}
