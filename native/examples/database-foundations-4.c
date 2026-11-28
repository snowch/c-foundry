#include <stdbool.h>
#include <inttypes.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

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
int find_row(const Table *t, uint32_t id) {
  for (size_t i = 0; i < t->count; ++i)
    if (t->rows[i].id == id)
      return (int)i;
  return -1;
}
Status insert_row(Table *t, Row row) {
  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)
    return INVALID;
  if (find_row(t, row.id) >= 0)
    return DUPLICATE;
  if (t->count == TABLE_CAP)
    return FULL;
  t->rows[t->count++] = row;
  return OK;
}
void display(const Table *t) {
  for (size_t i = 0; i < t->count; ++i)
    printf("%" PRIu32 " | %s | %" PRIu32 "\n",
           t->rows[i].id, t->rows[i].name, t->rows[i].score);
}

typedef enum { END, LINE, TOO_LONG, INVALID_LINE, IO_ERROR } ReadStatus;

ReadStatus read_line(char line[65]) {
  size_t n = 0;
  bool long_line = false, invalid = false;
  int ch;
  while ((ch = getchar()) != EOF && ch != '\n') {
    if (n < 64) line[n++] = (char)ch;
    else long_line = true;
    if (ch == 0) invalid = true;
  }
  if (ch == EOF && ferror(stdin)) return IO_ERROR;
  if (ch == EOF && n == 0 && !long_line) return END;
  if (ch == '\n' && n && line[n - 1] == '\r') --n;
  if (long_line || n > 63) return TOO_LONG;
  for (size_t i = 0; i < n; ++i)
    if (line[i] == '\r') invalid = true;
  if (invalid) return INVALID_LINE;
  line[n] = 0;
  return LINE;
}

void command(Table *t, const char *line) {
  if (strcmp(line, "insert-demo") == 0)
    puts(insert_row(t, (Row){1, "Ada", 90}) == OK ? "inserted" : "rejected");
  else if (strcmp(line, "select") == 0)
    display(t);
  else
    puts("unknown command");
}

int main(void) {
  Table t = {.count = 0};
  char line[65];
  for (;;) {
    ReadStatus status = read_line(line);
    if (status == END) break;
    if (status == IO_ERROR) return 1;
    if (status == TOO_LONG) puts("line too long");
    else if (status == INVALID_LINE) puts("invalid line");
    else command(&t, line);
  }
  return 0;
}
