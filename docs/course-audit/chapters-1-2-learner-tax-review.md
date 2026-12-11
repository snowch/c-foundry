# Chapters 1–2 learner-tax review — 2026-12-10

Reviewed revision: `e9bc6d0`. Criteria: the shared course guide's *Teach as
simply as possible*, *Teach at the point of need*, *Avoid learner tax* and
*Configuration dashboard* rules, and `docs/course-style.md`. Each lesson was
rendered in Chromium at 1280×900 and 390×844 and measured. These are proposals;
nothing here is implemented or verified yet. Functional checks would not
establish learning effectiveness.

## Measurements

| Lesson | Desktop screens | Phone screens | Words | Dropdowns | Main problem |
|---|---:|---:|---:|---:|---|
| 1.1 Run your first C program | 3.6 | 5.0 | 370 | 0 | Detour panel about the native build; check question on linking, which the page never teaches |
| 1.2 main, statements, comments | 4.3 | 5.9 | 490 | 0 | Step-through model for a two-line program |
| 1.3 Printing with printf | 3.5 | 5.0 | 405 | 0 | Instructions give the answer away; man-page SYNOPSIS taught too early |
| 1.4 Reading compiler errors | 3.5 | 5.1 | 426 | 0 | Explanation also covers linking, warnings and manual sections |
| 1.5 How the browser runs C | 3.8 | 5.7 | 457 | 0 | Mostly operating the app; build diagram repeats 1.1 |
| **1.6 Finding and reading C documentation** | **6.3** | **10.7** | **1094** | **6** | Seven sections; POSIX, errno, EOVERFLOW, threads, locale |
| 2.1 Basic types | 4.3 | 6.4 | 498 | 0 | Two concepts on one page; table repeats the prose |
| 2.2 Variables, initialization, constants | 4.3 | 6.1 | 457 | 0 | Step-through model repeats the walkthrough |
| 2.3 Operators and precedence | 3.4 | 4.9 | 392 | 0 | Check question is the worked example itself |
| 2.4 Conversions and casts | 3.7 | 5.3 | 407 | 0 | "Try a change" makes learners use Restore starter mid-task |
| **2.5 Integer ranges and overflow** | **7.0** | **11.5** | **969** | **1 (8 options)** | Embedded machine panel: 526 words, 46% of the phone page |

Typical lessons are 3.4–4.3 desktop screens. 1.6 and 2.5 are 1.5–2× longer than
that and contain every dropdown in the two chapters.

## Problems shared across lessons (fix once in shared code)

**S1. The same operating instructions appear in every lesson.** Each lesson
repeats "On your first visit, the editor opens with main.c. … Restore starter …
Undo replacement" (`dist/readings.js:281`). *Proposal:* replace it with a single
line, "Choose **Run code** and read **Console**." Teach Restore/Undo once in 1.1,
and leave them in Editor tools, where they can still be found.

**S2. The page order makes learners read the task before running the example.**
In 1.3, 1.4, 1.5, 2.1, 2.3 and 2.4, "Try a change" sits above the editor, and the
prediction field below it asks about either the original program or the change,
depending on the lesson. *Proposal:* use one fixed order: predict the original →
Run → "How it works" → **Try a change** as numbered steps, each with its own
prediction field. This is the guide's predict → run → observe → explain sequence.

**S3. Multi-step tasks are written as prose paragraphs.** In 1.4, 1.5, 2.1 and
2.4, "Try a change" packs 4–7 actions into one paragraph. The guide says: "A
short sequence of actions belongs in a visible numbered list." *Proposal:*
render `tryit` as an `<ol>`; the authored text can mark the steps.

**S4. Check questions repeat the worked example.** In 1.2, 2.2, 2.3, 2.4 and
2.5, the answer to the question is already printed on the page. *Proposal:* use
one transfer question per lesson, with new values or code (examples below).

**S5. Step-through models are used on trivial programs.** 1.2 and 2.2 have
Previous/Next step controls for programs of 2–3 statements, and the walkthrough
already explains them. *Proposal:* in 2.2, replace the stepper with a static
three-row table (line → unit_price / quantity / total). In 1.2, remove it.

**S6. Explanations link forward to later material.** Explanations and pitfalls
link to Lesson 6, Chapter 10 and Parts 7 and 8 (1–3 links per lesson).
*Proposal:* keep at most one forward pointer per lesson, and put it under
References rather than mid-explanation.

**S7. Machine panels are embedded automatically.** Any machine model whose
`anchor` matches a lesson is inserted into that lesson
(`dist/architecture.js:804`). *Proposal:* embed nothing in Parts 1–2. Show a
single optional link ("Optional: see this on the machine →") to the standalone
`#/architecture/<id>` page, which already exists. Review the other 15 anchored
lessons separately.

## Lesson-by-lesson proposals

### 1.1 Run your first C program
- **Remove** the panel "How the browser builds this program" and its link
  "Follow a complete native C build". It says "later" itself, and 1.5 covers
  build stages. → *Relocate* to 1.5 or to the References row.
- **Replace** the optional check "Which stage connects your program to the
  library code for printf? (Linking)". This page never teaches linking. New
  question: "You change `Hello, C!` to `Hi!` but delete the closing `"`. Will
  Console show Hi!?" (No: the build fails, so the program never starts.) This
  tests the existing "Watch for this" content.
- Keep: the short orientation, the greeting edit, and the first-run prompt note.

### 1.2 main, statements, comments, and return values
- **Remove** the stepper "Follow the original main.c". The Console output plus
  the walkthrough show the same ordering (S5).
- **Remove** "The program's exit status from main and the result returned by
  printf are two separate contracts. Read printf's result in Lesson 6." This
  introduces a second concept too early.
- **Replace** the check "Does return 0 print a zero?". "Try a change" already
  asks it ("Did return 0 add a third output line?"). New question: "Which
  comment ends at the end of its line: `//` or `/* */`?", or predict the output
  of a three-call program with one call commented out.

### 1.3 Printing with printf
- **Fix the giveaway.** "Compare Count: 7 and Progress: 75% in Console with your
  prediction" shows the answer before the learner predicts. Use "Compare both
  Console lines with your prediction."
- **Remove** "In the printf(3) SYNOPSIS, the ellipsis means … Compare … puts(3)
  in the transfer exercise." Manual reading is lesson 1.6's topic.
- Keep the `%d%%` check; it is a good transfer question.

### 1.4 Reading compiler errors
- **Shorten** the explanation to the lesson's single skill: read the first
  error, find file:line:column, make one fix. **Remove** the warning, linking,
  SYNOPSIS/LIBRARY and "missing declaration vs definition" sentences; these
  belong to Chapter 10 (separate compilation) and 1.6.
- Make "Try a change" a list: (1) Run; (2) delete the `;` after
  `printf("Hello\n")`; (3) predict which line the error names, then Run;
  (4) restore the `;` and Run.
- Keep the check question; it transfers well.

### 1.5 How the browser runs C — merge candidate
- This page mixes three things: build stages (repeated from 1.1), the Input
  timing rule, and Export. Only the Input rule is new, and it is about
  operating the app.
- **Proposal A (preferred):** remove 1.5 as a lesson. Move the 5-stage build
  diagram into 1.1, replacing the removed panel. Teach Input where a program
  first reads input (Chapter 3), together with the existing check "When
  should you supply input?". Mention Export under Editor tools in 1.1.
- **Proposal B:** keep the lesson, but cut "Try a change" to the Input
  experiment (empty vs `sample`). Drop the message edit, which repeats 1.1,
  and drop Export. Replace the "Watch for this" paragraph about Browser Linux,
  Linux manuals and STANDARDS with an actual pitfall: "A program that never
  reads Input ignores it."
- If 1.5 is removed, check the lesson counts, `practice-flow` tests and any
  links to `first-program/5`.

### 1.6 Finding and reading C documentation — split
At 6.3 / 10.7 screens, with six dropdown questions and seven sections, this is
the heaviest page. It requires concepts that are not taught yet: `INT_MAX`
(Chapter 2), errno, file descriptors, POSIX vs ISO, threads, locale.
- **Keep (core, about 3 screens):** sections 1–4, i.e. find RETURN VALUE,
  predict the count, run, transfer with `C%%`, plus the `man 3` check question.
  These form one coherent predict → run → transfer loop.
- **Replace** the "On output or encoding failure" dropdown with one sentence in
  section 1: "On failure it returns a negative value." The dropdown is an
  instruction turned into a control.
- **Relocate** section 5 (ERRORS, errno, EBADF, EOVERFLOW, dprintf: 3
  dropdowns) to the Part 2/7 lesson on error reporting, or the Part 8 descriptor
  I/O chapter, where errno and file descriptors are taught.
- **Relocate** section 6 (ATTRIBUTES, MT-Safe locale: 2 dropdowns) to Part 8
  threads, which the page already points to.
- **Make optional** "Use man in the Linux terminal" and section 7 ("Read a
  manual from declaration to caveats"). Present them as one optional resource
  row, not as numbered steps in the lesson.
- Preservation: the tests in `tools/check_manual_*.py` and `tests/*manual*`
  that assert these sections need to move with the content.

### 2.1 Integers, floating-point numbers, characters, and Boolean values
- **One concept per page:** the lesson covers types and printf formats, and
  also the fact that floating-point values are approximations. Move the
  `0.1` → "more digits" part of "Try a change" into Extend the example, which
  is optional.
- **Remove** the subheading "Read a type's range as its smallest and largest
  possible values" and its two forward links (Chapter 10, Part 7). Lesson 2.5
  covers ranges.
- **Combine:** the table "How the first printf displays each field" says the
  same as the first paragraph of the walkthrough. Keep the table and cut that
  paragraph to the sentence about bool converting to 1/0.
- The check (`%.1f`) is fine.

### 2.2 Variables, initialization, and constants
- **Replace** the stepper "Follow the stored values" with a static table (S5).
- **Replace** the check "does assigning quantity = 4 alone recompute total?",
  which the walkthrough states word for word. New question: "`int a = 2; int b
  = a; a = 5;` What is b?"
- Keep the "Try a change" edit. It is the right size.

### 2.3 Operators and precedence (closest to the target)
- **Replace** the check "What is (2 + 3) * 4?", which is printed in the worked
  example. New question: "What do `2 + 12 / 5` and `17 % 5` give?"
- **Remove** the "unspecified evaluation order / Part 7 undefined behavior"
  pitfall, which needs side effects this page doesn't teach. Use a real
  beginner pitfall instead: "`7 / 2` is 3, not 3.5, because both operands are
  integers." That also leads into 2.4.

### 2.4 Conversions and casts
- **Remove learner tax:** "Open Editor tools and choose Restore starter" in the
  middle of "Try a change". Use a list: (1) change the initializer to
  `(double)(7 / 2)`, predict, Run; (2) change it to `7.0 / 2`, predict, Run.
  No restore is needed between the steps.
- **Combine:** the table "When the quotient acquires its type" says the same
  as the walkthrough. Keep the table, cut the prose to two sentences, and
  check that the table appears only after the learner has run the program.
- **Replace** the check, whose answer is in the table. New question: "`int
  total = 7, count = 2;` Write an expression that gives 3.5."
- **Remove** the pitfall about converting floating-point values to integers
  (finite, fits in range). It's a new concept with no example here. → *Relocate*
  to Part 7 numeric boundaries.

### 2.5 Integer ranges, signed overflow, and unsigned arithmetic
See the earlier review. In summary:
- **Remove** the embedded `width` machine panel (8-option dropdown, x86
  registers, 16 transfer checks; 526 words). It teaches sign extension, not
  overflow. → Optional link to `#/architecture/width`. Consider anchoring it to
  2.4 or to Part 7 instead.
- Put the prediction on the `-= 2` step. Replace "Explain both results in
  Console" with which lines to compare.
- Merge the duplicate statements that signed overflow is undefined (intro,
  diagram, Watch for this, check). New transfer check: "Your machine printed
  −2147483648 for `INT_MAX + 1`. What does that show?" (Nothing guaranteed.)

## Expected effect

| | Now | Proposed (estimate) |
|---|---|---|
| Dropdowns in Chapters 1–2 | 7 (32 options) | 0 |
| Step-through models in Chapters 1–2 | 3 | 0 (one static table) |
| Longest lesson, desktop | 7.0 screens | ~4 |
| Lessons over 4.5 desktop screens | 2 | 0 |
| Check questions answered on their own page | 5 | 0 |

The screen figures are estimates. Re-measure after implementing. Each removal
above names where its content goes; nothing is deleted from the course except
repeated text.

## Suggested order

1. Shared fixes S1–S3 and S7 (one code change each, affects every lesson).
2. 2.5 and 1.6 (the two outliers).
3. Content edits in `dist/part1.js` for the other lessons (S4–S6 and the lesson notes).
4. Decide on 1.5 (merge or slim). This is the only change that affects the
   course structure, the lesson counts and the README totals.

## Implementation — 2026-12-10

Implemented on top of `e9bc6d0`. Lesson 1.5 used **Proposal B** (slim, keep
the lesson), so lesson counts, routes and saved progress keys are unchanged.

### Shared changes (all parts)

- **S1** `dist/readings.js`: the worked-example instruction is now "Choose
  **Run code** and read the output in **Console**." Restore starter and Undo
  replacement are explained once, in 1.1. The multi-file sentence stays for
  multi-file lessons.
- **S2** `dist/readings.js`: **Try a change** always follows the run and
  "How the original example works", followed by **Jump to code**. The default
  prediction label (`dist/course-presentation.js`) now asks about the run
  ("What will Console show when you run this program?") instead of referring
  to a section that is no longer above it.
- **S3** `dist/readings.js`: line breaks in an authored `tryit` render as a
  numbered `<ol class="try-steps">`. Existing single-paragraph tasks in other
  chapters render as before.
- **S7** `dist/architecture.js`: in Chapters 1–2, machine models are linked
  ("Optional: <model> on the machine →") instead of embedded. The only such
  model is the integer-width model on 2.5. The 1.1 build-intro aside is
  removed. All later chapters still embed their models. A first version
  applied this to all of Parts 1–2, which also unembedded 10 lessons in
  Chapters 3 and later. It was narrowed to the scope of this review because
  those lessons were not reviewed one by one, and their browser tests depend
  on the embedded model.

### Preservation map

| Removed or changed | Unique value | Where it is now |
|---|---|---|
| 1.1 "How the browser builds this program" panel and `first-build` diagram | Build stages | 1.5 diagram "Source becomes a runnable program"; Chapter 9 build lessons; `#/architecture/build` |
| 1.1 check on linking | none at this point (linking is not taught yet) | Replaced by a transfer check on a failed build (missing quote) |
| 1.2 source-step model | Ordering of two calls | The actual run and the swap edit show it; walkthrough retained |
| 1.2 sentence on printf's return value | Teaches printf's return value | 1.6 (its topic) |
| 1.3 printf(3) SYNOPSIS / puts(3) sentences | Manual reading | 1.6 and its optional reading map; the 1.3 walkthrough keeps one sentence linking puts(3), which the extension uses |
| 1.4 warning, linking and manual-section sentences | Linking and declarations | Chapter 9 (separate compilation), 1.6 |
| 1.5 message edit and Export step | Editing (repeat of 1.1); Export | 1.1; Export is an optional step in 1.4 (chapter outcome kept) |
| 1.5 Browser Linux / STANDARDS pitfall | Environment scope | Execution and setup guide; 1.6 |
| 1.6 failure dropdown | Failure rule | One sentence in section 2 |
| 1.6 section 5, ERRORS / errno / EBADF / EOVERFLOW (3 dropdowns, POSIX demo link) | Return value before errno | `larger-programs/5`, `files-bytes/1` (EBADF, saving errno); ERRORS still readable in the included manual; native demo unchanged in the chapter's Linux guide |
| 1.6 section 6, ATTRIBUTES / MT-Safe (2 dropdowns) | Thread-safety marking | `threads/3`, `concurrent-storage/1,3`; manual note and `#/reference/manual-attributes` unchanged |
| 1.6 section 7 numbering | — | Same content as an optional disclosure, "Optional: what the other manual sections are for" |
| 2.1 range key point and two forward links | Minimum int range | 2.5 (ranges); Part 7 portable widths |
| 2.1 0.1 → 0.5 change step | Floating-point approximation | Extend the example (optional); walkthrough unchanged |
| 2.2 source-step model | Stored values per statement | Static table of the same four states |
| 2.3 evaluation-order pitfall and Part 7 link | Undefined behaviour | Part 7 `c-guarantees` |
| 2.4 float-to-int conversion pitfall | Range checks before conversion | Part 7 numeric boundaries |
| 2.4 Restore starter between steps | none | Two consecutive edits |
| 2.5 embedded `width` machine model (8-option dropdown, 16 checks) | Sign versus zero extension | `#/architecture/width`, linked from the lesson |
| 2.5 4-bit table row 0 − 2 = 14 | Answered the change step in advance | Learner works it out in step 3 |
| Check questions in 1.2, 2.2, 2.3, 2.4, 2.5 that repeated the example | — | Transfer questions with new values |

### Measured after (Chromium, same method as above)

| Lesson | Desktop before → after | Phone before → after | Words before → after |
|---|---|---|---|
| 1.1 | 3.6 → 3.3 | 5.0 → 4.6 | 370 → 333 |
| 1.2 | 4.3 → 3.5 | 5.9 → 4.9 | 490 → 371 |
| 1.3 | 3.5 → 3.4 | 5.0 → 4.8 | 405 → 338 |
| 1.4 | 3.5 → 3.4 | 5.1 → 5.0 | 426 → 366 |
| 1.5 | 3.8 → 3.6 | 5.7 → 5.3 | 457 → 381 |
| 1.6 | 6.3 → 4.5 | 10.7 → 6.9 | 1094 → 595 |
| 2.1 | 4.3 → 4.0 | 6.4 → 5.6 | 498 → 367 |
| 2.2 | 4.3 → 3.7 | 6.1 → 5.7 | 457 → 378 |
| 2.3 | 3.4 → 3.3 | 4.9 → 4.8 | 392 → 359 |
| 2.4 | 3.7 → 3.7 | 5.3 → 5.1 | 407 → 357 |
| 2.5 | 7.0 → 4.3 | 11.5 → 6.3 | 969 → 457 |

Dropdowns in lesson content: 7 → 0 (the included manual's own section
selector appears only after **Open printf(3)**). Step-through models in
Chapters 1–2: 3 → 0. These are interface measurements, not evidence of
learning effectiveness.

### Ledgers and tests

- `chapter-01.json` and `chapter-02.json` record every changed sentence as
  rewrite, add or remove against the existing baseline. New and changed
  items use the `learnerTax` rationale.
- `shared-manual-navigation.json` was regenerated with
  `tests/manual-navigation-audit.cjs --write`, which reproduces the previous
  ledger exactly at `e9bc6d0`. The course-notes pages quote the changed
  pitfalls.
- `architecture-pilot.json` records the optional link on lesson 2.5 in place
  of its embedded model, and the removal of the 1.1 build aside (554 rows
  removed, 2 link rows added; 38,039 → 37,487). The new `architecture-learner-tax-delta.json` records
  exactly those rows; `tests/architecture-navigation-delta.cjs` reverses it
  before the existing chain, and the existing hash confirms the prior
  inventory is restored exactly.
- Regenerated with their own tools, each checked to be a no-op at
  `e9bc6d0` first: `coverage.md` (`tools/report_course_audit.cjs --write`),
  `native-runtime.json` (`tests/native-runtime-audit.cjs --write`), the
  Chapter 1–2 native READMEs (`tools/sync_readings.cjs`) and the Browser
  Linux bundle (`tools/build_browser_linux.py`).
- Tests that exercised removed elements now assert their absence and keep
  the remaining behaviour: the 1.2 trace, the 1.6 ERRORS/ATTRIBUTES quizzes
  and the failure dropdown. The source-step mutation check moved from
  Chapter 1 to Chapter 3.

### Not changed

- Lesson 1.5 is kept (Proposal A, merging it into 1.1, would change the
  course structure).
- The README's diagram counts already differed from the data before this
  change and were left as they are.
- The machine models anchored in Chapters 3 and later are still embedded.
  Whether to link them instead is a separate review.
