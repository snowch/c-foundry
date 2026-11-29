#include "wal.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  unsigned char log[40];
  if(!log_record(log,BEGIN_REC,1,0)||!log_record(log+8,SET_REC,1,10)||
     !log_record(log+16,COMMIT_REC,1,0)||!log_record(log+24,BEGIN_REC,2,0)||
     !log_record(log+32,SET_REC,2,99))return 1;
  Replay all=recover(log,sizeof log,0);
  size_t prefix=19;
  if(prefix>sizeof log){puts("invalid prefix");return 0;}
  Replay r=recover(log,prefix,0);
  printf("committed=%" PRIu32 " status=%s stop=%zu\n",all.value,replay_name(all.status),all.stop);
  printf("prefix=%zu value=%" PRIu32 " status=%s stop=%zu\n",prefix,r.value,replay_name(r.status),r.stop);
  return 0;
}
