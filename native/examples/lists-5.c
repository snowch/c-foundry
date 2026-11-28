#include <stdio.h>

typedef struct Node {
  int value;
  struct Node *next;
} Node;

int main(void) {
  Node nodes[] = {{4, NULL}, {5, NULL}, {6, NULL}};
  nodes[0].next = &nodes[1];
  nodes[1].next = &nodes[2];
  Node *n = nodes;
  size_t target = 2, steps = 0;
  while (steps < target) {
    n = n->next;
    ++steps;
  }
  printf("value=%d link_steps=%zu indexed=%d\n", n->value, steps,
         nodes[target].value);
  return 0;
}
