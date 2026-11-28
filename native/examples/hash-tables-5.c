#include <stdbool.h>
#include <stdio.h>

enum { HCAP = 8, EMPTY = 0, LIVE = 1, DEAD = 2 };
typedef struct {
  int key, value;
  unsigned state;
} Slot;
size_t bucket(int key) { return (unsigned)key % HCAP; }
int lookup(const Slot *table, int key, size_t *probes) {
  *probes = 0;
  for (size_t k = 0; k < HCAP; ++k) {
    ++*probes;
    size_t i = (bucket(key) + k) % HCAP;
    if (table[i].state == EMPTY)
      return -1;
    if (table[i].state == LIVE && table[i].key == key)
      return (int)i;
  }
  return -1;
}
bool put(Slot *table, int key, int value) {
  size_t probes;
  int existing = lookup(table, key, &probes);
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
int main(void) {
  Slot table[HCAP] = {0};
  if (!put(table, 1, 1) || !put(table, 9, 2) || !put(table, 17, 3)) return 1;
  size_t probes;
  int found = lookup(table, 25, &probes);
  printf("slot=%d absent_probes=%zu\n", found, probes);
  return 0;
}
