#include <stdio.h>

typedef struct { size_t comparisons, shifts; } Work;

void insertion(int *a, size_t n, Work *work) {
  for (size_t i = 1; i < n; ++i) {
    int x = a[i];
    size_t j = i;
    while (j > 0) {
      ++work->comparisons;
      if (a[j - 1] <= x) break;
      a[j] = a[j - 1];
      --j;
      ++work->shifts;
    }
    a[j] = x;
  }
}

void merge_runs(const int *a, size_t m, size_t n, int *tmp,
                Work *work) {
  size_t i = 0, j = m, k = 0;
  while (i < m && j < n) {
    ++work->comparisons;
    tmp[k++] = a[i] <= a[j] ? a[i++] : a[j++];
  }
  while (i < m) tmp[k++] = a[i++];
  while (j < n) tmp[k++] = a[j++];
}

void merge_sort(int *a, int *tmp, size_t n, Work *work) {
  if (n < 2) return;
  size_t m = n / 2;
  merge_sort(a, tmp, m, work);
  merge_sort(a + m, tmp + m, n - m, work);
  merge_runs(a, m, n, tmp, work);
  for (size_t i = 0; i < n; ++i) a[i] = tmp[i];
}

void show(const int *a, size_t n) {
  for (size_t i = 0; i < n; ++i)
    printf("%s%d", i ? " " : "", a[i]);
  puts("");
}

int main(void) {
  int a[] = {4, 3, 2, 1}, b[] = {4, 3, 2, 1}, tmp[4];
  Work iw = {0, 0}, mw = {0, 0};
  insertion(a, 4, &iw);
  merge_sort(b, tmp, 4, &mw);
  show(a, 4);
  show(b, 4);
  printf("insertion comparisons=%zu shifts=%zu\n", iw.comparisons, iw.shifts);
  printf("merge comparisons=%zu\n", mw.comparisons);
  return 0;
}
