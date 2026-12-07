# Package your TinyDB table and query modules

Complete Linux example, ready to edit and run in the browser terminal.

## 38.8 Package your TinyDB table and query modules

Apply the library boundary to the actual TinyDB checkpoint 1 owned table and checkpoint 2 parser/executor that you already built.

This worked comparison builds the separate reference table.c and query.c plus the complete wrapper shown below; it does not test your learner checkpoints. Open requires an initialized empty handle slot; a NULL or occupied slot is rejected before allocation without replacing its live owner. The wrapper owns an initialized DbTable behind TinyDbKit, parses each supported statement via db_parse, delegates INSERT and SELECT via db_execute, maps private statuses to stable public constants and copies a selected row only when all output pointers and capacity meet the contract. A missing/invalid/short-buffer result leaves every caller output unchanged. The client includes only tinydbkit.h; neither DbTable nor DbQuery escapes. The ELF export map restricts dynamic symbols to the four kit entry points. This is a bounded in-memory library, not full SQL, a persistence format, or a later database service. Now implement the separate learner wrapper in native/libraries/tinydb/tinydbkit.c and actually link your own unchanged CP1 and CP2 learner modules. No later checkpoint is required.

### Reference comparison

From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. These reference modules are used only in the worked example.

```text
make example EXAMPLE=building-libraries-8
```

### Actual learner build

First check your own prior table and query modules; then edit the wrapper and run the independent caller. No references are selected by --learner.

```text
make project PROJECT=tinydb
make project PROJECT=tinydb-query
python3 tools/library_lab.py --learner --compiler gcc
python3 tools/library_lab.py --learner --compiler gcc --static
```

### Run a different public-only caller

Copy the separate transfer example, edit its row and expected values, and execute your caller against your own installed-in-scratch learner library. This experiment never replaces contract.c or its mandatory check. Use the Browser Linux terminal for these scratch commands.

```text
mkdir -p .build
cp native/libraries/tinydb/transfer.c .build/library-custom.c
python3 tools/library_lab.py --learner --caller .build/library-custom.c --compiler gcc
python3 tools/library_lab.py --learner --compiler gcc
```

### main.c

```c
#include "tinydbkit.h"
#include <stdio.h>
#include <string.h>

int main(void) {
    if (tinydbkit_abi() != TINYDBKIT_ABI) return 1;
    TinyDbKit *db = NULL;
    if (tinydbkit_open(&db) != TINYDBKIT_OK) return 2;
    int id = -1, score = -1, exit_code = 3;
    char name[32] = "untouched";
    if (tinydbkit_statement(db, "INSERT INTO people VALUES (8, 'Lin', 10);",
                             NULL, NULL, 0, NULL) != TINYDBKIT_OK) goto done;
    if (tinydbkit_statement(db, "SELECT * FROM people WHERE id = 8;",
                             &id, name, sizeof name, &score) != TINYDBKIT_OK) goto done;
    printf("id=%d name=%s score=%d\n", id, name, score);
    if (tinydbkit_statement(db, "SELECT * FROM people WHERE id = 99;",
                             &id, name, sizeof name, &score) != TINYDBKIT_MISSING) goto done;
    printf("missing retained=%d\n", id == 8 && score == 10 && strcmp(name, "Lin") == 0);
    exit_code = 0;
done:
    tinydbkit_close(db);
    return exit_code;
}
```

### tinydbkit.h

```c
#ifndef TINYDBKIT_H
#define TINYDBKIT_H
#include <stddef.h>
#ifdef __cplusplus
extern "C" {
#endif

/* Public ABI major on the supported Linux ELF target only. */
#define TINYDBKIT_ABI 1u
typedef struct TinyDbKit TinyDbKit;
enum {
    TINYDBKIT_OK = 0, TINYDBKIT_INVALID = 1, TINYDBKIT_DUPLICATE = 2,
    TINYDBKIT_FULL = 3, TINYDBKIT_MISSING = 4, TINYDBKIT_NOMEM = 5
};
unsigned tinydbkit_abi(void);
/* out must point to an initialized handle slot. A NULL out or an
 * occupied slot is rejected with TINYDBKIT_INVALID, before allocation.
 * On any failure, preserve *out. On success into an empty (NULL) slot,
 * caller owns the handle; release it exactly once with tinydbkit_close. */
int tinydbkit_open(TinyDbKit **out);
/* INSERT leaves all output pointers/objects untouched (NULL allowed).
 * SELECT requires separate nonoverlapping caller-owned id, name, score;
 * name_capacity is the size in bytes of the provided name buffer.
 * Every failed operation preserves table and outputs. */
int tinydbkit_statement(TinyDbKit *db, const char *statement,
                        int *id, char *name, size_t name_capacity, int *score);
/* Accepts NULL; release exactly once per successful open. Reset your
 * caller handle slot to NULL before using it for another open. */
void tinydbkit_close(TinyDbKit *db);
#ifdef __cplusplus
}
#endif
#endif
```

### tinydbkit.c

```c
#include "tinydbkit.h"
#include "query.h"
#include <stdlib.h>
#include <string.h>

struct TinyDbKit { DbTable table; };

static int public_status(DbStatus status) {
    switch (status) {
        case DB_OK: return TINYDBKIT_OK;
        case DB_INVALID: return TINYDBKIT_INVALID;
        case DB_DUPLICATE: return TINYDBKIT_DUPLICATE;
        case DB_FULL: return TINYDBKIT_FULL;
        case DB_NOT_FOUND: return TINYDBKIT_MISSING;
    }
    return TINYDBKIT_INVALID;
}
unsigned tinydbkit_abi(void) { return TINYDBKIT_ABI; }
int tinydbkit_open(TinyDbKit **out) {
    if (!out || *out) return TINYDBKIT_INVALID;
    TinyDbKit *db = malloc(sizeof *db);
    if (!db) return TINYDBKIT_NOMEM;
    db_init(&db->table);
    *out = db;
    return TINYDBKIT_OK;
}
int tinydbkit_statement(TinyDbKit *db, const char *statement,
                        int *id, char *name, size_t name_capacity, int *score) {
    if (!db || !statement) return TINYDBKIT_INVALID;
    DbQuery q;
    DbStatus status = db_parse(statement, &q);
    if (status != DB_OK) return public_status(status);
    if (q.kind == QUERY_INSERT)
        return public_status(db_execute(&db->table, &q, NULL));
    if (q.kind != QUERY_SELECT || !id || !name || !score)
        return TINYDBKIT_INVALID;
    DbRow row;
    status = db_execute(&db->table, &q, &row);
    if (status != DB_OK) return public_status(status);
    size_t bytes = strlen(row.name) + 1;
    if (bytes > name_capacity) return TINYDBKIT_INVALID;
    memcpy(name, row.name, bytes);
    *id = row.id;
    *score = row.score;
    return TINYDBKIT_OK;
}
void tinydbkit_close(TinyDbKit *db) { free(db); }
```

**Predict before running:** Predict the selected row and whether a subsequent missing lookup changes it.

Output:

```text
id=8 name=Lin score=10
missing retained=1
```

The separate public caller inserts Lin, selects a copied row and then attempts a missing lookup. The last successful output stays intact; the caller closes the owned handle. Reference comparison is distinct from the learner contract.

**Watch for:** Do not substitute reference table/query sources for your own when checking learner mode; do not copy a DbTable layout into the public header. Never expose a pointer into a row owned by the library.

**Check:** What must a failed SELECT preserve?

1. Only the table; output may be partially overwritten
2. The table and all caller-owned output objects

<details><summary>Answer</summary>

The table and all caller-owned output objects. Stage a private row, validate the capacity and only then copy public result fields.

</details>

**Try:** Edit the example in Browser Linux.  Run make example EXAMPLE=building-libraries-8 for the reference comparison. Edit main.c to select ID 9 instead of 99 only in the missing lookup, predict unchanged output, and run with RUN_ONLY=1.

**Extend the example:** Complete the actual learner practice below, then create a separate public-only caller from the transfer.c template, choose a different row and predict its output. Run it with --learner --caller .build/library-custom.c after the mandatory fixed caller passes. The custom run is a separate transfer experiment, never the independent acceptance check.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read malloc(3)](../../manuals/malloc.3.txt) (included) — malloc, free, calloc, realloc, reallocarray - allocate and free dynamic memory
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: dynamic memory](https://en.cppreference.com/w/c/memory.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

**Use the documentation (optional):** Who owns the returned TinyDbKit handle and selected name copy?

<details><summary>Compare your answer</summary>

The caller releases the successfully allocated handle through tinydbkit_close; the selected name is copied into separate caller-owned storage.

</details>

Native source: `native/examples/building-libraries-8/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=building-libraries-8 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.
