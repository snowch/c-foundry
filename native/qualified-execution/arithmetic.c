#include <limits.h>
#include <stdio.h>

/* One local numeric boundary diagnostic. Compile with nonrecovering
   UBSan before running the starter; do not use its result after a report. */
static int add_one(int value) {
    return value + 1; /* Repair: reject INT_MAX before adding. */
}

int main(void) {
    printf("normal=%d\n", add_one(7));
    fflush(stdout);
    printf("maximum=%d\n", add_one(INT_MAX));
    return 0;
}
