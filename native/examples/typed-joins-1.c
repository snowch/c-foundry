#include <stdio.h>
typedef struct { int id, score; } Key;
int main(void) {
    const Key left[]={{30,90},{50,90},{60,80},{80,85}};
    const Key right[]={{2,80},{4,70},{6,85},{7,90},{9,90}};
    size_t pairs=0,comparisons=0;
    for(size_t i=0;i<4;++i)
        for(size_t j=0;j<5;++j) {
            ++comparisons;
            if(left[i].score==right[j].score) {
                printf("%d,%d:%d\n",left[i].id,right[j].id,left[i].score);
                ++pairs;
            }
        }
    printf("pairs=%zu comparisons=%zu\n",pairs,comparisons);
}
