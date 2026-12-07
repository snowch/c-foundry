#include "sample.h"
#include "version.h"
#include <stdio.h>
int main(void) {
    if (sample_abi_version() != SAMPLE_ABI) return 1;
    Sample *s = NULL;
    unsigned char value = 0;
    if (!sample_create(2, &s)) return 2;
    Sample *held = s;
    if (sample_create(1, &s) || s != held) {
        if (s != held) sample_free(s);
        sample_free(held);
        return 4;
    }
    if (!sample_set(s, 1, 21) || !sample_get(s, 1, &value)) {
        sample_free(s);
        return 3;
    }
    printf("abi=%u value=%u\n", sample_abi_version(), (unsigned)value);
    sample_free(s);
    return 0;
}
