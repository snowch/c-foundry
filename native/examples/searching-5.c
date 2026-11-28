#include <stdio.h>

typedef struct {
  int id;
  const char *name;
} Row;
size_t find_id(const Row *rows, size_t n, int id) {
  size_t lo = 0, hi = n;
  while (lo < hi) {
    size_t mid = lo + (hi - lo) / 2;
    if (rows[mid].id < id)
      lo = mid + 1;
    else
      hi = mid;
  }
  return lo;
}

int main(void) {
  Row rows[] = {{2, "Ada"}, {5, "Grace"}, {9, "Linus"}};
  const size_t n = sizeof rows / sizeof rows[0];
  const int key = 5;
  size_t i = find_id(rows, n, key);
  if (i < n && rows[i].id == key)
    printf("%d %s\n", rows[i].id, rows[i].name);
  else
    puts("not found");
  return 0;
}
