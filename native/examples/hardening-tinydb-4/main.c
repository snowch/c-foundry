#include "portable.h"
#include <stdio.h>
#include <string.h>

int main(void) {
    unsigned char bytes[3] = {0};
    PortTable live; memset(&live, 0, sizeof live);
    live.count = 1;
    live.rows[0].id = 9;
    strcpy(live.rows[0].name, "Keep");
    live.rows[0].score = 17;
    bool rejected = !port_decode(bytes, sizeof bytes, &live);
    bool preserved = live.count == 1 && live.rows[0].id == 9 &&
        strcmp(live.rows[0].name, "Keep") == 0 && live.rows[0].score == 17;
    printf("short_rejected=%d output_preserved=%d\n", rejected, preserved);
    return 0;
}
