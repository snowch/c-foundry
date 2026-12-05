#include <stdio.h>
#include <stdlib.h>
typedef struct { int id; const char *name; int score; } Row;
static int by_id(const void *a,const void *b) {
    int x=((const Row *)a)->id,y=((const Row *)b)->id;
    return (x>y)-(x<y);
}
int main(void) {
    const Row rows[]={{30,"Ada",90},{10,"Lin",20},{50,"Eve",90},
        {20,"Bo",0},{40,"Mia",100},{60,"Kai",80},{70,"Jan",79},
        {80,"Ali",85},{90,"Rae",80}};
    Row result[9];size_t count=0;
    const int id_lo=20,id_hi=80,score_lo=80,score_hi=90;
    for(size_t i=0;i<9;++i) {
        Row r=rows[i];
        if(r.id>=id_lo&&r.id<=id_hi&&r.score>=score_lo&&r.score<=score_hi)
            result[count++]=r;
    }
    qsort(result,count,sizeof *result,by_id);
    for(size_t i=0;i<count;++i)
        printf("%d %s %d\n",result[i].id,result[i].name,result[i].score);
    printf("count=%zu\n",count);
}
