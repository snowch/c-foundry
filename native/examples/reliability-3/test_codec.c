#include "checks.h"
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
enum { ROW_BYTES=40 };
typedef struct { uint32_t id; char name[32]; uint32_t score; } Row;
static uint32_t get32(const unsigned char *in) {
  uint32_t value = 0;
  for (unsigned i = 0; i < 4; ++i)
    value |= (uint32_t)in[i] << (8 * i);
  return value;
}
bool decode_row(const unsigned char *in, size_t n, Row *out) {
  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)
    return false;
  Row row = {0};
  row.id = get32(in);
  memcpy(row.name, in + 4, 32);
  row.score = get32(in + 36);
  *out = row;
  return true;
}

static bool same(const Row *a,const Row *b) {
    return a->id==b->id && a->score==b->score &&
           memcmp(a->name,b->name,sizeof a->name)==0;
}
bool test_codec(void) {
    const unsigned char bytes[ROW_BYTES]={7,0,0,0,'A','d','a',0,[36]=55};
    const Row sentinel={9,"Keep",99}, expected={7,"Ada",55};
    unsigned count=0;
    for(size_t n=0;n<ROW_BYTES;++n) {
        Row out=sentinel;
        if(decode_row(bytes,n,&out) || !same(&out,&sentinel)) {
            fprintf(stderr,"row prefix %zu mismatch\n",n);
            return false;
        }
        ++count;
    }
    Row out=sentinel;
    if(!decode_row(bytes,ROW_BYTES,&out) || !same(&out,&expected)) return false;
    const unsigned char absent_id[ROW_BYTES]={0,0,0,0,'A','d','a',0,[36]=55};
    out=sentinel;
    if(decode_row(absent_id,ROW_BYTES,&out) || !same(&out,&sentinel)) return false;
    printf("short_records=%u valid_record=1 missing_id_preserved=1\n",count);
    return true;
}
