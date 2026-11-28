#include <stdbool.h>
#include <stdio.h>

enum { CAP = 3 };
typedef struct { int data[CAP]; size_t count; } Stack;

bool push(Stack *s, int value) {
  if (s->count == CAP) return false;
  s->data[s->count++] = value;
  return true;
}

bool pop(Stack *s, int *out) {
  if (!s->count) return false;
  *out = s->data[--s->count];
  return true;
}

int main(void) {
  Stack s = {0};
  int out = 0;
  if (!push(&s, 10) || !push(&s, 20) || !pop(&s, &out)) return 1;
  printf("popped=%d remaining=%zu\n", out, s.count);
  return 0;
}
