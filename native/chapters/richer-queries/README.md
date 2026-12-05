# Chapter 63: Richer queries

Part 11: Advanced TinyDB. Teaching baseline: C17.

Compare richer query operators using full result identities and independently measured work units. Separate fixed prepared query shape from typed bindings, composite keys from row IDs, histogram estimates from actual counts, and index construction from query comparisons. These small in-memory operators do not extend the full SQL grammar. Before these query experiments, complete your copied column snapshot and inclusive filter at checkpoint 9, then composed range and filtered aggregates at checkpoint 10 of Your TinyDB project.

## Outcomes

- Use a composite key consistently for ordering and lookup.
- Bind typed parameters rather than concatenating SQL strings.
- Compare estimated and measured work without changing query results.

## 63.1 Joins, composite indexes, and prepared statements

Composite indexes compare the first tuple field, then the second to break a tie; prepared statements separate a fixed query shape from typed parameters; joins can use the same key lookup.

Also editable and runnable inline in the browser course. This bounded in-memory operator runs in the inline C17 toolchain; the same native source is available in Browser Linux. Counts are logical work, not physical timing.

The sorted customer array has unique composite (tenant,id) keys. Lower-bound compares tenant first, then ID without subtracting unsigned endpoints. The fixture accepts exactly one literal prepared query shape, clears the prepared object on another shape, binds only positive unsigned fields and preserves the previous binding on invalid bind; the caller must check rejection before reusing it. Execute on an unbound object returns no row. The known binding (1,2) finds Grace. A separate prepared copy binds the absent (2,2) and executes to NULL, preserving the original successful binding and result. This lower-bound one-row lookup requires unique sorted customer keys; The third reading of this chapter instead enumerates a sorted range and retains every matching duplicate row. The inner join visits every order and records order ID and both customer key fields; orders100/101 share Ada's key but remain distinct results, order102 matches tenant2 Ken, order103 has no (2,2) match. Borrowed customer pointers remain valid while the fixed array lives and is unchanged. No general SQL grammar or authentication is implemented. In the continuous TinyDB project, do not confuse the index key with a selected column position. The copied snapshot owns separate initialized IDs and scores, preserves insertion order, and exposes a typed filter action without extending the existing SQL grammar. See [checkpoint 9](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-nine) after SIMD layout.

### main.c

```c
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
#include <string.h>

typedef struct { unsigned tenant,id; const char *name; } Customer;
int compare_key(const Customer *a,unsigned tenant,unsigned id){
    if(a->tenant!=tenant)return(a->tenant>tenant)-(a->tenant<tenant);
    return(a->id>id)-(a->id<id);
}
const Customer *lookup_customer(const Customer *rows,size_t n,unsigned tenant,unsigned id){
    size_t lo=0,hi=n;
    while(lo<hi){
        size_t mid=lo+(hi-lo)/2;
        if(compare_key(&rows[mid],tenant,id)<0)lo=mid+1;else hi=mid;
    }
    return lo<n&&compare_key(&rows[lo],tenant,id)==0?&rows[lo]:NULL;
}
typedef struct { bool prepared,bound; unsigned tenant,id; } Prepared;
bool prepare(Prepared *p,const char *sql){
    *p=(Prepared){0};
    if(strcmp(sql,"SELECT name FROM people WHERE tenant = ? AND id = ?;")!=0)return false;
    p->prepared=true;return true;
}
bool bind(Prepared *p,unsigned tenant,unsigned id){
    if(!p->prepared||!tenant||!id)return false;
    p->tenant=tenant;p->id=id;p->bound=true;return true;
}
const Customer *execute_prepared(const Prepared *p,const Customer *rows,size_t n){
    return p->prepared&&p->bound?lookup_customer(rows,n,p->tenant,p->id):NULL;
}
int main(void){
    const Customer customers[]={{1,1,"Ada"},{1,2,"Grace"},{2,1,"Ken"}};
    Prepared p;
    if(!prepare(&p,"SELECT name FROM people WHERE tenant = ? AND id = ?;"))return 1;
    bool unbound=!execute_prepared(&p,customers,3);
    if(!bind(&p,1,2))return 1;
    Prepared before=p;
    bool invalid=!bind(&p,0,1)&&p.prepared==before.prepared&&p.bound==before.bound&&
        p.tenant==before.tenant&&p.id==before.id;
    Prepared wrong=p;
    bool shape=!prepare(&wrong,"SELECT name FROM people;")&&!wrong.prepared&&!wrong.bound&&wrong.tenant==0&&wrong.id==0;
    const Customer *row=execute_prepared(&p,customers,3);
    if(!row)return 1;
    printf("unbound_missing=%d invalid_bind_preserved=%d wrong_shape_cleared=%d\n",unbound,invalid,shape);
    printf("prepared=%s\n",row->name);
    Prepared absent=p;
    bool missing=bind(&absent,2,2)&&!execute_prepared(&absent,customers,3);
    bool original_preserved=p.prepared==before.prepared&&p.bound==before.bound&&
        p.tenant==before.tenant&&p.id==before.id&&execute_prepared(&p,customers,3)==row;
    printf("missing_bound=%d original_preserved=%d\n",missing,original_preserved);
    if(!unbound||!invalid||!shape||!missing||!original_preserved)return 1;
    struct Order{unsigned order,tenant,person,total;} orders[]={{100,1,1,20},{101,1,1,30},{102,2,1,40},{103,2,2,50}};
    size_t matches=0;
    for(size_t i=0;i<4;++i){
        row=lookup_customer(customers,3,orders[i].tenant,orders[i].person);
        if(row){
            ++matches;
            printf("join=%u:%u:%u:%s:%u\n",orders[i].order,row->tenant,row->id,row->name,orders[i].total);
        }
    }
    printf("matches=%zu missing=%zu\n",matches,4-matches);
    return 0;
}
```

Output:

```text
unbound_missing=1 invalid_bind_preserved=1 wrong_shape_cleared=1
prepared=Grace
missing_bound=1 original_preserved=1
join=100:1:1:Ada:20
join=101:1:1:Ada:30
join=102:2:1:Ken:40
matches=3 missing=1
```

The first flags check unbound execution and failed preparation/binding policies. The prepared result is Grace; the separate missing-bound and original-preserved flags are both1. Each join line prints order:tenant:customer-id:name:total. Three of four orders match, including both Ada orders, and a tenant2 query cannot accidentally use tenant1 ID2.

**Actual inner join results and missing order**

| Order ID | Composite lookup key | Result |
| --- | --- | --- |
| 100 | (1,1) | Ada / 20 |
| 101 | (1,1) | Ada / 30 |
| 102 | (2,1) | Ken / 40 |
| 103 | (2,2) | No matched row |

**Watch for:** A composite key lookup is not an authorization or general SQL parser. An invalid bind leaves the old valid binding in this model, so always check the returned status; don't execute as if a rejected new parameter was bound.

**Check:** Why bind values instead of appending them into SQL text?

1. To keep data separate from the prepared syntax
2. To bypass schema validation

<details><summary>Answer</summary>

To keep data separate from the prepared syntax. Typed binding retains the query structure while validating values separately.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/richer-queries/1). Change bind(&p,1,2) to bind(&p,2,1). Run code: prepared=Ken, with all flags, including the independent missing-key and original-binding checks and all three join lines unchanged. Then restore the starter. Explain why the binding change affects only the prepared lookup and why tenant is part of the key.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: prepared statements (included in the explanation above) — Read preparation and statement lifecycle contracts; these are design comparisons, not TinyDB APIs.
- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.

**Optional further reading (internet required):**

- [SQLite C interface: prepared statements](https://www.sqlite.org/c3ref/prepare.html)
- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)

**Use the documentation (optional):** Does preparing a statement automatically mean every value is a safe parameter, or that the program can ignore its lifecycle?

<details><summary>Compare your answer</summary>

No. Read the API’s prepare, bind, step, reset, and finalize contracts. Preparation, parameter binding, and resource ownership are distinct responsibilities.

</details>

Native source: `native/examples/richer-queries-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=richer-queries-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 63.2 Better statistics and query planning

Better statistics model the distribution that predicates actually encounter. Histograms can represent skew that a uniform estimate misses.

Also editable and runnable inline in the browser course. This bounded in-memory operator runs in the inline C17 toolchain; the same native source is available in Browser Linux. Counts are logical work, not physical timing.

A uniform estimate assumes eight rows spread equally across ten possible score values, so predicts 0.8 rows for 1. The bounded histogram instead validates each score 0–9 and counts actual occurrences into a temporary array, then copies all ten bins on success. The independent scan counts ones. Mutate score at index6 from1 to9; the old histogram is now stale (7), actual count is6, rebuilt count is6. Score10 is outside the represented domain; reject before indexing and leave all previous bins unchanged. The histogram rejects a row count above UINT_MAX before counting, so each bin fits unsigned. The independent scan is used only for this eight-row fixture. These statistics describe a snapshot, not correlations between columns or future data. A separate independent fixture {0,9,0,9} verifies both accepted domain endpoints and every interior bin is zero. Apply the same snapshot distinction to the owned ID/score columns. Predict masks and complete selected row identities for scores 90,20,90,0,100,80,79,85,80 at inclusive threshold 80; a one-row tail is not four rows. Updating ID 10 changes a new application action, not the earlier copy. The independent [checkpoint 9 transfer](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-nine) checks both results.

### Data frequency changes the match estimate

The same eight rows support very different estimates under uniform and observed frequencies.

Eight rows give uniform estimate0.8 for score1. Before mutation seven ones: actual and histogram7. After changing score at index6 to9, the old histogram remains7 but actual is6; rebuilding gives6. Independent counters describe this data, not hardware timings.

Actual counts for the original fixture; stale statistics and correlations need separate policies. Out-of-domain values reject before bin indexing.

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

bool histogram(const unsigned *scores,size_t n,unsigned out[10]){
    #if SIZE_MAX > UINT_MAX
    if(n>UINT_MAX)return false;
    #endif
    unsigned next[10]={0};
    for(size_t i=0;i<n;++i){
        if(scores[i]>=10)return false;
        ++next[scores[i]];
    }
    memcpy(out,next,sizeof next);return true;
}
unsigned count_ones(const unsigned *scores,size_t n){
    unsigned count=0;
    for(size_t i=0;i<n;++i)if(scores[i]==1)++count;
    return count;
}
int main(void){
    unsigned scores[]={1,1,1,1,1,1,1,9},bins[10],refreshed[10];
    if(!histogram(scores,8,bins))return 1;
    printf("uniform=%.2f histogram=%u actual=%u\n",8.0/10.0,bins[1],count_ones(scores,8));
    scores[6]=9;
    if(!histogram(scores,8,refreshed))return 1;
    printf("stale=%u actual_after=%u refreshed=%u\n",bins[1],count_ones(scores,8),refreshed[1]);
    unsigned before[10];memcpy(before,refreshed,sizeof before);
    unsigned invalid[]={10};
    bool rejected=!histogram(invalid,1,refreshed);
    bool preserved=true;
    for(size_t i=0;i<10;++i)if(before[i]!=refreshed[i])preserved=false;
    printf("out_of_domain_rejected=%d preserved=%d\n",rejected,preserved);
    unsigned edges[]={0,9,0,9},edge_bins[10];
    if(!histogram(edges,4,edge_bins))return 1;
    bool edge_ok=edge_bins[0]==2&&edge_bins[9]==2;
    for(size_t i=1;i<9;++i)if(edge_bins[i]!=0)edge_ok=false;
    printf("score0=%u score9=%u middle_zero=%d\n",edge_bins[0],edge_bins[9],edge_ok);
    if(!rejected||!preserved||!edge_ok)return 1;
    return 0;
}
```

Output:

```text
uniform=0.80 histogram=7 actual=7
stale=7 actual_after=6 refreshed=6
out_of_domain_rejected=1 preserved=1
score0=2 score9=2 middle_zero=1
```

The first frequency7 matches actual. Changing one known score leaves the old estimate7; refreshed histogram reports6. The invalid score is rejected without changing the valid histogram. The endpoint fixture prints score0=2 score9=2 middle_zero=1.

**Watch for:** An out-of-domain score must not be used as an array index. An accurate single-column histogram may still miss correlated predicates; stale counts cannot be assumed current after mutations.

**Check:** Why is the uniform estimate poor here?

1. All tables always have ten equally likely values
2. The values are heavily skewed

<details><summary>Answer</summary>

The values are heavily skewed. The distribution assumption disagrees with the stored data.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/richer-queries/2). In main.c change the first two initial 1s in scores[] to 9, leaving index6 unchanged initially. Run code: uniform=0.80 histogram=5 actual=5; stale=5 actual_after=4 refreshed=4; rejection and preservation stay1; the separate endpoint check stays 2,2,1. Explain which estimate uses actual observed distribution.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.
- Course notes: prepared statements (included in the explanation above) — Read preparation and statement lifecycle contracts; these are design comparisons, not TinyDB APIs.

**Optional further reading (internet required):**

- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)
- [SQLite C interface: prepared statements](https://www.sqlite.org/c3ref/prepare.html)

Native source: `native/examples/richer-queries-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=richer-queries-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 63.3 Explaining and measuring execution choices

An optimized plan must first return the same logical result. Instrument matching units when comparing its work with a baseline.

Also editable and runnable inline in the browser course. This bounded in-memory operator runs in the inline C17 toolchain; the same native source is available in Browser Linux. Counts are logical work, not physical timing.

The baseline enumerates every one of five query keys against eight rows. The index is actually built by insertion-sorting a separate row copy on composite (tenant,key), counting key comparisons during construction. Query lower-bound finds the start of a matching run, then checks every equal row and the first nonmatch if present. Both paths append complete (query ID,row ID) pairs; duplicate keys on either side produce distinct pairs, cross-tenant keys remain separate and missing keys produce none. Sort both pair arrays into canonical ID order for verification, compare count and every field, and print all pairs. The bounded arrays fit at most ROWS×QUERIES pairs. Query comparisons count composite comparator invocations, not individual field comparisons, page I/O, final verification sort or elapsed time. Build comparisons are counted separately. A batch mask is a logical selection, not a measured runtime or necessarily a CPU vector instruction. Compare the checkpoint 9 portable and optional compiled x86-64 SSE2 paths with identical count, storage-order indices, IDs, masks and sum; include validation and snapshot-copy costs when interpreting work. A portable-only AUTO implementation is valid for the normal learner target; the separate reference caller checks its compiled specialization. A forced portable mode and scalar tail remain required. No speedup is promised; use actual compiler evidence and the independent [checkpoint 9 caller](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-nine).

### main.c

```c
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
#include <string.h>

enum { ROWS=8, QUERIES=5, MAX_PAIRS=ROWS*QUERIES };
typedef struct { unsigned tenant,key,id; } Row;
typedef struct { unsigned query,row; } Pair;
int key_cmp(Row a,Row b){
    if(a.tenant!=b.tenant)return(a.tenant>b.tenant)-(a.tenant<b.tenant);
    return(a.key>b.key)-(a.key<b.key);
}
size_t build_index(Row index[ROWS],const Row rows[ROWS]){
    memcpy(index,rows,ROWS*sizeof *index);
    size_t comparisons=0;
    for(size_t i=1;i<ROWS;++i){
        Row item=index[i];size_t j=i;
        while(j){
            ++comparisons;
            if(key_cmp(index[j-1],item)<=0)break;
            index[j]=index[j-1];--j;
        }
        index[j]=item;
    }
    return comparisons;
}
void sort_pairs(Pair *p,size_t n){
    for(size_t i=1;i<n;++i){
        Pair item=p[i];size_t j=i;
        while(j&&(p[j-1].query>item.query||
              (p[j-1].query==item.query&&p[j-1].row>item.row))){
            p[j]=p[j-1];--j;
        }
        p[j]=item;
    }
}
int main(void){
    const Row rows[ROWS]={{2,2,203},{1,4,104},{1,2,103},{2,8,208},
                          {1,1,101},{2,1,201},{1,2,102},{2,2,202}};
    const Row queries[QUERIES]={{1,2,11},{2,2,12},{1,2,13},{2,8,14},{1,8,15}};
    Row index[ROWS];size_t built=build_index(index,rows),nested=0,indexed=0;
    Pair a[MAX_PAIRS],b[MAX_PAIRS];size_t na=0,nb=0;
    for(size_t k=0;k<QUERIES;++k){
        for(size_t i=0;i<ROWS;++i){
            ++nested;
            if(key_cmp(rows[i],queries[k])==0)a[na++]=(Pair){queries[k].id,rows[i].id};
        }
        size_t lo=0,hi=ROWS;
        while(lo<hi){
            ++indexed;size_t mid=lo+(hi-lo)/2;
            if(key_cmp(index[mid],queries[k])<0)lo=mid+1;else hi=mid;
        }
        for(size_t i=lo;i<ROWS;++i){
            ++indexed;
            if(key_cmp(index[i],queries[k])!=0)break;
            b[nb++]=(Pair){queries[k].id,index[i].id};
        }
    }
    sort_pairs(a,na);sort_pairs(b,nb);
    bool same=na==nb;
    for(size_t i=0;same&&i<na;++i)
        same=a[i].query==b[i].query&&a[i].row==b[i].row;
    printf("pairs=");
    for(size_t i=0;i<nb;++i)printf("%s%u:%u",i?",":"",b[i].query,b[i].row);
    printf("\nnested=%zu indexed=%zu index_build=%zu results=%zu pairs_equal=%d\n",nested,indexed,built,nb,same);
    return same?0:1;
}
```

Output:

```text
pairs=11:102,11:103,12:202,12:203,13:102,13:103,14:208
nested=40 indexed=28 index_build=18 results=7 pairs_equal=1
```

Query11 and13 each match rows102 and103; tenant2 query12 matches202 and203; query14 matches208; query15 has no tenant1 key8. Full pair sets agree, nested uses40, indexed28 and building the index18. On this tiny one-shot fixture 28+18 exceeds40; repeated queries or different datasets change costs.

**Actual original canonical result pairs grouped by query ID**

| Query ID | Composite key | Matching row IDs |
| --- | --- | --- |
| 11 | (1,2) | 102, 103 |
| 12 | (2,2) | 202, 203 |
| 13 | (1,2) | 102, 103 |
| 14 | (2,8) | 208 |
| 15 | (1,8) | none |

**Watch for:** Equal counts can hide missing and duplicated identities. Compare all pairs first, and include index build and maintenance costs when judging a real workload. These counters are not hardware timings or page reads.

**Check:** What must match before comparing performance?

1. The query’s logical results
2. The chosen operator names

<details><summary>Answer</summary>

The query’s logical results. A faster plan that drops or duplicates rows is incorrect.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/richer-queries/3). Change query {2,8,14} to {2,9,14}. Run code: omit pair14:208, results=6, pairs_equal=1, nested=40 indexed=27 index_build=18. Explain why both absent and duplicate matches must be tested before interpreting counts.

**Extend the example:** An index also has a build cost. A larger experiment can separately count comparisons to build the index and answer queries on the same dataset.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: EXPLAIN QUERY PLAN (included in the explanation above) — Compare a plan explanation with measured execution work.
- Course notes: query planning (included in the explanation above) — Compare scans, index lookups, sorting, and cost choices; TinyDB implements a smaller model.

**Optional further reading (internet required):**

- [SQLite documentation: EXPLAIN QUERY PLAN](https://www.sqlite.org/eqp.html)
- [SQLite documentation: query planning](https://www.sqlite.org/queryplanner.html)

Native source: `native/examples/richer-queries-3/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=richer-queries-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Verify richer queries with complete result identities and separately counted build/query work.

1. Run the prepared binding edit and inspect all order:tenant:id:name:total results; distinguish exact shape/typed bindings from a general SQL parser. Verify the separate absent-key bound copy preserves the original successful binding and result.
2. Run the histogram edit; compare uniform, original, stale and refreshed estimates plus preserved bins on rejected score. Verify the independent 0/9 fixture and all interior bins.
3. Run the nested/indexed edit with missing target; compare every canonical pair before counts. Add a separate duplicate request and tenant case and independently list expected pairs.
4. Choose Open Browser Linux and run make check-examples PART=11. Extend your query grammar or index only after specifying result identities and build/maintenance costs; page-cache counters are a separate model. Retain the preceding checkpoint 9 column.c and checkpoint 10 analytics.c in your existing learner-owned app; rerun make project PROJECT=tinydb-column and make project PROJECT=tinydb-analytics. Save all ten modules in your archive and verify in a separate fresh guest.

### Check your work

- Check complete order and query/row pair identities, not only counts. Independent lookup and comparison rules must preserve tenant distinctions.
- Distinguish index build from query comparisons, stale histogram from current counts, and logical work from timing or I/O. In checkpoint 9, compare masks, selected indices and full IDs, count and sum in both portable and automatic paths. Check old snapshot versus fresh action and unchanged outputs on rejected input. At checkpoint 10, compare composed range masks and exact filtered count/sum/min/max/presence against the independent row oracle.

Audit command (checks the documented portable target, not every extension):

```sh
make check-examples PART=11
```

Chapter workspace command: `make chapter CHAPTER=richer-queries`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/richer-queries
