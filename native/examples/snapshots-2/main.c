#include "version.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
    Version versions[]={{10,1,3},{20,3,0}};
    for(uint64_t s=0;s<=4;++s) {
        int out=77;
        bool found=snapshot_read(versions,2,s,&out);
        printf("snapshot=%" PRIu64 " old=%d new=%d found=%d value=%d\n",
            s,visible(&versions[0],s),visible(&versions[1],s),found,out);
    }
    return 0;
}
