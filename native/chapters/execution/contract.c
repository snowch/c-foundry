/* Replace execution-6 main.c with this independent contract fixture. */
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "executor.h"

static bool same_row(Row a, Row b) {
  return a.id == b.id && a.score == b.score && strcmp(a.name,b.name)==0;
}
static bool same_result(Result a, Result b) {
  if (a.count != b.count) return false;
  for (size_t i=0; i<a.count; ++i) if (!same_row(a.rows[i],b.rows[i])) return false;
  return true;
}
static bool same_table(Table a, Table b) {
  if (a.count != b.count) return false;
  for (size_t i=0; i<a.count; ++i) if (!same_row(a.rows[i],b.rows[i])) return false;
  return true;
}
static Result reference(Result in, size_t limit) {
  Result out = {.count=0};
  bool used[TABLE_CAP] = {false};
  while (out.count < limit && out.count < in.count) {
    size_t best = in.count;
    for (size_t i=0; i<in.count; ++i) {
      if (used[i]) continue;
      if (best == in.count || in.rows[i].score < in.rows[best].score ||
          (in.rows[i].score == in.rows[best].score && in.rows[i].id < in.rows[best].id))
        best = i;
    }
    assert(best < in.count);
    used[best] = true;
    out.rows[out.count++] = in.rows[best];
  }
  return out;
}

int main(void) {
  Table t = {.count=0};
  Result result = {.count=0};
  assert(query(&t,"SELECT * FROM people;",&result).stage==ACCEPTED && result.count==0);
  assert(query(&t,"INSERT INTO people VALUES (3, 'Ken', 90);",&result).stage==ACCEPTED);
  assert(query(&t,"INSERT INTO people VALUES (1, 'Ada', 90);",&result).stage==ACCEPTED);
  assert(query(&t,"INSERT INTO people VALUES (2, 'Grace', 80);",&result).stage==ACCEPTED);
  assert(result.count==0);
  Table expected = {.rows={{3,"Ken",90},{1,"Ada",90},{2,"Grace",80}},.count=3};
  assert(same_table(t,expected));
  assert(query(&t,"SELECT * FROM people;",&result).stage==ACCEPTED);
  Result rows = {.rows={{3,"Ken",90},{1,"Ada",90},{2,"Grace",80}},.count=3};
  assert(same_result(result,rows) && same_table(t,expected));
  result.rows[0].name[0]='X';
  assert(same_table(t,expected));
  assert(query(&t,"SELECT * FROM people WHERE id = 1;",&result).stage==ACCEPTED);
  assert(result.count==1 && same_row(result.rows[0],expected.rows[1]));
  Result retained=result;
  struct { const char *sql; Stage stage; } bad[]={
    {"INSERT INTO people VALUES (4, 'New', 9;",GRAMMAR},
    {"INSERT INTO people VALUES (0, 'New', 9);",SCHEMA},
    {"INSERT INTO people VALUES (4, '', 9);",SCHEMA},
    {"INSERT INTO people VALUES (1, 'New', 9);",EXECUTION},
    {"SELECT * FROM people ORDER BY score LIMIT 2;",GRAMMAR}
  };
  for (size_t i=0; i<sizeof bad/sizeof *bad; ++i) {
    assert(query(&t,bad[i].sql,&result).stage==bad[i].stage);
    assert(same_table(t,expected) && same_result(result,retained));
  }
  Statement invalid={.kind=(Kind)99};
  assert(execute(&t,&invalid,&result).stage==SCHEMA);
  assert(same_table(t,expected)&&same_result(result,retained));
  assert(query(&t,"SELECT * FROM people WHERE id = 99;",&result).stage==ACCEPTED);
  assert(result.count==0 && same_table(t,expected));
  for (uint32_t id=4; id<=TABLE_CAP; ++id)
    assert(insert_row(&t,(Row){id,"Extra",id})==OK);
  expected=t;
  retained=result;
  assert(query(&t,"INSERT INTO people VALUES (9, 'Full', 0);",&result).stage==EXECUTION);
  assert(same_table(t,expected)&&same_result(result,retained));

  Row fixture[]={{4,"D",UINT32_MAX},{1,"A",90},{2,"B",80},{3,"C",90}};
  size_t checks=0;
  for (size_t a=0;a<4;++a) for (size_t b=0;b<4;++b)
    for (size_t c=0;c<4;++c) for (size_t d=0;d<4;++d) {
      if (a==b||a==c||a==d||b==c||b==d||c==d) continue;
      size_t order[]={a,b,c,d};
      for (size_t n=0;n<=4;++n) for (size_t limit=0;limit<=5;++limit) {
        Result input = {.count=n};
        for (size_t i=0;i<n;++i) input.rows[i]=fixture[order[i]];
        Result actual=input, want=reference(input,limit);
        order_limit(&actual,limit);
        assert(same_result(actual,want));
        ++checks;
      }
    }
  assert(checks==720);
  puts("execution contract passed; order checks=720");
  return 0;
}
