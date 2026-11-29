#include <stdio.h>
#include <stddef.h>

int increment_and_return(int *p);
int branch_choice(int x);
int read_index(const int *values, size_t index);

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
    return 0;
}
