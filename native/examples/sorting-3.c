#include <stdio.h>

void show(const int *a, size_t n) {
  for (size_t i = 0; i < n; ++i)
    printf("%s%d", i ? " " : "", a[i]);
  puts("");
}
size_t partition(int *a, size_t n) {
  int pivot = a[n - 1];
  size_t boundary = 0;
  for (size_t j = 0; j + 1 < n; ++j)
    if (a[j] < pivot) {
      int t = a[j];
      a[j] = a[boundary];
      a[boundary++] = t;
    }
  a[n - 1] = a[boundary];
  a[boundary] = pivot;
  return boundary;
}

size_t quick(int *a, size_t n) {
  if (n < 2) return 0;
  size_t boundary = partition(a, n);
  size_t left = quick(a, boundary);
  size_t right = quick(a + boundary + 1, n - boundary - 1);
  return n - 1 + left + right;
}

int main(void) {
  int a[] = {5, 2, 4, 1, 3};
  quick(a, 5);
  show(a, 5);
  return 0;
}
