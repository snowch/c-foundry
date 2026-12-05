# WebGPU Phase 0 feasibility — #154 (not yet qualified)

**Decision:** real browser-local editable C-host compilation is feasible with the
compiler already shipped on main `88aa5dd9cb3f97acfaa0d156739effb4bffdbc3a`.
The bounded WebGPU bridge and editable WGSL vector expression are implemented in
a maintainer-only prototype, **but no adapter was available on the verification
machine. Neither shader compilation nor GPU output has been established.** Keep
the first acceptance milestone open and do not expand the optional Part 12
curriculum or advertise GPU execution until real device evidence is obtained.

Scope: [#154](https://github.com/snowch/c-foundry/issues/154), Phase 0 only.
This work respects the existing [runner](code-runner-design.md),
[offline/restart](offline-update-design.md), [course style](course-style.md),
[SIMD](simd-foundations-coverage.md) / [SIMD applications](simd-applications-coverage.md)
and [performance D1](course-audit/performance-d1-editorial-decisions.md) /
[D2](course-audit/performance-d2-editorial-decisions.md) distinctions between
actual execution, generated code, models and measurements. It does not duplicate
[#151](https://github.com/snowch/c-foundry/issues/151)'s compiler modernization,
nor change Browser Linux, C17 lessons, existing course routes, progress, worker
protocols, bundles, release manifests or completion counts. No prototype files
are under `dist/`. Review this separate feasibility slice through the existing
exact-head independent review and CI process before any publication.

## Two implementation paths

| Approach | Advantages and constraints | Phase 0 observation |
|---|---|---|
| Emscripten Emdawnwebgpu | Native-style C `webgpu.h` API on browser WebGPU; closer to a portable host API investigation. Requires compatible Emscripten compiler driver, C/C++ port code, generated JS imports/runtime and final-link processing; asynchronous callback/event semantics still need teaching. | Official docs describe a port configured at both compile and link, plus associated JS/runtime; see [Emscripten WebGPU support](https://emscripten.org/docs/porting/multimedia_and_graphics/WebGPU-support.html), [Dawn package instructions](https://dawn.googlesource.com/dawn/+/refs/heads/main/src/emdawnwebgpu/pkg/README.md) and [build requirements](https://dawn.googlesource.com/dawn/+/refs/heads/main/src/emdawnwebgpu/README.md). Current browser Clang/LLD 8.0.1 and old WASI runner do not supply this toolchain/ABI; `emcc` was absent locally. No Emscripten download, port build, asset size measurement, or compatibility claim. |
| Small explicit bridge (chosen for experiment) | Reuses existing browser compiler and sysroot without new binary assets. Authentic editable C controls vector inputs and requests submission, with a separately compiled scalar C comparison. The explicit bridge and JS own device/pipeline/buffers; WGSL is a distinct editable shader language. | Actual edited C compilation, linking and execution verified. Narrow ABI is **not** `webgpu.h`, not portable GPU C, and does not yet establish GPU execution. |

A prebuilt Emdawnwebgpu demo is not sufficient: it would demonstrate a shipped
artifact, not that learner C edits build locally. A future Emdawn candidate
would need a pinned, licensed, self-hosted build of the compatible Emscripten
toolchain and port (the documentation permits a pinned local package), a measured
download/peak-memory budget, and actual editable-source offline compilation and
device runs. A newer standalone Wasm compiler alone does not implement Emscripten
JS-library linking. Re-evaluate this with #151 once its actual runtime design
is accepted. For a small optional introductory track, the current bridge is
promising, but its limits need explanation rather than hiding JavaScript behind
fictional portable C APIs. Keep WebGPU out of the v86 Linux guest.

## Reproduce (maintainer only; no published route)

From repository root with existing project test dependencies (Node, Playwright
and a native C compiler for the independent test):

```sh
node tools/webgpu-phase0/server.mjs
# Open the printed localhost URL in a browser; secure loopback is intentional.
```

Node serves a frozen snapshot of static files only. Compilation, reference
execution, WebGPU capability checks, and any eventual GPU computation occur
inside the browser; the server does not execute learner C or perform GPU work.
No external URLs are fetched during normal prototype use. For a real Android
check, serve the exact reviewed files over an approved secure origin accessible
to that device; localhost here is only the maintainer's own machine. Do not
enable unsafe WebGPU or software rasterizer flags. The prototype is deliberately
not hosted as a course page.

1. Select **Build/run C reference only** for any of lengths 0, 3, 9, 32 or 257.
   It builds the two C files anew, runs C initialization and scalar reference,
   and displays every input and result. It does not query an adapter.
2. Select **Build/run WebGPU**. Zero is handled on the host without creating
   a shader module, buffers or a GPU dispatch; nonzero runs request the actual
   browser adapter and device, compile the current WGSL text, submit and read
   back if supported. An unavailable GPU is explicitly reported; it never
   silently substitutes a CPU result.
3. Change actual **C host** source `SEED` from 3 to 9 and
   `REFERENCE_OPERATION` from 0 to 1. Change the actual **WGSL** result
   expression `a[i] + b[i]` to `a[i] * b[i]`. Both the C edit and WGSL
   expression edit are preserved in the prototype draft. The independent
   reference implementation remains unchanged; operation 1 selects its
   independently written multiply loop. Run again.
4. Introduce a C syntax error to see compiler diagnostics; duplicate the
   scalar reference symbol to see a linker diagnostic. A malformed WGSL
   expression (e.g. `a[i] +`) is passed to the browser shader compiler only
   when a device is available. An unchanged shader paired with a changed
   reference operation must report a mismatch, not a successful reference
   substitute.
5. Select **Prepare prototype offline** while online. It saves and verifies an
   explicit static-file manifest, independent of course App status. Open a
   fresh tab while offline and run the saved C source/draft. On a supported
   device, repeat WebGPU computation; offline adapter availability still
   depends on the browser/device.

```sh
# Native independent oracle + real browser prototype verification
node tools/webgpu-phase0/check.mjs
# Require actual nonempty GPU execution (fails here; not a silent skip)
node tools/webgpu-phase0/check.mjs --require-gpu
# Optional system browser/compiler selection for maintainers:
# CHROMIUM_PATH=/path/to/chromium CC=gcc node tools/webgpu-phase0/check.mjs --require-gpu
```

The regression performs the real compile for each input count and both edited
and original host text, checks all values against separately expressed literal
oracles, exercises actual C compiler/linker diagnostics and Stop/retry, and
tests fresh offline compilation. GPU-specific rows run only if an actual adapter
and complete nonempty calculation succeed; unsupported status is otherwise
explicit, and unexpected GPU failures fail the test. `--require-gpu` refuses
to qualify an unsupported environment. No mocks stand in for browser GPU
outputs. The native oracle and one direct Wasm ABI test use deliberately
synthetic readbacks **only** to test C comparison and detect interior corruption;
they are not GPU execution tests.

## Actual build and interface

Source files are
[`host.c`](../tools/webgpu-phase0/host.c),
[`reference.c`](../tools/webgpu-phase0/reference.c) and
[`kernel.wgsl`](../tools/webgpu-phase0/kernel.wgsl).
The dedicated developer prototype
[`compiler-worker.js`](../tools/webgpu-phase0/compiler-worker.js)
uses the unchanged shipped `dist/compiler/shared.js` API, memfs, clang, lld and
sysroot. `clang --version` and `wasm-ld --version` are executed inside
the worker and reported with actual arguments and messages. Observed target:
`wasm32-unknown-wasi`, Clang 8.0.1 (single-threaded), LLD 8.0.1. Both C
sources are built with the existing C17 invocation (`-cc1 -emit-obj -O0
-std=c17` plus the actual shipped sysroot/include/warning flags).
Unlike the normal WASI runner link, this experiment explicitly uses a
no-CRT/no-libc link, in the very same compiler worker environment:

```text
wasm-ld --no-threads --no-entry --allow-undefined --export=plan --export=check
  --export=reference_address -z stack-size=65536 --max-memory=1048576
  host.o reference.o -o host.wasm
```

Here `--allow-undefined` is followed by a strict check of the actual Wasm import
list: precisely one function, `env.gpu_submit`, must be present, and no
WASI/other imports are supplied to the learner program. The compiled module
exports `memory`, `plan`, `check`, `reference_address` (and the linker
globals `__heap_base`, `__data_end`). Standard C types from the headers
work; general libc, POSIX, graphics, Emscripten and the usual `main()`/WASI
program ABI are not available. This is a special-purpose no-CRT module, not
a replacement or automatic capability of ordinary `wasi_unstable` lessons.

**Diagram in words:** a C worker compiles host and scalar reference into a
fresh Wasm instance. `plan(count)` initializes the vectors and calculates a
reference. Its synchronous imported `gpu_submit(a,b,out,count)` records
one request; it does not block on the GPU. The worker checks alignment and
bounds in Wasm linear memory, copies both inputs, and saves only a validated
result pointer/offset. The main browser context receives the copies, requests
the adapter and device, compiles the separate WGSL source, sets up storage
bindings and a compute pipeline, submits commands, and asynchronously maps a
readback buffer. It copies actual returned bytes into a new array, then sends
those bytes to the original worker. The worker validates the destination span
again, writes the result and calls the C `check()` export. The page also checks
each returned value against the independent C reference array. The original C
host edits are executable code, not strings interpreted as predefined choices.

Data uses 32-bit unsigned modular arithmetic (WGSL `u32` and C
`uint32_t`); the scalar reference widens operands to 64 bits and explicitly
narrows to the low 32. The C host deliberately exercises wrap
(`UINT32_MAX + 2` or `UINT32_MAX * 2`). The Wasm memory and this bridge are
little-endian; unsupported host byte order is rejected. There are no C structs
or ambiguous padding in this ABI. The WGSL uses runtime array length for its
tail guard, with 8 invocations in a workgroup and a fixed original binding
scaffold. Phase 0 permits edits **only** to its one result expression, with
a 160-character expression cap and a fixed syntax scaffold; it is not a
general unrestricted shader editor. Malformed expressions within that boundary
go to the real WGSL compiler. Other shape/workgroup edits are rejected before
submission. This deliberately prevents arbitrary new shader control flow
or long workloads; a wider curriculum needs a separately reviewed policy.

## Limits and lifecycle

[`gpu.mjs`](../tools/webgpu-phase0/gpu.mjs) is the explicit asynchronous
bridge. It reports secure-context presence and `navigator.gpu`, optional
WGSL-language features, adapter availability, available adapter information
and fallback status if exposed, available features and relevant adapter/device
limits. It requests no optional features and does not force a fallback.
A reported fallback is labeled; a reported non-fallback or missing field is
**not** proof of physical hardware use. `requestAdapter()` may return null
despite the API being present. See [WebGPU](https://www.w3.org/TR/webgpu/),
[WGSL](https://www.w3.org/TR/WGSL/) and
[MDN GPU](https://developer.mozilla.org/en-US/docs/Web/API/GPU).

- Count validated as integer 0–257 both at UI and bridge boundaries; 0 never
  enters WebGPU. At most 33 workgroups, 264 invocations; each of the four
  buffers has at most 1,028 bytes (4,112 bytes logical allocation total).
  These are API payload sizes, **not** measured memory traffic or browser
  memory overhead. Relevant storage/buffer/dispatch limits checked both
  before and after device acquisition.
- C source 16 KiB per file; WGSL source 8 KiB, fixed bindings/workgroup.
  Wasm module maximum 1 MiB linear memory, stack 64 KiB. The size cap does
  not measure or bound the existing compiler's much larger transient memory.
- Main thread never executes edited C: each attempt has an isolated worker,
  terminated on completion, failure or Stop. 120s build/initial-plan deadline
  (includes initialization), 5s C comparison deadline, 15s overall WebGPU
  operation deadline including adapter/device acquisition, compilation and
  readback. No automatic runs or benchmarks. Device and compiler rebuilt per
  explicit attempt. Repeated cold compiler load is acceptable for this
  experiment, not necessarily sustainable for a full course track.
- Stop aborts waiting and discards late results using an attempt-specific
  signal/identity. It terminates the worker; the GPU operation owns its
  buffers and device and destroys them on success, error, loss or cancelled
  result. An adapter request resolving late cannot be cancelled by this
  code, but a late device is destroyed. Readback is copied before unmap;
  cleanup is also best effort on page exit. Stop does **not** promise to
  interrupt commands already submitted to the GPU.
- Browser shader messages, pipeline rejection, validation/OOM/internal
  error scopes, uncaptured errors, rejected maps, timeouts and `device.lost`
  are treated as errors, never success. A subsequent run requests a new
  device. The test on a supported adapter deliberately destroys its real
  device after submission, exercises post-submit Stop, then does a fresh
  successful device run. Actual driver/device loss is distinct from deliberate
  destruction, and neither path was executed with a GPU in this environment.
- Earlier completed results are retained and labeled as earlier during
  failed/stopped attempts. C diagnostics and GPU support/errors are separate.
  Draft storage is only in the prototype's own origin-keyed localStorage.
  These are developer prototype controls, not full course UX acceptance.

## Dependencies and offline evidence

No new third-party runtime assets or packages were added; the prototype uses
browser-native WebAssembly, WebGPU (when available), Worker, Fetch,
DecompressionStream, Cache Storage, Service Worker and Web Crypto APIs. The
existing compiler blobs are checked into the base commit, licensed in
`dist/compiler/LICENSE` (Apache 2.0) and `dist/compiler/LICENSE.llvm`
(Apache 2.0 with LLVM exceptions); both notices are served and cached with
the prototype. Original prototype material follows the repository
[`LICENSE`](../LICENSE). No Emdawnwebgpu code/dependency was incorporated.
The verification used Node 24.22.3, project Playwright 1.62.1, system
GCC 14.2.0; these are maintainer tools, not learner downloads.

The actual compiler runtime payload (compressed bytes from the base tree):

| File | Bytes | SHA-256 |
|---|---:|---|
| shared.js | 29,822 | `976a38857b025ad8b73a4a1cbc0840ee3a900f2c5e33d7abfb75f480caf5db7f` |
| clang.gz | 10,529,111 | `94eb8501005ac42cd94dfac345bef0623a829cd71daa9d64daff6166bf78a005` |
| lld.gz | 6,712,811 | `0fa495e95bd62ecc4ff5b303e7588cda5d6d341b9e7c38ae4fd2d2a8aef63072` |
| memfs.gz | 18,842 | `229ed79352e3261731d2a588cb88c678b2ff8cc7c9cb5fd9126123b3e410658f` |
| sysroot.tar.gz | 1,814,571 | `c9d6a76fad94b8d5d77df9cbc82003386a1da29be8cdf8c06b7207f30e4047b3` |
| **Existing compiler total** | **19,105,157** | |

`server.mjs` freezes an exact static snapshot and computes the SHA-256 of
each file plus a manifest digest. `offline.js` is scoped only to `/phase0/`;
it verifies each file's size and hash before setting the prepared-cache pointer.
Failed preparation does not replace a prior verified pointer. Initial page
loading fetched no compiler blobs until explicit Run or offline preparation.
Observed prototype manifest: 17 files, 19,165,184 bytes, digest
`5c50e29640ed471781ab6b7ca20112937add2eebd8cb6a5518c328219a7e54b3`.
No external fetch was observed; a brand-new offline tab constructed a fresh
compiler worker and built the persisted edited C source, and produced the same
independent reference.

This is **not** the course's offline/update/restart contract. The isolation
prevents changes to existing app readiness, routes and binary release size.
Future publication must integrate an optional pinned lazy runtime into the
course's immutable release, preserve old tabs, drafts/export/restart veto and
current Browser Linux behavior, avoid duplicating the compiler blobs/cache,
measure cold/warm peak memory and resource use (especially on tablets), and
re-run actual full-course fresh-offline and update tests. This developer cache
does not continuously reverify stored bytes or promise persistence after
eviction. No battery, memory pressure, speedup, hardware counter or timing
claim is made.

## Recorded evidence (2026-12-05 UTC)

Verification command: `node tools/webgpu-phase0/check.mjs`. Environment:
Debian 13 Linux x86-64 cloud container, kernel 6.18.64, headless system Chromium
156.0.8078.79 (UA HeadlessChrome/156.0.0.0), loopback secure origin,
no `/dev/dri`. No explicitly GPU-enabling/unsafe browser flags.
Actual WebGPU API presence was true, default `requestAdapter()` returned null;
a separate standards-defined `requestAdapter({forceFallbackAdapter:true})`
diagnostic also returned null and was never selected for computation. Thus
no adapter identity, hardware/software status, device limits or actual GPU
features/result could be obtained. Browser-reported WGSL **language** feature
names (not adapter features) were buffer_view, immediate_address_space,
linear_indexing, packed_4x8_integer_dot_product, pointer_composite_access,
readonly_and_readwrite_storage_textures, subgroup_id, subgroup_uniformity,
swizzle_assignment, texture_formats_tier1, uniform_buffer_standard_layout and
unrestricted_pointer_parameters. A fresh opaque `about:blank` context
reported insecure and no `navigator.gpu`; an independently different browser
was not available.

Actual full scalar vectors for nine elements:

| Run | Browser-local C result (independent scalar reference) | GPU output |
|---|---|---|
| starter, add | 4, 1, 10, 13, 16, 19, 22, 25, 28 | Not obtained |
| C seed 9, reference operation multiply; shader expression edited to multiply | 9, 4294967294, 55, 84, 117, 154, 195, 240, 289 | Not obtained; adapter unavailable |
| empty | (empty) | Host-only: no GPU work |

### Prototype evidence matrix

| Evidence row (not an authored lesson) | Status |
|---|---|
| Explanation, editable C host and WGSL expression, explicit bridge | Implemented; independent lesson/technical review pending |
| Native C reference/oracle and wrong interior readback control | Actual native GCC pass both original/edited, n = 0, 3, 9, 32, 257; n = 258 rejected |
| Actual local C compile/link/run and scalar result | Pass both original/edited, every count n = 0, 3, 9, 32, 257; independent all-element browser oracle; no compiler download on initial page |
| ABI, validation and diagnostic controls | Actual single Wasm import; span/count checks; synthesized bad readback rejected at index 4 (not GPU); actual compiler syntax and duplicate-symbol linker diagnostics; previous-result retention; actual Stop during build and retry |
| WGSL edit and scaffold/size validation | Source edits saved/passed through prototype contract; only expression edits accepted |
| Actual WGSL shader compilation/diagnostics | **Open — no adapter.** Browser shader compiler not invoked |
| GPU output, actual dispatch/readback, nonempty reference equivalence | **Open — no adapter.** Conditional real-device tests authored, not run here |
| Zero count | Actual C host-only run; no GPU queried/submitted |
| Actual device limits, allocation/map errors, post-submit Stop/loss/recovery | **Open — no adapter.** Bridge handles failure paths; conditional deliberate-destroy test authored, not run |
| Fresh offline tab | Pass exact-cache prep and fresh edited C reference build/run; **GPU offline run open** |
| Browser/platform compatibility | Actual secure-headless Linux API present/adapter null; actual opaque insecure origin API absent; other browsers and physical desktop GPU untested |
| Mobile/tablet | Automated 320/390/768/1440 CSS px layout/no horizontal overflow and minimum 44 px Run control; **physical Android/Lenovo Legion, actual touch and device capability untested** |
| Regression with existing course | No changed `dist/`, routes, assets, worker protocols, release/CI definitions; existing `tests/execution.cjs`, `tests/interface.cjs` and `tests/browser-linux.cjs` passed. Independent same-head and full-course acceptance still required before publication |
| Timing/performance/hardware | None; no inference from CPU-only, unsupported or viewport results |

The next gate is a **real, nonempty** shader/device calculation (preferably a
compatible physical desktop and the intended Android tablet) with actual
original/edited C builds and WGSL validation, short/tail/ordinary results
matching every reference value, real shader diagnostics, offline fresh-tab
GPU execution, Stop/loss handling, and explicit adapter identity uncertainty.
Record browser/version/OS/device, relevant adapter/device features and limits,
actual output and test evidence. A real software-adapter pass, if available
without unsafe configuration, is still not physical GPU or tablet proof.
Only after technical/learner review and acceptance should a published optional
chapter be proposed. This prototype deliberately leaves #154 Phase 0
qualification open.
