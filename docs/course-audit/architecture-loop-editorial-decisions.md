# Loop control, backedge and accumulation (#13)

Immediate exact baseline: corrected workspace head `402dd96cdde5663aeee91f44fa9bc432e1fa5e08`.

This seventh machine slice is embedded in control-flow/3 and on the
standalone machine path. The original C loop remains editable and independent;
the new model describes only the recorded complete GCC x86-64 -O1 function.

| Context | Decision |
|---|---|
| C prerequisites | The full function sums indexes strictly below a supplied count; only 0, 1, 3 and 4 are modeled and actually checked at -O0/-O1/-O2. All int increments and sums are representable. |
| Guard | The actual testl checks EDI against zero; for these nonnegative inputs SF and OF are zero, and jle takes only the zero case. The zero path sets EDX and jumps to the common return without executing a body. |
| Loop body | EAX is the index, EDX the accumulator, addl updates both result and flags, cmpl sets ZF from count minus the incremented index; jne repeats if ZF is zero. Distinguish label locations from executed instructions. The actual next instruction, selected register subset and ZF are shown. |
| Return | movl copies EDX into the int return register EAX without changing flags; ret resumes the caller. The actual driver verifies totals 0/0/3/6. |
| Dependencies | Each next sum depends on its old value and the index; the next comparison depends on the increment. Branch prediction is conceptual only, not an actual predictor trace, accuracy or timing observation. Other compilers can transform the loop. |
| UX/transfer | Independent explicit traces for all four counts, repeated highlighting within the scrollable full instruction context without moving the page or opposite-edge controls. Independent novel count-5 comparisons for a taken backedge and exit: predict ZF and next executed instruction; retain original draft and earlier transfer marks. |
| Evidence | Actual compiler listings and native output, current and exact prior field delta plus historical call/build/width/stride checks. Host x86-64 GCC and guest i586 compiler output are distinct; no physical hardware speed claim. |

The mechanical inventory includes dynamic states and repeated source labels;
it is not a count of independently reviewed sentences or proof of mastery.
Remaining pipeline, cache, virtual memory, OS, performance/SIMD and integrated
TinyDB work is not implied complete.

Review correction: body-count/sum arithmetic alone did not test the machine bridge. Count 5 is not a selectable model path; the explicit valid intermediate states are independent questions, not a claim of arbitrary runtime tracing. Separate wrong answers check both flags and both possible next instructions. Earlier model states and storage keys remain unchanged.
