#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>

int main(void) {
  size_t rows=1000,matches=10;
  if (matches>rows) { puts("invalid estimate"); return 0; }
  double fraction=rows?(double)matches/(double)rows:0.0;
  printf("selectivity=%.2f percentage=%.2f expected_rows=%zu\n",fraction,100*fraction,matches);
  int scores[]={90,90,90,90,80,70,60,50};
  size_t n=sizeof scores/sizeof scores[0],observed=0,high=0,tagged=0,joint=0,distinct=0;
  for (size_t i=0;i<n;++i) {
    bool a=scores[i]>=80,b=i<4,new_value=true;
    for (size_t j=0;j<i;++j) if (scores[j]==scores[i]) new_value=false;
    if (new_value) ++distinct;
    if (scores[i]==90) ++observed;
    if (a) ++high;
    if (b) ++tagged;
    if (a&&b) ++joint;
  }
  printf("uniform_estimate=%.2f observed=%zu\n",(double)n/(double)distinct,observed);
  printf("joint_independent=%.4f joint_actual=%.4f\n",
         (double)high/n*((double)tagged/n),(double)joint/n);
  return 0;
}
