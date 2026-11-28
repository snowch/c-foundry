#include <stdio.h>

int main(void) {
  for (size_t n = 1; n <= 4; n *= 2)
    printf("n=%zu count=%zu upper=%zu\n", n, 3 * n + 2, 5 * n);
  return 0;
}
