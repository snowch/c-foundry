#include <stdio.h>

unsigned factorial(unsigned n) {
  if (n < 2) return 1;
  return n * factorial(n - 1);
}

int main(void) {
  printf("zero=%u five=%u\n", factorial(0), factorial(5));
  return 0;
}
