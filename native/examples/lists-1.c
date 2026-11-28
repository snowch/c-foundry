#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

typedef struct {
  int *data;
  size_t length, capacity;
} Vector;
bool append(Vector *v, int x) {
  if (v->length == v->capacity) {
    if (v->capacity > SIZE_MAX / 2) return false;
    size_t cap = v->capacity ? v->capacity * 2 : 2;
    if (cap > SIZE_MAX / sizeof *v->data) return false;
    int *next = realloc(v->data, cap * sizeof *next);
    if (!next)
      return false;
    v->data = next;
    v->capacity = cap;
  }
  v->data[v->length] = x;
  ++v->length;
  return true;
}

int main(void) {
  Vector v = {0};
  for (int i = 1; i <= 5; ++i)
    if (!append(&v, i)) {
      free(v.data);
      return 1;
    }
  printf("length=%zu capacity=%zu last=%d\n", v.length, v.capacity, v.data[4]);
  free(v.data);
  return 0;
}
