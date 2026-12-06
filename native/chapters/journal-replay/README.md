# Chapter 74: Journal bytes and independent recovery

Part 11: Advanced TinyDB. Teaching baseline: C17.

Encode actual typed committed transactions into bounded TDL1 bytes and use the already implemented independent recovery parser. Distinguish complete physical byte boundaries from logical commit and owner generation; no power-loss guarantee.

## Outcomes

- Encode explicit byte lengths and endian fields without casting structs.
- Predict exact accepted recovery statuses, offsets and visible rows.
- Require matching full rows and generation before choosing a checkpoint.

## 74.1 Encode complete typed log records

An actual typed transaction becomes complete bounded TDL1 bytes.

Read [write-ahead logging concepts](https://snowch.github.io/c-foundry/#/chapter/recovery/4) and native/projects/tinydb/RECOVERY.md. The old base is TDB3 with big-endian row IDs; TDL1 uses little-endian four-byte row IDs, two-byte nonzero per-log transaction ID and explicit score/name length. Never write native struct padding. This excerpt encodes the known single UPDATE42/Eve71 transaction after verified reset; actual journal.c validates all typed operations and bounds, stages BEGIN/ops/COMMIT and only then publishes complete bytes. Implement this stage in your same learner project at [checkpoint 15](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-fifteen).

### main.c

```c
#include <stdio.h>
#include <stdint.h>
int main(void){
    unsigned char log[22]={0x54,0x44,0x4c,0x31,1,1,0,3,1,0};
    const uint32_t id=42;
    const unsigned score=71;
    for(unsigned i=0;i<4;++i)log[10+i]=(unsigned char)(id>>(8*i));
    log[14]=(unsigned char)score;log[15]=3;
    log[16]='E';log[17]='v';log[18]='e';log[19]=5;log[20]=1;log[21]=0;
    for(size_t i=0;i<sizeof log;++i)printf("%s%02x",i?" ":"",(unsigned)log[i]);
    printf("\nlength=%zu\n",sizeof log);
}
```

**Predict before running:** Predict byte order of row ID42 and exact encoded length.

Output:

```text
54 44 4c 31 01 01 00 03 01 00 2a 00 00 00 47 03 45 76 65 05 01 00
length=22
```

ID42 becomes bytes 2a 00 00 00; score71 becomes47 hex. Three-byte BEGIN and COMMIT enclose the twelve-byte UPDATE; magic4 plus 18 bytes yields22.

**Watch for:** Wrong endian or missing COMMIT cannot be treated as complete logical publication. Log transaction ID is not total generation.

**Check:** Change score71 to72. Which byte changes?

1. First transaction ID byte 01 becomes02.
2. Score byte 47 becomes48; length22 unchanged.
3. Row ID 2a becomes2b.

<details><summary>Answer</summary>

Score byte 47 becomes48; length22 unchanged.. Only the one-byte score changes; length and IDs remain exactly the same.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/journal-replay/1). Change score=71 to score=72 and expect byte 48 in the score position, length22. Then restore and compare actual learner journal caller.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

**Use the documentation (optional):** How does explicit uint32_t byte encoding avoid native object layout assumptions?

<details><summary>Compare your answer</summary>

Shifts and masked byte conversions produce the chosen endian order rather than writing native representation or padding.

</details>

Native source: `native/examples/journal-replay-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=journal-replay-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 74.2 Predict complete and incomplete replay

A valid completed prefix and an open or short tail have different outcomes.

The actual independent fixture has base24 with 1/Ada90,7/Lin80, log47 with transaction1 UPDATE1/Ada91 and INSERT42/Eve70 then transaction2 DELETE7. The actual accepted db_recover defines SHORT_TAIL at first incomplete record and OPEN_TAIL when an active transaction remains. This example is a literal expected-outcome table, not a recovery parser; actual project must invoke the existing parser and compare results independently. Implement this stage in your same learner project at [checkpoint 15](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-fifteen).

### main.c

```c
#include <stdio.h>
typedef struct { size_t length,commits,stop; const char *status; } Expected;
int main(void){
    const Expected cases[]={{4,0,4,"OK"},{30,0,19,"SHORT_TAIL"},
        {34,1,34,"OK"},{44,1,44,"OPEN_TAIL"},
        {46,1,44,"SHORT_TAIL"},{47,2,47,"OK"}};
    const size_t length=44;
    for(size_t i=0;i<6;++i)if(cases[i].length==length)
        printf("length=%zu status=%s commits=%zu stop=%zu\n",length,cases[i].status,cases[i].commits,cases[i].stop);
}
```

**Predict before running:** Which rows remain visible before the second complete COMMIT?

Output:

```text
length=44 status=OPEN_TAIL commits=1 stop=44
```

At44 transaction2 DELETE is complete but COMMIT absent; only transaction1 visible. At46 COMMIT record is incomplete at44; status differs but same complete commit remains visible.

**Independent expected replay boundaries**

| Length | Status | Commits | Stop |
| --- | --- | --- | --- |
| 4 | OK | 0 | 4 |
| 30 | SHORT_TAIL | 0 | 19 |
| 34 | OK | 1 | 34 |
| 44 | OPEN_TAIL | 1 | 44 |
| 46 | SHORT_TAIL | 1 | 44 |
| 47 | OK | 2 | 47 |

**Watch for:** Do not expose staged uncommitted DELETE, or claim the already available fixture models actual torn disk writes.

**Check:** At length46 which exact result is correct?

1. OPEN_TAIL, commits2, stop46.
2. OK, commits1, stop46.
3. SHORT_TAIL, commits1, stop44.

<details><summary>Answer</summary>

SHORT_TAIL, commits1, stop44.. The first incomplete record begins at44 and the only complete commit remains transaction1.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/journal-replay/2). Change length=44 to length=46. Expect SHORT_TAIL commits1 stop44. Then compare the actual native recovery caller for all six lengths.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/journal-replay-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=journal-replay-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 74.3 Validate full visible state before checkpoint

Complete recovery is a necessary but insufficient checkpoint condition.

Checkpoint compares full copied app row identity, name, score and insertion order against actual accepted replay. Complete OK and exact stop offset are required. Check visible generation minus selected base generation equals complete commit count; do not compare independently constructed struct padding. This small direct equality illustration uses the actual final rows of the literal fixture. The real checkpoint performs this comparison after calling db_recover, not a manually constructed expected replay. Implement this stage in your same learner project at [checkpoint 15](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-fifteen).

### main.c

```c
#include <stdio.h>
#include <string.h>
typedef struct { int id; const char *name; int score; } Row;
int main(void){
    const Row visible[]={{1,"Ada",91},{42,"Eve",70}};
    const Row recovered[]={{1,"Ada",91},{42,"Eve",70}};
    const unsigned generation=2,base=0,commits=2;
    int equal=generation>=base&&generation-base==commits;
    for(size_t i=0;i<2;++i)
        equal=equal&&visible[i].id==recovered[i].id&&
            visible[i].score==recovered[i].score&&!strcmp(visible[i].name,recovered[i].name);
    printf("complete commit match=%d\n",equal);
}
```

**Predict before running:** What could equal row count conceal?

Output:

```text
complete commit match=1
```

Both rows and generation count agree. Changing even one score would fail equality; same count alone proves nothing.

**Watch for:** A matching generation with wrong row fields, or complete prefix with wrong generation, cannot authorize resetting old log.

**Check:** Which complete replay can authorize the next candidate step?

1. Exact full row fields/order and exact generation difference.
2. Same row count only.
3. Any short tail if at least one commit was complete.

<details><summary>Answer</summary>

Exact full row fields/order and exact generation difference.. Strict checkpoint eligibility additionally requires complete status/offset and matching live generation and rows.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/journal-replay/3). Change recovered Eve score70 to71, keeping row count and commit count. Expect complete commit match=0. Check actual checkpoint rejects different valid row.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.
- Course notes: operator precedence (included in the explanation above) — Use the precedence table, then check the operator’s own semantics.
- Course notes: numeric limits (included in the explanation above) — Find the macros that describe the selected implementation’s ranges.

**Optional further reading (internet required):**

- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)
- [C reference: operator precedence](https://en.cppreference.com/w/c/language/operator_precedence.html)
- [C reference: numeric limits](https://en.cppreference.com/w/c/types/limits.html)

Native source: `native/examples/journal-replay-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=journal-replay-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Implement actual TDL1 staging and strict replay verification.

1. Predict base24 and log47 bytes; encode complete typed transactions only after actual F3 transaction staging succeeds.
2. Check exact accepted replay outcomes at all six literal lengths; never duplicate db_recover.
3. Use full row field/order and generation difference, reject log-full and mismatched prefixes; finish candidate publication in next chapter.

### Check your work

- Complete47 matches actual g2, shorter prefix34 and open/short tails cannot authorize checkpoint of g2.
- Invalid or rejected transaction preserves entire current app/history/log and generation output.
- No actual disk durability or physical torn-write claim.

Learner checkpoint command (runs the actual cumulative project contract):

```sh
make project PROJECT=tinydb-journal
```

Chapter workspace command: `make chapter CHAPTER=journal-replay`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/journal-replay
