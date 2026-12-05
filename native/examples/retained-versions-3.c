#include <stdio.h>
typedef struct { unsigned generation;size_t bytes; } State;
int main(void){
    State current={2,47},candidate={3,65};
    const size_t limit=64;
    int committed=candidate.bytes<=limit;
    if(committed)current=candidate;
    printf("committed=%d generation=%u log=%zu\n",committed,current.generation,current.bytes);
}
