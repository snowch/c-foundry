#ifndef CF_VERSION_H
#define CF_VERSION_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
typedef struct { int value; uint64_t created, deleted; } Version;
/* One key, committed records sorted by creation, nonoverlapping intervals. */
bool visible(const Version *v,uint64_t snapshot);
bool snapshot_read(const Version *versions,size_t count,uint64_t snapshot,int *out);
size_t reclaim(Version *versions,size_t count,uint64_t oldest);
#endif
