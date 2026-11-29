#include <stdint.h>

/* The arguments already have valid values of their exact-width types. */
int widen_signed(int8_t byte) {
    return byte;
}

int widen_unsigned(uint8_t byte) {
    return byte;
}
