# Opaque C library, actual compiler and linker

The public header declares an incomplete type. The separate implementation owns
the flexible tail; the caller uses only checked accessors and releases the handle.
Use `python3 tools/check_advanced_c.py --compiler gcc` or replace gcc with clang.
The checker compiles actual separate translation units, links a static archive
when an archive tool is available, and optionally probes shared
linking on supported hosts. It checks the exact caller outputs and rejects
incompatible declarations at compile time; no invalid accesses are executed.
The course inline runner builds the independent single-file readings, not the
library archive. Browser Linux can run the checker with its actual guest tools.

On success, donate the new handle to an empty output slot; do not overwrite
an existing live owner. A rejected size leaves the existing slot unchanged.
Each successful handle has exactly one owner and receives one sample_free call.
sample_get rejects invalid indices before changing its output; sample_set
rejects them before modifying the object. These are API contracts, not
claims about the allocator or exported symbol ABI.

To inspect the native build yourself on a host with the corresponding tools,
from a fresh temporary directory use the actual sources:

```sh
cc -std=c17 -Wall -Wextra -Wpedantic -c /path/to/c-foundry/native/advanced-c/sample.c -o sample.o
cc -std=c17 -Wall -Wextra -Wpedantic -c /path/to/c-foundry/native/advanced-c/client.c -o client.o
ar rcs libsample.a sample.o
cc client.o libsample.a -o sample-client
./sample-client
nm -g sample.o
```

Replace /path/to/c-foundry with your actual repository location. The archive
and symbol command are native toolchain interfaces, not ISO C. The symbol
listing should contain the public accessor definitions; the structure tag
is a type declaration, not an exported runtime object. The linker resolves
caller references to definitions, but successful linkage alone is not an
ownership or API-correctness check. The exact caller output is:

```text
initial=0,0 values=4,9 invalid_set=0 invalid_get=0 retained=1
overflow=0 owner=1 empty_set=0 empty_get=0 empty_retained=1
```

The independent checker also compiles ownership_probe.c with allocator calls
renamed only in sample.c. The adapter rejects controlled allocation attempts
without exhausting host memory and checks each allocated handle is released
exactly once. Its expected accounting is attempts=4 allocations=2 releases=2
live=0. A safe wrong-status guard variant is compiled separately and must fail
the caller without accessing any out-of-bounds byte.
