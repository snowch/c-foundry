#include "wal.h"
#include <string.h>

static void put32(unsigned char *out,uint32_t value) {
  for(unsigned i=0;i<4;++i)out[i]=(unsigned char)(value>>(8*i));
}
static uint32_t get32(const unsigned char *in) {
  uint32_t value=0;
  for(unsigned i=0;i<4;++i)value|=(uint32_t)in[i]<<(8*i);
  return value;
}
bool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value) {
  if(kind<BEGIN_REC||kind>COMMIT_REC||!tx||tx>255||
     (kind!=SET_REC&&value!=0))return false;
  unsigned char bytes[LOG_BYTES]={0};
  bytes[0]=(unsigned char)kind;bytes[1]=(unsigned char)tx;put32(bytes+4,value);
  memcpy(out,bytes,LOG_BYTES);
  return true;
}
Replay recover(const unsigned char *log,size_t length,uint32_t base) {
  unsigned active=0;uint32_t pending=base;
  size_t at=0;
  while(length-at>=LOG_BYTES){
    const unsigned char *r=log+at;
    uint32_t value=get32(r+4);
    if(!r[1]||r[2]||r[3]||(r[0]!=SET_REC&&value!=0))
      return (Replay){base,at,INVALID_RECORD};
    if(r[0]==BEGIN_REC){
      if(active)return (Replay){base,at,INVALID_RECORD};
      active=r[1];pending=base;
    }else if(r[0]==SET_REC){
      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};
      pending=value;
    }else if(r[0]==COMMIT_REC){
      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};
      base=pending;active=0;
    }else return (Replay){base,at,INVALID_RECORD};
    at+=LOG_BYTES;
  }
  return (Replay){base,at,at!=length?SHORT_TAIL:active?OPEN_TX:REPLAY_OK};
}
const char *replay_name(ReplayStatus status) {
  const char *names[]={"ok","short tail","open transaction","invalid record"};
  return names[status];
}
