#ifndef CF_SNAPSHOT_REGISTRY_H
#define CF_SNAPSHOT_REGISTRY_H
#include "version.h"
enum { VERSION_CAP=4, READER_CAP=2 };
typedef struct { bool active; uint64_t generation,snapshot; } Reader;
typedef struct { size_t slot; uint64_t generation; } Handle;
/* Valid Store is owned by one serialized caller. Do not share without
 * synchronized publication, access and reclamation. Handles own no pointers. */
typedef struct {
    Version versions[VERSION_CAP];
    size_t count;
    uint64_t current;
    Reader readers[READER_CAP];
} Store;
bool begin_read(Store *store,Handle *out);
bool end_read(Store *store,Handle handle);
bool read_value(const Store *store,Handle handle,int *out);
bool publish(Store *store,int value);
size_t reclaim_safe(Store *store,uint64_t *horizon);
#endif
