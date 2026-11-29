#include <limits.h>
#include <stdint.h>
#include <stdio.h>

#define FORCE_PORTABLE 1
#if !FORCE_PORTABLE && defined(__GNUC__) && defined(__SIZEOF_INT128__)
__extension__ typedef unsigned __int128 Wide;
#define BRANCH "extension"
#else
typedef uint64_t Wide;
#define BRANCH "uint64_fallback"
#endif

int main(void) {
  size_t threshold=64,storage_bits=sizeof(Wide)*CHAR_BIT;
  Wide maximum=UINT64_MAX;
  printf("branch=%s storage_bits=%zu threshold=%zu pass=%d preserves_uint64=%d\n",
         BRANCH,storage_bits,threshold,storage_bits>=threshold,maximum==UINT64_MAX);
  return 0;
}
