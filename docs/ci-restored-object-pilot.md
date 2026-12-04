# #104 bounded restored GCC compile-only pilot

This is not a general build cache, a cache of passing results, or a change to
the default learner command. The full cumulative guest (including starters,
references, edits, actual export, fresh offline restoration and all nine
restored checks) and all existing native, sanitizer, portable, browser and
aggregate gates remain required.

After the actual fresh offline guest has restored its exported archive and the
nine literal restored edits have been validated, the test runner creates a
previously nonexistent mode-0700 directory in /tmp and exports a dedicated
restored-phase opt-in variable. No cache is read from or written into the
learner work archive. The root, scope and profile are private to the current
trusted CI guest. No files or outcomes are retained between guests or phases.
Without both the explicit opt-in and profiling destination, the original
monolithic compiler invocation stays unchanged. The optional module is
imported only on that opt-in path, so existing uncached minimal scratch
fixtures need no additional module. The retired experimental
object-directory variable remains ignored.

Only the current Linux GCC student project invocation with the exact strict
C17 flags and supported absolute include order is eligible. Reference,
sanitized and Clang invocations use the original compile/link. The resolved
ELF GCC driver, cc1 and assembler bytes, actual target, compiler specs/search
configuration and environment identity are hashed; only GNU make's
noncompiler command-variable metadata is excluded. This is bounded to a
fixed, offline CI guest with no simultaneous source/toolchain edits, not a
claim about arbitrary external compiler wrappers, concurrent writers or
mutable system installations. Unsupported wrappers/paths/flags, ambiguous
dependency syntax, preprocessor diagnostics or time-dependent macros fall
back to the original strict compile/link. Each candidate runs actual GCC
preprocessing with a complete compiler-emitted dependency list including
system headers. The preprocessed bytes, exact source path, flags, cwd,
resolved dependency paths and bytes, and compiler/environment identity
participate in the key. The additional probe warning for date/time macros
is not added to the learner compile flags.

Compile original C on misses, not preprocessed text: macro/header diagnostic
provenance matters even when expanded tokens agree. A failed compile never
admits an object or executes a previous binary. Successful compiler diagnostics
are replayed and cause the object to be excluded from reuse. Verify each cached
object's bytes before use; corrupt/missing entries compile again. Every
invocation links a new binary in input order and runs the intended tests in a
new scratch directory. Independent profile validation requires each hit to
match a previously admitted miss in the same new restoration scope, and
counts logical TUs, actual object compilations, candidate preprocessing,
fallback combined compile/link, distinct fresh links and fresh test outcomes.

The actual GCC fixture independently exercises changed source, transitive and
system include bytes (including unchanged size/mtime), flag ordering,
environment/toolchain identity, corrupt objects, missing dependencies,
same-token warning rejection, time macros and new cache scope. It observes a
changed runtime input on an object hit. The previous uncached diagnostic
regression remains required. Guest negative controls run in a separate
architecture shard; actual nine restored contracts remain in the full
cumulative shard.

## Measurement boundaries

The accepted #131 profile measured 540.8 s compile/link and 1.30 s test run
for nine restored invocations, 54 logical units and 30 repeated candidates.
This is a historical hosted observation, not a promised speedup. The pilot
reports actual preprocess, identity, physical object compilation, fresh link
and test durations and any fallback, on the same nine exact contracts.
Compare new hosted evidence with the prior matching workload and explain
runner variation; no timing threshold replaces correctness. Local native or
focused emulated scratch experiments are feasibility evidence, not a fresh
end-to-end hosted archive restoration or a billing saving.
