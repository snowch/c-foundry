#include <stdio.h>
int main(void) {
    const int ids[]={30,10,50,20,40,60,70,80,90};
    const unsigned masks[]={5,10,1};
    size_t count=0;
    for(size_t base=0;base<9;base+=4) {
        size_t lanes=9-base<4?9-base:4;
        for(size_t lane=0;lane<lanes;++lane) {
            if(!(masks[base/4] & (1u<<lane))) continue;
            size_t index=base+lane;
            printf("%s%zu:%d",count?" ":"",index,ids[index]);
            ++count;
        }
    }
    printf("\ncount=%zu\n",count);
}
