# Chapter 75: Verified checkpoint and continued replay

Part 11: Advanced TinyDB. Teaching baseline: C17.

Verify a fresh actual candidate before selecting base metadata and resetting only the in-memory log. The same retained journal owner may be quiesced through the actual POSIX coordinator. Preserve old immutable base/log receipt and all prior learner source.

## Outcomes

- Distinguish candidate failure from selected state publication.
- Check exact reset and subsequent transaction generation without claiming physical truncation.

## 75.1 Validate fresh candidate before selection

A successful save acknowledgement is not the verified candidate.

Revisit [checkpoint publication boundaries](https://snowch.github.io/c-foundry/#/chapter/maintenance/2). The actual owner reserves a fresh distinct scratch destination with no aliases or competing writers, saves the replayed full rows using db_save and independently reads them using db_load. A failed write may leave candidate bytes; it must not change the selected immutable base or active log. This model compares a known valid candidate row with expected replay; actual native caller deliberately saves a different valid same-count row and rejects it. Implement this stage in your same learner project at [checkpoint 15](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-fifteen).

### main.c

```c
#include <stdio.h>
#include <string.h>
typedef struct { int id,score;const char *name; } Row;
int main(void){
    const Row replay={42,70,"Eve"};
    const Row candidate={42,71,"Eve"};
    const int save_ok=1,load_ok=1;
    int verified=save_ok&&load_ok&&replay.id==candidate.id&&
        replay.score==candidate.score&&!strcmp(replay.name,candidate.name);
    printf("verified=%d selected=%s log=%d\n",verified,verified?"candidate":"old",verified?4:47);
}
```

**Predict before running:** Does FILE_OK alone prove the intended rows were saved?

Output:

```text
verified=0 selected=old log=47
```

Both file operations may report success but the readback row differs. The actual checkpoint also compares every row, generation and complete replay before saving.

**Watch for:** Comparing just file existence or count would permit an incorrect but valid candidate. Never modify original learner files in a negative control.

**Check:** After a partial candidate save failure, what must the actual owner retain?

1. Copy the partial candidate as selected base and reset log.
2. Old selected base and active log; leave candidate as failed scratch.
3. Drop old log if the candidate file exists.

<details><summary>Answer</summary>

Old selected base and active log; leave candidate as failed scratch.. Save may leave partial bytes. Only complete verified readback authorizes publication; old selected base and log remain intact on any failure.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/verified-checkpoint/1). Change candidate {42,71,"Eve"} to {42,70,"Eve"}; expect verified1 selected=candidate log4 in the model. Then set load_ok=0 and predict old47. Actual journal caller checks controlled failures.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read fopen(3)](../../manuals/fopen.3.txt) (included) — Read text/binary modes, creation behavior, and the failure result.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

**Use the documentation (optional):** Can successful close alone establish physical durability?

<details><summary>Compare your answer</summary>

No; the accepted model checks available file bytes and close status, not a physical persistence protocol.

</details>

Native source: `native/examples/verified-checkpoint-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=verified-checkpoint-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 75.2 Reset only in-memory log and continue generation

Reset in-memory log IDs only after verified base selection; owner generation never resets.

After complete47 is independently replayed and matched, actual db_save/db_load verifies candidate24 for rows 1/Ada91 and42/Eve70. The owner selects new immutable base and sets base_generation2; active in-memory log resets to four magic bytes and next transaction ID1. Old file and copied old log receipt remain available. The next UPDATE42/Eve71 gets total generation3 and suffix22, not persisted generation1. This model isolates metadata transition, not disk operation; on POSIX require actual same-owner closed/drained/joined service before verified checkpoint. TDB3 has no checksum or generation field; no disk log truncation or physical durability claim. Implement this stage in your same learner project at [checkpoint 15](https://snowch.github.io/c-foundry/#/capstone/tinydb-checkpoint-fifteen).

### main.c

```c
#include <stdio.h>
int main(void){
    unsigned generation=2,base_generation=0,next_id=3;
    size_t log_bytes=47;
    const int verified=1;
    if(verified){base_generation=generation;log_bytes=4;next_id=1;}
    printf("base=%u generation=%u log=%zu next_id=%u\n",
        base_generation,generation,log_bytes,next_id);
    if(verified){++generation;log_bytes+=18;++next_id;}
    printf("later base=%u generation=%u log=%zu next_id=%u\n",
        base_generation,generation,log_bytes,next_id);
}
```

**Predict before running:** Does selecting a new verified base itself count as a logical table transaction?

Output:

```text
base=2 generation=2 log=4 next_id=1
later base=2 generation=3 log=22 next_id=2
```

Checkpoint selects a verified base at generation2, so no logical transaction increments generation during reset. The later transaction appends18 bytes to magic4 and increments total generation to3.

**Watch for:** Resetting total generation reuses identities incorrectly. Physical crash atomicity needs a separate protocol and actual evidence.

**Check:** After verified reset followed by one successful transaction, which state is correct?

1. base0 generation1 log22 next_id2.
2. base3 generation3 log4 next_id1.
3. base2 generation3 log22 next_id2.

<details><summary>Answer</summary>

base2 generation3 log22 next_id2.. The selected base stays generation2 while a new complete transaction appends bytes and increments owner generation; new per-log ID1 is distinct.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/verified-checkpoint/2). Change verified=1 to verified=0. Both lines retain base0 generation2 log47 next_id3. Then restore and run actual native checkpoint and same-owner tests.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read fopen(3)](../../manuals/fopen.3.txt) (included) — Read text/binary modes, creation behavior, and the failure result.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.
- Course notes: if (included in the explanation above) — Read how the controlling expression selects a branch.

**Optional further reading (internet required):**

- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)
- [C reference: if](https://en.cppreference.com/w/c/language/if.html)

Native source: `native/examples/verified-checkpoint-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=verified-checkpoint-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Build it yourself

Complete actual checkpoint15 with real journal plus optional POSIX same-owner extension.

1. Read JOURNAL.md and actual journal/coordinator headers. Finish journal.c, then extend your earlier coordinator.c optional DB_COORDINATOR_JOURNAL mode with one live state and same lock.
2. Run make project PROJECT=tinydb-journal and on supported POSIX make project PROJECT=tinydb-journal-owner. Inspect first failure, correct your own source, compare separate reference after attempt.
3. Test partial/conflicting candidate and wrong valid row on scratch only; require preserved selected metadata/log then verified reset and suffix replay.
4. Export edited versions.c, journal.c, coordinator.c and complete learner archive. Restore in separate matching guest and verify every prior project contract.

### Check your work

- Exact TDL1 log47, independent accepted replay and verified candidate24; failure preserves visible generation, selected base/log and receipt.
- Same F3 worker/lock owns one journal, with version/log-full replay failures not confused with admission status; checkpoint only after drain/join.
- Old base bytes/log receipt retained, in-memory reset4 and suffix22 generation3; no physical crash claim.

Audit command (checks the documented portable target, not every extension):

```sh
make project PROJECT=tinydb-journal
```

Chapter workspace command: `make chapter CHAPTER=verified-checkpoint`.

Generated from dist/part9.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/verified-checkpoint
