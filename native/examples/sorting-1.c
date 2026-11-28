#include <stdio.h>

void show(const int *a, size_t n) {
  for (size_t i = 0; i < n; ++i)
    printf("%s%d", i ? " " : "", a[i]);
  puts("");
}
size_t insertion(int *a, size_t n) {
  size_t moves = 0;
  for (size_t i = 1; i < n; ++i) {
    int x = a[i];
    size_t j = i;
    while (j && a[j - 1] > x) {
      a[j] = a[j - 1];
      --j;
      ++moves;
    }
    a[j] = x;
  }
  return moves;
}
typedef struct { size_t comparisons, swaps; } Work;

Work selection(int *a, size_t n) {
  Work work = {0, 0};
  for (size_t i = 0; i < n; ++i) {
    size_t least = i;
    for (size_t j = i + 1; j < n; ++j) {
      ++work.comparisons;
      if (a[j] < a[least]) least = j;
    }
    if (least != i) {
      int t = a[i];
      a[i] = a[least];
      a[least] = t;
      ++work.swaps;
    }
  }
  return work;
}

int main(void) {
  int a[] = {4, 1, 3, 2}, b[] = {4, 1, 3, 2};
  Work selection_work = selection(a, 4);
  size_t shifts = insertion(b, 4);
  show(a, 4);
  show(b, 4);
  printf("comparisons=%zu swaps=%zu shifts=%zu\n", selection_work.comparisons, selection_work.swaps, shifts);
  return 0;
}
