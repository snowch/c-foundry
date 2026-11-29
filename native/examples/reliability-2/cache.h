#ifndef CACHE_H
#define CACHE_H
#include <stdbool.h>
typedef struct { unsigned id,age,value; bool valid,dirty; } Frame;
typedef struct {
    Frame frames[2];
    unsigned backing[4], clock, reads, writes;
} Cache;
unsigned get_page(Cache *c,unsigned id);
void set_page(Cache *c,unsigned id,unsigned value);
#endif
