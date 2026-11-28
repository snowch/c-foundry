#include <stdint.h>
#include <stdio.h>

enum { HCAP = 8 };
size_t bucket(int key) { return (unsigned)key % HCAP; }
uint32_t hash_text(const char *s) {
  uint32_t h = UINT32_C(2166136261);
  for (; *s; ++s) {
    h ^= (unsigned char)*s;
    h *= UINT32_C(16777619);
  }
  return h;
}

int main(void) {
  printf("bucket1=%zu bucket9=%zu same_text=%d\n", bucket(1), bucket(9),
         hash_text("cat") == hash_text("cat"));
  return 0;
}
