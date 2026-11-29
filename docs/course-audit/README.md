# Course audit

[Current complete chapter inventory and remaining shared/architecture scope](coverage.md). This report is reconciled against the actual curriculum and ledgers; it does not imply independent approval or epic completion.

Review one chapter at a time against its source revision. Chapter 1 follows the sentence-level maintainer review and the interaction guidance for full source, manual controls, and modeled state. [Issue #13](https://github.com/snowch/c-foundry/issues/13) · [Chapter 1 review](https://github.com/snowch/c-foundry/issues/13#issuecomment-7242737266) · [Interaction guidance](https://github.com/snowch/c-foundry/issues/13#issuecomment-7243735634)

## Chapter 1 · Your first C program

| Route | Current items |
| --- | ---: |
| Chapter overview | 9 |
| Run your first C program | 65 |
| main, statements, comments, and return values | 60 |
| Printing with printf | 36 |
| Reading compiler errors | 34 |
| How the browser runs C | 53 |
| Finding and reading C documentation | 118 |
| Greeting practice | 17 |
| **Total** | **392** |

The inventory covers chapter-authored text, example and practice comments, expected outputs, navigation titles, relevant reference guidance, concept diagrams, source-model controls, and the inline manual and prediction states. It records the native lookup guide as well as the browser UI. Imported manual text remains under its original licence. Shared navigation and runner strings, standalone manuals and workspaces, and the remaining course routes are outside this batch. A browser session exercises the shared controls used by Chapter 1.

Each field in [the Chapter 1 ledger](chapter-01.json) identifies its route, source, severity, rationale, and validation evidence. Route records list prerequisites. An item tuple records its local ID, disposition, original wording, and revised wording. An `s` ID refers to the baseline item and an `a` ID marks an addition. The route, source, field, and local ID identify an item. For HTML, the ledger stores the rendered text. The checker compares both text and counts with the source inventory and flags uncovered fields. `npm test` checks current text. Run `node tests/course-audit.cjs --baseline` with the recorded revision available to check the original text too. A reconciliation pass certifies coverage of the extracted fields. Editorial judgment and independent sign-off are separate.

The browser walkthrough runs the original and edited C in Chromium using the course’s WebAssembly toolchain. The first missing-semicolon diagnostic points to `main.c:4:22` and reports `error: expected ';' after expression`. The run preserves the earlier successful `Hello` and labels it. The source model independently shows line 5 printing `First`, line 6 adding `Second`, and line 7 adding no output. The walkthrough checks these states, a single-call run, and the swapped calls. The manual exercise verifies `Hi!` with `count=4` and `C%` with `count=3`. Reindenting either program keeps the prediction comparison with its corresponding example. A further edit produces `count=13` and reports the observed Console output.

The browser suite checks phone, tablet, and desktop viewport sizes, light and dark themes, keyboard and touch controls, and a fresh offline browser tab. The Chapter 1 walkthrough writes build and source-model screenshots to `test-results/`. Novice sessions and physical-device testing remain outside the verification. The PR records the independent review. [Chapter 1 PR](https://github.com/snowch/c-foundry/pull/14)

## Chapter 2 · Values, types, and expressions

The [Chapter 2 ledger](chapter-02.json) covers 326 items across the overview, five readings and numeric practice. It includes the declaration and conversion tables, every assignment-model step, and the original static diagram it replaces. The browser walkthrough checks stored values, the const diagnostic, signed quotient and remainder, cast timing, and unsigned wrap against a real C run. Shared routes and independent sign-off follow the scope above. [Chapter 2 review](https://github.com/snowch/c-foundry/issues/13#issuecomment-7242749790)

## Chapter 3 · Decisions and repetition

The [Chapter 3 ledger](chapter-03.json) covers 368 items across the overview, five readings and repeated-guess practice. It records the branch and loop models, the short-circuit path table, and the single-guess input contract. The Chromium walkthrough checks each model state and runs boundary scores, both short-circuit paths, a bounded do–while variant, and empty, invalid and out-of-range input. [Chapter 3 review](https://github.com/snowch/c-foundry/issues/13#issuecomment-7242749790)

## Chapter 4 · Functions and program structure

The [Chapter 4 ledger](chapter-04.json) covers 407 items across the overview, five readings, rectangle practice and running-sum practice. It records the call/return model, caller and parameter values, static and automatic storage, and the distinction between source assertions and Console output. The browser walkthrough runs a prototype edit, checks both storage durations, verifies assertion failure and repair, and runs both graded practices. [Chapter 4 review](https://github.com/snowch/c-foundry/issues/13#issuecomment-7242763139)

## Chapter 5 · Arrays and strings

The [Chapter 5 ledger](chapter-05.json) covers 628 items across the overview, five readings and text-counting practice. It includes the array and word-count traces, the rendered fgets controls, the edited-run text alternative and the byte and terminator contracts. The browser walkthrough compares the original and edited programs and checks exact-fit, truncated and empty reads. [Chapter 5 review](https://github.com/snowch/c-foundry/issues/13#issuecomment-7242763139)

## Chapter 6 · Pointers and memory

The [Chapter 6 ledger](chapter-06.json) covers 395 items across the overview, five readings and swap practice. It records the pointer and target states, the one-past endpoint, and write-through and redirection restrictions. The browser walkthrough checks both const diagnostics, the target arrow’s removal on NULL, and the same-object grading case. [Chapter 6 review](https://github.com/snowch/c-foundry/issues/13#issuecomment-7243015184)

## Chapter 7 · Dynamic memory and ownership

The [Chapter 7 ledger](chapter-07.json) covers 433 items across the overview, five readings and two allocation practices. It records allocation ownership, checked byte counts, separate string copies and a source model of builder capacity. The browser walkthrough tests the allocation-size boundary, simulated growth failure and the empty, exact-fit and growing suffix cases. [Chapter 7 review](https://github.com/snowch/c-foundry/issues/13#issuecomment-7243015184)

## Chapter 8 · Structured data

The [Chapter 8 ledger](chapter-08.json) covers 456 items across the overview, five readings and two practices. It records the embedded-array copy, multi-step tagged union, measured struct layout and linked-node cleanup. The inventory includes direct Console strings from C source and both copies of the graded scaffold. The browser walkthrough checks a pending union tag, both cleanup paths, the borrowed lookup and all three record-update diagnostics. [Chapter 8 review](https://github.com/snowch/c-foundry/issues/13#issuecomment-7243029664)

## Chapter 9 · Larger programs

The [Chapter 9 ledger](chapter-09.json) covers 343 items across the overview, five readings and the record-store project. It adds the rendered project instructions, the native guide, source comments, Console strings and the runner’s failure feedback. Chromium checks the file selector, restoration, a link diagnostic, comparator boundaries, and the output-slot contract. GCC checks the native examples and preprocessing commands and verifies the expected starter failure and reference success. [Chapter 9 review](https://github.com/snowch/c-foundry/issues/13#issuecomment-7243029664)

## Chapter 10 · Files, bytes, and native tools

The [Chapter 10 ledger](chapter-10.json) covers 570 items across the overview, seven readings and the binary-record project. It includes the optional GDB workspace, the native project guide and tests, and the program and runner messages. Chromium checks the mask operations, byte fixtures, array guard and failed-copy behavior. Browser Linux exercises the stream editor and both GDB breakpoints. The native GCC checks cover the independent codec reference and the local GDB stepping and watchpoint workflow. [Chapter 10 review](https://github.com/snowch/c-foundry/issues/13#issuecomment-7243044201)

## Chapter 11 · Correctness and Big O

The [Chapter 11 ledger](chapter-11.json) covers 642 items across the overview, seven readings, the editable workshop and the comparison explorer. It records the two source models, the formula tables and every slider state, including the accessible element count and bounds. Chromium checks the actual accessibility tree and keyboard and touch input. The English explorer’s numeric formatting is consistent across system locales. GCC checks the Part 3 native examples. [Chapter 11 review](https://github.com/snowch/c-foundry/issues/13#issuecomment-7243076860)

## Chapter 12 · Searching

The [Chapter 12 ledger](chapter-12.json) covers 359 items across the overview, five readings, the graded search and the insertion workshop. Chromium verifies each lower-bound step, distinctions between an index and an endpoint, empty and duplicate cases, and sorted insertion with duplicate and capacity rejections. GCC checks the Part 3 examples and the archive mirrors the native sources. [Chapter 12 review](https://github.com/snowch/c-foundry/issues/13#issuecomment-7243076860)
