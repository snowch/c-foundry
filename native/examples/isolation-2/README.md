# Lost updates and inconsistent reads

Complete Linux example, ready to edit and run in the browser terminal.

## 62.2 Lost updates and inconsistent reads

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

