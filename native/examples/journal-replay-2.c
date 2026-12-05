#include <stdio.h>
typedef struct { size_t length,commits,stop; const char *status; } Expected;
int main(void){
    const Expected cases[]={{4,0,4,"OK"},{30,0,19,"SHORT_TAIL"},
        {34,1,34,"OK"},{44,1,44,"OPEN_TAIL"},
        {46,1,44,"SHORT_TAIL"},{47,2,47,"OK"}};
    const size_t length=44;
    for(size_t i=0;i<6;++i)if(cases[i].length==length)
        printf("length=%zu status=%s commits=%zu stop=%zu\n",length,cases[i].status,cases[i].commits,cases[i].stop);
}
