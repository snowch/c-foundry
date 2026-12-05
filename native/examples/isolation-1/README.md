# Reader/writer locking

Complete Linux example, ready to edit and run in the browser terminal.

## 62.1 Reader/writer locking

Reader/writer locking permits simultaneous readers while excluding a writer from protected state. Every access must follow the same protocol.

A writer obtains an exclusive lock covering both field updates; two readers obtain shared locks and copy both balances within one acquisition. A shared lock excludes an exclusive holder but can coexist with other shared holders. Each reader writes only its own result object. Every observed pair must be either the initial balances or the complete one-unit transfer, and the total must stay constant. The writer repeats 1000 alternating bounded transfers so the final pair returns to the start. Main reads both results and final account only after all joins. The stated initial values and prescribed edit keep all arithmetic representable. After all joins, a separate actual controlled sequence reads only a=100 under one read acquisition, releases it, performs the complete transfer under the write lock to (99,1), then reads only b=1 under a different read acquisition. Combining those two individually locked values gives101 although no ordinary data race happened. One paired acquisition before or after the transfer observes (100,0) or (99,1), both total100. The controlled sequence is executed by main, not an observed concurrent scheduler trace.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error=(call); \
    if (error) { fprintf(stderr,"thread error %d\n",error); exit(1); } \
} while (0)
typedef struct {
    int a,b,start_a,start_b;
    pthread_rwlock_t lock;
} Account;
typedef struct { Account *account; size_t reads; bool consistent; } Reader;

void *transfer(void *arg) {
    Account *a=arg;
    for(unsigned i=0;i<1000;++i) {
        CHECK(pthread_rwlock_wrlock(&a->lock));
        if(i%2==0){--a->a;++a->b;}else{++a->a;--a->b;}
        CHECK(pthread_rwlock_unlock(&a->lock));
    }
    return NULL;
}
void *read_total(void *arg) {
    Reader *r=arg; Account *a=r->account;
    for(unsigned i=0;i<1000;++i) {
        CHECK(pthread_rwlock_rdlock(&a->lock));
        int x=a->a,y=a->b;
        bool initial=x==a->start_a && y==a->start_b;
        bool moved=x==a->start_a-1 && y==a->start_b+1;
        if((!initial && !moved) || x+y!=a->start_a+a->start_b) r->consistent=false;
        ++r->reads;
        CHECK(pthread_rwlock_unlock(&a->lock));
    }
    return NULL;
}
int main(void) {
    Account account={.a=100,.b=0};
    account.start_a=account.a; account.start_b=account.b;
    CHECK(pthread_rwlock_init(&account.lock,NULL));
    Reader result[2]={{&account,0,true},{&account,0,true}};
    pthread_t writer,readers[2];
    CHECK(pthread_create(&writer,NULL,transfer,&account));
    for(unsigned i=0;i<2;++i) CHECK(pthread_create(&readers[i],NULL,read_total,&result[i]));
    CHECK(pthread_join(writer,NULL));
    for(unsigned i=0;i<2;++i) CHECK(pthread_join(readers[i],NULL));
    printf("observations=%zu consistent=%d final_a=%d final_b=%d final_total=%d\n",
        result[0].reads+result[1].reads,result[0].consistent&&result[1].consistent,
        account.a,account.b,account.a+account.b);
    /* Deterministic separate lock intervals; no concurrent unlocked accesses. */
    CHECK(pthread_rwlock_rdlock(&account.lock));
    int earlier_a=account.a;
    CHECK(pthread_rwlock_unlock(&account.lock));
    CHECK(pthread_rwlock_wrlock(&account.lock));
    --account.a; ++account.b;
    CHECK(pthread_rwlock_unlock(&account.lock));
    CHECK(pthread_rwlock_rdlock(&account.lock));
    int later_b=account.b;
    CHECK(pthread_rwlock_unlock(&account.lock));
    CHECK(pthread_rwlock_rdlock(&account.lock));
    int paired_a=account.a,paired_b=account.b;
    CHECK(pthread_rwlock_unlock(&account.lock));
    printf("separate_reads=%d,%d mixed_total=%d paired_after=%d,%d paired_total=%d\n",
           earlier_a,later_b,earlier_a+later_b,paired_a,paired_b,paired_a+paired_b);
    CHECK(pthread_rwlock_destroy(&account.lock));
    return 0;
}
```

Output:

```text
observations=2000 consistent=1 final_a=100 final_b=0 final_total=100
separate_reads=100,1 mixed_total=101 paired_after=99,1 paired_total=100
```

There are 2000 actual paired observations (1000 per reader). Every pair passes the full allowed-pair and total check. The final values return to 100,0. The model shows a protected critical section, not actual interleaving or measured simultaneous readers. The last line measures the separate acquisition example: mixed100+1=101, paired99+1=100. It demonstrates why race-free individual accesses do not guarantee a consistent paired observation.

**Controlled sequential lock intervals executed by main, not a concurrent scheduler trace**

| Step | Protected state | Observed value |
| --- | --- | --- |
| Read only a; release | 100,0 | a=100 |
| Complete write-locked transfer | 99,1 | — |
| Read only b; release | 99,1 | b=1; mixed total101 |
| Read a and b together | 99,1 | paired total100 |

### One lock protects the whole transfer

Can a reader observe the state between the two field updates?

At the first transfer, accounts a and b start at 100 and 0. With the writer lock held, decrementing a produces the intermediate state 99,0. Incrementing b completes the transfer at 99,1. A reader holding the required reader lock cannot overlap that writer critical section, so it cannot observe the intermediate total 99. Before or after the transfer the protected total is 100.

This shows the first transfer, not the final account values after all iterations. Every participating reader and writer must use the same lock; no C data race is executed.

**Watch for:** A reader/writer lock does not by itself give a multi-statement snapshot, fairness or writer-starvation guarantees. A writer must protect both writes and readers both reads with the same lock. Do not remove synchronization to demonstrate an invalid C race.

**Check:** What protects a reader from a half-completed transfer?

1. Holding the shared lock across both field reads
2. Reading each field at unrelated times

<details><summary>Answer</summary>

Holding the shared lock across both field reads. The invariant spans both fields and needs one consistent observation interval.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux select native/examples/isolation-1/main.c. Change .a=100,.b=0 to .a=90,.b=10. Run edited source: observations=2000 consistent=1 final_a=90 final_b=10 final_total=100; separate_reads=90,11 mixed_total=101 paired_after=89,11 paired_total=100. Compare the two independent read acquisitions with one paired acquisition.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

Native source: `native/examples/isolation-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=isolation-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

