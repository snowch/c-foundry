#include <stdio.h>

int main(void) {
  const size_t appends = 8;
  size_t cap = 0, moves = 0;
  for (size_t length = 0; length < appends; ++length) {
    if (length == cap) {
      moves += length;
      cap = cap ? cap * 2 : 1;
    }
  }
  printf("appends=%zu copied=%zu capacity=%zu\n", appends, moves, cap);
  return 0;
}
