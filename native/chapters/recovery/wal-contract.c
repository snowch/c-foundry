#include "wal.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

/* Three complete transactions from independently specified bytes. */
static const unsigned char logbytes[72]={
  [0]=1,[1]=1,[8]=2,[9]=1,[12]=10,[16]=3,[17]=1,
  [24]=1,[25]=2,[32]=2,[33]=2,[36]=20,[40]=3,[41]=2,
  [48]=1,[49]=3,[56]=2,[57]=3,[60]=30,[64]=3,[65]=3
};
static void invalid(size_t offset,size_t at,unsigned char value,uint32_t retained){
  unsigned char b[sizeof logbytes];memcpy(b,logbytes,sizeof b);b[at]=value;
  Replay r=recover(b,sizeof b,0);
  assert(r.status==INVALID_RECORD&&r.stop==offset&&r.value==retained);
}
int main(void) {
  for(size_t n=0;n<=sizeof logbytes;++n){
    uint32_t want=n<24?0:n<48?10:n<72?20:30;
    ReplayStatus status=n%8?SHORT_TAIL:n%24?OPEN_TX:REPLAY_OK;
    Replay r=recover(logbytes,n,0);
    assert(r.value==want&&r.status==status&&r.stop==n-n%8);
  }
  Replay r=recover(logbytes,64,0);
  assert(r.value==20&&r.status==OPEN_TX&&r.stop==64);
  invalid(24,24,9,10);invalid(24,25,0,10);invalid(24,26,1,10);
  invalid(24,28,1,10);invalid(32,33,4,10);invalid(32,32,1,10);
  invalid(40,41,3,10);invalid(40,42,1,10);invalid(40,44,1,10);
  unsigned char b[8],want[8]={2,7,0,0,0x78,0x56,0x34,0x12};
  assert(log_record(b,SET_REC,7,UINT32_C(0x12345678))&&!memcmp(b,want,8));
  assert(!log_record(b,SET_REC,0,9)&&!memcmp(b,want,8));
  assert(!log_record(b,SET_REC,256,9)&&!memcmp(b,want,8));
  assert(!log_record(b,BEGIN_REC,1,1)&&!memcmp(b,want,8));
  assert(!log_record(b,9,1,0)&&!memcmp(b,want,8));
  r=recover(logbytes,sizeof logbytes,77);
  assert(r.status==REPLAY_OK&&r.value==30&&recover(logbytes,sizeof logbytes,r.value).value==30);
  puts("WAL contract passed; prefixes=73");
  return 0;
}
