#include <stdbool.h>
#include <stdio.h>

bool subset(const int *a, size_t n, size_t i, int remaining, size_t *calls) {
  ++*calls;
  if (remaining == 0)
    return true;
  if (i == n || remaining < 0)
    return false;
  return subset(a, n, i + 1, remaining - a[i], calls) ||
         subset(a, n, i + 1, remaining, calls);
}

int main(void) {
  int a[] = {2, 4, 7};
  size_t calls6 = 0, calls5 = 0;
  bool found6 = subset(a, 3, 0, 6, &calls6);
  bool found5 = subset(a, 3, 0, 5, &calls5);
  printf("target6=%d calls=%zu\n", found6, calls6);
  printf("target5=%d calls=%zu\n", found5, calls5);
  return 0;
}
