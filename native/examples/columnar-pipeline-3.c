#include <stdio.h>
int main(void) {
    const int scores[]={90,20,90,0,100,80,79,85,80};
    const size_t observed[]={0,2,5,7,8};
    size_t expected[9],count=0;
    for(size_t i=0;i<9;++i)
        if(scores[i]>=80 && scores[i]<=90) expected[count++]=i;
    int matches=count==sizeof observed/sizeof observed[0];
    for(size_t i=0;matches && i<count;++i)
        if(expected[i]!=observed[i]) matches=0;
    printf("row_count=%zu ordered_match=%d\n",count,matches);
}
