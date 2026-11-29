#include <inttypes.h>
#include <stdio.h>
#include <string.h>
#include "parser.h"

int main(void) {
  Statement s = {0};
  bool good = parse("INSERT INTO people VALUES (1, 'Ada', 90);", &s);
  bool second = parse("SELECT * FROM people", &s);
  bool trailing = parse("SELECT * FROM people; garbage", &s);
  printf("valid=%d second_rejected=%d trailing=%d\n", good, !second, !trailing);
  printf("retained_insert=%d id=%" PRIu32 " name=%s score=%" PRIu32 "\n",
         s.kind == INSERT_STMT, s.row.id, s.row.name, s.row.score);
  return 0;
}
