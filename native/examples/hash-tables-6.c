#include <limits.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

enum { EMPTY, LIVE, DEAD };
typedef struct { char *word; unsigned count, state; } Word;
typedef struct { Word *slots; size_t capacity, length; } Index;

uint32_t hash_text(const char *s) {
  uint32_t h = UINT32_C(2166136261);
  for (; *s; ++s) {
    h ^= (unsigned char)*s;
    h *= UINT32_C(16777619);
  }
  return h;
}

size_t find(const Index *index, const char *word) {
  if (!index->capacity) return 0;
  size_t i = hash_text(word) % index->capacity;
  for (size_t k = 0; k < index->capacity; ++k) {
    Word s = index->slots[i];
    if (s.state == EMPTY) break;
    if (s.state == LIVE && strcmp(s.word, word) == 0) return i;
    if (++i == index->capacity) i = 0;
  }
  return index->capacity;
}

size_t available(const Index *index, const char *word) {
  if (!index->capacity) return 0;
  size_t i = hash_text(word) % index->capacity;
  for (size_t k = 0; k < index->capacity; ++k) {
    if (index->slots[i].state != LIVE) return i;
    if (++i == index->capacity) i = 0;
  }
  return index->capacity;
}

bool increment(Index *index, const char *word) {
  size_t i = find(index, word);
  if (i < index->capacity) {
    if (index->slots[i].count == UINT_MAX) return false;
    ++index->slots[i].count;
    return true;
  }
  i = available(index, word);
  if (i == index->capacity) return false;
  size_t n = strlen(word);
  if (n == SIZE_MAX) return false;
  char *copy = malloc(n + 1);
  if (!copy) return false;
  memcpy(copy, word, n + 1);
  index->slots[i] = (Word){copy, 1, LIVE};
  ++index->length;
  return true;
}

unsigned frequency(const Index *index, const char *word) {
  size_t i = find(index, word);
  return i == index->capacity ? 0 : index->slots[i].count;
}

bool erase(Index *index, const char *word) {
  size_t i = find(index, word);
  if (i == index->capacity) return false;
  free(index->slots[i].word);
  index->slots[i] = (Word){NULL, 0, DEAD};
  --index->length;
  return true;
}

bool resize(Index *index, size_t cap) {
  if (!cap || cap < index->length || cap > SIZE_MAX / sizeof(Word)) return false;
  Index next = {calloc(cap, sizeof(Word)), cap, index->length};
  if (!next.slots) return false;
  for (size_t i = 0; i < index->capacity; ++i) {
    Word s = index->slots[i];
    if (s.state != LIVE) continue;
    size_t at = available(&next, s.word);
    if (at == cap) {
      free(next.slots);
      return false;
    }
    next.slots[at] = s;
  }
  free(index->slots);
  *index = next;
  return true;
}

void destroy(Index *index) {
  for (size_t i = 0; i < index->capacity; ++i)
    if (index->slots[i].state == LIVE) free(index->slots[i].word);
  free(index->slots);
  *index = (Index){0};
}

int main(void) {
  const char *tokens[] = {"red", "blue", "red", "green", "red"};
  Index index = {0};
  if (!resize(&index, 8)) return 1;
  for (size_t i = 0; i < sizeof tokens / sizeof tokens[0]; ++i) {
    if (!increment(&index, tokens[i])) {
      destroy(&index);
      return 1;
    }
  }
  if (!resize(&index, 16)) {
    destroy(&index);
    return 1;
  }
  printf("red=%u blue=%u green=%u absent=%u distinct=%zu\n",
         frequency(&index, "red"), frequency(&index, "blue"),
         frequency(&index, "green"), frequency(&index, "black"), index.length);
  destroy(&index);
  return 0;
}
