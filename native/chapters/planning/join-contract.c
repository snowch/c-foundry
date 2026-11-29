#include "join.h"
#include <assert.h>
#include <stdint.h>
#include <stdio.h>

int main(void) {
  uint32_t rng=17;
  size_t cases=0;
  for(size_t trial=0;trial<4096;++trial){
    size_t n=trial%9,m=(trial/9)%17;
    Person people[PEOPLE_MAX];Order orders[ORDERS_MAX];
    for(size_t i=0;i<n;++i){
      rng=rng*UINT32_C(1664525)+UINT32_C(1013904223);
      people[i]=(Person){(int)((rng>>16)%5)-2,"name"};
    }
    for(size_t j=0;j<m;++j){
      rng=rng*UINT32_C(1664525)+UINT32_C(1013904223);
      orders[j]=(Order){(int)((rng>>16)%5)-2,(int)((rng>>8)%3)};
    }
    Join a,b;
    assert(nested(people,n,orders,m,&a)&&indexed_join(people,n,orders,m,&b));
    assert(a.probes==n*m&&same_join(&a,&b));
    size_t count=0;
    for(size_t i=0;i<n;++i)for(size_t j=0;j<m;++j)if(people[i].id==orders[j].person){
      assert(count<a.count&&count<b.count);
      assert(a.rows[count].person==i&&a.rows[count].order==j);
      assert(b.rows[count].person==i&&b.rows[count].order==j);
      ++count;
    }
    assert(count==a.count&&count==b.count);
    assert(b.build_comparisons<=m*(m?m-1:0)/2);
    ++cases;
  }
  Person people[]={{1,"A"},{1,"A"},{99,"Absent"}};
  Order orders[]={{1,10},{1,10},{2,10}};
  Join a,b;
  assert(nested(people,3,orders,3,&a)&&indexed_join(people,3,orders,3,&b));
  assert(a.count==4&&same_join(&a,&b));
  size_t count=b.count,probes=b.probes,build=b.build_comparisons;
  assert(!indexed_join(people,PEOPLE_MAX+1,orders,3,&b));
  assert(b.count==count&&b.probes==probes&&b.build_comparisons==build&&same_join(&a,&b));
  assert(!nested(people,3,orders,ORDERS_MAX+1,&b)&&same_join(&a,&b));
  assert(cases==4096);
  puts("join contract passed; cases=4096");
  return 0;
}
