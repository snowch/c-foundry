#include "access.h"
#include <assert.h>
#include <stdint.h>
#include <stdio.h>

int main(void) {
  uint32_t rng=9;
  size_t cases=0;
  for(size_t trial=0;trial<1024;++trial){
    size_t n=trial%9;
    int rows[MAX_ROWS],value=-3;
    for(size_t i=0;i<n;++i){
      rng=rng*UINT32_C(1664525)+UINT32_C(1013904223);
      value+=(int)((rng>>16)%3);rows[i]=value;
    }
    for(int threshold=-5;threshold<=15;++threshold){
      Access a=scan(rows,n,threshold),b=indexed(rows,n,threshold);
      size_t start=0;while(start<n&&rows[start]<threshold)++start;
      size_t count=n-start;
      assert(a.count==count&&b.count==count&&same_access(&a,&b));
      for(size_t i=0;i<count;++i)assert(a.keys[i]==rows[start+i]&&b.keys[i]==rows[start+i]);
      size_t scan_reads=(n+ROWS_PER_PAGE-1)/ROWS_PER_PAGE;
      size_t index_reads=count?(n-1)/ROWS_PER_PAGE-start/ROWS_PER_PAGE+1:0;
      assert(a.row_visits==n&&a.predicate_tests==n&&a.index_comparisons==0);
      assert(b.row_visits==count&&b.predicate_tests==0&&b.index_comparisons<=(n?4:0));
      assert(a.pages.requests==n&&a.pages.reads==scan_reads&&a.pages.hits==n-scan_reads);
      assert(b.pages.requests==count&&b.pages.reads==index_reads&&b.pages.hits==count-index_reads);
      ++cases;
    }
  }
  assert(cases==21504);
  puts("access contract passed; cases=21504");
  return 0;
}
