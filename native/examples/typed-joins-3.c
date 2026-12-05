#include <stdio.h>
typedef struct { int id, score; } Key;
enum { BUCKETS=4, CAPACITY=16 };
int main(void) {
    const Key left[]={{10,84},{20,100},{30,80},{40,80}};
    const Key right[]={{2,80},{4,81},{6,100},{7,84},{9,88}};
    size_t head[BUCKETS],next[CAPACITY];
    const size_t none=CAPACITY;
    size_t probes=0,pairs=0;
    for(size_t i=0;i<BUCKETS;++i)head[i]=none;
    for(size_t i=0;i<5;++i) {
        size_t b=(size_t)right[i].score%BUCKETS;
        next[i]=head[b];head[b]=i;
    }
    for(size_t i=0;i<4;++i) {
        size_t b=(size_t)left[i].score%BUCKETS;
        for(size_t k=head[b];k!=none;k=next[k]) {
            ++probes;
            if(left[i].score==right[k].score) {
                printf("%d,%d:%d\n",left[i].id,right[k].id,left[i].score);
                ++pairs;
            }
        }
    }
    printf("build=5 probes=%zu pairs=%zu index_slots=%d\n",probes,pairs,BUCKETS+CAPACITY);
}
