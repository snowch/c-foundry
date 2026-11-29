#include "version.h"
#include <stdio.h>

int main(void) {
    Version versions[]={{10,1,3},{20,3,0}};
    int absent=77,old=0,current=0;
    bool missing=!snapshot_read(versions,2,0,&absent);
    if(!snapshot_read(versions,2,2,&old) ||
       !snapshot_read(versions,2,3,&current)) return 1;
    printf("snapshot0_missing=%d preserved=%d\n",missing,absent==77);
    printf("snapshot2=%d snapshot3=%d\n",old,current);
    return 0;
}
