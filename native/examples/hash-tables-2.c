#include <stdbool.h>
#include <stdio.h>

enum { HCAP = 8, EMPTY = 0, LIVE = 1, DEAD = 2 };
typedef struct {
  int key, value;
  unsigned state;
} Slot;
size_t bucket(int key) { return (unsigned)key % HCAP; }
int lookup(const Slot *table, int key) {
  for (size_t k = 0; k < HCAP; ++k) {
    size_t i = (bucket(key) + k) % HCAP;
    if (table[i].state == EMPTY)
      return -1;
    if (table[i].state == LIVE && table[i].key == key)
      return (int)i;
  }
  return -1;
}
bool put(Slot *table, int key, int value) {
  int existing = lookup(table, key);
  if (existing >= 0) {
    table[existing].value = value;
    return true;
  }
  for (size_t k = 0; k < HCAP; ++k) {
    size_t i = (bucket(key) + k) % HCAP;
    if (table[i].state != LIVE) {
      table[i] = (Slot){key, value, LIVE};
      return true;
    }
  }
  return false;
}
typedef struct Node {
  int key, value;
  const struct Node *next;
} Node;

const Node *chain_lookup(const Node *node, int key) {
  while (node && node->key != key) node = node->next;
  return node;
}

int main(void) {
  Slot table[HCAP] = {0};
  if (!put(table, 1, 10) || !put(table, 9, 90)) return 1;
  printf("one=%d nine=%d missing=%d\n", lookup(table, 1), lookup(table, 9),
         lookup(table, 17));
  Node first = {1, 10, NULL}, second = {9, 90, &first};
  const Node *buckets[HCAP] = {0};
  buckets[bucket(9)] = &second;
  const Node *a = chain_lookup(buckets[bucket(1)], 1);
  const Node *b = chain_lookup(buckets[bucket(9)], 9);
  if (!a || !b) return 1;
  printf("chained values=%d,%d\n", a->value, b->value);
  return 0;
}
