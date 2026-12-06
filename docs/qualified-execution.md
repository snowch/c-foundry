# Optional practical experiments: qualified AArch64 SIMD and C diagnostics

These are extensions to **Part 9, Chapter 54, lesson 2** (NEON, Wasm SIMD and scalable vectors)
and **Part 2, Chapter 10, lesson 5** (Testing, sanitizers, portability, and browser runtime limits).
They use complete editable C sources in [native/qualified-execution](../native/qualified-execution)
and an independent output checker. They do not add a required installation or change
TinyDB, course completion, or the normal browser exercises.

**Choose the environment before predicting the result.**

| Environment | What to observe | What must not be inferred |
| --- | --- | --- |
| Browser inline C runner | Existing portable lesson result | No AArch64 ISA or sanitizer execution |
| Browser Linux (emulated i586, GCC 15.2/Clang 21.1) | Existing portable C exercises, source editing/export; optional scalar checker | No claim of NEON, SVE or working sanitizer workflow; use external 64-bit Linux |
| External qualified Linux x86-64 | GCC + ASan/LeakSanitizer, UBSan, optional TSan; scalar checker | No coverage guarantee or physical throughput |
| QEMU AArch64 Linux user mode | Compiled NEON and SVE instructions actually execute against a scalar oracle | Not physical hardware, no cache/throughput measurement |

## Prepare the editable sources

If you have the course repository checkout, work at its root. Otherwise, while online, open
the course's Browser Linux page and choose **Download course source bundle
(optional)**. Transfer the archive to an external Linux computer. In its
terminal, adjust the archive path below if your browser saved it elsewhere:

```sh
bundle="$HOME/Downloads/c-foundry-browser.tar.gz"
work=$(mktemp -d)
tar -xzf "$bundle" -C "$work"
cd "$work/c-foundry"
```

The extracted archive contains the complete source directory and verifier;
it is not a compiler or a pre-built result. The following sections are
independent: choose the scalar/ARM exercise or the diagnostic exercise.

## 1. Count selected scores with a true packed kernel

Prerequisites: C arrays, integer comparisons, bounds and alignment, Chapter 54
fixed-width vs scalable vectors, and Chapter 53 selection. The contract counts
signed 32-bit values **greater than or equal to** a threshold. It does not reorder
rows, depend on alignment beyond `int32_t`, or require padding. This is a useful
counting step before choosing a database output buffer size.

Read `packed.h`, `driver.c`, `neon.c`, and `sve.c`. NEON uses four int32
lanes (128 bits) per full group. A true comparison lane is all-one bits, not the
number one: normalize it before adding. The final zero to three elements use
ordinary C. SVE queries the actual width with `svcntw()` and constructs a live
predicate with `svwhilelt_b32`; inactive lanes are not loaded or counted. The
loop advances by at most the number remaining, so even the last iteration does
not form an invalid input pointer. The driver is a separate baseline translation
unit; Linux HWCAP_ASIMD/HWCAP_SVE and PR_SVE_GET_VL check the requested path
before it is called. No supported SVE means an explicit exit 77, not silent success.

Predict before running: for `[-7,0,8,-1,3,0,-4,5,8]` at limit zero, how many
are selected? (6.) With n=5 and an eight-lane SVE vector, which lanes are live?
(0 through 4, count 3; the other three lanes are inactive.) In the starter's
first two values, equality contributes one; a strict greater-than is incorrect.

### Portable check and an edit

At the repository root in an external Linux terminal, or optionally in the
course Browser Linux terminal (scalar only), run:

```sh
python3 tools/check_qualified_execution.py scalar --variant original
```

The script runs every prefix 0..131 with four thresholds and two alignments:
1056 independent cases. One placement ends immediately before an inaccessible
page; the other is 16-byte aligned (both are int32-aligned). No intentional
invalid access is part of the control. The checker verifies each scalar answer
from a separate Python fixture, then each selected result, lane count, placement
alignment, and vector entry count. At n=0 no input is dereferenced. All/none
thresholds, exact full groups and odd tails are covered. The scalar-only build
reports both packed routes as unsupported.

Copy the complete directory into a temporary workspace before experimenting:

```sh
d=$(mktemp -d)
cp -r native/qualified-execution "$d/"
nano "$d/qualified-execution/driver.c"
```

Edit only the first pattern value from -7 to 0. Predict the nine-element count
at zero (now 7). Verify the saved sources, not an embedded reference:

```sh
python3 tools/check_qualified_execution.py scalar \
  --source-dir "$d/qualified-execution" --variant edited
```

`--variant both` (the default) separately builds originals and applies the
documented edit to **temporary copies** of the sources. It never replaces your
saved draft, and is intended for the unchanged starter archive.

### Qualified AArch64 execution on external x86-64 Linux

The verified setup used Debian Clang 19.1.7 (3+b1), GNU Binutils 2.44,
AArch64 cross glibc 2.41, GCC 14 cross support libraries and QEMU Linux user-mode
10.0.13 (Debian 1:10.0.13+ds-0+deb13u1). It did **not** use AArch64 physical
hardware. The course does not download or run these packages automatically.

Install Clang 19 with its compiler resource headers and runtime libraries from
your supported distribution (qualification requires actual successful
compilation). The pinned Debian package names, versions, paths and SHA-256 for
the exact cross/emulator setup are in
[native/qualified-execution/debian-packages.txt](../native/qualified-execution/debian-packages.txt);
Debian trixie package index from deb.debian.org, as observed 2026-12-05.
The already installed Clang package used here was
`clang-19_19.1.7-3+b1_amd64.deb`, SHA-256
`bbb74458d782b7792b61b0eed92746df5e6d033778c045cf8c2b3835b7c4efc4`.
The matching `libclang-common-19-dev_19.1.7-3+b1_amd64.deb` (SHA-256
`4018e40e2d4144fe38c45822e68cca63c1bf6c7872c3073ebb262ad4b2f9b8bc`)
and `libclang-cpp19_19.1.7-3+b1_amd64.deb` (SHA-256
`a7d2b6df51050834f6ea5c0d5e34869c2298b0bcdaa91eff17ba3db2cd545c47`)
provided resource headers and compiler support. Distribution system libraries
must also be installed.
No binaries are added to the course source archive.

For the exact isolated Debian amd64 toolchain layout (no root or global
installation required; initial setup needs internet, curl, dpkg-deb, tar and
about 180 MB of temporary space), run these commands in Bash from the course
root. Use the pinned packages only if their checksums match. The package list
contains four tab-separated fields: package, version, archive path, SHA-256.

```sh
set -e
tc=$(mktemp -d)
mkdir "$tc/root"
while IFS=$'\t' read -r name version path hash; do
  file="$tc/${path##*/}"
  curl -fL "https://deb.debian.org/debian/$path" -o "$file"
  printf '%s  %s\n' "$hash" "$file" | sha256sum -c -
  if [ "$name" = qemu-user ]; then
    dpkg-deb --fsys-tarfile "$file" | tar -x -C "$tc/root" ./usr/bin/qemu-aarch64
  else
    dpkg-deb -x "$file" "$tc/root"
  fi
  rm -- "$file"
done < native/qualified-execution/debian-packages.txt
export LD_LIBRARY_PATH="$tc/root/usr/lib/x86_64-linux-gnu"
python3 tools/check_qualified_execution.py arm \
  --clang clang-19 --arm-toolchain "$tc/root" --variant original
python3 tools/check_qualified_execution.py arm \
  --clang clang-19 --arm-toolchain "$tc/root" \
  --source-dir "$d/qualified-execution" --variant edited
```

After initial setup, compilation and QEMU execution require no network.
A missing compiler, failed build, missing instruction evidence or mismatched
result is a failure, never an emulated-success or scalar-success badge.

The checker shows the exact compiler/linker commands. It builds with
`--target=aarch64-linux-gnu -std=c17 -O2 -Wall -Wextra -Werror
-fno-vectorize -fno-slp-vectorize`, with the baseline driver additionally using
`-march=armv8-a -mgeneral-regs-only`. NEON uses `-march=armv8-a`, SVE uses
`-march=armv8-a+sve -msve-vector-bits=scalable`; static Linux link uses the
cross sysroot. It disassembles the resultant ELF64 AArch64 objects and requires
actual NEON `cmge v*.4s` and `addv`, and SVE `cntw`, `whilelo`,
`ld1w`, `cmpge`, `cntp`. QEMU -cpu cortex-a53 runs scalar and NEON
but refuses SVE; QEMU -cpu max,sve-max-vq=1/2/3/4/8/16 plus explicit
sve-default-vector-length=16/32/48/64/128/256 bytes actually reports active
vector length 128/256/384/512/1024/2048 bits (4/8/12/16/32/64 int32 lanes)
and runs the same variable-length binary. The oracle rejects strict greater-than substitutions in both packed
functions, without introducing invalid memory accesses.

Observed qualification: all 1056 cases passed per route and per source version,
including the independent scalar result, across NEON, six active SVE widths,
and forced scalar. The original positive and edited positive builds and both
defined wrong-result controls executed. No performance timing was collected. [Observed source hashes, actual
object instruction lines and runtime summaries](../native/qualified-execution/evidence.txt)
are supplied for comparison, not as executable substitutes.
This is separate from compiler listing-only evidence and from the course's
existing x86, Wasm, or browser-Linux models.

## 2. Diagnose and repair a bounded correctness error

Prerequisites: ownership and `malloc/free`, integer bounds, compile/run distinction,
and basic terminal commands. Use **external 64-bit Linux only**, in a temporary
directory with the supplied single-purpose examples. Do not deploy the deliberately
incomplete exercises as normal application code. In this exercise ASan enables
LeakSanitizer to report a leak, not a crafted invalid memory access. UBSan stops
at a single fixed signed arithmetic boundary. No exploit, concurrent race or
reliance on undefined behavior as an ordinary result is involved.

From the root of the extracted source archive:

```sh
python3 tools/check_qualified_execution.py diagnostics --variant original
```

The script compiles the supplied sources with GCC `-O0 -g -fno-omit-frame-pointer
-no-pie -std=c17 -Wall -Wextra -Werror`, plus `-fsanitize=address` or
`-fsanitize=undefined -fno-sanitize-recover=undefined`. ASan is configured
with `ASAN_OPTIONS=detect_leaks=1:exitcode=42` only for its child process.
The checker does not run the numeric starter uninstrumented. The expected
starter reports were observed on external x86_64 Linux with GCC 14.2.0
(Debian 14.2.0-19), libasan.so.8 and libubsan.so.1. The qualified
Debian host used packages gcc-14, libasan8, libubsan1 and optional libtsan2
all version 14.2.0-19, libc6 2.41-12+deb13u4 and Python 3.13.5-1.
Install the corresponding GCC, C development headers, sanitizer runtime
libraries and Python packages on your external system. No network is
required to compile or run once those dependencies and the course sources
are available.

* `leak.c`: valid live-object sum is 31; LeakSanitizer reports one owned
  allocation of 12 bytes and the allocation site in report_total; exit 42.
  The report's address and process ID vary. Repair by adding `free(values);`
  after the last use. The independent total stays 31; exit 0 and no report.
* `arithmetic.c`: normal result is 8, then UBSan reports
  `signed integer overflow: 2147483647 + 1 cannot be represented in type 'int'`;
  exit 1 before printing a boundary result. Do not assume wraparound. Make
  `add_one` return a success flag and write through an output pointer only
  on success. Check `value == INT_MAX` before addition. Replace each call
  with a conditional; the maximum case prints `maximum=rejected`.

The complete replacement for the arithmetic helper and main is:

```c
static int add_one(int value, int *result) {
    if (value == INT_MAX) return 0;
    *result = value + 1;
    return 1;
}
int main(void) {
    int result;
    if (!add_one(7, &result)) return 1;
    printf("normal=%d\n", result);
    fflush(stdout);
    if (add_one(INT_MAX, &result)) printf("maximum=%d\n", result);
    else puts("maximum=rejected");
    return 0;
}
```

The synchronization exercise `sync.c` always locks a mutex before updating
shared count and total, joins both threads before reading them, then destroys
the mutex. It checks count 20 and sum 100 independently in five actual runs.
Change `second = 7` to `second = 5`; predict sum 80 with count unchanged.
TSan is a separate optional external run; the verifier uses
`-fsanitize=thread -pthread` and checks the synchronized run for the requested source variant.
Never introduce a race as an exercise. TSan was observed clean on repeated synchronized executions
on the same external x86-64 GCC environment; that is not proof of race freedom.

Make a new editable copy if you did not already create one in section 1:

```sh
d=$(mktemp -d)
cp -r native/qualified-execution "$d/"
```

Make these three source edits in your copied directory (`leak.c`, `arithmetic.c`,
`sync.c`) and then check:

```sh
python3 tools/check_qualified_execution.py diagnostics \
  --source-dir "$d/qualified-execution" --variant edited
# Optional, only on a working external TSan runtime:
python3 tools/check_qualified_execution.py diagnostics \
  --source-dir "$d/qualified-execution" --variant edited --tsan
```

If any runtime is unavailable, the script reports a failed or unsupported
qualification. Do not treat that as a clean report. Browser Linux is i586,
and its current ASan/TSan combinations are unsupported; this workflow does
not claim a supported UBSan configuration there either. Inline C/Wasm is
not the external Linux sanitizer path. Compiler warnings, deterministic
checks and the existing portable exercises remain available without sanitizers.
A clean report only concerns the operations actually executed and checked.
See the [actual diagnostic excerpts](../native/qualified-execution/evidence.txt).

**Transfer and check your draft:** from the course's Browser Linux page,
expand **Edit a course file in this browser**, choose the full path
`native/qualified-execution/driver.c` (or `leak.c`, `arithmetic.c`, `sync.c`,
`neon.c`, `sve.c`, `packed.h`), and edit. Check the saved-draft status.
Use **Download edited file** for each changed file and overwrite only the
corresponding file in your copied directory on external Linux. Do not choose
Run edited source in Linux for NEON/SVE or sanitizers: the displayed course
command runs the selected existing i586 exercise, not the external target.
The source-only course archive supplies all unchanged companions. Download
that archive while online; the browser's ordinary archive download link
may not complete without an origin. The lesson's direct **Read the
standalone guide** link is part of the cached release and needs no guest.
To prepare
the current release while online, open **App status**, choose **Save offline
copy**, and wait for “Downloaded and ready to use offline”. In that cached
offline course the draft/source editor and downloads are usable; actual
external toolchain installation initially needs network, then runs offline.
Use Tab to move into and out of the source controls. Source download is
not evidence of execution. Verify the exported edited files with the commands
above instead of reading a previously generated report.

Review questions: Why must the SVE predicate control the load as well as the
count? (No padding is assumed; inactive lanes must not touch absent elements.)
Why is the unchanged sum insufficient to establish correct ownership? (A leak
can preserve the result but violate the release contract.) Why does a TSan
clean report not replace the join and mutex reasoning? (Only observed paths
and detector instrumentation are checked.)

Preparation verification used the actual Chromium course route at 320, 390,
820 and 1440 pixels in both color themes. It opened the source picker without
starting the guest, selected all seven full source files, used keyboard
navigation and downloads for four edited drafts, restored those drafts with the
current release cached, the actual local test origin stopped and connection
refused, and built and ran the exact downloaded bytes against external GCC and QEMU. This is automated browser
evidence, not physical-device or assistive-technology testing. Reproduce with
`npm run build` and `node tests/qualified-execution-browser.cjs`; set
`QUALIFIED_EXTERNAL=1` on the qualified external host to also build and run
the downloaded edited sources. For the AArch64 export check additionally set
`QUALIFIED_ARM_TOOLCHAIN` and `QUALIFIED_CLANG` to the configured paths above.

No physical AArch64 device, native mobile target, assistive-technology test,
or physical performance was verified in this preparation. The current
Browser Linux guest execution of the new scalar helper and exact-head
hosted CI/publication remain separate acceptance checks.
