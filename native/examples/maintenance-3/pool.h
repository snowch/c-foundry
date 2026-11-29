#ifndef CF_PAGE_POOL_H
#define CF_PAGE_POOL_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
enum { POOL_CAP=3 };
typedef struct { size_t slot; uint64_t generation; } Handle;
typedef struct { bool live,has_child,snapshot_pin,wal_pin; uint64_t generation; Handle child; } Node;
typedef struct { Node nodes[POOL_CAP]; } Pool;
/* Serialized owner; live writable outputs, no raw page pointer escapes. */
bool allocate(Pool *pool,Handle *out);
bool live_handle(const Pool *pool,Handle h);
bool walk(const Pool *pool,Handle root,bool reached[POOL_CAP],size_t *count);
bool release_node(Pool *pool,Handle root,Handle h);
#endif
