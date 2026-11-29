#include "portable.h"
#include <stdio.h>
#include <string.h>

int main(void) {
    PortTable source, copy;
    memset(&source, 0, sizeof source); memset(&copy, 0, sizeof copy);
    source.count = 1;
    source.rows[0].id = 7;
    strcpy(source.rows[0].name, "Ada");
    source.rows[0].score = 90;
    const unsigned char expected[48] = {
        [0]=0x54,[1]=0x44,[2]=0x42,[3]=0x31,[4]=1,[5]=40,[6]=1,
        [8]=7,[12]=0x41,[13]=0x64,[14]=0x61,[44]=90
    };
    unsigned char bytes[PORT_BYTES]; size_t size = 0;
    if (!port_encode(&source, bytes, sizeof bytes, &size)) return 1;
    bool exact = size == sizeof expected && memcmp(bytes, expected, sizeof expected) == 0;
    if (!port_decode(bytes, size, &copy)) return 1;
    bool same = copy.count == source.count && copy.rows[0].id == source.rows[0].id &&
        strcmp(copy.rows[0].name, source.rows[0].name) == 0 &&
        copy.rows[0].score == source.rows[0].score;
    printf("bytes=%zu exact_fixture=%d logical_roundtrip=%d\n", size, exact, same);
    return 0;
}
