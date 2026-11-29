#include "tx.h"
#include <stdio.h>

int main(void) {
  Database db={.live={.count=0}};
  Transaction first={.active=false},second={.active=false};
  bool admitted=begin(&first,&db);
  bool nested=begin(&first,&db);
  bool overlap=begin(&second,&db);
  printf("first=%d nested=%d competing=%d live_rows=%zu\n",
         admitted,nested,overlap,db.live.count);
  rollback(&first);
  bool next=begin(&second,&db);
  printf("after_release=%d\n",next);
  rollback(&second);
  return 0;
}
