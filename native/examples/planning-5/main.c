#include "access.h"
#include <stdio.h>

void report(const char *name,Access a) {
  printf("%s keys=",name);
  for(size_t i=0;i<a.count;++i)printf("%s%d",i?" ":"",a.keys[i]);
  printf("\nrows=%zu predicate_tests=%zu index_comparisons=%zu emitted=%zu requests=%zu hits=%zu modeled_reads=%zu\n",
         a.row_visits,a.predicate_tests,a.index_comparisons,a.count,
         a.pages.requests,a.pages.hits,a.pages.reads);
}
int main(void) {
  int ids[]={1,2,3,4,5,6,7,8},threshold=7;
  size_t n=sizeof ids/sizeof ids[0];
  if (n>MAX_ROWS) { puts("too many rows"); return 1; }
  Access a=scan(ids,n,threshold),b=indexed(ids,n,threshold);
  report("scan",a);report("index",b);
  printf("same=%d\n",same_access(&a,&b));
  return !same_access(&a,&b);
}
