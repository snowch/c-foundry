# Machine execution pilot — C Foundry

Read the C Foundry machine route and all four linked C lessons before inspecting
the native artifacts. The pointer, branch, array-stride and integer-width programs are valid C17 under
their stated preconditions. The complete driver is in driver.c.

From the repository root in local Linux or Browser Linux:

```sh
python3 tools/check_machine_pilot.py --compiler gcc
```

This command builds and runs the actual C program, then saves assembly at -O0
and -O2, object files and the linked executable under .build/machine-pilot.
Read the assembly for your toolchain; its instruction count and layout need
not match the recorded host. GCC/Clang and different targets can emit
different equivalent sequences. The page's recorded listing was created by
GCC (Debian 14.2.0-19) 14.2.0, target x86_64-linux-gnu, System V AMD64 ABI.
The branch recording deliberately disables GCC if-conversion at -O1; a build
with different flags may implement the same C branch without a branch instruction.
Browser Linux is emulated x86; the inline compiler produces Wasm. Neither
is evidence of physical host x86-64 timings.

For optional native investigation, inspect the actual files:

```sh
cat .build/machine-pilot/pointer.O0.s
cat .build/machine-pilot/pointer.O2.s
cat .build/machine-pilot/branch.O0.s
cat .build/machine-pilot/branch.O2.s
cat .build/machine-pilot/stride.O0.s
cat .build/machine-pilot/stride.O2.s
cat .build/machine-pilot/width.O0.s
cat .build/machine-pilot/width.O2.s
nm .build/machine-pilot/pointer.o
objdump -d .build/machine-pilot/driver
```

Their actual symbols/instructions depend on the selected compiler and target.
A listing is not a runtime trace. The interactive models use illustrative
virtual addresses and architectural register values, not physical RAM
addresses, cache state or instruction timings. The fixture driver independently
checks the C outputs for all four transfer questions. The stride driver also prints actual sizeof(int), checked against the selected GCC/Clang compiler target macro; four bytes is the recorded target assumption, not an ISO C guarantee. The recorded indexed load is one instruction: scale and address are derived model values rather than additional instructions.


The width example uses C17 exact-width int8_t and uint8_t, when supplied by
the toolchain. It constructs only representable signed/unsigned values,
uses memcpy to verify the same byte representation, checks actual widening
results for all 256 patterns, and records CHAR_BIT/int bits verified against
the actual compiler target macros. The recorded x86-64 DIL to EAX instructions
use 8→32-bit sign or zero extension. The guest may use stack operands and
different instruction forms. No signed out-of-range cast, signed overflow,
or hardware timing is executed or inferred.

## Separate compilation, linking and loading

From the repository root in a Linux environment with GCC or Clang, nm and
readelf, run:

```sh
python3 tools/check_machine_build.py --compiler gcc
python3 tools/check_machine_build.py --compiler clang
```

The example has a header declaration, a complete main and a separate definition
of row_count. The checker separately preprocesses each translation unit,
compiles it to assembly, assembles actual relocatable objects, inspects the
undefined and defined symbols and relocation, links the objects, inspects the
ELF type/interpreter and runs the program. It checks the default BASE=4 output
7 and the edited macro BASE=9 output 12. Omitting the provider object must fail
at link time and create no runnable program. Full artifacts and actual
diagnostics live under .build/machine-build. Clang’s generated GNU line
markers can produce a pedantic diagnostic when its .i is compiled; the
checker suppresses only -Wgnu-line-marker for that generated intermediate,
not the source preprocessing or other diagnostics. The recorded GCC x86-64 output is
not a promise about the guest's ELF relocation type, ABI or loader path.
An ELF loader maps the linked program and its dependencies before runtime
startup calls main; the stage model is not a trace of the loader or CPU.

## Function call and return

Run `python3 tools/check_machine_call.py --compiler gcc` (or clang) from the
course root. It separately compiles caller, callee and driver at -O0 and -O2,
links without LTO, checks three bounded valid inputs and inspects actual linked
call targets. The recorded x86-64 model follows the -O2 listing; the -O0
listing illustrates frame-pointer allocation, not a C requirement. Guest i586
may use stack arguments. No physical timing or arbitrary trace is implied.

## Loop conditions and backedges

Run `python3 tools/check_machine_loop.py --compiler gcc` (or clang) from the
course root. It checks four actual bounded counts at -O0, -O1 and -O2 and
writes full assembly and object/executable artifacts. The interactive model
follows the recorded GCC x86-64 -O1 comparison and backedge, not a universal
compiler output or measured branch predictor. Other compilers may transform
the loop while preserving the C results.

## Struct member layout and array stride

Run `python3 tools/check_machine_layout.py --compiler gcc` (or clang) from the
course root. It checks actual sizeof, _Alignof, offsetof, array size and named
member results at -O0 and -O2. The recorded x86-64 -O2 listing uses scaled
addressing and four-byte int/one-byte unsigned-char loads. No padding bytes
are inspected or treated as fields. The actual guest target can differ.

## Traversal order and spatial locality

Run `python3 tools/check_machine_locality.py --compiler gcc` (or clang) from
the course root. The complete 3-by-4 initialized int array is traversed by
rows and by columns, with the same bounded C sum. Actual -O0 and -O2
listings and objects are saved under .build/machine-locality. FIRST is 1,
20, 0 or 1000 in the four checks; the expected sums are 78, 97, 77 and
1077. The recorded target has four-byte int and sixteen-byte rows. The
-O0 listing shows row scaling and a scaled int load; the -O2 listing may
use packed loads. Other targets or optimizations can differ.

For a separate edit, run the checker once, then open
`native/architecture/locality-driver.c` and change the default
`#define FIRST 1` to `#define FIRST 20`. From the course root compile and
run:

```sh
gcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O0 native/architecture/locality.c native/architecture/locality-driver.c -o .build/machine-locality/learner
.build/machine-locality/learner
```

Predict both sums before running. Use the actual output, not the model,
to check the edit. The teaching model assumes a 16-byte line, aligned
illustrative base, two direct-mapped initially empty slots, source-level
element accesses only and no other memory traffic. Its counts are not
hardware cache measurements; neither the compiler nor ISO C promises that
the physical processor follows those source-level accesses. Guest
execution is emulated. No timing or speedup is measured.

## Instruction dependencies and a simplified addition pipeline

`pipeline.h`, `pipeline.c` and `pipeline-driver.c` implement the same sum
modulo 2^32 with one or two accumulators. Null is valid only for an empty
input; odd input is handled by the tail. Run the actual C and inspect the
compiler’s complete listings at two optimization levels:

```sh
python3 tools/check_machine_pipeline.py --compiler gcc
python3 tools/check_machine_pipeline.py --compiler clang
```

The checker tests a literal edit in a scratch copy without changing your
driver. The model input options for FIRST = 20 only select an illustrative
state; the displayed original source is read-only. Predict the issue and
ready cycles before stepping; the table reveals them only when they occur.

In Browser Linux, enter `cd /root/work/c-foundry`, then
`nano native/architecture/pipeline-driver.c`. Change the default FIRST from
UINT32_C(1) to UINT32_C(20), save with Ctrl+O then Enter, and exit with
Ctrl+X. Predict the result, then compile your actual edited driver without
a command-line override:

```sh
cd /root/work/c-foundry
mkdir -p .build/machine-pipeline
gcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O2 native/architecture/pipeline.c native/architecture/pipeline-driver.c -o .build/machine-pipeline/learner
.build/machine-pipeline/learner
```

The five-element output changes from `odd: one=15 two=15` to
`odd: one=34 two=34`. The
course's `#/architecture/pipeline` model assumes inputs are already ready,
one in-order issue per cycle, a pipelined add unit with two-cycle latency
and result availability at issue+2. It excludes loads, addressing, branches,
fetch/decode and retirement; it is neither the real recorded assembly nor
physical native/guest timing.

## Virtual addresses and pages

Run `python3 tools/check_machine_virtual.py --compiler gcc` (or clang) from the course root. The checker compiles `virtual.c` with C17 at -O0 and -O2 and checks original and literal edited outputs in scratch files. The C example compares independent object contents and releases allocated storage. The course’s separate decimal 16-byte page model illustrates virtual-to-physical translation and permitted/denied byte accesses without performing memory updates or reading actual page tables, residency or timing. Review pointer targets (Chapter 6 lesson 1), element stride (Chapter 6 lesson 3) and the original malloc example in Chapter 7 lesson 1 before stepping.

## Stable selection with SIMD lanes (Chapter 24)

`simd.h`, `simd.c` and `simd-driver.c` implement a score-column filter that
returns storage indices, not IDs. Provide initialized input and a nonoverlapping
output array with count entries. Empty input may use null pointers. The portable
C reference and fallback never assume an ISA. The x86-64 SSE2 branch compares
four unsigned scores by XOR-biasing the sign bit before a signed comparison;
copying the valid bytes with memcpy avoids an alignment requirement at the
source level. It emits selected indices in increasing lane order and compares
the remaining scores individually.

Run the actual compiler checker in native Linux or Browser Linux:

```sh
python3 tools/check_machine_simd.py --compiler gcc
python3 tools/check_machine_simd.py --compiler clang
```

The checker runs both original and literal edited threshold (90 and 100)
cases, forces the portable fallback, and compares independent expected index
lists, including high-bit scores, two full batches and two batches plus a tail. For the
nine-value case at threshold 90, masks 5 and 6 select storage indices
0, 2, 5, 6, followed by scalar tail index 8. On x86-64 it checks the actual SSE2 listing
and detects defined wrong tail, comparison, lane-order and missing batch-base variants. A 32-bit
guest uses portable scalar C; this does not verify its physical SIMD hardware.
For your own edit, save the existing driver first, then change threshold to 100.
Build the actual source in a scratch directory:

```sh
work=$(mktemp -d)
gcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O2 native/architecture/simd.c native/architecture/simd-driver.c -o "$work/filter"
"$work/filter"
```

The separate `#/architecture/simd` model illustrates logical lane/mask states,
not timing or a live execution trace. No speedup is claimed.

### Atomics and cache-line ownership

Run the complete C17 driver and inspect the actual compiler listing in native
Linux or Browser Linux:

```sh
python3 tools/check_machine_coherence.py --compiler gcc
python3 tools/check_machine_coherence.py --compiler clang
```

The recorded x86-64 GCC listing uses lock xaddl for the relaxed RMW,
and movl instructions for release and acquire. These target-specific choices
do not imply that all atomics are lock-free or compile this way. The driver
joins both workers before reading their separate initialized counters; its
publication calls are sequential. The original Chapter 37 example tests
release/acquire between threads. The checker also runs the original and
literal edited versions of all four lessons, including join-first publication.
The separate #/architecture/coherence model uses assumed addresses and a
16-byte line size, not actual placement, scheduling or hardware timing.

### Repeated predicate outcomes and a teaching predictor

Read Chapter 3's conditions and loops, then follow the recorded branch and
loop instruction models before the predictor. The actual C files
`predictor.c` and `predictor-driver.c` print the predicate outcomes and count.
At threshold 50 the literal output is TTTNTTTN, count 6; change the driver
threshold to 80 to get NNNNTTNN, count 2. Equality counts as true.
Run the independent actual compiler check from the course root:

```sh
python3 tools/check_machine_predictor.py --compiler gcc
python3 tools/check_machine_predictor.py --compiler clang
```

The checker compiles both complete files at -O0 and -O2, runs original and
literal edited copies, and tests an incorrect strict greater-than boundary
in scratch files. It prints real listings and never rewrites your draft.
On the recorded x86-64 GCC target the -O0 predicate uses jl when false;
the -O2 predicate computes an integer result with setge, without a
conditional jump in that function. The driver still has other control flow.

The separate one-slot model assumes a conditional branch taken on T, not
the literal direction of the recorded jl. Start one-bit N and two-bit 1.
Predict first, then replace the one-bit state or update two-bit toward 0 or
3, saturating. The default sequence gets 4/8 and 5/8 correct respectively;
two-bit pre-states are 1,2,3,3,2,3,3,3. For NNTTNTTN predict independently
before checking: 4 and 3 correct respectively, final two-bit state 2.
This is neither a physical predictor trace nor a cycle/speed measurement.
Prediction may guide candidate work; only the actual path determines
architectural results. Export your own edited C draft before stopping the
guest, and retain and verify your current-version work archive.

### Cache geometry and equal-capacity miss classification

Read Chapter 8 and the recorded struct layout model, then open
`#/architecture/cache-geometry`. The separate C source in
`cache-geometry.h`, `cache-geometry.c`, and `cache-geometry-driver.c`
visits each of 24 initialized matrix elements once. Both row and column
scans return 300 for LAST = 24; replacing LAST with 40 returns 316, with
24 source visits each. The checker also verifies LAST = 0 and 1000.
The recorded compiler reports int/row/matrix sizes 4/16/96 bytes on
its target. These are measured target sizes, not C guarantees.

```sh
python3 tools/check_machine_cache_geometry.py --compiler gcc
python3 tools/check_machine_cache_geometry.py --compiler clang
```

Compare the actual -O0 and -O2 listings. Edit the default LAST in
the driver and compile without -DLAST to run the learner's version:

```sh
mkdir -p .build/machine-cache-geometry
gcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O0 native/architecture/cache-geometry.c native/architecture/cache-geometry-driver.c -o .build/machine-cache-geometry/learner
.build/machine-cache-geometry/learner
```

The source-access model is independent of the instruction listings.
Assume 16-byte lines, 2 sets, 2 ways, and an initially empty LRU
cache. Block = floor(offset / 16), within = offset mod 16, set =
block mod 2, tag = floor(block / 2). On a hit refresh recency;
on a miss fill or replace the least recently used line in that set.
A first touch is cold; on a repeated miss an equal-capacity fully
associative four-line LRU shadow distinguishes conflict (shadow hit)
from capacity (shadow miss). For offsets 0,32,0,64,32,16,48,80,0,
the outcome sequence is cold, cold, hit, cold, conflict, cold,
cold, cold, capacity. Repeat with 4 sets and one way, still four
total lines: 2 hits and 7 misses. More associativity is not always
better on each trace. Predict an unseen trace before checking it.

For the matrix assume aligned relative base zero and four-byte
elements. Row order has 18 hits and 6 cold misses; column order
has 6 cold and 18 capacity misses. Both C results are the same.
Do not infer actual addresses, loads, cache replacement, timing or
speed from the teaching model, compiler listing or emulated guest.
Retain and export your own edited C source and current-version archive.

### Two-level address translation and a teaching TLB

Read the ordinary C allocation chapter and the earlier virtual address
model, then open `#/architecture/tlb`. In the separate Linux/macOS
example `tlb-mapping.c`, the native host reports its actual page size.
Map one anonymous read/write page using the host's mapping API, check
the result, write and read its first and last bytes, and check unmap.
The anonymous mapping flag is supported on these selected targets;
this API is not ISO C. Unsupported targets explicitly skip this example.
Ordinary C allocation remains portable. No real physical address,
processor TLB, page-walk cache, disk I/O or timing is measured.

```sh
python3 tools/check_machine_tlb.py --compiler gcc
python3 tools/check_machine_tlb.py --compiler clang
```

Compare actual recorded listings and results at both optimization
levels. On the recorded Linux host, page bytes=4096; default first=17
and last=29, literal edited first=23 and last=29. Other hosts may
report a different page size. Edit the default FIRST in the source,
compile without -DFIRST and compare both bytes:

```sh
mkdir -p .build/machine-tlb
gcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O0 native/architecture/tlb-mapping.c -o .build/machine-tlb/learner
.build/machine-tlb/learner
```

The independent teaching model chooses an 8-bit virtual address,
16-byte pages, root bits 7:6, leaf bits 5:4 and offset bits 3:0.
Root 0 maps leaf 1 to frame 9 RW, leaf 2 to frame 3 R, leaf 3 to frame
7 RW; root 1 maps leaf 3 to frame 11 R. Other leaf entries are
nonpresent; roots 2/3 absent. The two-entry fully associative TLB
starts empty and uses true LRU only on successful translations.
A hit supplies a mapping, not permission to perform any operation.
Failed walks and denied accesses do not fill or change recency.
On a miss consult root and leaf if present; a protection fault has
no physical result. A real page fault need not involve disk I/O.

Worked trace read 13, write 1f, read 20, write 2a, read 40, read 80,
read 31, read 13 (hex) gives 2 hits including the denied hit, 6
misses, 3 faults and 5 successful synthetic translations. Before
checking the new trace, decode read 74 and predict write 7f/read
70 with read-only permission. Keep the model geometry separate
from actual host page size, cache lines, database pages and C
allocation sizes. Reset starts a cold model; actual OS mapping
changes and invalidation are outside this fixed-map model.

## Dependency hazards and ordered retirement (Chapter 24)

Run `python3 tools/check_machine_scheduler.py --compiler gcc` (or clang) from the course root. The two initialized uint32_t values feed the explicit A/B/C/D expression. The actual checker compiles original, literal edited, zero and wrap fixtures at -O0/-O2 and rejects wrong arithmetic. The separate browser teaching model uses invented load delays and one issue/retirement per cycle; it is not a trace of either compiler listing or a physical timing measurement.

For Chapters 35–37, run `python3 tools/check_machine_multicore.py --compiler gcc` (or clang) to compile the ten actual POSIX examples and their literal edits in isolated temporary directories. The guest architecture stage checks the three linked anchor examples with both compilers using `--anchor-only`. The recorded GCC x86-64 sequentially consistent listing is compiler evidence; the hardware-context, store-buffer and NUMA tables are separate hypothetical models, not physical schedules or timing. No ordinary data race is executed.
