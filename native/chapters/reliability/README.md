# Chapter 77: Performance and reliability

Part 11: Advanced TinyDB. Teaching baseline: C17.

Evaluate bounded C components with actual protected increments and schedule-dependent counts, equivalent row workloads, a separate modeled buffer cache, independently specified regression fixtures and a release-evidence checklist. These exercises do not constitute an integrated production engine or a physical performance benchmark.

## Outcomes

- Check deterministic completed requests and separately observe initial busy try-lock attempts.
- Compare equivalent initialized row layouts, controlled allocation failures, slot reuse and modeled page reads/writeback.
- Retain independent byte, grammar and controlled failure-boundary regressions with explicit coverage and limits.

## 77.1 Concurrent workloads and contention measurements

A contention workload should preserve correctness while collecting schedule-dependent metrics. Do not require one exact interleaving to pass.

The coordinator owns service_lock while a worker performs one actual try-lock, sees EBUSY, increments the atomic count and signals a semaphore. The worker then takes the lock after the coordinator releases it and finishes one increment; the coordinator waits for the signal, not for the worker to acquire the held lock. The controlled case must observe one busy attempt. After joining and resetting counters, WORKERS workers each perform PER_WORKER protected increments; EBUSY increments busy_attempts before normal acquisition, zero means the lock was acquired, and any other reported status makes CHECK terminate the example. A distinct CHECK-local variable keeps the caller status intact. The native-host test tools/check_contention.py checks the single-worker all-success path and a test-only injected non-EBUSY return without calling POSIX with invalid arguments. All joins precede the check of processed and busy <= processed. The actual schedule-dependent count is printed on stderr, separately from deterministic stdout checked by the runner. A busy initial attempt does not establish blocked duration, fairness, throughput or physical CPU performance. Instrumentation itself changes the work.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <pthread.h>
#include <semaphore.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>

enum { WORKERS=4, PER_WORKER=1000 };
#define CHECK(call) do { int checked_status_=(call); if(checked_status_) { \
    fprintf(stderr,"thread error %d\n",checked_status_); exit(EXIT_FAILURE); } } while(0)
static pthread_mutex_t service_lock=PTHREAD_MUTEX_INITIALIZER;
static atomic_uint busy_attempts;
static unsigned processed;
static sem_t observed_busy;

static void *requests(void *unused) {
    (void)unused;
    for(unsigned i=0;i<PER_WORKER;++i) {
        int try_status=pthread_mutex_trylock(&service_lock);
        if(try_status==EBUSY) {
            atomic_fetch_add(&busy_attempts,1);
            CHECK(pthread_mutex_lock(&service_lock));
        } else CHECK(try_status);
        ++processed;
        CHECK(pthread_mutex_unlock(&service_lock));
    }
    return NULL;
}
static void *forced_request(void *unused) {
    (void)unused;
    /* The coordinator owns the lock until the attempt has been observed. */
    int try_status=pthread_mutex_trylock(&service_lock);
    if(try_status!=EBUSY) exit(EXIT_FAILURE);
    atomic_fetch_add(&busy_attempts,1);
    if(sem_post(&observed_busy)!=0) exit(EXIT_FAILURE);
    CHECK(pthread_mutex_lock(&service_lock));
    ++processed;
    CHECK(pthread_mutex_unlock(&service_lock));
    return NULL;
}
int main(void) {
    atomic_init(&busy_attempts,0);
    if(sem_init(&observed_busy,0,0)!=0) return 1;
    pthread_t worker;
    CHECK(pthread_mutex_lock(&service_lock));
    CHECK(pthread_create(&worker,NULL,forced_request,NULL));
    int status;
    do { status=sem_wait(&observed_busy); } while(status==-1 && errno==EINTR);
    if(status!=0) return 1;
    CHECK(pthread_mutex_unlock(&service_lock));
    CHECK(pthread_join(worker,NULL));
    if(sem_destroy(&observed_busy)!=0) return 1;
    if(processed!=1 || atomic_load(&busy_attempts)!=1) return 1;
    printf("controlled_requests=%u controlled_busy=%u\n",processed,atomic_load(&busy_attempts));
    processed=0; atomic_store(&busy_attempts,0);
    pthread_t workers[WORKERS];
    for(unsigned i=0;i<WORKERS;++i) CHECK(pthread_create(&workers[i],NULL,requests,NULL));
    for(unsigned i=0;i<WORKERS;++i) CHECK(pthread_join(workers[i],NULL));
    unsigned busy=atomic_load(&busy_attempts);
    if(processed!=WORKERS*PER_WORKER || busy>processed) return 1;
    printf("requests=%u busy_bounded=%d\n",processed,busy<=processed);
    fprintf(stderr,"observed_busy_attempts=%u\n",busy);
    CHECK(pthread_mutex_destroy(&service_lock));
    return 0;
}
```

Output:

```text
controlled_requests=1 controlled_busy=1
requests=4000 busy_bounded=1
```

The controlled case prints one request and one busy attempt. The ordinary workload prints 4000 requests and a successful bound; observed_busy_attempts on stderr can vary from 0 to 4000. The program returns failure if either invariant fails. No database requests are executed.

**Separate the observed schedule from the invariant**

| Case | Completed increments | Initial busy attempts |
| --- | --- | --- |
| Controlled attempt | 1 | 1, established by semaphore handshake |
| Ordinary four workers | 4000 | Observed value in 0–4000 |
| Edited two workers | 2000 | Observed value in 0–2000 |

**Watch for:** Do not infer wait duration from an initially busy try-lock. Different schedules can pass the same request-count invariant; an emulated guest is not a physical multicore benchmark.

**Check:** For fixed worker and per-worker request counts, which metric has a deterministic expected value?

1. The total processed requests
2. The number of contended attempts

<details><summary>Answer</summary>

The total processed requests. The controlled schedule has one forced busy attempt, but the ordinary four-worker schedule may meet the lock in different states. Its total completed protected increments is fixed.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux run make example EXAMPLE=reliability-1 RUN_ONLY=1. Change WORKERS=4 to WORKERS=2 in main.c, keeping PER_WORKER=1000 and all derived counts unchanged. Run edited source; expect controlled_requests=1 controlled_busy=1 and requests=2000 busy_bounded=1. Record the actual observed_busy_attempts on stderr across repeated runs and explain why this is not elapsed time.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.
- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.

**Optional further reading (internet required):**

- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)
- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)

Native source: `native/examples/reliability-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=reliability-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 77.2 Cache behavior and allocation costs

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

## 77.3 Fault injection, fuzzing, and recovery testing

A release suite should combine targeted regressions, generated input, and failure-boundary tests while stating what remains untested.

Also editable and runnable inline in the browser course. The inline C17 runner executes independent test modules and expected data; it does not implement a continuous integrated database.

The small main calls three separately named checks. test_recovery.c uses two independently written 24-byte fixtures: commits42 and17; every prefix has a known expected value, and the mismatch transaction preserves base9. test_codec.c checks every length0..39 with a full sentinel ID, name bytes and score, plus an independent valid full row and a rejected full row with missing ID. test_parser.c uses 128 generated ordinary SELECT statements and 128 incomplete statements without the required semicolon; compare each accepted complete Statement with explicit expected fields and each rejected output with the full sentinel. Named valid INSERT and semantic rejection distinguish parsing from validation. This is deterministic contract testing, not autonomous fuzzing, integrated database recovery or proof of all failure modes.

### main.c

```c
#include "checks.h"
int main(void) {
    if (!test_recovery() || !test_codec() || !test_parser()) return 1;
    return 0;
}
```

### checks.h

```c
#ifndef CHECKS_H
#define CHECKS_H
#include <stdbool.h>
bool test_recovery(void);
bool test_codec(void);
bool test_parser(void);
#endif
```

### test_recovery.c

```c
#include "checks.h"
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
uint32_t get32(const unsigned char *in) {
  uint32_t value = 0;
  for (unsigned i = 0; i < 4; ++i)
    value |= (uint32_t)in[i] << (8 * i);
  return value;
}
enum { BEGIN_REC = 1, SET_REC = 2, COMMIT_REC = 3, LOG_BYTES = 8 };
uint32_t recover(const unsigned char *log, size_t length, uint32_t base) {
  unsigned active = 0;
  uint32_t pending = base;
  for (size_t at = 0; at <= length && length - at >= LOG_BYTES;
       at += LOG_BYTES) {
    const unsigned char *r = log + at;
    if (!r[1] || r[2] || r[3])
      break;
    if (r[0] == BEGIN_REC) {
      if (active)
        break;
      active = r[1];
      pending = base;
    } else if (r[0] == SET_REC) {
      if (active != r[1])
        break;
      pending = get32(r + 4);
    } else if (r[0] == COMMIT_REC) {
      if (active != r[1])
        break;
      base = pending;
      active = 0;
    } else
      break;
  }
  return base;
}

bool test_recovery(void) {
    /* Independent encoded fixtures: not generated by the decoder helpers. */
    static const unsigned char fixtures[2][24]={
        {1,1,0,0,0,0,0,0, 2,1,0,0,42,0,0,0, 3,1,0,0,0,0,0,0},
        {1,2,0,0,0,0,0,0, 2,2,0,0,17,0,0,0, 3,2,0,0,0,0,0,0}
    };
    static const uint32_t values[]={42,17};
    unsigned count=0;
    for(unsigned i=0;i<2;++i)
        for(size_t cut=0;cut<=sizeof fixtures[i];++cut) {
            uint32_t expected=cut==sizeof fixtures[i]?values[i]:0;
            uint32_t actual=recover(fixtures[i],cut,0);
            if(actual!=expected) {
                fprintf(stderr,"replay fixture %u prefix %zu mismatch\n",i,cut);
                return false;
            }
            ++count;
        }
    const unsigned char unmatched[]={1,1,0,0,0,0,0,0, 2,1,0,0,42,0,0,0, 3,2,0,0,0,0,0,0};
    if(recover(unmatched,sizeof unmatched,9)!=9) return false;
    printf("recovery_prefixes=%u unmatched_commit_preserved=1\n",count);
    return true;
}
```

### test_codec.c

```c
#include "checks.h"
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
enum { ROW_BYTES=40 };
typedef struct { uint32_t id; char name[32]; uint32_t score; } Row;
static uint32_t get32(const unsigned char *in) {
  uint32_t value = 0;
  for (unsigned i = 0; i < 4; ++i)
    value |= (uint32_t)in[i] << (8 * i);
  return value;
}
bool decode_row(const unsigned char *in, size_t n, Row *out) {
  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)
    return false;
  Row row = {0};
  row.id = get32(in);
  memcpy(row.name, in + 4, 32);
  row.score = get32(in + 36);
  *out = row;
  return true;
}

static bool same(const Row *a,const Row *b) {
    return a->id==b->id && a->score==b->score &&
           memcmp(a->name,b->name,sizeof a->name)==0;
}
bool test_codec(void) {
    const unsigned char bytes[ROW_BYTES]={7,0,0,0,'A','d','a',0,[36]=55};
    const Row sentinel={9,"Keep",99}, expected={7,"Ada",55};
    unsigned count=0;
    for(size_t n=0;n<ROW_BYTES;++n) {
        Row out=sentinel;
        if(decode_row(bytes,n,&out) || !same(&out,&sentinel)) {
            fprintf(stderr,"row prefix %zu mismatch\n",n);
            return false;
        }
        ++count;
    }
    Row out=sentinel;
    if(!decode_row(bytes,ROW_BYTES,&out) || !same(&out,&expected)) return false;
    const unsigned char absent_id[ROW_BYTES]={0,0,0,0,'A','d','a',0,[36]=55};
    out=sentinel;
    if(decode_row(absent_id,ROW_BYTES,&out) || !same(&out,&sentinel)) return false;
    printf("short_records=%u valid_record=1 missing_id_preserved=1\n",count);
    return true;
}
```

### test_parser.c

```c
#include "checks.h"
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
typedef struct { uint32_t id; char name[32]; uint32_t score; } Row;
typedef enum {
  END,
  WORD,
  NUMBER,
  STRING,
  SEMI,
  LP,
  RP,
  COMMA,
  STAR,
  EQUAL,
  BAD
} Token;
typedef struct {
  const char *p;
  char text[32];
  uint32_t number;
} Lexer;
Token next(Lexer *l) {
  while (*l->p == ' ' || *l->p == '\t' || *l->p == '\n' || *l->p == '\r')
    ++l->p;
  unsigned char ch = (unsigned char)*l->p;
  l->text[0] = 0;
  if (!ch)
    return END;
  if (ch >= '0' && ch <= '9') {
    uint32_t n = 0;
    do {
      unsigned digit = (unsigned)(*l->p - '0');
      if (n > (UINT32_MAX - digit) / 10)
        return BAD;
      n = n * 10 + digit;
      ++l->p;
    } while (*l->p >= '0' && *l->p <= '9');
    l->number = n;
    return NUMBER;
  }
  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {
    size_t n = 0;
    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||
           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {
      if (n + 1 == sizeof l->text)
        return BAD;
      l->text[n++] = *l->p++;
    }
    l->text[n] = 0;
    return WORD;
  }
  ++l->p;
  if (ch == '\'') {
    size_t n = 0;
    for (;;) {
      if (!*l->p)
        return BAD;
      if (*l->p == '\'' && l->p[1] != '\'') {
        ++l->p;
        l->text[n] = 0;
        return STRING;
      }
      if (n + 1 == sizeof l->text)
        return BAD;
      l->text[n++] = *l->p;
      if (*l->p == '\'')
        ++l->p;
      ++l->p;
    }
  }
  switch (ch) {
  case ';':
    return SEMI;
  case '(':
    return LP;
  case ')':
    return RP;
  case ',':
    return COMMA;
  case '*':
    return STAR;
  case '=':
    return EQUAL;
  default:
    return BAD;
  }
}
bool keyword(Lexer *l, const char *word) {
  return next(l) == WORD && strcmp(l->text, word) == 0;
}
typedef enum { INSERT_STMT, SELECT_STMT } Kind;
typedef struct {
  Kind kind;
  Row row;
  bool filtered;
  uint32_t key;
} Statement;
bool parse(const char *sql, Statement *out) {
  Lexer l = {sql, {0}, 0};
  Statement s = {0};
  if (next(&l) != WORD)
    return false;
  if (strcmp(l.text, "INSERT") == 0) {
    s.kind = INSERT_STMT;
    if (!keyword(&l, "INTO") || !keyword(&l, "people") ||
        !keyword(&l, "VALUES") || next(&l) != LP || next(&l) != NUMBER)
      return false;
    s.row.id = l.number;
    if (next(&l) != COMMA || next(&l) != STRING)
      return false;
    memcpy(s.row.name, l.text, sizeof s.row.name);
    if (next(&l) != COMMA || next(&l) != NUMBER)
      return false;
    s.row.score = l.number;
    if (next(&l) != RP || next(&l) != SEMI || next(&l) != END)
      return false;
  } else if (strcmp(l.text, "SELECT") == 0) {
    s.kind = SELECT_STMT;
    if (next(&l) != STAR || !keyword(&l, "FROM") || !keyword(&l, "people"))
      return false;
    Token t = next(&l);
    if (t == WORD && strcmp(l.text, "WHERE") == 0) {
      if (!keyword(&l, "id") || next(&l) != EQUAL || next(&l) != NUMBER)
        return false;
      s.filtered = true;
      s.key = l.number;
      t = next(&l);
    }
    if (t != SEMI || next(&l) != END)
      return false;
  } else
    return false;
  *out = s;
  return true;
}
bool validate(const Statement *s) {
  return s->kind != INSERT_STMT || (s->row.id > 0 && s->row.name[0] != 0);
}


static bool same(const Statement *a,const Statement *b) {
    return a->kind==b->kind && a->row.id==b->row.id &&
           memcmp(a->row.name,b->row.name,sizeof a->row.name)==0 &&
           a->row.score==b->row.score && a->filtered==b->filtered && a->key==b->key;
}
bool test_parser(void) {
    const Statement sentinel={.kind=INSERT_STMT,.row={9,"Keep",99},.filtered=true,.key=8};
    unsigned accepted=0,rejected=0;
    for(unsigned i=1;i<=128;++i) {
        char good[64], incomplete[64];
        int a=snprintf(good,sizeof good,"SELECT * FROM people WHERE id = %u;",i);
        int b=snprintf(incomplete,sizeof incomplete,"SELECT * FROM people WHERE id = %u",i);
        if(a<0 || b<0 || (size_t)a>=sizeof good || (size_t)b>=sizeof incomplete) return false;
        Statement out=sentinel,expected={.kind=SELECT_STMT,.filtered=true,.key=i};
        if(!parse(good,&out) || !validate(&out) || !same(&out,&expected)) return false;
        ++accepted;
        out=sentinel;
        if(parse(incomplete,&out) || !same(&out,&sentinel)) return false;
        ++rejected;
    }
    Statement out=sentinel;
    const Statement wanted={.kind=INSERT_STMT,.row={7,"Ada",55}};
    if(!parse("INSERT INTO people VALUES (7, 'Ada', 55);",&out) ||
       !validate(&out) || out.kind!=wanted.kind || out.row.id!=wanted.row.id ||
       strcmp(out.row.name,wanted.row.name)!=0 || out.row.score!=wanted.row.score ||
       out.filtered || out.key!=0) return false;
    out=sentinel;
    if(!parse("INSERT INTO people VALUES (0, 'Ada', 55);",&out) || validate(&out)) return false;
    printf("parser_accepted=%u parser_rejected=%u insert_validated=1 semantic_rejection=1\n",accepted,rejected);
    return true;
}
```

Output:

```text
recovery_prefixes=50 unmatched_commit_preserved=1
short_records=40 valid_record=1 missing_id_preserved=1
parser_accepted=128 parser_rejected=128 insert_validated=1 semantic_rejection=1
```

The runner reaches each line only after its checks: 50 log prefixes and an unmatched commit preserving the base; 40 short records plus valid and missing-ID full rows; 128 generated accepts and 128 generated rejects, plus the two named INSERT validation cases. The encoded fixtures and expected results are separate. Compare actual values, not just a pass string.

**Release checks and what they establish**

| Code file | Checks | Independent expectation |
| --- | --- | --- |
| test_recovery.c | 50 prefixes + unmatched commit | 0 before byte24; complete42 or17; base9 on unmatched |
| test_codec.c | 40 short + valid and missing-ID full rows | All sentinel fields preserved on rejection; full valid row |
| test_parser.c | 128 valid / 128 incomplete + named INSERT cases | All accepted statement fields and rejected prior state; schema validation separate |

**Watch for:** A green suite covers only the stated grammar, formats and modeled recovery cases; actual process interruption, integration, storage durability, resource use, all schedules and platform guarantees require separate evidence.

**Check:** What should happen to a newly discovered failing input?

1. Minimize it and retain it as a deterministic regression
2. Discard it after one successful retry

<details><summary>Answer</summary>

Minimize it and retain it as a deterministic regression. A preserved fixture prevents the same defect from quietly returning.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/reliability/3). Keep both original recovery fixtures. In test_parser.c change i<=128 to i<=64 to run a smaller independently checked SELECT/incomplete pair family; expect parser_accepted=64 parser_rejected=64 with the other outputs unchanged. Inspect test_recovery.c: predict the first complete prefix for the 42 and 17 fixtures, and explain why a matching COMMIT matters. Add an independently specified fixture rather than replacing existing regressions.

**Extend the example:** In Browser Linux run make example EXAMPLE=reliability-3 CC=gcc and CC=clang. On native Linux with the supported linker, run the Maintenance chapter controlled checkpoint protocol checks separately. Retain compiler versions, named passing cases, expected data and untested modes; a sanitizer run checks only executed paths on a supported runtime.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.
- Course notes: atomic commit (included in the explanation above) — Read the failure assumptions and ordering required for a durable commit protocol.

**Optional further reading (internet required):**

- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)
- [SQLite documentation: atomic commit](https://www.sqlite.org/atomiccommit.html)

**Use the documentation (optional):** What does a structural integrity check add beyond comparing one SELECT result?

<details><summary>Compare your answer</summary>

It can check reachability, ordering, ownership, page relationships, and other representation invariants. Passing it still covers only its documented scope and the inspected state.

</details>

Native source: `native/examples/reliability-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=reliability-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Produce a reproducible bounded release-evidence record before assembling an integrated TinyDB.

1. Run make example EXAMPLE=reliability-1 RUN_ONLY=1 with GCC and Clang; record both deterministic lines and observed busy attempts, compiler and target. Change WORKERS=2 in a separate draft. On a native Linux host with the supported linker, run python3 tools/check_contention.py --compiler gcc and repeat with clang to verify ordinary zero-success and controlled non-EBUSY failure; the ordinary guest example above does not require this wrapper.
2. Run reliability-2 and compare every initialized row, nine controlled allocation failures, retained sum, and modeled read/write results. Change last=3 and explain logical vs hardware metrics.
3. Check reliability-3 recovery prefixes, full row sentinel and known grammar results. Use independent expected fixtures and retain any actually observed failures as named regressions. Run the Maintenance chapter host-only checkpoint failure-return harness separately; do not label it a crash or power-loss test.
4. Choose Open Browser Linux and run make check-examples PART=11 with GCC and CC=clang. For your integrated project, document complete row/response/transaction expectations, controlled concurrency schedules, actual file vs modeled checks, compiler/host, logical counters and unsupported failure modes. Report actual measurements only when executed on the specified native hardware.

### Check your work

- Separate deterministic work from observed initial busy attempts, modeled page counts from hardware misses, and controlled failure returns from durable crash recovery.
- Preserve independent data, complete expected outputs, generated input contract and separately named regression modules. A pass line is not a release artifact.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=11
```

Chapter workspace command: `make chapter CHAPTER=reliability`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/reliability
