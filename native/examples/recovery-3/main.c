#include "tx.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  Database db={.live={.count=0}};
  if(!insert_row(&db.live,(Row){1,"Ada",90})||!insert_row(&db.live,(Row){2,"Grace",80}))return 1;
  Transaction tx={.active=false};
  bool idle_commit=!commit(&tx);
  if(!begin(&tx,&db)||!update(&tx,1,95)||!commit(&tx))return 1;
  printf("after_commit=%" PRIu32 "\n",db.live.rows[0].score);
  if(!begin(&tx,&db)||!update(&tx,1,0))return 1;
  printf("working=%" PRIu32 " live=%" PRIu32 "\n",tx.working.rows[0].score,db.live.rows[0].score);
  rollback(&tx);rollback(&tx);
  bool invalid=!commit(&tx);
  printf("committed_score=%" PRIu32 " invalid_commit=%d idle_commit=%d\n",db.live.rows[0].score,invalid,idle_commit);
  return 0;
}
