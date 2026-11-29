#ifndef CODEC_H
#define CODEC_H
#include <limits.h>
#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>
_Static_assert(CHAR_BIT == 8, "TDB1 requires eight-bit bytes");
enum { ROW_BYTES = 40, HEADER_BYTES = 8 };
typedef struct {
  uint32_t id;
  char name[32];
  uint32_t score;
} Row;
bool encode_row(unsigned char *out, const Row *row);
bool decode_row(const unsigned char *in, size_t n, Row *out);
#endif
