#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

enum { EMPTY, LIVE, DEAD };
typedef struct { int key, value; unsigned state; } Slot;
typedef struct { Slot *slots; size_t capacity; } Table;

size_t lookup(const Table *t, int key) {
  if (!t->capacity) return 0;
  size_t i = (unsigned)key % t->capacity;
  for (size_t k = 0; k < t->capacity; ++k) {
    Slot s = t->slots[i];
    if (s.state == EMPTY) break;
    if (s.state == LIVE && s.key == key) return i;
    if (++i == t->capacity) i = 0;
  }
  return t->capacity;
}

bool put(Table *t, int key, int value) {
  if (!t->capacity) return false;
  size_t i = lookup(t, key);
  if (i < t->capacity) {
    t->slots[i].value = value;
    return true;
  }
  i = (unsigned)key % t->capacity;
  for (size_t k = 0; k < t->capacity; ++k) {
    if (t->slots[i].state != LIVE) {
      t->slots[i] = (Slot){key, value, LIVE};
      return true;
    }
    if (++i == t->capacity) i = 0;
  }
  return false;
}

bool resize(Table *t, size_t capacity) {
  if (!capacity || capacity > SIZE_MAX / sizeof(Slot)) return false;
  Table next = {calloc(capacity, sizeof(Slot)), capacity};
  if (!next.slots) return false;
  for (size_t i = 0; i < t->capacity; ++i) {
    Slot s = t->slots[i];
    if (s.state == LIVE && !put(&next, s.key, s.value)) {
      free(next.slots);
      return false;
    }
  }
  free(t->slots);
  *t = next;
  return true;
}

int main(void) {
  int keys[] = {1, 9, 17};
  size_t old[3];
  Table t = {0};
  if (!resize(&t, 8)) return 1;
  for (size_t i = 0; i < 3; ++i) {
    if (!put(&t, keys[i], (int)(10 * (i + 1)))) {
      free(t.slots);
      return 1;
    }
    old[i] = lookup(&t, keys[i]);
  }
  if (!resize(&t, 16)) {
    free(t.slots);
    return 1;
  }
  for (size_t i = 0; i < 3; ++i) {
    size_t slot = lookup(&t, keys[i]);
    if (slot == t.capacity) {
      free(t.slots);
      return 1;
    }
    printf("key=%d old=%zu new=%zu value=%d\n", keys[i], old[i], slot,
           t.slots[slot].value);
  }
  size_t live = 0;
  for (size_t i = 0; i < t.capacity; ++i)
    if (t.slots[i].state == LIVE) ++live;
  printf("live=%zu capacity=%zu\n", live, t.capacity);
  free(t.slots);
  return 0;
}
