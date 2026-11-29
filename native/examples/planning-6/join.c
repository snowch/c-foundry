#include "join.h"

bool nested(const Person *people,size_t n,const Order *orders,size_t m,Join *out){
  if(n>PEOPLE_MAX||m>ORDERS_MAX)return false;
  Join r={.count=0};
  for(size_t i=0;i<n;++i)for(size_t j=0;j<m;++j){
    ++r.probes;
    if(people[i].id==orders[j].person)r.rows[r.count++]=(Match){i,j};
  }
  *out=r;return true;
}
bool indexed_join(const Person *people,size_t n,const Order *orders,size_t m,Join *out){
  if(n>PEOPLE_MAX||m>ORDERS_MAX)return false;
  Join r={.count=0};
  size_t idx[ORDERS_MAX];
  // Stable insertion sort by inner key, preserving original row order for ties.
  for(size_t i=0;i<m;++i){
    size_t j=i;
    while(j){
      ++r.build_comparisons;
      if(orders[idx[j-1]].person<=orders[i].person)break;
      idx[j]=idx[j-1];--j;
    }
    idx[j]=i;
  }
  for(size_t i=0;i<n;++i){
    size_t lo=0,hi=m;
    while(lo<hi){
      size_t mid=lo+(hi-lo)/2;++r.probes;
      if(orders[idx[mid]].person<people[i].id)lo=mid+1;else hi=mid;
    }
    for(size_t j=lo;j<m;++j){
      ++r.probes;
      if(orders[idx[j]].person!=people[i].id)break;
      r.rows[r.count++]=(Match){i,idx[j]};
    }
  }
  *out=r;return true;
}
bool same_join(const Join *a,const Join *b){
  if(a->count!=b->count)return false;
  for(size_t i=0;i<a->count;++i)
    if(a->rows[i].person!=b->rows[i].person||a->rows[i].order!=b->rows[i].order)return false;
  return true;
}
