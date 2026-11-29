#include "codec.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  Row row = {513, "Ada", 90}, copy = {0};
  unsigned char bytes[ROW_BYTES];
  if (!encode_row(bytes,&row) || !decode_row(bytes,sizeof bytes,&copy)) return 1;
  printf("id_bytes=%u,%u,%u,%u row=%" PRIu32 ":%s:%" PRIu32 "\n",
         (unsigned)bytes[0],(unsigned)bytes[1],(unsigned)bytes[2],(unsigned)bytes[3],
         copy.id,copy.name,copy.score);
  return 0;
}
