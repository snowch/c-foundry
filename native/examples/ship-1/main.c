#include "executor.h"
#include <inttypes.h>
#include <stdio.h>
#include <string.h>

bool same(Row a,Row b){
  return a.id==b.id&&a.score==b.score&&!strcmp(a.name,b.name);
}
int main(void) {
  Table t={.count=0};Result result={.count=0};
  const Row expected={7,"Ada",90};
  Error e=query(&t,"INSERT INTO people VALUES (7, 'Ada', 90);",&result);
  if(e.stage!=ACCEPTED||t.count!=1||result.count!=0){puts("FAIL insert");return 1;}
  e=query(&t,"SELECT * FROM people WHERE id = 7;",&result);
  if(e.stage!=ACCEPTED||result.count!=1){puts("FAIL select count");return 1;}
  printf("%" PRIu32 " | %s | %" PRIu32 "\n",result.rows[0].id,result.rows[0].name,result.rows[0].score);
  if(!same(result.rows[0],expected)||!same(t.rows[0],expected)){puts("FAIL selected row");return 1;}
  const char *bad[]={"DELETE nonsense","INSERT INTO people VALUES (0, 'Ada', 90);",
                     "INSERT INTO people VALUES (7, 'Other', 0);","INSERT INTO people VALUES (8, 'Ada', 90;"};
  Stage stages[]={GRAMMAR,SCHEMA,EXECUTION,GRAMMAR};
  for(size_t i=0;i<sizeof bad/sizeof bad[0];++i){
    e=query(&t,bad[i],&result);
    if(e.stage!=stages[i]||t.count!=1||result.count!=1||
       !same(t.rows[0],expected)||!same(result.rows[0],expected)){
      printf("FAIL rejection %zu\n",i);return 1;
    }
  }
  e=query(&t,"SELECT * FROM people WHERE id = 99;",&result);
  if(e.stage!=ACCEPTED||result.count!=0||t.count!=1||!same(t.rows[0],expected))return 1;
  puts("SQL contract passed");
  return 0;
}
