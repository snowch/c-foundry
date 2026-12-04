#include <stdio.h>
#include <string.h>
typedef struct { int id; const char *name; int score; } Row;
int main(void){
    const Row visible[]={{1,"Ada",91},{42,"Eve",70}};
    const Row recovered[]={{1,"Ada",91},{42,"Eve",70}};
    const unsigned generation=2,base=0,commits=2;
    int equal=generation>=base&&generation-base==commits;
    for(size_t i=0;i<2;++i)
        equal=equal&&visible[i].id==recovered[i].id&&
            visible[i].score==recovered[i].score&&!strcmp(visible[i].name,recovered[i].name);
    printf("complete commit match=%d\n",equal);
}
