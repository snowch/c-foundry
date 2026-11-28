#include <stdio.h>

int partition(int *a, int n) {
    (void)a; (void)n;
    // TODO: partition around the original last value and return its index.
    return -1;
}

int main(void) {
    int n, a[8], original[8], matched[8] = {0};
    if (scanf("%d", &n) != 1 || n < 1 || n > 8) return 1;
    for (int i = 0; i < n; ++i) {
        if (scanf("%d", &a[i]) != 1) return 1;
        original[i] = a[i];
    }
    int pivot = a[n - 1];
    int position = partition(a, n);
    int valid = position >= 0 && position < n;
    if (valid) valid = a[position] == pivot;
    for (int i = 0; i < n; ++i) {
        if (i < position && a[i] >= pivot) valid = 0;
        if (i > position && a[i] < pivot) valid = 0;
        int j = 0;
        while (j < n && (matched[j] || original[j] != a[i])) ++j;
        if (j == n) valid = 0;
        else matched[j] = 1;
    }
    printf("position=%d valid=%d\n", position, valid);
    return 0;
}
