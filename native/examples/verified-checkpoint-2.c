#include <stdio.h>
int main(void){
    unsigned generation=2,base_generation=0,next_id=3;
    size_t log_bytes=47;
    const int verified=1;
    if(verified){base_generation=generation;log_bytes=4;next_id=1;}
    printf("base=%u generation=%u log=%zu next_id=%u\n",
        base_generation,generation,log_bytes,next_id);
    if(verified){++generation;log_bytes+=18;++next_id;}
    printf("later base=%u generation=%u log=%zu next_id=%u\n",
        base_generation,generation,log_bytes,next_id);
}
