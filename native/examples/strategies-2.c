#include <stdio.h>

int main(void) {
  int coins[] = {4, 3, 1}, remaining = 6, count = 0;
  int witness_count = 2;
  for (size_t i = 0; i < 3; ++i)
    while (remaining >= coins[i]) {
      printf("take %d\n", coins[i]);
      remaining -= coins[i];
      ++count;
    }
  printf("greedy=%d remaining=%d witness_count=%d\n", count, remaining, witness_count);
  return 0;
}
