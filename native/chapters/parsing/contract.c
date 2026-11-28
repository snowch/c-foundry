/* Replace parsing-5 main.c with this independent contract test.
   It does not depend on printed diagnostics. */
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "parser.h"
#include "lexer.h"

static bool same_row(Row a, Row b) {
  return a.id == b.id && a.score == b.score && strcmp(a.name, b.name) == 0;
}
static bool same_statement(Statement a, Statement b) {
  return a.kind == b.kind && a.filtered == b.filtered && a.key == b.key &&
         same_row(a.row, b.row);
}

int main(void) {
  Error e;
  Statement sentinel = {SELECT_STMT, {33, "Sentinel", 88}, true, 17};
  struct { const char *text; Stage stage; size_t offset; const char *expected; } bad[] = {
    {"SELECT * FROM people", GRAMMAR, 20, "SEMI"},
    {"SELECT * FROM people; tail", GRAMMAR, 22, "END"},
    {"INSERT INTO people VALUES (1, 'unfinished", LEXICAL, 30, "STRING"},
    {"SELECT * FROM people WHERE id = 4294967296;", LEXICAL, 32, "NUMBER"},
    {"select * FROM people;", GRAMMAR, 0, "INSERT or SELECT"},
    {"SELECT * FROM people WHERE id = ;", GRAMMAR, 32, "NUMBER"},
    {"INSERT INTO people VALUES (1, 'Ada', 90;", GRAMMAR, 39, "RP"},
    {"SELECT * FROM people WHERE id = 5; SELECT", GRAMMAR, 35, "END"}
  };
  Table t = {.count = 0};
  assert(check_or_insert(&t, "INSERT INTO people VALUES (2, 'Grace', 80);").stage == ACCEPTED);
  Row original = {2, "Grace", 80};
  for (size_t i = 0; i < sizeof bad / sizeof *bad; ++i) {
    Statement s = sentinel;
    assert(!parse(bad[i].text, &s, &e));
    assert(e.stage == bad[i].stage && e.offset == bad[i].offset &&
           strcmp(e.expected, bad[i].expected) == 0);
    assert(same_statement(s, sentinel));
    e = check_or_insert(&t, bad[i].text);
    assert(e.stage == bad[i].stage && e.offset == bad[i].offset);
    assert(t.count == 1 && same_row(t.rows[0], original));
  }
  const char *schema[] = {"INSERT INTO people VALUES (0, 'Ada', 90);",
                          "INSERT INTO people VALUES (1, '', 90);"};
  for (size_t i = 0; i < sizeof schema / sizeof *schema; ++i) {
    Statement s;
    assert(parse(schema[i], &s, &e));
    assert(!validate(&s, &e) && e.stage == SCHEMA);
    assert(check_or_insert(&t, schema[i]).stage == SCHEMA);
    assert(t.count == 1 && same_row(t.rows[0], original));
  }
  Statement s = {0};
  assert(parse("SELECT * FROM people WHERE id = 0; \t\r\n", &s, &e));
  assert(s.kind == SELECT_STMT && s.filtered && s.key == 0 && validate(&s, &e));
  assert(parse("SELECT * FROM people;", &s, &e) && !s.filtered);
  assert(parse("INSERT INTO people VALUES (4294967295, 'O''Brien', 0);", &s, &e));
  assert(s.kind == INSERT_STMT && s.row.id == UINT32_MAX &&
         strcmp(s.row.name, "O'Brien") == 0 && s.row.score == 0 && validate(&s, &e));
  s.kind = (Kind)99;
  assert(!validate(&s, &e) && e.stage == SCHEMA);
  s.kind = INSERT_STMT;
  memset(s.row.name, 'a', sizeof s.row.name);
  assert(!validate(&s, &e) && e.stage == SCHEMA);
  e = check_or_insert(&t, "INSERT INTO people VALUES (2, 'Other', 9);");
  assert(e.stage == EXECUTION && strcmp(e.expected, "new key") == 0);
  assert(t.count == 1 && same_row(t.rows[0], original));
  for (uint32_t id = 3; id < 10; ++id)
    assert(insert_row(&t, (Row){id, "Name", id}) == OK);
  Table before = t;
  e = check_or_insert(&t, "INSERT INTO people VALUES (10, 'Ada', 90);");
  assert(e.stage == EXECUTION && strcmp(e.expected, "available capacity") == 0);
  assert(t.count == before.count);
  for (size_t i = 0; i < t.count; ++i) assert(same_row(t.rows[i], before.rows[i]));
  const char *inputs[] = {"abcdefghijklmnopqrstuvwxyzABCDE",
                          "abcdefghijklmnopqrstuvwxyzABCDEF",
                          "'abcdefghijklmnopqrstuvwxyzABCDE'",
                          "'abcdefghijklmnopqrstuvwxyzABCDEF'",
                          "'abcdefghijklmnopqrstuvwxyzABCD'''",
                          "'abcdefghijklmnopqrstuvwxyzABCDE'''",
                          "4294967295", "4294967296", "''", "?"};
  const Token kinds[] = {WORD, BAD, STRING, BAD, STRING, BAD, NUMBER, BAD, STRING, BAD};
  for (size_t i = 0; i < sizeof inputs / sizeof *inputs; ++i) {
    Lexer l = {.p = inputs[i]};
    assert(next(&l) == kinds[i]);
    if (kinds[i] == WORD || kinds[i] == STRING) {
      assert(strlen(l.text) == (i == 8 ? 0 : 31));
      assert(next(&l) == END);
    } else if (kinds[i] == NUMBER) assert(l.number == UINT32_MAX);
  }
  puts("parser contract passed");
  return 0;
}
