# Chapter 73: Retained versions and pin ownership

Part 11: Advanced TinyDB. Teaching baseline: C17.

Retain complete versions of the same actual TinyDB, using the earlier typed transaction and one owner. Distinguish owned F3 snapshots from bounded pinned history. These runnable illustrations isolate actual values; the project uses real DbVersionedApp, db_txn_apply, typed queries and the same coordinator.

## Outcomes

- Predict retained generation rows and copied query results.
- Compute conservative horizon and reject full retention or stale pins.
- Stage history and journal together under one owner without publishing partial state.

## 73.1 Retain complete generation copies

An earlier owned copy does not refresh after a committed edit.

Complete [checkpoint 13](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-thirteen) and revisit [generation intervals](https://snowch.github.io/c-foundry/#/chapter/snapshots/1). The actual F3 fixture starts g0 with 30/Ada90, 10/Lin80, 50/Eve70. After UPDATE30/Ada91, DELETE10, INSERT42/Bo88, g1 owns 30/Ada91,50/Eve70,42/Bo88. The actual F4 history stores complete DbOwnedSnapshot entries, not one-key versions, and real earlier analytics query each copied app. This small illustration uses only the ID and score fields of the two independently expected copies. Implement this stage in your same learner project at [checkpoint 14](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-fourteen).

### main.c

```c
#include <stdio.h>
typedef struct { int id,score; } Row;
static unsigned selected(const Row *rows,size_t n){
    unsigned sum=0;
    for(size_t i=0;i<n;++i)if(rows[i].score>=80&&rows[i].score<=100)sum+=(unsigned)rows[i].score;
    return sum;
}
int main(void){
    const Row old[]={{30,90},{10,80},{50,70}};
    Row fresh[]={{30,91},{50,70},{42,88}};
    printf("g0 sum=%u\ng1 sum=%u\n",selected(old,3),selected(fresh,3));
}
```

**Predict before running:** Which selected ID disappeared from the fresh result?

Output:

```text
g0 sum=170
g1 sum=179
```

The old owned copy continues to select 30 and10; fresh selects 30 and42. The actual caller compares IDs, names, scores and generations, not this sum alone.

**Watch for:** A borrowed pointer is not an owned snapshot. A pin protects a retained entry; a fully copied result remains valid after release.

**Check:** If fresh ID42 changes to score75, what does the [80,100] sum become?

1. Old170, fresh166.
2. Old170, fresh91.
3. Old91, fresh91.

<details><summary>Answer</summary>

Old170, fresh91.. Score75 falls outside the range; the fresh result retains only 30/91, while the old copy is unchanged.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/retained-versions/1). Change {42,88} to {42,75}; expect old170, fresh91. In your actual project use a typed transaction, not an edit to an expected result.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/retained-versions-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=retained-versions-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 73.2 Compute conservative reclamation horizon

Reclaim only generations strictly older than every active pin.

Three full generation entries g0,g1,g2 fit; pins A g0 and B g1 keep conservative horizon0. A valid transaction for g3 cannot evict g0, so reject retention-full with unchanged state. After releasing A, horizon1; g0 is eligible, while B continues to see g1. No active pins means horizon newest. The actual owner uses checked slot, token and generation; never reuse a token. This small model evaluates the same deterministic horizon, not the actual owner allocator. Implement this stage in your same learner project at [checkpoint 14](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-fourteen).

### main.c

```c
#include <stdio.h>
int main(void){
    const unsigned generations[]={0,1,2};
    const unsigned pin_generation[]={0,1};
    const int active[]={1,1};
    unsigned horizon=2;
    for(size_t i=0;i<2;++i)if(active[i]&&pin_generation[i]<horizon)horizon=pin_generation[i];
    size_t reclaimed=0;
    for(size_t i=0;i<2;++i)if(generations[i]<horizon)++reclaimed;
    printf("horizon=%u reclaim=%zu allow_next=%d\n",horizon,reclaimed,reclaimed>0);
}
```

**Predict before running:** Can a valid transaction fail despite its table operations being valid?

Output:

```text
horizon=0 reclaim=0 allow_next=0
```

Only strictly older entries are reclaimable; never remove the current generation. With A active horizon0 prevents allocation of another slot.

**Three retained whole-table copies before the next transaction**

| Generation | Pin | Analytics sum |
| --- | --- | --- |
| 0 | A | 170 |
| 1 | B | 179 |
| 2 | current | 180 |

**Watch for:** Using <= horizon drops the pinned generation. Reusing a slot is not permission to reuse a stale token.

**Check:** After releasing only A, what is the conservative state?

1. Horizon2; reclaim g0 and g1.
2. Horizon0; reclaim none.
3. Horizon1; reclaim g0 only, then next version fits.

<details><summary>Answer</summary>

Horizon1; reclaim g0 only, then next version fits.. B remains pinned at g1; generation0 alone is strictly older than horizon1.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/retained-versions/2). Change active[]={1,1} to active[]={0,1}. Expect horizon=1 reclaim=1 allow_next=1. Then release both and predict horizon2, reclaim2.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.
- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)
- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

**Use the documentation (optional):** Why reject token exhaustion before incrementing?

<details><summary>Compare your answer</summary>

A wrapped token may incorrectly validate an earlier handle; reject before arithmetic wraps.

</details>

Native source: `native/examples/retained-versions-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=retained-versions-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 73.3 Publish whole owner state only on success

A single owner stages all publication, not separate success records.

The same F3 worker and mutex optionally own one DbJournal instead of the earlier plain DbVersionedApp. All typed transaction, history and encoded log staging must succeed before app/generation/history/log publication. Admission reply is separate from journal result. This excerpt is a fixed logical capacity model of that commit boundary: g2 log47, staged 18 additional bytes, limit64. The actual caller uses real queue, pins, transactions and log bytes, proves old/fresh copied results, and rejects checkpoint while the worker is live. Implement this stage in your same learner project at [checkpoint 14](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-fourteen).

### main.c

```c
#include <stdio.h>
typedef struct { unsigned generation;size_t bytes; } State;
int main(void){
    State current={2,47},candidate={3,65};
    const size_t limit=64;
    int committed=candidate.bytes<=limit;
    if(committed)current=candidate;
    printf("committed=%d generation=%u log=%zu\n",committed,current.generation,current.bytes);
}
```

**Predict before running:** Which two earlier values must remain unchanged when capacity rejects?

Output:

```text
committed=0 generation=2 log=47
```

The whole candidate cannot fit; the earlier values remain. In the actual journal state includes the full history and table, not these two fields alone.

**Watch for:** Publishing the generation before confirming log capacity leaves inconsistent state. Do not mark a queue offer as a successful transaction.

**Check:** If limit becomes65, which complete publication is allowed?

1. committed1 generation3 log65.
2. committed0 generation3 log47.
3. committed1 generation2 log65.

<details><summary>Answer</summary>

committed1 generation3 log65.. The exactly fitting complete staged log can publish both values together; the rejected path publishes neither.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/retained-versions/3). Change limit=64 to limit=65; expect committed1 generation3 log65. Then test actual log-full and history-full on your learner coordinator.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/retained-versions-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=retained-versions-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Complete actual bounded versions.c before adding journal bytes.

1. Predict all g0/g1/g2/g3 actual rows and old/fresh selection sums, including retention-full.
2. Use actual db_versioned_init, db_txn_apply and db_txn_snapshot. Stage whole history and guard pin handle slot, token and generation.
3. Run make project PROJECT=tinydb-versions in the same learner tree, then compare explicit reference only after your attempt.

### Check your work

- A pinned g0/g1 cannot be evicted; capacity failure preserves live state and output.
- Releasing A permits g0 reclaim and g3; B and independent old copied rows remain queryable.
- Scope checked tokens to owner lifetime; no physical or row-level MVCC claim.

Audit command (checks the documented portable target, not every extension):

```sh
make project PROJECT=tinydb-versions
```

Chapter workspace command: `make chapter CHAPTER=retained-versions`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/retained-versions
