#include "portable.h"
#include <stdio.h>
#include <string.h>

int main(void) {
    unsigned char header[8] = {0x54, 0x44, 0x42, 0x31, 99, 40, 0, 0};
    PortTable live; memset(&live, 0, sizeof live);
    live.count = 1;
    live.rows[0].id = 9;
    strcpy(live.rows[0].name, "Keep");
    live.rows[0].score = 17;
    bool accepted = port_decode(header, sizeof header, &live);
    bool retained = live.count == 1 && live.rows[0].id == 9 &&
                    strcmp(live.rows[0].name, "Keep") == 0 && live.rows[0].score == 17;
    printf("accepted=%d preserved=%d count=%zu\n", accepted, retained, live.count);
    return 0;
}
