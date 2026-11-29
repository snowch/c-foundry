#include "tx.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

static bool equal(const Table *a,const Table *b) {
  if(a->count!=b->count)return false;
  for(size_t i=0;i<a->count;++i)
    if(a->rows[i].id!=b->rows[i].id||a->rows[i].score!=b->rows[i].score||
       strcmp(a->rows[i].name,b->rows[i].name))return false;
  return true;
}
int main(void) {
  Database db={.live={.count=0}};
  assert(insert_row(&db.live,(Row){1,"Ada",90})&&insert_row(&db.live,(Row){2,"Grace",80}));
  Table before=db.live,wanted=before;
  Transaction a={.active=false},b={.active=false};
  assert(!commit(&a)&&!update(&a,1,0));
  rollback(&a);
  assert(begin(&a,&db)&&db.writer==&a&&!begin(&a,&db)&&!begin(&b,&db));
  rollback(&b);assert(db.writer==&a&&a.active);
  assert(update(&a,1,1)&&update(&a,2,2)&&equal(&db.live,&before));
  Table tentative=a.working;
  assert(!update(&a,99,123)&&equal(&a.working,&tentative)&&a.active&&db.writer==&a);
  assert(!commit(&b)&&equal(&db.live,&before)&&db.writer==&a);
  rollback(&a);rollback(&a);
  assert(!a.active&&!a.db&&!db.writer&&equal(&db.live,&before)&&!commit(&a));
  assert(begin(&b,&db)&&equal(&b.working,&before));
  assert(update(&b,1,95)&&update(&b,2,85)&&equal(&db.live,&before));
  wanted.rows[0].score=95;wanted.rows[1].score=85;
  assert(commit(&b)&&equal(&db.live,&wanted)&&!b.active&&!b.db&&!db.writer&&!commit(&b));
  assert(begin(&a,&db)&&equal(&a.working,&wanted));
  assert(update(&a,1,0));
  rollback(&a);assert(equal(&db.live,&wanted)&&!db.writer);
  puts("transaction contract passed");
  return 0;
}
