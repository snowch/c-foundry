#include <stdio.h>

size_t lower(const int *a, size_t n, int key) {
  size_t lo = 0, hi = n;
  while (lo < hi) {
    size_t mid = lo + (hi - lo) / 2;
    if (a[mid] < key)
      lo = mid + 1;
    else
      hi = mid;
  }
  return lo;
}
size_t upper(const int *a, size_t n, int key) {
  size_t lo = 0, hi = n;
  while (lo < hi) {
    size_t mid = lo + (hi - lo) / 2;
    if (a[mid] <= key)
      lo = mid + 1;
    else
      hi = mid;
  }
  return lo;
}

int main(void) {
  int a[] = {1, 3, 3, 3, 8};
  const size_t n = sizeof a / sizeof a[0];
  const int key = 3;
  size_t lo = lower(a, n, key), hi = upper(a, n, key);
  printf("range=[%zu,%zu) count=%zu\n", lo, hi, hi - lo);
  return 0;
}
