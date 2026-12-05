#include <stdio.h>
typedef struct { int id; int score; } CopiedField;
int main(void) {
    CopiedField live={10,20};
    CopiedField retained=live;
    live.score=88;
    CopiedField fresh=live;
    printf("retained %d:%d selected=%d\n",retained.id,retained.score,
           retained.score>=80 && retained.score<=90);
    printf("fresh %d:%d selected=%d\n",fresh.id,fresh.score,
           fresh.score>=80 && fresh.score<=90);
}
