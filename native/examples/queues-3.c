#include <stdbool.h>
#include <stdio.h>

enum { QCAP = 4 };
typedef struct {
  int data[QCAP];
  size_t head, count;
} Queue;
bool push(Queue *q, int x) {
  if (q->count == QCAP)
    return false;
  q->data[(q->head + q->count) % QCAP] = x;
  ++q->count;
  return true;
}
bool pop(Queue *q, int *out) {
  if (!q->count)
    return false;
  *out = q->data[q->head];
  q->head = (q->head + 1) % QCAP;
  --q->count;
  return true;
}

int main(void) {
  Queue q = {0};
  int x = 99;
  bool empty = pop(&q, &x);
  for (int i = 0; i < 4; ++i)
    push(&q, i);
  bool final_push_ok = push(&q, 8);
  printf("empty_ok=%d output=%d final_push_ok=%d count=%zu\n", empty, x, final_push_ok,
         q.count);
  while (pop(&q, &x))
    printf("%d%s", x, q.count ? " " : "");
  puts("");
  return 0;
}
