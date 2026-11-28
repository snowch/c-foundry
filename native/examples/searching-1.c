#include <stdio.h>

int main(void) {
  int a[] = {8, 3, 8};
  const size_t n = sizeof a / sizeof a[0];
  const int key = 8;
  size_t found = n;
  for (size_t i = 0; i < n; ++i)
    if (a[i] == key) {
      found = i;
      break;
    }
  printf("first=%zu\n", found);
  return 0;
}
