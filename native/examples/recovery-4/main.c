#include "wal.h"
#include "sync.h"
#include <inttypes.h>
#include <stdio.h>
#include <string.h>

int main(void) {
  FILE *f=tmpfile();
  if(!f)return 1;
  unsigned char bytes[24],readback[24];
  if(!log_record(bytes,BEGIN_REC,1,0)||!log_record(bytes+8,SET_REC,1,42)||
     !log_record(bytes+16,COMMIT_REC,1,0)||
     !sync_log(f,bytes,sizeof bytes,&posix_ops)||
     fseek(f,0,SEEK_SET)!=0||
     fread(readback,1,sizeof readback,f)!=sizeof readback||
     fgetc(f)!=EOF||ferror(f)) {fclose(f);return 1;}
  Replay r=recover(readback,sizeof readback,0);
  bool equal=memcmp(bytes,readback,sizeof bytes)==0;
  if(fclose(f)!=0||!equal||r.status!=REPLAY_OK)return 1;
  printf("sync_calls_succeeded readback=%d value=%" PRIu32 "\n",equal,r.value);
  return 0;
}
