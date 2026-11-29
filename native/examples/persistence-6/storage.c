#include "storage.h"
#include <inttypes.h>
#include <string.h>

Status insert_row(Table *t, Row row) {
  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;
  for (size_t i=0; i<t->count; ++i)
    if (t->rows[i].id == row.id) return DUPLICATE;
  if (t->count == TABLE_CAP) return FULL;
  t->rows[t->count++] = row;
  return OK;
}
bool same_rows(const Table *a, const Table *b) {
  if (a->count != b->count) return false;
  for (size_t i=0; i<a->count; ++i)
    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||
        strcmp(a->rows[i].name,b->rows[i].name)) return false;
  return true;
}
void display(const Table *t) {
  for (size_t i=0; i<t->count; ++i)
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t->rows[i].id,t->rows[i].name,t->rows[i].score);
}
bool save(FILE *f, const Table *table) {
  if (table->count > TABLE_CAP) return false;
  unsigned char bytes[TABLE_CAP][ROW_BYTES];
  for (size_t i=0; i<table->count; ++i) {
    if (!encode_row(bytes[i],&table->rows[i])) return false;
    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;
  }
  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};
  header[6]=(unsigned char)table->count;
  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;
  for (size_t i=0; i<table->count; ++i)
    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;
  return fflush(f)==0;
}
LoadStatus load(FILE *f, Table *out) {
  unsigned char header[HEADER_BYTES];
  if (fread(header,1,sizeof header,f)!=sizeof header)
    return ferror(f)?IO_ERROR:SHORT_HEADER;
  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||
      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)
    return BAD_HEADER;
  Table table={.count=0};
  for (size_t i=0; i<header[6]; ++i) {
    unsigned char bytes[ROW_BYTES];
    Row row;
    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;
    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;
    Status status=insert_row(&table,row);
    if (status==DUPLICATE) return DUPLICATE_ROW;
    if (status!=OK) return BAD_ROW;
  }
  if (fgetc(f)!=EOF) return TRAILING;
  if (ferror(f)) return IO_ERROR;
  *out=table;
  return LOAD_OK;
}
const char *load_name(LoadStatus status) {
  const char *names[]={"ok","short header","bad header","short row","bad row","duplicate row","trailing byte","I/O error"};
  return names[status];
}
