#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

typedef struct {
  size_t table_pages,index_levels,matches,data_pages;
} Estimate;
bool index_cost(Estimate e,size_t *out) {
  if ((e.matches>0 && e.data_pages==0) ||
      e.data_pages>e.table_pages || e.data_pages>e.matches ||
      e.data_pages>SIZE_MAX-e.index_levels) return false;
  *out=e.index_levels+e.data_pages;
  return true;
}
const char *choose(Estimate e,size_t cost) {
  return cost<e.table_pages?"index":"scan";
}

int main(void) {
  size_t wide_matches=98;
  Estimate narrow={.table_pages=100,.index_levels=3,.matches=1,.data_pages=1};
  Estimate wide={.table_pages=100,.index_levels=3,.matches=wide_matches,.data_pages=wide_matches};
  size_t a,b;
  if (!index_cost(narrow,&a)||!index_cost(wide,&b)) { puts("invalid estimate"); return 0; }
  printf("narrow=%s narrow_index_pages=%zu wide=%s wide_index_pages=%zu scan_pages=%zu\n",
         choose(narrow,a),a,choose(wide,b),b,wide.table_pages);
  return 0;
}
