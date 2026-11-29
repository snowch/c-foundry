#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

bool int_array_bytes(size_t count, size_t *bytes) {
    if (!count || count > SIZE_MAX / sizeof(int)) return false;
    *bytes = count * sizeof(int);
    return true;
}
int main(void) {
    _Static_assert(sizeof(int) > 1, "fixture requires multi-byte int");
    size_t count = SIZE_MAX, bytes = 77;
    bool accepted = int_array_bytes(count, &bytes);
    printf("oversize_rejected=%d output_preserved=%d\n", !accepted, bytes == 77);
    bytes = 77;
    bool zero = int_array_bytes(0, &bytes);
    printf("zero_rejected=%d output_preserved=%d\n", !zero, bytes == 77);
    size_t last = SIZE_MAX / sizeof(int);
    bool fits = int_array_bytes(last, &bytes);
    printf("last_fits=%d exact_product=%d\n", fits, bytes == last * sizeof(int));
    return 0;
}
