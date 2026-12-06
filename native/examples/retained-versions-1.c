#include <stdio.h>
typedef struct { int id,score; } Row;
static unsigned selected(const Row *rows,size_t n){
    unsigned sum=0;
    for(size_t i=0;i<n;++i)if(rows[i].score>=80&&rows[i].score<=100)sum+=(unsigned)rows[i].score;
    return sum;
}
int main(void){
    const Row old[]={{30,90},{10,80},{50,70}};
    Row fresh[]={{30,91},{50,70},{42,88}};
    printf("g0 sum=%u\ng1 sum=%u\n",selected(old,3),selected(fresh,3));
}
