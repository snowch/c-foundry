#include "checks.h"
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
typedef struct { uint32_t id; char name[32]; uint32_t score; } Row;
typedef enum {
  END,
  WORD,
  NUMBER,
  STRING,
  SEMI,
  LP,
  RP,
  COMMA,
  STAR,
  EQUAL,
  BAD
} Token;
typedef struct {
  const char *p;
  char text[32];
  uint32_t number;
} Lexer;
Token next(Lexer *l) {
  while (*l->p == ' ' || *l->p == '\t' || *l->p == '\n' || *l->p == '\r')
    ++l->p;
  unsigned char ch = (unsigned char)*l->p;
  l->text[0] = 0;
  if (!ch)
    return END;
  if (ch >= '0' && ch <= '9') {
    uint32_t n = 0;
    do {
      unsigned digit = (unsigned)(*l->p - '0');
      if (n > (UINT32_MAX - digit) / 10)
        return BAD;
      n = n * 10 + digit;
      ++l->p;
    } while (*l->p >= '0' && *l->p <= '9');
    l->number = n;
    return NUMBER;
  }
  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {
    size_t n = 0;
    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||
           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {
      if (n + 1 == sizeof l->text)
        return BAD;
      l->text[n++] = *l->p++;
    }
    l->text[n] = 0;
    return WORD;
  }
  ++l->p;
  if (ch == '\'') {
    size_t n = 0;
    for (;;) {
      if (!*l->p)
        return BAD;
      if (*l->p == '\'' && l->p[1] != '\'') {
        ++l->p;
        l->text[n] = 0;
        return STRING;
      }
      if (n + 1 == sizeof l->text)
        return BAD;
      l->text[n++] = *l->p;
      if (*l->p == '\'')
        ++l->p;
      ++l->p;
    }
  }
  switch (ch) {
  case ';':
    return SEMI;
  case '(':
    return LP;
  case ')':
    return RP;
  case ',':
    return COMMA;
  case '*':
    return STAR;
  case '=':
    return EQUAL;
  default:
    return BAD;
  }
}
bool keyword(Lexer *l, const char *word) {
  return next(l) == WORD && strcmp(l->text, word) == 0;
}
typedef enum { INSERT_STMT, SELECT_STMT } Kind;
typedef struct {
  Kind kind;
  Row row;
  bool filtered;
  uint32_t key;
} Statement;
bool parse(const char *sql, Statement *out) {
  Lexer l = {sql, {0}, 0};
  Statement s = {0};
  if (next(&l) != WORD)
    return false;
  if (strcmp(l.text, "INSERT") == 0) {
    s.kind = INSERT_STMT;
    if (!keyword(&l, "INTO") || !keyword(&l, "people") ||
        !keyword(&l, "VALUES") || next(&l) != LP || next(&l) != NUMBER)
      return false;
    s.row.id = l.number;
    if (next(&l) != COMMA || next(&l) != STRING)
      return false;
    memcpy(s.row.name, l.text, sizeof s.row.name);
    if (next(&l) != COMMA || next(&l) != NUMBER)
      return false;
    s.row.score = l.number;
    if (next(&l) != RP || next(&l) != SEMI || next(&l) != END)
      return false;
  } else if (strcmp(l.text, "SELECT") == 0) {
    s.kind = SELECT_STMT;
    if (next(&l) != STAR || !keyword(&l, "FROM") || !keyword(&l, "people"))
      return false;
    Token t = next(&l);
    if (t == WORD && strcmp(l.text, "WHERE") == 0) {
      if (!keyword(&l, "id") || next(&l) != EQUAL || next(&l) != NUMBER)
        return false;
      s.filtered = true;
      s.key = l.number;
      t = next(&l);
    }
    if (t != SEMI || next(&l) != END)
      return false;
  } else
    return false;
  *out = s;
  return true;
}
bool validate(const Statement *s) {
  return s->kind != INSERT_STMT || (s->row.id > 0 && s->row.name[0] != 0);
}


static bool same(const Statement *a,const Statement *b) {
    return a->kind==b->kind && a->row.id==b->row.id &&
           memcmp(a->row.name,b->row.name,sizeof a->row.name)==0 &&
           a->row.score==b->row.score && a->filtered==b->filtered && a->key==b->key;
}
bool test_parser(void) {
    const Statement sentinel={.kind=INSERT_STMT,.row={9,"Keep",99},.filtered=true,.key=8};
    unsigned accepted=0,rejected=0;
    for(unsigned i=1;i<=128;++i) {
        char good[64], incomplete[64];
        int a=snprintf(good,sizeof good,"SELECT * FROM people WHERE id = %u;",i);
        int b=snprintf(incomplete,sizeof incomplete,"SELECT * FROM people WHERE id = %u",i);
        if(a<0 || b<0 || (size_t)a>=sizeof good || (size_t)b>=sizeof incomplete) return false;
        Statement out=sentinel,expected={.kind=SELECT_STMT,.filtered=true,.key=i};
        if(!parse(good,&out) || !validate(&out) || !same(&out,&expected)) return false;
        ++accepted;
        out=sentinel;
        if(parse(incomplete,&out) || !same(&out,&sentinel)) return false;
        ++rejected;
    }
    Statement out=sentinel;
    const Statement wanted={.kind=INSERT_STMT,.row={7,"Ada",55}};
    if(!parse("INSERT INTO people VALUES (7, 'Ada', 55);",&out) ||
       !validate(&out) || out.kind!=wanted.kind || out.row.id!=wanted.row.id ||
       strcmp(out.row.name,wanted.row.name)!=0 || out.row.score!=wanted.row.score ||
       out.filtered || out.key!=0) return false;
    out=sentinel;
    if(!parse("INSERT INTO people VALUES (0, 'Ada', 55);",&out) || validate(&out)) return false;
    printf("parser_accepted=%u parser_rejected=%u insert_validated=1 semantic_rejection=1\n",accepted,rejected);
    return true;
}
