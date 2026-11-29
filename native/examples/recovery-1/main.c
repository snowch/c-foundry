#include "tx.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  Database db={.live={.count=0}};
  if(!insert_row(&db.live,(Row){1,"Ada",90})||!insert_row(&db.live,(Row){2,"Grace",80}))return 1;
  Transaction tx={.active=false};
  if(!begin(&tx,&db)||!update(&tx,1,1)||!update(&tx,2,2))return 1;
  printf("working=%" PRIu32 ",%" PRIu32 " live=%" PRIu32 ",%" PRIu32 "\n",
         tx.working.rows[0].score,tx.working.rows[1].score,db.live.rows[0].score,db.live.rows[1].score);
  rollback(&tx);
  printf("after_rollback=%" PRIu32 ",%" PRIu32 "\n",db.live.rows[0].score,db.live.rows[1].score);
  if(!begin(&tx,&db)||!update(&tx,1,95)||!update(&tx,2,85)||!commit(&tx))return 1;
  printf("after_commit=%" PRIu32 ",%" PRIu32 "\n",db.live.rows[0].score,db.live.rows[1].score);
  return 0;
}
