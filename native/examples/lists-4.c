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
  if (!append(&v, 10) || !append(&v, 20)) {
    free(v.data);
    return 1;
  }
  size_t selected = 1;
  if (!append(&v, 30)) {
    free(v.data);
    return 1;
  }
  printf("reacquired=%d\n", v.data[selected]);
  free(v.data);
  return 0;
}
