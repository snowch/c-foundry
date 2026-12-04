#include <stdio.h>
#include <string.h>
struct Flags { unsigned ready:1; unsigned level:3; };
static void encode(struct Flags f,unsigned char bytes[2]){
    bytes[0]=(unsigned char)f.ready;
    bytes[1]=(unsigned char)f.level;
}
int main(void){
    struct Flags f={.level=5,.ready=1};
    unsigned char a[2],b[2],blank[2];
    encode(f,a);
    memcpy(b,a,sizeof b);
    memset(blank,0,sizeof blank);
    printf("encoded=%u,%u copy_equal=%d zero=%u,%u\n",
           (unsigned)a[0],(unsigned)a[1],memcmp(a,b,2)==0,
           (unsigned)blank[0],(unsigned)blank[1]);
    b[1]=0;
    printf("after_edit_equal=%d\n",memcmp(a,b,2)==0);
    return 0;
}
