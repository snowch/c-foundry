#include <inttypes.h>
#include <stdio.h>
#include <string.h>
#include "parser.h"

int main(void) {
  Statement s = {0};
  if (!parse("SELECT * FROM people WHERE id = 7;", &s)) return 1;
  printf("select=%d filtered=%d id=%" PRIu32 "\n",
         s.kind == SELECT_STMT, s.filtered, s.key);
  Statement insertion = {0};
  if (!parse("INSERT INTO people VALUES (1, 'Ada', 90);", &insertion)) return 1;
  printf("insert=%d id=%" PRIu32 " name=%s score=%" PRIu32 "\n",
         insertion.kind == INSERT_STMT, insertion.row.id,
         insertion.row.name, insertion.row.score);
  return 0;
}
