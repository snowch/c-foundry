#define _POSIX_C_SOURCE 200809L
#include "sync.h"
#include <unistd.h>

static bool write_all(FILE *f,const unsigned char *data,size_t n) {return fwrite(data,1,n,f)==n;}
static bool flush_all(FILE *f) {return fflush(f)==0;}
static bool sync_file(FILE *f) {return fsync(fileno(f))==0;}
const SyncOps posix_ops={write_all,flush_all,sync_file};
bool sync_log(FILE *f,const unsigned char *bytes,size_t n,const SyncOps *ops) {
  return ops->write(f,bytes,n)&&ops->flush(f)&&ops->sync(f);
}
