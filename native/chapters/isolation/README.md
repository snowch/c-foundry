# Chapter 63: Concurrent readers and isolation

Part 11: Advanced TinyDB. Teaching baseline: C17.

Test precise isolation guarantees before naming a database isolation level. Use an actual POSIX reader/writer lock for one two-field invariant, then deterministic sequential schedules for stale version rejection and copied snapshots. The examples do not implement a full transactional database.

## Outcomes

- Protect multi-field invariants with reader/writer locking.
- Detect stale writes rather than losing updates.
- Distinguish statement visibility from repeatable transaction snapshots.

## 63.1 Reader/writer locking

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

## 63.2 Lost updates and inconsistent reads

An optimistic update can reject a stale read instead of silently overwriting a newer result. The version comparison and write must share one atomic critical section in concurrent use.

Also editable and runnable inline in the browser course.

Two logical sessions observe version 1 before either writes. The first compare_commit succeeds and changes value to 11 and version to 2. The second still observes 1, so it rejects before writing; verify both fields against the saved post-first-commit state. A matching version at UINT_MAX also rejects before writing, rather than reusing an older unsigned version after wrap. This is a deterministic sequential model. A threaded implementation would have to serialize the comparison and both writes together under a mutex or equivalent state protocol, and define how to retire or replace saturated versions. Refreshing only the observed version in the edit demonstrates an intentional fresh write of a chosen value. If the proposed result was computed from stale data, a correct retry must reread the current value and recompute under the chosen conflict protocol. Making only version atomic would not make the compound value/version comparison and publication atomic. The separate actual retry fixture starts at10@1 and both intentions add1. One intention commits11@2; the other previously computed proposal11. Copy that committed state into two independent comparison branches. Refresh only its token and submit stale11: accepted11@3 but the increment is lost. Reread the current value11 and version2, recompute +1, compare-and-publish: accepted12@3. Both statuses accept, but only the recomputed branch represents both intentions. These are sequential copies for teaching, not concurrent publication.

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stdio.h>

typedef struct { int value; unsigned version; } Versioned;

bool compare_commit(Versioned *db, unsigned observed, int value) {
    if(db->version!=observed || db->version==UINT_MAX) return false;
    db->value=value; ++db->version;
    return true;
}

int main(void) {
    Versioned db={10,1};
    unsigned first=db.version, second=db.version;
    bool a=compare_commit(&db,first,11);
    Versioned before=db;
    bool refresh=false;
    if(refresh) second=db.version;
    bool b=compare_commit(&db,second,12);
    bool preserved=db.value==before.value && db.version==before.version;
    printf("first=%d second_accepted=%d second_preserved=%d value=%d version=%u\n",
           a,b,preserved,db.value,db.version);
    Versioned last={7,UINT_MAX};
    bool saturated=!compare_commit(&last,UINT_MAX,9);
    printf("saturation_rejected=%d preserved=%d\n",
           saturated,last.value==7&&last.version==UINT_MAX);
    /* Separate two +1 intentions; compare stale proposal and recomputation. */
    Versioned retry={10,1};
    unsigned observed=retry.version;
    int stale_proposal=retry.value+1;
    if(!compare_commit(&retry,observed,retry.value+1))return 1;
    Versioned stale_copy=retry,fresh_copy=retry;
    bool stale_ok=compare_commit(&stale_copy,retry.version,stale_proposal);
    int refreshed_value=fresh_copy.value;unsigned refreshed_version=fresh_copy.version;
    bool fresh_ok=compare_commit(&fresh_copy,refreshed_version,refreshed_value+1);
    printf("refreshed_stale=%d@%u recomputed=%d@%u accepted=%d,%d\n",
        stale_copy.value,stale_copy.version,fresh_copy.value,fresh_copy.version,stale_ok,fresh_ok);
    return 0;
}
```

Output:

```text
first=1 second_accepted=0 second_preserved=1 value=11 version=2
saturation_rejected=1 preserved=1
refreshed_stale=11@3 recomputed=12@3 accepted=1,1
```

The stale value is identified by version mismatch, not just by the numeric value. The first write succeeds, the stale second preserves both fields, the independent maximum-version case rejects without increment or mutation. The last line contrasts refreshed stale proposal11@3 and recomputed12@3, both accepted. Compare values as well as versions and status.

**Separate actual two +1 intentions after first commit 11@2**

| Second attempt | Observed current token | Proposed value | Accepted resulting state |
| --- | --- | --- | --- |
| Refreshed token, stale proposal | 2 | 11 | 11@3 (lost increment) |
| Reread and recompute | 2 | 12 | 12@3 |

### Reject the stale observation before writing

Which version makes each compare_commit succeed?

Both observe version 1 and value 10. First commit publishes value 11 version 2. Stale second with observed 1 rejects and preserves 11 version 2. In the separate refresh edit, second observes 2 and commits 12 version 3.

Rows 1–3 are the original deterministic sequential fixture; the last is the separate refresh edit. Saturation is checked separately; concurrent use needs one atomic critical section.

**Watch for:** A version comparison followed by an unlocked write does not implement an atomic conditional update. Version wrap can make a formerly stale observation appear current; the example rejects saturation rather than silently reusing a version.

**Check:** When may the second operation commit?

1. When its observed version matches the current nonsaturated version
2. Whenever the new value is numerically larger

<details><summary>Answer</summary>

When its observed version matches the current nonsaturated version. The comparison and version advance enforce this bounded stale-observation rule. The proposed value itself is not an ownership or timestamp test.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/isolation/2). Change bool refresh=false to true. Run code: first=1 second_accepted=1 second_preserved=0 value=12 version=3; saturation_rejected=1 preserved=1. The second call now reads the current version after the first commits. Restore false to observe stale rejection. This is a fresh intentional value12, not a retry of a computation based on stale10. Explain what must be reread and recomputed for such a retry. Before running, predict the separate two-+1-intention branches after the first commit11@2. Both accept; refreshed_stale=11@3 loses an increment, recomputed=12@3 preserves both. These are fresh independent copies. The refresh Boolean edit does not change that extra fixture.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

Native source: `native/examples/isolation-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=isolation-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 63.3 Defining and testing an isolation contract

An isolation contract states which anomalies are allowed across a transaction’s sequence of operations. Protecting each statement does not automatically provide repeatable reads.

Also editable and runnable inline in the browser course.

This sequential fixture begins a reader with a private copy of a simple two-field Versioned object. Its first statement also reads the live value 10 at version 1. Another logical session commits 20 at version 2; a second independent statement reads that new committed value. The private saved copy remains 10 at version 1, so two reads from it agree. Print both value and version; a commit can keep the same numeric value while changing the version. This distinguishes two precise one-row policies, not general READ COMMITTED or repeatable-read conformance. The actual 10@1 then20@2 is a nonrepeatable read: the same logical item changes between statements after another commit. A dirty read would observe another transaction's uncommitted working value; a phantom is a change in the set of rows satisfying a repeated predicate; write skew occurs when transactions read a shared invariant and commit disjoint changes whose combination violates it. The following fixed histories are reasoning models, not an implementation of SQL isolation levels. Revisit the [Chapter 22 table API workshop](https://snowch.github.io/c-foundry/#/chapter/tables/practice) for the independent full-row oracle. A write conflict is an incompatible attempt to change the same item, such as the stale version rejected in 54.2; a consistency invariant is a required property of the committed state. A saved snapshot by itself does not establish serializability (equivalence to some serial order of whole transactions).

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stdio.h>

typedef struct { int value; unsigned version; } Versioned;

bool compare_commit(Versioned *db, unsigned observed, int value) {
    if(db->version!=observed || db->version==UINT_MAX) return false;
    db->value=value; ++db->version;
    return true;
}

int main(void) {
    Versioned db={10,1};
    Versioned saved=db;
    Versioned first=db;
    if(!compare_commit(&db,db.version,20)) return 1;
    Versioned second=db;
    printf("statement_reads=%d@%u,%d@%u same_value=%d same_version=%d\n",
           first.value,first.version,second.value,second.version,
           first.value==second.value,first.version==second.version);
    printf("snapshot_reads=%d@%u,%d@%u\n",
           saved.value,saved.version,saved.value,saved.version);
    return 0;
}
```

Output:

```text
statement_reads=10@1,20@2 same_value=0 same_version=0
snapshot_reads=10@1,10@1
```

The actual statement version changes from 1 to 2, while the saved value and version remain unchanged. In the edited same-value case, equal values do not prove a repeated snapshot because the versions still differ.

**Separate deterministic anomaly histories to reason about (not executed by the one-key starter)**

| Anomaly / initial state | Exact history | Observed and final state / forbidden by |
| --- | --- | --- |
| Dirty read; committed X=10 | Writer sets uncommitted working20; reader observes20; writer rolls back | Observed20, final10. Committed-read policy forbids20 before commit. |
| Nonrepeatable read; X=10@1 | A reads10@1; B commits20@2; A rereads | Observed10,20; final20. Per-statement committed reads allow; stable saved copy would return10,10. |
| Phantom; only ID1 Ada90 matches score>=80 | A reads IDs{1}; B inserts ID2 Grace85 and commits; A repeats predicate | Observed{1} then{1,2}; final both rows. A stable snapshot of that predicate must exclude the later row. |
| Write conflict; X=10@1 | A and B observe1; A commits11@2; B attempts12 with stale1 | B rejects; final11@2. Version check forbids stale write. |
| Write skew; (a,b)=(1,1), at least one must be1 | A and B each read both1; A writes a=0; B writes b=0; both commit without cross-check | Final(0,0) violates invariant. A serializing check must reject or recompute at least one write. |

### A copied snapshot differs from a new statement read

Which value and version does each policy see?

The reader copies 10/version1, reads the live first statement, another session commits 20/version2, and the second statement sees 20/version2. Both saved-copy reads remain 10/version1. The exact output distinguishes both value and version.

This is one copied object, not full multi-row database isolation. The separate same-value edit still changes the live version.

**Watch for:** A private copy of one row is not a database snapshot of all rows, predicates or ranges. A full isolation contract must define multi-row membership, phantoms and write conflicts; test those schedules before assigning a standard isolation name.

**Check:** If both statement reads show value 10, what still might have changed?

1. The committed version; equal values do not prove repeatable snapshot
2. Nothing; equal values prove all isolation properties

<details><summary>Answer</summary>

The committed version; equal values do not prove repeatable snapshot. The independently advancing version reveals a new commit even if the numeric value is unchanged.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/isolation/3). Change the value argument in compare_commit(&db,db.version,20) to 10. Run code: statement_reads=10@1,10@2 same_value=1 same_version=0; snapshot_reads=10@1,10@1. Explain what each policy read and why equal values do not establish snapshot isolation.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: isolation (included in the explanation above) — Compare committed visibility and snapshot behavior with the lesson’s explicit contract.

**Optional further reading (internet required):**

- [SQLite documentation: isolation](https://www.sqlite.org/isolation.html)

**Use the documentation (optional):** Can a reader infer a database’s isolation guarantee merely because each individual access uses a lock?

<details><summary>Compare your answer</summary>

No. The isolation contract concerns the visibility and ordering of complete operations or transactions. Lock scope, publication, and the permitted schedules determine the guarantee.

</details>

Native source: `native/examples/isolation-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=isolation-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Specify exact read/commit observations before naming an isolation level.

1. Run the native two-account reader/writer example with initial 90,10. Check paired observations, exact final balances and the invariant.
2. Run the stale-version model, then refresh the second version; compare both fields and the saturation rejection.
3. Run the statement versus saved-copy schedule with changed value and same value; compare versions separately.
4. Use the five fixed anomaly/conflict histories in 54.3: for each, record exact initial state, observed values/IDs, final state and which stated policy forbids the observation or outcome. In the phantom model use the actual earlier Chapter22 table API (native/examples/tables-5.c, make example EXAMPLE=tables-5); create ID1 Ada90, take the first predicate result, insert ID2 Grace85 in a separate logical session and compare expected IDs {1} then {1,2}. In the explicit conflict history verify the rejected stale write leaves11@2; in a separate design, check the write-skew invariant after each proposed commit. These are model/learner tasks, not a full SQL isolation implementation. Choose Open Browser Linux and run make check-examples PART=11 for the existing actual fixtures.

### Check your work

- Reads and writers use the intended lock scopes; exact final values and each observed pair fit the contract.
- Reject stale or saturated versions with no logical mutation. Repeated equal values alone do not establish snapshot isolation.
- Name only the one-row, bounded and actual synchronization guarantees tested; no claim of universal transaction isolation, fairness or durability.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=11
```

Chapter workspace command: `make chapter CHAPTER=isolation`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/isolation
