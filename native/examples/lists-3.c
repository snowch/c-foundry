#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>

typedef struct Node {
  int value;
  struct Node *next;
} Node;
bool remove_value(Node **head, int x) {
  for (Node **link = head; *link; link = &(*link)->next)
    if ((*link)->value == x) {
      Node *old = *link;
      *link = old->next;
      free(old);
      return true;
    }
  return false;
}

int main(void) {
  Node *head = NULL;
  for (int x = 3; x >= 1; --x) {
    Node *n = malloc(sizeof *n);
    if (!n) {
      while (head) {
        Node *next = head->next;
        free(head);
        head = next;
      }
      return 1;
    }
    *n = (Node){x, head};
    head = n;
  }
  bool removed = remove_value(&head, 2);
  printf("removed=%d\n", removed);
  for (Node *n = head; n; n = n->next)
    printf("%d%s", n->value, n->next ? " " : "");
  puts("");
  while (head) {
    Node *next = head->next;
    free(head);
    head = next;
  }
  return 0;
}
