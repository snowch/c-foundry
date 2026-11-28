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

int main(void) {
  int a[] = {2, 4, 6, 8, 10};
  const size_t n = sizeof a / sizeof a[0];
  const int key = 8;
  size_t i = lower(a, n, key);
  printf("position=%zu found=%d\n", i, i < n && a[i] == key);
  return 0;
}
