#include "wal.h"
#include <inttypes.h>
#include <stdio.h>

int main(void) {
  const unsigned char log[24]={[0]=1,[1]=1,[8]=2,[9]=1,[12]=42,[16]=3,[17]=1};
  const uint32_t expected_commit=42;
  for(size_t n=0;n<=sizeof log;++n){
    uint32_t expected=n<24?0:expected_commit;
    ReplayStatus status=n%8?SHORT_TAIL:n%24?OPEN_TX:REPLAY_OK;
    Replay got=recover(log,n,0);
    if(got.value!=expected||got.status!=status||got.stop!=n-n%8){
      printf("FAIL prefix=%zu expected=%" PRIu32 " actual=%" PRIu32 " status=%s\n",
             n,expected,got.value,replay_name(got.status));return 1;
    }
  }
  puts("25 interruption boundaries passed");
  return 0;
}
