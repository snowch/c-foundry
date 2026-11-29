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
  size_t matches=2;
  Estimate e={.table_pages=100,.index_levels=3,.matches=matches,.data_pages=matches};
  size_t cost;
  if (!index_cost(e,&cost)) { puts("invalid estimate"); return 0; }
  const char *plan=choose(e,cost);
  size_t selected=cost<e.table_pages?cost:e.table_pages;
  printf("PLAN %s estimated_matches=%zu estimated_pages=%zu scan_estimate=%zu index_estimate=%zu\n",
         plan,e.matches,selected,e.table_pages,cost);
  return 0;
}
