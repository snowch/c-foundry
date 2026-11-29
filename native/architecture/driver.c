#include <stdio.h>

int increment_and_return(int *p);
int branch_choice(int x);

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
    return 0;
}
