#include "rows.h"
#include <stdlib.h>
static void *allocate(Allocator *a,size_t bytes) {
    ++a->calls;
    if(a->calls==a->fail_at) return NULL;
    void *p=malloc(bytes);
    if(p) ++a->live;
    return p;
}
static void release(Allocator *a,void *p) {
    if(p) { free(p); --a->live; }
}
static Row *take(Pool *pool,unsigned slot,Row value) {
    if(slot>=ROWS || pool->used[slot]) return NULL;
    pool->used[slot]=true;
    pool->rows[slot]=value;
    return &pool->rows[slot];
}
static bool give(Pool *pool,unsigned slot) {
    if(slot>=ROWS || !pool->used[slot]) return false;
    pool->used[slot]=false;
    return true;
}
bool compare_layouts(Allocator *a,unsigned *sum) {
    Row *separate[ROWS]={0};
    Pool pool={0};
    bool ok=false;
    unsigned total=0;
    for(unsigned i=0;i<ROWS;++i) {
        separate[i]=allocate(a,sizeof *separate[i]);
        if(!separate[i]) goto done;
        *separate[i]=(Row){i+1,(i+1)*10};
    }
    pool.rows=allocate(a,ROWS*sizeof *pool.rows);
    if(!pool.rows) goto done;
    for(unsigned i=0;i<ROWS;++i)
        if(!take(&pool,i,(Row){i+1,(i+1)*10})) goto done;
    if(take(&pool,0,(Row){9,99}) || !give(&pool,0) || give(&pool,0)) goto done;
    /* Slot reuse reinitializes the object before it is used again. */
    if(!take(&pool,0,(Row){1,10})) goto done;
    for(unsigned i=0;i<ROWS;++i) {
        if(!pool.used[i] || separate[i]->id!=pool.rows[i].id ||
           separate[i]->score!=pool.rows[i].score) goto done;
        total+=pool.rows[i].score;
    }
    if(total!=360) goto done;
    *sum=total; ok=true;
done:
    for(unsigned i=0;i<ROWS;++i) release(a,separate[i]);
    release(a,pool.rows);
    return ok;
}
