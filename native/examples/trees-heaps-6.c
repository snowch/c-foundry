#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>

typedef struct { int priority, id; size_t sequence; } Task;
typedef struct { Task data[16]; size_t n, next_sequence; } Scheduler;

bool earlier(Task a, Task b) {
  if (a.priority != b.priority) return a.priority < b.priority;
  return a.sequence < b.sequence;
}

bool submit(Scheduler *h, int priority, int id) {
  if (h->n == 16 || h->next_sequence == SIZE_MAX) return false;
  Task value = {priority, id, h->next_sequence++};
  size_t i = h->n++;
  while (i && earlier(value, h->data[(i - 1) / 2])) {
    h->data[i] = h->data[(i - 1) / 2];
    i = (i - 1) / 2;
  }
  h->data[i] = value;
  return true;
}

bool take(Scheduler *h, Task *out) {
  if (!h->n) return false;
  *out = h->data[0];
  Task value = h->data[--h->n];
  if (!h->n) return true;
  size_t i = 0;
  while (i * 2 + 1 < h->n) {
    size_t child = i * 2 + 1;
    if (child + 1 < h->n && earlier(h->data[child + 1], h->data[child])) ++child;
    if (!earlier(h->data[child], value)) break;
    h->data[i] = h->data[child];
    i = child;
  }
  h->data[i] = value;
  return true;
}

int main(void) {
  Scheduler h = {0};
  if (!submit(&h, 2, 101) || !submit(&h, 1, 102) || !submit(&h, 1, 103)) return 1;
  Task task;
  while (take(&h, &task))
    printf("priority=%d sequence=%zu id=%d\n", task.priority, task.sequence, task.id);
  return 0;
}
