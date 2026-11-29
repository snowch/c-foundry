#include "sync.h"
#include "wal.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

static unsigned calls,fail;
static bool write_mock(FILE *f,const unsigned char *b,size_t n) {
  (void)f;(void)b;(void)n;assert(++calls==1);return fail!=1;
}
static bool flush_mock(FILE *f){(void)f;assert(++calls==2);return fail!=2;}
static bool sync_mock(FILE *f){(void)f;assert(++calls==3);return fail!=3;}

int main(void) {
  const unsigned char bytes[24]={[0]=1,[1]=1,[8]=2,[9]=1,[12]=42,[16]=3,[17]=1};
  const SyncOps mock={write_mock,flush_mock,sync_mock};
  FILE *f=tmpfile();assert(f);
  for(fail=0;fail<=3;++fail){
    calls=0;bool ack=sync_log(f,bytes,sizeof bytes,&mock);
    assert(ack==(fail==0)&&calls==(fail?fail:3));
  }
  assert(fclose(f)==0);
  // The runner supplies an isolated temporary working directory.
  f=fopen("log-contract.bin","wb");assert(f);
  assert(sync_log(f,bytes,sizeof bytes,&posix_ops)&&fclose(f)==0);
  f=fopen("log-contract.bin","rb");assert(f);
  unsigned char readback[24];
  assert(fread(readback,1,sizeof readback,f)==sizeof readback&&fgetc(f)==EOF&&!ferror(f));
  assert(fclose(f)==0&&!memcmp(readback,bytes,sizeof bytes));
  Replay r=recover(readback,sizeof readback,0);
  assert(r.status==REPLAY_OK&&r.value==42);
  puts("sync contract passed; failures=3 readback=1");
  return 0;
}
