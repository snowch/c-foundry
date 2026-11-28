#include <stdio.h>

typedef struct { int key, origin; } Item;

void merge(const Item *a, int m, const Item *b, int n, Item *out) {
    (void)a; (void)m; (void)b; (void)n; (void)out;
    // TODO: merge the two sorted runs into out.
}

int main(void) {
    int m, n;
    Item a[8], b[8], out[16] = {{0, 0}};
    if (scanf("%d %d", &m, &n) != 2 || m < 0 || m > 8 || n < 0 || n > 8) return 1;
    for (int i = 0; i < m; ++i) {
        if (scanf("%d", &a[i].key) != 1) return 1;
        a[i].origin = i;
    }
    for (int j = 0; j < n; ++j) {
        if (scanf("%d", &b[j].key) != 1) return 1;
        b[j].origin = m + j;
    }
    merge(a, m, b, n, out);
    printf("merged:");
    for (int k = 0; k < m + n; ++k) printf(" %d[%d]", out[k].key, out[k].origin);
    puts("");
    return 0;
}
