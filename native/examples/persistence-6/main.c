#include "storage.h"
#include <inttypes.h>

int main(void) {
  FILE *f=tmpfile();
  if (!f) return 1;
  unsigned char bad[]={0x54,0x44,0x42,0x31,1,40,1,0,7};
  if (fwrite(bad,1,sizeof bad,f)!=sizeof bad || fseek(f,0,SEEK_SET)!=0) {
    fclose(f); return 1;
  }
  Table live={.count=0};
  if (insert_row(&live,(Row){9,"Keep",1})!=OK) { fclose(f); return 1; }
  Table before=live;
  LoadStatus status=load(f,&live);
  printf("rejected=%d reason=%s retained=%d count=%zu\n",
         status!=LOAD_OK,load_name(status),same_rows(&before,&live),live.count);
  display(&live);
  return fclose(f)!=0;
}
