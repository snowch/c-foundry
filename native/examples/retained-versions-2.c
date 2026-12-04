#include <stdio.h>
int main(void){
    const unsigned generations[]={0,1,2};
    const unsigned pin_generation[]={0,1};
    const int active[]={1,1};
    unsigned horizon=2;
    for(size_t i=0;i<2;++i)if(active[i]&&pin_generation[i]<horizon)horizon=pin_generation[i];
    size_t reclaimed=0;
    for(size_t i=0;i<2;++i)if(generations[i]<horizon)++reclaimed;
    printf("horizon=%u reclaim=%zu allow_next=%d\n",horizon,reclaimed,reclaimed>0);
}
