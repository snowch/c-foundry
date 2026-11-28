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
  printf("empty=%zu\n", lower(NULL, 0, 7));
  int a[] = {7};
  const size_t n = sizeof a / sizeof a[0];
  const int key = 8;
  size_t position = lower(a, n, key);
  printf("before=%zu after=%zu\n", lower(a, n, 6), position);
  return 0;
}
