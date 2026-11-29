#include <stdio.h>
#include <stddef.h>
#include <stdint.h>
#include <limits.h>
#include <string.h>

int increment_and_return(int *p);
int branch_choice(int x);
int read_index(const int *values, size_t index);
int widen_signed(int8_t byte);
int widen_unsigned(uint8_t byte);

int main(void) {
    int cell = 10;
    int result = increment_and_return(&cell);
    printf("pointer: cell=%d return=%d\n", cell, result);
    cell = -2;
    result = increment_and_return(&cell);
    printf("pointer transfer: cell=%d return=%d\n", cell, result);
    printf("branch: x=3 return=%d\n", branch_choice(3));
    printf("branch: x=4 return=%d\n", branch_choice(4));
    printf("branch transfer: x=0 return=%d\n", branch_choice(0));
    const int values[] = {11, 22, 33, 44};
    printf("stride: int_bytes=%zu index=0 value=%d\n", sizeof values[0], read_index(values, 0));
    printf("stride: int_bytes=%zu index=2 value=%d\n", sizeof values[0], read_index(values, 2));
    printf("stride transfer: int_bytes=%zu index=3 value=%d\n", sizeof values[0], read_index(values, 3));
    const int8_t signed_bytes[] = {0, 127, -128, -1};
    const uint8_t unsigned_bytes[] = {0, 127, 128, 255};
    printf("width: char_bits=%d int_bits=%zu\n", CHAR_BIT, sizeof(int) * (size_t)CHAR_BIT);
    for (size_t i = 0; i < sizeof signed_bytes / sizeof signed_bytes[0]; ++i) {
        uint8_t pattern;
        memcpy(&pattern, &signed_bytes[i], sizeof pattern);
        if (pattern != unsigned_bytes[i]) return 1;
        printf("width: byte=%02x signed=%d unsigned=%d\n",
               (unsigned)pattern, widen_signed(signed_bytes[i]),
               widen_unsigned(unsigned_bytes[i]));
    }
    /* Every conversion below is in range; no out-of-range signed cast. */
    for (unsigned i = 0; i < 256; ++i) {
        int expected = i < 128 ? (int)i : (int)i - 256;
        int8_t signed_byte = (int8_t)expected;
        uint8_t unsigned_byte = (uint8_t)i, pattern;
        memcpy(&pattern, &signed_byte, sizeof pattern);
        if (pattern != unsigned_byte || widen_signed(signed_byte) != expected ||
            widen_unsigned(unsigned_byte) != (int)i) return 1;
    }
    puts("width: complete byte cases=256");
    return 0;
}
