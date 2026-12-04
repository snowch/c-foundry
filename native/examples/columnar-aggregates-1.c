#include <stdio.h>
#include <stdbool.h>
int main(void) {
    const unsigned scores[]={90,20,90,0,100,80,79,85,80};
    const size_t selected[]={0,2,5,7,8};
    size_t count=5;
    unsigned sum=0,min=0,max=0;
    bool has_rows=false;
    for(size_t j=0;j<count;++j) {
        unsigned x=scores[selected[j]];
        sum+=x;
        if(!has_rows || x<min) min=x;
        if(!has_rows || x>max) max=x;
        has_rows=true;
    }
    printf("count=%zu sum=%u min=%u max=%u has_rows=%d\n",
           count,sum,min,max,has_rows);
}
