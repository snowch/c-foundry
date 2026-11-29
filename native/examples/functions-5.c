#include <stdio.h>
#include <assert.h>
#include <stdarg.h>

int maximum(int a, int b) {
    if (a > b) return a;
    return b;
}

int bounded_total(int count, ...) {
    if (count < 0 || count > 4) return -1;
    va_list values, check;
    va_start(values, count);
    va_copy(check, values);

    int valid = 1;
    for (int i = 0; i < count; i++) {
        int value = va_arg(check, int);
        if (value < 0 || value > 100) valid = 0;
    }
    va_end(check);

    int total = 0;
    if (valid) {
        for (int i = 0; i < count; i++) {
            total += va_arg(values, int);
        }
    }
    va_end(values);
    return valid ? total : -1;
}

int main(void) {
    assert(maximum(5, 2) == 5);
    assert(maximum(-3, 0) == 0);
    assert(maximum(4, 4) == 4);
    puts("checks passed");
    signed char small = 3;
    short medium = 7;
    printf("total=%d\n", bounded_total(2, small, medium));
    printf("zero=%d\n", bounded_total(0));
    printf("limit=%d\n", bounded_total(4, 100, 100, 100, 100));
    printf("rejected=%d\n", bounded_total(5, 1, 2, 3, 4, 5));
    printf("bad value=%d\n", bounded_total(2, 3, 101));
    return 0;
}
