#include <stdio.h>
int main(void) {
    const int ids[]={30,10,50,20,40,60,70,80,90};
    const int scores[]={90,20,90,0,100,80,79,85,80};
    size_t id=0,score=0,both=0;
    const int id_lo=20,id_hi=80,score_lo=80,score_hi=90;
    for(size_t i=0;i<9;++i) {
        int a=ids[i]>=id_lo&&ids[i]<=id_hi;
        int b=scores[i]>=score_lo&&scores[i]<=score_hi;
        id+=(size_t)a;score+=(size_t)b;both+=(size_t)(a&&b);
    }
    printf("ID first=%zu score first=%zu final=%zu\n",id,score,both);
}
