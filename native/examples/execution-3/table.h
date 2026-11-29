#ifndef TABLE_H
#define TABLE_H
#include <stdint.h>
#include <stddef.h>
enum { TABLE_CAP = 8 };
typedef struct {
  uint32_t id;
  char name[32];
  uint32_t score;
} Row;
typedef struct {
  Row rows[TABLE_CAP];
  size_t count;
} Table;
typedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;
Status insert_row(Table *t, Row row);

void display(const Table *t);
#endif
