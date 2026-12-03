#include <stdio.h>
#include <float.h>

int main(void) {
    if (FLT_RADIX != 2 || FLT_MANT_DIG != 24 || FLT_ROUNDS != 1) {
        puts("target outside example contract");
        return 0;
    }
    volatile float x = 16777216.0f;
    volatile float y = 1.0f;
    volatile float z = -16777216.0f;
    volatile float left = x + y;
    volatile float right = y + z;
    volatile float a = left + z;
    volatile float b = x + right;
    printf("left=%.0f right=%.0f\n", (double)a, (double)b);
    return 0;
}
