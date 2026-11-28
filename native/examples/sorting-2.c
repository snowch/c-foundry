#include <stdio.h>

void show(const int *a, size_t n) {
  for (size_t i = 0; i < n; ++i)
    printf("%s%d", i ? " " : "", a[i]);
  puts("");
}
void merge_runs(const int *a, size_t m, size_t n, int *tmp) {
  size_t i = 0, j = m, k = 0;
  while (i < m && j < n)
    tmp[k++] = a[i] <= a[j] ? a[i++] : a[j++];
  while (i < m)
    tmp[k++] = a[i++];
  while (j < n)
    tmp[k++] = a[j++];
}

void merge_sort(int *a, int *tmp, size_t n) {
  if (n < 2)
    return;
  size_t m = n / 2;
  merge_sort(a, tmp, m);
  merge_sort(a + m, tmp + m, n - m);
  merge_runs(a, m, n, tmp);
  for (size_t k = 0; k < n; ++k)
    a[k] = tmp[k];
}

int main(void) {
  int a[] = {5, 1, 4, 1, 3}, tmp[5];
  merge_sort(a, tmp, 5);
  show(a, 5);
  return 0;
}
