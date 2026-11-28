#include <stdio.h>

enum { UNREACHABLE = 99 };

int main(void) {
  int coins[] = {1, 3, 4}, best[7];
  int target = 6;
  best[0] = 0;
  for (int x = 1; x <= 6; ++x) {
    best[x] = UNREACHABLE;
    for (size_t j = 0; j < 3; ++j) {
      int coin = coins[j];
      if (coin <= x && best[x - coin] != UNREACHABLE) {
        int candidate = best[x - coin] + 1;
        if (candidate < best[x]) best[x] = candidate;
      }
    }
  }
  for (int x = 0; x <= 6; ++x) {
    if (best[x] == UNREACHABLE) printf("%d unreachable\n", x);
    else printf("%d %d\n", x, best[x]);
  }
  if (best[target] == UNREACHABLE) puts("optimal=unreachable");
  else printf("optimal=%d\n", best[target]);
  return 0;
}
