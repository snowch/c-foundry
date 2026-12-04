# Explaining and measuring execution choices

Complete Linux example, ready to edit and run in the browser terminal.

## 52.3 Explaining and measuring execution choices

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

