#include <stdio.h>
#include <string.h>
typedef struct { int id,score;const char *name; } Row;
int main(void){
    const Row replay={42,70,"Eve"};
    const Row candidate={42,71,"Eve"};
    const int save_ok=1,load_ok=1;
    int verified=save_ok&&load_ok&&replay.id==candidate.id&&
        replay.score==candidate.score&&!strcmp(replay.name,candidate.name);
    printf("verified=%d selected=%s log=%d\n",verified,verified?"candidate":"old",verified?4:47);
}
