#include <stdio.h>
typedef struct { int id, score; } Key;
static size_t end(const Key *r,size_t n,size_t first) {
    size_t i=first+1;
    while(i<n&&r[i].score==r[first].score)++i;
    return i;
}
int main(void) {
    const Key left[]={{60,80},{80,85},{30,90},{50,90}};
    const Key right[]={{4,70},{2,80},{6,85},{7,90},{9,90}};
    size_t i=0,j=0,pairs=0,heads=0;
    while(i<4&&j<5) {
        ++heads;
        if(left[i].score<right[j].score)i=end(left,4,i);
        else if(left[i].score>right[j].score)j=end(right,5,j);
        else {
            size_t xend=end(left,4,i),yend=end(right,5,j);
            for(size_t x=i;x<xend;++x)
                for(size_t y=j;y<yend;++y) {
                    printf("%d,%d:%d\n",left[x].id,right[y].id,left[x].score);++pairs;
                }
            i=xend;j=yend;
        }
    }
    printf("pairs=%zu run heads=%zu\n",pairs,heads);
}
