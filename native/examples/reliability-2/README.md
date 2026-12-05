# Cache behavior and allocation costs

Complete Linux example, ready to edit and run in the browser terminal.

## 70.2 Cache behavior and allocation costs

Allocation count, object locality, and cache behavior are different measurements. A pool can reduce allocation calls while introducing its own lifetime constraints.

Also editable and runnable inline in the browser course. This example runs inline; the allocation wrapper and in-memory backing array count operations in this fixture, not hardware events.

rows.c allocates and initializes eight individual Row objects, plus one contiguous region for eight rows with free-slot metadata. It exercises a rejected duplicate take, release, rejected double release and reinitialization of the freed slot, then compares every ID and score and the independent sum360. The pool has one allocation owner; a slot is not a separate allocation. An allocator wrapper records source-level requests/liveness and returns NULL at exactly one specified call, allowing nine independent cases to check cleanup and preservation of the output. Actual malloc failure is also handled. cache.c independently uses a two-frame database page model and an in-memory backing array: accesses count logical misses, dirty eviction copies value to backing, and reload observes it. It does not perform disk I/O or measure physical cache misses or allocation time.

### A cache lookup has a hit path and a miss path

The database buffer-cache model is a bounded copy of selected in-memory backing pages.

Look up a page ID in the cache. A hit uses the resident copy. A miss must copy a page from the modeled backing array and install it in a cache slot, potentially evicting another page. In the fixture, dirty eviction copies the modified value back to the array. Real dirty pages need a writeback and error-handling policy before their storage is reused.

The model counts logical misses/writebacks, not disk I/O or CPU hardware cache events. A hit is not a durability guarantee. Real storage and concurrency need additional protocols.

### main.c

```c
#include "rows.h"
#include "cache.h"
#include <stdio.h>
int main(void) {
    Allocator a={0};
    unsigned sum=0;
    if(!compare_layouts(&a,&sum) || a.calls!=9 || a.live!=0) return 1;
    printf("individual_allocations=%u pooled_allocations=%u row_sum=%u\n",ROWS,a.calls-ROWS,sum);
    unsigned checked=0;
    for(unsigned fail=1;fail<=9;++fail) {
        Allocator injected={.fail_at=fail};
        unsigned untouched=77;
        if(compare_layouts(&injected,&untouched) || injected.live ||
           injected.calls!=fail || untouched!=77) return 1;
        ++checked;
    }
    printf("allocation_failure_cases=%u all_released=1\n",checked);
    Cache c={.backing={0,10,20,30}};
    if(get_page(&c,1)!=10 || get_page(&c,2)!=20) return 1;
    unsigned last=1;
    if(get_page(&c,last)!=last*10) return 1;
    printf("modeled_page_reads=%u\n",c.reads);
    Cache dirty={.backing={0,10,20,30}};
    set_page(&dirty,1,99);
    if(dirty.backing[1]!=10 || get_page(&dirty,2)!=20 ||
       get_page(&dirty,3)!=30 || dirty.backing[1]!=99 ||
       dirty.writes!=1 || get_page(&dirty,1)!=99 || dirty.reads!=4) return 1;
    printf("dirty_evictions=%u backing1=%u reload=%u\n",dirty.writes,dirty.backing[1],get_page(&dirty,1));
    return 0;
}
```

### rows.h

```c
#ifndef ROWS_H
#define ROWS_H
#include <stdbool.h>
#include <stddef.h>
enum { ROWS=8 };
typedef struct { unsigned id, score; } Row;
typedef struct { unsigned calls, live, fail_at; } Allocator;
typedef struct { Row *rows; bool used[ROWS]; } Pool;
bool compare_layouts(Allocator *allocator,unsigned *sum);
#endif
```

### rows.c

```c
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
```

### cache.h

```c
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
```

### cache.c

```c
#include "cache.h"
#include <stdlib.h>
static Frame *fetch(Cache *c,unsigned id) {
    /* This bounded fixture uses IDs 1..3 and a short access sequence. */
    if(id<1 || id>3) exit(EXIT_FAILURE);
    for(unsigned i=0;i<2;++i)
        if(c->frames[i].valid && c->frames[i].id==id) {
            c->frames[i].age=++c->clock;
            return &c->frames[i];
        }
    unsigned victim=0;
    if(c->frames[0].valid && (!c->frames[1].valid ||
       c->frames[1].age<c->frames[0].age)) victim=1;
    Frame *f=&c->frames[victim];
    if(f->valid && f->dirty) { c->backing[f->id]=f->value; ++c->writes; }
    *f=(Frame){id,++c->clock,c->backing[id],true,false};
    ++c->reads;
    return f;
}
unsigned get_page(Cache *c,unsigned id) { return fetch(c,id)->value; }
void set_page(Cache *c,unsigned id,unsigned value) {
    Frame *f=fetch(c,id);
    f->value=value; f->dirty=true;
}
```

Output:

```text
individual_allocations=8 pooled_allocations=1 row_sum=360
allocation_failure_cases=9 all_released=1
modeled_page_reads=2
dirty_evictions=1 backing1=99 reload=99
```

Eight individual and one pooled request produce equal initialized rows with sum360; all nine controlled allocation-failure cases release completed allocations. Pages 1,2,1 give two logical reads; a separate dirty test changes page1 to99, evicts it via pages2 and3, then reloads99 from modeled backing. These are logical counts, not measured hardware cache events.

**Independent storage and cache checks**

| Fixture | Observed result | Meaning |
| --- | --- | --- |
| Separate row allocations | 8 / row_sum=360 | Eight owners, each row checked |
| Contiguous row pool | 1 / row_sum=360 | One region; slot reuse checked |
| Allocation failure | 9 / all released | Output retained; injected NULL |
| Page accesses 1,2,1 | 2 reads | Modeled buffer misses |
| Dirty page eviction and reload | 1 write, value99 | In-memory backing, not disk |

**Watch for:** A pooled slot is owned by the pool and cannot be individually freed. A slot may be reinitialized on reuse; this fixture does not offer handles beyond that lifetime. Database buffer cache and CPU cache are separate.

**Check:** Does fewer malloc calls prove faster end-to-end queries?

1. Yes
2. No

<details><summary>Answer</summary>

No. It measures one possible cost component rather than the whole workload.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/reliability/2). In main.c change unsigned last=1 to unsigned last=3. Run code; separate/pooled requests, row_sum, failure cases and dirty-reload output remain unchanged, while modeled_page_reads=3. Inspect rows.c and cache.c independently. Explain what has not been timed.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.
- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — Check allocation failure and which values in newly allocated storage are initialized.

**Optional further reading (internet required):**

- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)

Native source: `native/examples/reliability-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=reliability-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

