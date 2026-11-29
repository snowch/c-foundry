#include "access.h"

static void touch(PageModel *p,size_t row) {
  size_t page=row/ROWS_PER_PAGE;
  ++p->requests;
  if (p->valid && p->last==page) ++p->hits;
  else {++p->reads;p->last=page;p->valid=true;}
}
Access scan(const int *rows,size_t n,int threshold) {
  Access a={.count=0};
  for(size_t i=0;i<n;++i){
    ++a.row_visits;touch(&a.pages,i);
    ++a.predicate_tests;
    if(rows[i]>=threshold)a.keys[a.count++]=rows[i];
  }
  return a;
}
Access indexed(const int *rows,size_t n,int threshold) {
  Access a={.count=0};
  // Sorted index metadata models keys with the same positions as sorted table rows.
  size_t lo=0,hi=n;
  while(lo<hi){
    size_t mid=lo+(hi-lo)/2;++a.index_comparisons;
    if(rows[mid]<threshold)lo=mid+1;else hi=mid;
  }
  for(size_t i=lo;i<n;++i){
    ++a.row_visits;touch(&a.pages,i);
    a.keys[a.count++]=rows[i];
  }
  return a;
}
bool same_access(const Access *a,const Access *b){
  if(a->count!=b->count)return false;
  for(size_t i=0;i<a->count;++i)if(a->keys[i]!=b->keys[i])return false;
  return true;
}
