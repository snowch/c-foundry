#include <stdio.h>

void swap(int *a, int *b) {
    // TODO: exchange the values at these addresses.
}

int main(void) {
    int a, b;
    int count = scanf("%d %d", &a, &b);
    if (count == 1 && feof(stdin)) {
        swap(&a, &a);
        printf("%d\n", a);
    } else if (count == 2) {
        swap(&a, &b);
        printf("%d %d\n", a, b);
    } else {
        return 1;
    }
    return 0;
}
