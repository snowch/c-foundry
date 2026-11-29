#include "wal.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  unsigned char log[24];
  if(!log_record(log,BEGIN_REC,1,0)||!log_record(log+8,SET_REC,1,7)||
     !log_record(log+16,COMMIT_REC,1,0))return 1;
  size_t prefix=16;
  if(prefix>sizeof log){puts("invalid prefix");return 0;}
  Replay before=recover(log,prefix,0),after=recover(log,sizeof log,0);
  printf("prefix=%zu value=%" PRIu32 " status=%s after_commit=%" PRIu32 " status=%s\n",
         prefix,before.value,replay_name(before.status),after.value,replay_name(after.status));
  return 0;
}
