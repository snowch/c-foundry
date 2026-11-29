#ifndef SYNC_H
#define SYNC_H
#include <stdbool.h>
#include <stdio.h>
#include <stddef.h>
typedef struct {
  bool (*write)(FILE*,const unsigned char*,size_t);
  bool (*flush)(FILE*);
  bool (*sync)(FILE*);
} SyncOps;
extern const SyncOps posix_ops;
bool sync_log(FILE *f,const unsigned char *bytes,size_t n,const SyncOps *ops);
#endif
