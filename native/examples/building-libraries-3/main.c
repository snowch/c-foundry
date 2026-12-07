#include "sample.h"
#include <stdio.h>
int main(void) {
    Sample *s = NULL;
    unsigned char value = 0;
    if (!sample_create(2, &s)) return 1;
    if (!sample_set(s, 1, 15) || !sample_get(s, 1, &value)) {
        sample_free(s);
        return 2;
    }
    int rejected = !sample_get(s, 2, &value);
    printf("value=%u rejected=%d retained=%d\n", (unsigned)value,
           rejected, value == 15);
    sample_free(s);
    return 0;
}
