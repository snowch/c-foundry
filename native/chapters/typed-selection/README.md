# Chapter 65: Typed selection and access order

Part 11: Advanced TinyDB. Teaching baseline: C17.

Compose typed ID and score predicates on actual TinyDB tables. Use the existing planner, assembled app and checkpoint-10 analytics: the SQL grammar is unchanged. These runnable illustrations expose individual stages and the independent oracle; your project invokes the real collaborators.

## Outcomes

- Bind two inclusive intervals without changing the parser.
- Compare both actual access orders and retain full copied rows.
- Choose an estimated first predicate while reporting actual candidates.

## 65.1 Bind inclusive ID and score predicates

A typed query shape has four bounds and two inclusive predicates.

Complete [checkpoint 10](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-ten) and revisit [the composed analytics contract](https://snowch.github.io/c-foundry/#/chapter/columnar-aggregates); read [prepared query shape](https://snowch.github.io/c-foundry/#/chapter/richer-queries/1) first. The fixture reuses the same nine IDs, scores and insertion order as the preceding analytics checkpoint, but gives rows illustrative names Ada, Lin and others to test full copied fields. A direct independent caller applies both predicates and sorts full copied records by ID. This illustration is the oracle, not a replacement for db_app_range or db_app_analytics. In the actual project a DbSelectSpec carries the bounds and separately validated modes; existing INSERT and SELECT-by-ID syntax remains unchanged. Implement this stage in your actual learner project at [checkpoint 11](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-eleven).

### main.c

```c
#include <stdio.h>
#include <stdlib.h>
typedef struct { int id; const char *name; int score; } Row;
static int by_id(const void *a,const void *b) {
    int x=((const Row *)a)->id,y=((const Row *)b)->id;
    return (x>y)-(x<y);
}
int main(void) {
    const Row rows[]={{30,"Ada",90},{10,"Lin",20},{50,"Eve",90},
        {20,"Bo",0},{40,"Mia",100},{60,"Kai",80},{70,"Jan",79},
        {80,"Ali",85},{90,"Rae",80}};
    Row result[9];size_t count=0;
    const int id_lo=20,id_hi=80,score_lo=80,score_hi=90;
    for(size_t i=0;i<9;++i) {
        Row r=rows[i];
        if(r.id>=id_lo&&r.id<=id_hi&&r.score>=score_lo&&r.score<=score_hi)
            result[count++]=r;
    }
    qsort(result,count,sizeof *result,by_id);
    for(size_t i=0;i<count;++i)
        printf("%d %s %d\n",result[i].id,result[i].name,result[i].score);
    printf("count=%zu\n",count);
}
```

**Predict before running:** Predict the exact four names, IDs and scores.

Output:

```text
30 Ada 90
50 Eve 90
60 Kai 80
80 Ali 85
count=4
```

ID 90 passes the score range but fails ID bound. ID 40 passes the ID range but fails score bound. The four remaining records agree exactly, with both endpoints included. This compact oracle uses literal name pointers only; actual DbRow owns its inline name bytes.

**Watch for:** Comparing only result counts would allow wrong IDs, stale name or score fields. Return full owned rows in canonical ascending ID order; do not subtract integer IDs in a sort comparator.

**Check:** With the upper score bound raised to 100, which sorted IDs satisfy the conjunction?

1. 30,50,60,80,90 — because ID 90 also has score 80.
2. 30,40,50,60,80 — the additional ID 40 row has score 100.
3. 20,30,40,50,60,70,80 — all first ID candidates.

<details><summary>Answer</summary>

30,40,50,60,80 — the additional ID 40 row has score 100.. ID 40 now satisfies both inclusive predicates; ID 90 remains outside ID bounds and IDs 20/70 fail score bounds.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/typed-selection/1). Change score_hi=90 to score_hi=100. Expect ID 40 Mia 100 between 30 and 50; count becomes 5. Then restore the original interval and compare the actual full project caller.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/typed-selection-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=typed-selection-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 65.2 Compose ID-first and score-first access

First-predicate candidates differ even when the conjunction agrees.

An ID-first action calls actual db_app_range with the requested plan mode, then filters its sorted copied rows by score. The score-first action calls actual db_app_analytics, checks returned indices and IDs against the same unchanged app, copies complete DbRow values, then filters ID and sorts. This row-first illustration calculates independent candidate counts from the same fixture. The existing range method and counts only apply on ID-first. No cached row index or borrowed pointer may survive an app mutation. Implement this stage in your actual learner project at [checkpoint 11](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-eleven).

### main.c

```c
#include <stdio.h>
int main(void) {
    const int ids[]={30,10,50,20,40,60,70,80,90};
    const int scores[]={90,20,90,0,100,80,79,85,80};
    size_t id=0,score=0,both=0;
    const int id_lo=20,id_hi=80,score_lo=80,score_hi=90;
    for(size_t i=0;i<9;++i) {
        int a=ids[i]>=id_lo&&ids[i]<=id_hi;
        int b=scores[i]>=score_lo&&scores[i]<=score_hi;
        id+=(size_t)a;score+=(size_t)b;both+=(size_t)(a&&b);
    }
    printf("ID first=%zu score first=%zu final=%zu\n",id,score,both);
}
```

**Predict before running:** Which access order sends fewer actual candidates to the second predicate?

Output:

```text
ID first=7 score first=5 final=4
```

ID-first candidates include 20,40,70 even though their scores are out of range. Score-first includes ID 90 even though its key is outside. The final four IDs are independent of the first predicate.

**Direct row-oracle candidates (storage order); actual ID-first range output is sorted by ID**

| Predicate | Oracle IDs (storage order unless canonical) | Count |
| --- | --- | --- |
| ID interval | 30,50,20,40,60,70,80 | 7 |
| Score interval | 30,50,60,80,90 | 5 |
| Both (canonical) | 30,50,60,80 | 4 |

**Watch for:** These counts are first-predicate survivors, not the number of low-level comparisons. A range call rebuilds its packed pages and index; analytics also validates and copies.

**Check:** If only the upper score bound becomes 100, which candidate and final counts result?

1. ID first 8, score first 6, final 6.
2. ID first 7, score first 5, final 4.
3. ID first 7, score first 6, final 5.

<details><summary>Answer</summary>

ID first 7, score first 6, final 5.. Changing a score bound does not change ID-first candidates. ID 40 joins the score selection and also satisfies the ID interval, so both score candidate and final counts rise by one.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/typed-selection/2). Change score_hi=90 to score_hi=100. Expect ID first=7 score first=6 final=5; explain which row becomes selected.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/typed-selection-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=typed-selection-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 65.3 Estimate and choose the first predicate

A bounded estimate can choose a useful order without claiming measured cost.

Review [statistics and planning](https://snowch.github.io/c-foundry/#/chapter/richer-queries/2). Estimate ID candidates as min(n, inclusive ID width). Widen positive IDs before subtraction and addition. Estimate score candidates as ceil(n times inclusive score width / 101); it assumes uniform values 0 through 100. AUTO chooses smaller estimate and ID-first on tie. These are proxy candidate rows, not instructions, actual selectivity or elapsed time. Force either mode to test equality; actual ID-first may independently choose its range method. Implement this stage in your actual learner project at [checkpoint 11](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-eleven).

### main.c

```c
#include <stdio.h>
#include <stdint.h>
#include <limits.h>
int main(void) {
    const size_t n=9;
    const int id_lo=20,id_hi=80,score_lo=80,score_hi=90;
    uintmax_t width=(uintmax_t)id_hi-(uintmax_t)id_lo+1;
    size_t id=width<n?(size_t)width:n;
    size_t score=(n*(size_t)(score_hi-score_lo+1)+100)/101;
    printf("ID estimate=%zu score estimate=%zu AUTO=%s\n",
        id,score,id<=score?"ID":"score");
    /* Positive full ID range is representable in uintmax_t. */
    width=(uintmax_t)INT_MAX-1+1;
    id=width<n?(size_t)width:n;
    printf("full domains: ID=%zu score=%zu AUTO=%s\n",id,n,id<=n?"ID":"score");
}
```

**Predict before running:** Predict the choice for point ID and for both full domains.

Output:

```text
ID estimate=9 score estimate=1 AUTO=score
full domains: ID=9 score=9 AUTO=ID
```

Width 61 saturates at n=9. Eleven of 101 scores gives ceil(99/101)=1, but the skewed fixture actually has five score candidates. Full domains both estimate nine. The tie rule makes the decision deterministic even though the estimate may be wrong.

**Watch for:** Subtracting arbitrary signed keys can overflow; validate positive bounds before widening. Do not report the estimate as the number of actual candidates.

**Check:** For point ID [30,30] and score [80,90] on nine rows, what does AUTO choose?

1. ID estimate 1, score estimate 1; choose ID-first.
2. ID estimate 0, score estimate 1; choose ID-first.
3. ID estimate 1, score estimate 5; choose score-first.

<details><summary>Answer</summary>

ID estimate 1, score estimate 1; choose ID-first.. Inclusive point width is one; uniform score estimate ceil(99/101)=1. The deterministic tie chooses ID-first; actual candidate count five is not the estimate.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/typed-selection/3). Change id_lo=20,id_hi=80 to id_lo=30,id_hi=30. Expect both estimates 1 and AUTO=ID; full domains remain 9,9. Design a skewed score fixture in the real project.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

**Use the documentation (optional):** Why validate positive bounds before widening and computing the inclusive width?

<details><summary>Compare your answer</summary>

The validated positive values fit uintmax_t and their nonnegative difference plus one cannot overflow that type; arbitrary signed subtraction can overflow.

</details>

Native source: `native/examples/typed-selection-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=typed-selection-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Build a real conjunction action over the actual assembled app and prior analytics.

1. Predict the literal four full rows and run the row oracle in lesson 1. Edit the upper score bound to 100 and explain the new row.
2. Force both access orders in your actual operators.c; call db_app_range and db_app_analytics with validated existing modes.
3. Implement AUTO with widened ID bounds and deterministic tie rule. Record actual candidate counts and copy full owned rows.
4. Read OPERATORS.md in native/projects/tinydb; finish join composition in the next chapter before expecting the whole checkpoint to pass.

### Check your work

- Equal full row identities and fields in ascending ID order for both access orders.
- Distinguish estimates 9 and 1 from actual candidate counts 7 and 5.
- Reject invalid/failed inputs without changing the prior result or app.

Audit command (checks the documented portable target, not every extension):

```sh
make project PROJECT=tinydb-operators
```

Chapter workspace command: `make chapter CHAPTER=typed-selection`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/typed-selection
