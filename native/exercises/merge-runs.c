#include <stdio.h>

void merge(const int *a, int m, const int *b, int n, int *out) {
    (void)a; (void)m; (void)b; (void)n; (void)out;
    // TODO: merge the two sorted runs into out.
}

int main(void) {
    int m, n, a[8], b[8], out[16] = {0};
    if (scanf("%d %d", &m, &n) != 2 || m < 0 || m > 8 || n < 0 || n > 8) return 1;
    for (int i = 0; i < m; ++i)
        if (scanf("%d", &a[i]) != 1) return 1;
    for (int j = 0; j < n; ++j)
        if (scanf("%d", &b[j]) != 1) return 1;
    merge(a, m, b, n, out);
    printf("merged:");
    for (int k = 0; k < m + n; ++k) printf(" %d", out[k]);
    puts("");
    return 0;
}
