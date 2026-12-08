# Build your reusable TinyDB library

Checkpoint 1 (your owned table.c) and checkpoint 2 (your query.c) must
already pass. Keep those exact learner modules; this library does not replace
or extend the database grammar. There is no dependency on later checkpoints.

The public ABI is tinydbkit.h: one opaque handle, stable status constants,
ABI-major function, typed operation, and close. Open requires an initialized
empty handle slot. A NULL or occupied slot is rejected before allocating;
no successful owner may be overwritten or leaked. SELECT copies into separate
caller-owned buffers; failed calls preserve outputs. INSERT permits NULL
outputs and does not modify non-NULL outputs. As with prior modules,
valid pointers and nonoverlapping SELECT destinations are caller obligations.

From the course root in Browser Linux or an actual Linux ELF environment:

```sh
make project PROJECT=tinydb
make project PROJECT=tinydb-query
python3 tools/library_lab.py --learner --compiler gcc
python3 tools/library_lab.py --learner --compiler gcc --static
python3 tools/library_lab.py --learner --compiler clang
```

The starter is deliberately incomplete. Edit tinydbkit.c, not the public
header, test contract or hidden reference. The checker compiles the current
table.c and query.c from native/projects/tinydb and the current wrapper,
separately, then builds a static archive or ELF shared object. An independent
caller includes only the staged public header and uses the actual tinydbkit.pc
metadata. The shared executable has the ABI-major NEEDED entry. The ELF shared build checks
the exact defined dynamic exports. The temporary build is never installed
into system directories.

The fixed independent contract is mandatory and also compiles the actual
wrapper with a controlled malloc/calloc/free adapter to check occupied-slot
rejection before allocation, NOMEM, output preservation and exact releases.
Use the standard malloc or calloc and free for this bounded teaching library. After it passes, try a separate
public-only caller against the same actual learner sources:

```sh
mkdir -p .build
cp native/libraries/tinydb/transfer.c .build/library-custom.c
python3 tools/library_lab.py --learner --caller .build/library-custom.c --compiler gcc
```

Predict the row and retained copy, then edit the scratch caller to use a
different valid row and independent expected values. The custom command
copies the caller into scratch, stages the public library, compiles and runs
the supplied caller. This is an extra experiment, never the mandatory
acceptance contract. Re-run the unchanged `--learner` gate separately.

Only after trying your implementation compare the distinct reference:

```sh
python3 tools/library_lab.py --reference --compiler gcc
python3 tools/library_lab.py --reference --compiler gcc --static
```

Reference mode deliberately selects both .reference project modules and the
separate .reference wrapper. It proves neither your prior modules nor your
current wrapper. The independent checker also tests controlled incorrect
learner-query behavior in an isolated copy and requires rejection.

Use the actual editable workspace rather than a single-file private example
runner: there are three learner translation units, a public ABI and separate
archive/shared link stages. In Browser Linux, the source editor can select
any native .c/.h file, or use nano. Save/export your wrapper and course work
archive before closing the guest. No non-Linux ABI or WebAssembly loader
compatibility is claimed.
