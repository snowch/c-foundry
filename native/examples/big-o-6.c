#include <stdio.h>

int main(void) {
  int a[] = {3, 1, 4}, sum = 0;
  size_t n = sizeof a / sizeof a[0];
  for (size_t i = 0; i < n; ++i) {
    printf("before i=%zu sum=%d\n", i, sum);
    sum += a[i];
  }
  printf("total=%d\n", sum);
  return 0;
}
