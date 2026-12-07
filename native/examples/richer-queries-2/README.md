# Better statistics and query planning

Complete Linux example, ready to edit and run in the browser terminal.

## 64.2 Better statistics and query planning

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

