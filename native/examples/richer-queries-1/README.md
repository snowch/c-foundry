# Joins, composite indexes, and prepared statements

Complete Linux example, ready to edit and run in the browser terminal.

## 59.1 Joins, composite indexes, and prepared statements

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

