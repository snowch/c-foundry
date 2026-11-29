#include <stddef.h>
#include <stdio.h>

int main(void) {
  int keys[]={1,2,4,6,8,10};
  size_t n=sizeof keys/sizeof keys[0],limit=2,probes=0,inspected=0,emitted=0;
  int lower=4,upper=9,reject_key=-1;
  size_t lo=0,hi=n;
  while (lo<hi) {
    size_t mid=lo+(hi-lo)/2;
    ++probes;
    if (keys[mid]<lower) lo=mid+1; else hi=mid;
  }
  size_t start=lo;
  printf("keys=");
  for (size_t i=start;lower<upper&&emitted<limit&&i<n;++i) {
    ++inspected;
    int key=keys[i];
    if (key>=upper) break;
    if (key==reject_key) continue;
    printf("%s%d",emitted?" ":"",key);
    ++emitted;
  }
  printf("\nstart=%zu search_comparisons=%zu inspected=%zu emitted=%zu\n",
         start,probes,inspected,emitted);
  return 0;
}
