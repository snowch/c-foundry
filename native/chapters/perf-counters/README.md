# Chapter 58: Counters and profiling evidence

Part 10: Performance engineering. Teaching baseline: C17.

Distinguish event ratios and sampling attribution from logical work and time. Use only actual supported counters on a native host.

## Outcomes

- Specify counter denominators and unavailable states.
- Summarize illustrative sampled stacks and distinguish inclusive versus leaf attribution.
- Record capability/error evidence without fabricated samples.

## 58.1 Event totals, rates and IPC

An event total is not a rate. Before interpreting counters, name the numerator, denominator and observed interval.

Instructions per cycle (IPC) divides retired instruction events by cycle events from the same observation. Events per interval divide an event count by a stated duration. The following C fixture uses illustrative counts, not a physical counter or a clock. A zero denominator makes the ratio unavailable. Keep the previous output on rejection so zero is not mistaken for a measured ratio. First verify the [equivalent C reduction](https://snowch.github.io/c-foundry/#/chapter/perf-compiler/1); counters are meaningful only for a correct, identified workload.

### main.c

```c
#include <stdio.h>
#include <stdbool.h>
static bool ratio(unsigned count, unsigned denominator, double *out) {
    if (!denominator) return false;
    *out = (double)count / denominator;
    return true;
}
int main(void) {
    double value = 99;
    bool ok = ratio(120,60,&value);
    printf("illustrative IPC=%d value=%.2f\n",ok,value);
    ok = ratio(45,3,&value);
    printf("events per unit=%d value=%.2f\n",ok,value);
    ok = ratio(120,0,&value);
    printf("zero denominator=%d retained=%.2f\n",ok,value);
    return 0;
}
```

**Predict before running:** Predict each ratio and the retained value on rejection.

Output:

```text
illustrative IPC=1 value=2.00
events per unit=1 value=15.00
zero denominator=0 retained=15.00
```

120 / 60 is 2; 45 / 3 is 15 events per stated unit. Zero cycles cannot yield a meaningful IPC and the earlier 15 remains unchanged.

**Synthetic count and denominator, not hardware events**

| Quantity | Numerator | Denominator | Result |
| --- | --- | --- | --- |
| IPC | 120 instructions | 60 cycles | 2 |
| Event rate | 45 events | 3 time units | 15 |
| IPC invalid | 120 instructions | 0 cycles | Unavailable |

**Watch for:** IPC alone does not determine elapsed time, completed useful work or latency. Counters may be unavailable, multiplexed across events, or scoped to a different process; never substitute invented values.

**Check:** If the underlying event counter is unavailable, which result is defensible?

1. Report IPC zero
2. Report unavailable and retain the verified logical result
3. Use the modeled cycle count as a physical event

<details><summary>Answer</summary>

Report unavailable and retain the verified logical result. A missing or unsupported counter is not an observation of zero.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-counters/1). Change the first 120 to 150. Predict IPC 2.50, unchanged rate and retained value; run and restore.

**Extend the example:** On an actual native Linux host, run python3 tools/check_performance_d2.py --compiler gcc --counters for the optional perf capability probe. Record the tool version, events and actual permissions/errors. Do not change system permissions or use Browser Linux emulator events as physical measurements.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

**Use the documentation (optional):** Can division by a zero event denominator establish a rate?

<details><summary>Compare your answer</summary>

No. Check the denominator before evaluating the ratio; unavailable is not zero.

</details>

Native source: `native/examples/perf-counters-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-counters-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 58.2 Sample attribution and call stacks: flame widths

Sampling a call stack attributes observations, not an exact count of calls or time in each function.

Imagine six synthetic stack samples taken while a query is active. In this fixed fixture each stack has the query root and one leaf: scan, parse or plan. A leaf count attributes the sample to its last frame; an inclusive count also credits the root. Several samples can cover one call, and a short call may not appear. The code summarizes only these explicit synthetic stacks.

### main.c

```c
#include <stdio.h>
#include <stdbool.h>
#include <stddef.h>
enum { SCAN, PARSE, PLAN, LEAVES };
typedef struct { unsigned leaf[LEAVES], inclusive; } Counts;
static bool summarize(const unsigned *samples, size_t n, Counts *out) {
    Counts c = {{0,0,0},0};
    if (n > 100) return false;
    for (size_t i=0;i<n;++i) {
        if (samples[i]>=LEAVES) return false;
        ++c.leaf[samples[i]];
        ++c.inclusive;
    }
    *out=c;
    return true;
}
int main(void) {
    const unsigned samples[]={SCAN,PARSE,SCAN,PLAN,SCAN,PARSE};
    Counts c;
    if (!summarize(samples,6,&c)) return 1;
    printf("synthetic leaves scan=%u parse=%u plan=%u\n",
           c.leaf[SCAN],c.leaf[PARSE],c.leaf[PLAN]);
    printf("root inclusive=%u\n",c.inclusive);
    const unsigned bad[]={SCAN,LEAVES};
    bool ok=summarize(bad,2,&c);
    printf("invalid=%d retained=%u\n",ok,c.inclusive);
    return 0;
}
```

**Predict before running:** Predict leaf and inclusive counts, including the invalid record result.

Output:

```text
synthetic leaves scan=3 parse=2 plan=1
root inclusive=6
invalid=0 retained=6
```

The six samples contain three scan leaves, two parse leaves and one plan leaf. All six include the query root. The invalid leaf cannot index the counts and rejects without publishing a partial count.

**Separate seven-stack synthetic fixture: textual flame widths, not a measured profile**

| Full parent path | Inclusive | Self | Width |
| --- | --- | --- | --- |
| root | 7 | 1 | 7/7 |
| root > plan | 2 | 0 | 2/7 |
| root > plan > scan | 2 | 2 | 2/7 |
| root > execute | 4 | 0 | 4/7 |
| root > execute > scan | 3 | 3 | 3/7 |
| root > execute > emit | 1 | 1 | 1/7 |

**Watch for:** Sampling can perturb execution; sampling frequency, attribution, stack availability and lost samples matter. A synthetic stack table is not a profiler capture, flame chart or exact elapsed distribution.

**Check:** The synthetic root > plan > scan has two samples and root > execute > scan has three. What widths identify their separate paths?

1. One merged scan width 5/7
2. Separate widths 2/7 and 3/7
3. Exact call counts of two and three

<details><summary>Answer</summary>

Separate widths 2/7 and 3/7. Attribution keeps the complete parent path; stack sample counts are not exact calls.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/perf-counters/2). Change only PLAN in the samples initializer to SCAN. Predict scan=4, parse=2, plan=0 and inclusive=6, then run.

**Extend the example:** Run python3 tools/check_performance_depth.py to aggregate a seven-stack fixture by full parent path. Root includes 7 samples, plan includes 2, execute includes 4; the two scan nodes must remain distinct. Width is inclusive count / total samples; horizontal order is not chronology, height is depth, self count is the samples ending there. Add one root > execute > emit sample: predict root=8, execute=5, emit=2, scan widths 2/8 and 3/8. Optional --profile uses actual Linux perf when available; record the event, frequency, collection errors, unknown/lost frames and any capability skip. Raw stack records are not timing or exact call counts. Add --evidence-dir /tmp/stack-evidence to write the separate synthetic SVG; full paths and counts remain available as text. Recognized complete actual records, if any, get a distinct observed-sample SVG.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/perf-counters-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=perf-counters-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Explain one count ratio and one sampled profile without confusing either with measured latency.

1. Run both portable fixtures, predict changed input and invalid results.
2. On supported native Linux optionally run the counter capability probe; record tool/event/permission status.
3. Predict the seven-stack parent widths and the edited eight-stack fixture; run the synthetic stack aggregation and optionally collect native raw stacks with --profile.

### Check your work

- Check exact rational and sample counts, rejection retention and actual support status.
- Never infer physical timing from the browser or illustrative records.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=perf-counters-2
```

Chapter workspace command: `make chapter CHAPTER=perf-counters`.

Generated from dist/part11.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/perf-counters
