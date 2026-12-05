window.PART_ELEVEN = {
  "perf-method": {
    "intro": "Learn to separate equivalent logical work, synthetic sample models and actual timing. Establish correctness and bounds before comparing any performance.",
    "outcomes": [
      "Specify fixed input and independent result.",
      "Summarize repeated correct trials and variation.",
      "Reject invalid sizes and clock readings before publishing results."
    ],
    "practicePlan": {
      "goal": "Design a reproducible scan comparison.",
      "tasks": [
        "Run the original row and column traversal; change the last value and calculate the result independently.",
        "Change one illustrative sample and explain why wrong work cannot win.",
        "Predict zero and reversed-clock cases; describe which timing evidence is real."
      ],
      "checks": [
        "Both traversals have complete logical counts and independent checksums.",
        "A failed result or impossible clock does not publish a sample.",
        "Explain why zero elapsed does not imply instant work."
      ],
      "example": "perf-method-3"
    },
    "topics": {
      "1": {
        "intro": "Start with a hypothesis and a correctness contract. Two traversals of the same initialized matrix must visit the same elements and compute the same result.",
        "explanation": "Here the elements are the integers 1 through 12 in one flat row-major array. The row traversal varies the column inside each row; the column traversal varies the row inside each column. The index is r * COLS + c. Both loops count logical visits and sum the values in an unsigned type. This small fixed matrix fits that type. These counts are not clock readings, CPU instructions or cache misses. A performance comparison would keep input and outputs fixed, then vary only traversal order.",
        "code": "#include <stdio.h>\n#include <stddef.h>\nenum { ROWS = 3, COLS = 4 };\nint main(void) {\n    const unsigned a[ROWS * COLS] = {1,2,3,4,5,6,7,8,9,10,11,12};\n    unsigned long row = 0, col = 0;\n    size_t row_visits = 0, col_visits = 0;\n    for (size_t r = 0; r < ROWS; ++r)\n        for (size_t c = 0; c < COLS; ++c) {\n            row += a[r * COLS + c];\n            ++row_visits;\n        }\n    for (size_t c = 0; c < COLS; ++c)\n        for (size_t r = 0; r < ROWS; ++r) {\n            col += a[r * COLS + c];\n            ++col_visits;\n        }\n    printf(\"row=%lu visits=%zu\\n\", row, row_visits);\n    printf(\"column=%lu visits=%zu\\n\", col, col_visits);\n    return 0;\n}\n",
        "expected": "row=78 visits=12\ncolumn=78 visits=12",
        "walkthrough": "Summing the literal values gives 78. Each traversal visits 12 positions. The traversal order changes addresses visited consecutively, not the result. The independent expected value is 78, rather than merely checking that the two implementations agree.",
        "pitfall": "An equal sum and count are necessary here but not sufficient for arbitrary data: two wrong permutations could share them. Validate exact coordinates separately in the locality chapter. Do not infer measured speed from this output.",
        "prediction": "Predict both sums and visit counts. Which traversal touches adjacent unsigned objects consecutively?",
        "question": "What can these outputs establish?",
        "choices": [
          "A logical result and visit count for the fixture",
          "Measured cache misses",
          "A guaranteed native speedup"
        ],
        "answer": 0,
        "why": "The program does not read a clock or a hardware event counter.",
        "tryit": "Change the last 12 to 20. Predict both sums 86 and both visit counts 12 before running. Then restore.",
        "input": "",
        "exampleTable": {
          "caption": "Fixed input: logical rows, not a physical cache layout",
          "headings": [
            "Row",
            "Column 0",
            "Column 1",
            "Column 2",
            "Column 3"
          ],
          "rows": [
            [
              "0",
              "1",
              "2",
              "3",
              "4"
            ],
            [
              "1",
              "5",
              "6",
              "7",
              "8"
            ],
            [
              "2",
              "9",
              "10",
              "11",
              "12"
            ]
          ]
        }
      },
      "2": {
        "intro": "Check every trial before comparing durations. Repeated trials expose variation instead of turning a single observation into a claim.",
        "explanation": "These are fixed illustrative records, not measured data. The verifier checks a required trial count, each checksum, and each visit count. Only after correctness succeeds does it summarize elapsed units. Sort the small three-element copied set and report the median and range. In an actual experiment, collect independent warm-ups separately, rotate run order, record input and configuration, and retain all samples. A faster wrong result must be rejected, not ranked.",
        "code": "#include <stdio.h>\n#include <stddef.h>\n#include <stdbool.h>\ntypedef struct { unsigned sum, visits, ticks; } Trial;\nstatic bool summarize(const Trial *t, size_t n,\n                      unsigned *middle, unsigned *span) {\n    if (n != 3) return false;\n    unsigned samples[3];\n    for (size_t i = 0; i < n; ++i) {\n        if (t[i].sum != 15 || t[i].visits != 5) return false;\n        samples[i] = t[i].ticks;\n    }\n    for (size_t i = 1; i < n; ++i)\n        for (size_t j = i; j > 0 && samples[j] < samples[j-1]; --j) {\n            unsigned x = samples[j]; samples[j] = samples[j-1]; samples[j-1] = x;\n        }\n    *middle = samples[1];\n    *span = samples[2] - samples[0];\n    return true;\n}\nint main(void) {\n    Trial t[] = {{15,5,8},{15,5,2},{15,5,5}};\n    unsigned middle = 99, span = 99;\n    bool ok = summarize(t, 3, &middle, &span);\n    printf(\"illustrative valid=%d median=%u range=%u\\n\", ok, middle, span);\n    t[1].sum = 14; t[1].ticks = 1;\n    ok = summarize(t, 3, &middle, &span);\n    printf(\"wrong result accepted=%d retained=%u,%u\\n\", ok, middle, span);\n    ok = summarize(t, 2, &middle, &span);\n    printf(\"wrong trial count accepted=%d\\n\", ok);\n    return 0;\n}\n",
        "expected": "illustrative valid=1 median=5 range=6\nwrong result accepted=0 retained=5,6\nwrong trial count accepted=0",
        "walkthrough": "The sorted illustrative samples are 2,5,8. The median is 5 and range 6. The second invocation rejects a wrong checksum despite the smaller tick value; the output arguments remain unchanged. The third rejects two records.",
        "pitfall": "Do not report these invented ticks as measurements. Never omit a slow correct trial simply to improve a result.",
        "prediction": "Predict the median and range, then predict what happens to the output arguments on rejection.",
        "question": "What should happen when a faster trial produces an incorrect checksum?",
        "choices": [
          "Include it as the best trial",
          "Reject the comparison",
          "Replace the checksum with the expected value"
        ],
        "answer": 1,
        "why": "Only equivalent correct work is eligible for measurement comparison.",
        "tryit": "Change the first sample's 8 to 11. Predict median 5, range 9; the rejected results preserve those values.",
        "input": ""
      },
      "3": {
        "intro": "Validate the problem size and the clock contract before any measurement. A zero interval is a resolution limitation, not proof of instant work.",
        "explanation": "Use division before multiplication to detect an unrepresentable extent. A zero dimension means zero logical elements. The elapsed helper accepts two synthetic unsigned timestamps and a success indicator, rejects failed or decreasing reads, and only then subtracts. A live host adapter uses a monotonic clock and checks each return; this example deliberately does not access a hardware timer. Before allocating actual buffers, also check element-count times sizeof(element).",
        "code": "#include <stdint.h>\n#include <stddef.h>\n#include <stdio.h>\n#include <stdbool.h>\nstatic bool extent(size_t rows, size_t cols, size_t *out) {\n    if (cols != 0 && rows > SIZE_MAX / cols) return false;\n    *out = rows * cols;\n    return true;\n}\nstatic bool elapsed(bool clock_ok, unsigned start, unsigned end,\n                    unsigned *out) {\n    if (!clock_ok || end < start) return false;\n    *out = end - start;\n    return true;\n}\nint main(void) {\n    size_t n = 99;\n    bool ok = extent(3, 4, &n);\n    printf(\"extent=%d size=%zu\\n\", ok, n);\n    ok = extent(SIZE_MAX, 2, &n);\n    printf(\"overflow=%d retained=%zu\\n\", ok, n);\n    ok = extent(0, 4, &n);\n    printf(\"empty=%d size=%zu\\n\", ok, n);\n    unsigned dt = 99;\n    ok = elapsed(true, 10, 15, &dt);\n    printf(\"elapsed=%d ticks=%u\\n\", ok, dt);\n    ok = elapsed(true, 15, 10, &dt);\n    printf(\"reversed=%d retained=%u\\n\", ok, dt);\n    ok = elapsed(false, 10, 20, &dt);\n    printf(\"failed=%d retained=%u\\n\", ok, dt);\n    ok = elapsed(true, 10, 10, &dt);\n    printf(\"zero=%d ticks=%u\\n\", ok, dt);\n    return 0;\n}\n",
        "expected": "extent=1 size=12\noverflow=0 retained=12\nempty=1 size=0\nelapsed=1 ticks=5\nreversed=0 retained=5\nfailed=0 retained=5\nzero=1 ticks=0",
        "walkthrough": "The overflow case is rejected before multiplication. Decreasing and failed readings do not publish an interval; equal timestamps are allowed. A duration of zero cannot serve as a denominator for a rate.",
        "pitfall": "Never do the overflow-prone multiplication first. Wall-clock time can change; clock choice and resolution must be documented. The synthetic timestamps are not real timing evidence.",
        "prediction": "Predict the overflow and reversed cases, then explain the zero interval.",
        "question": "What can a zero measured interval establish?",
        "choices": [
          "An infinitely fast implementation",
          "The work took exactly no time",
          "No positive duration was resolved by this observation"
        ],
        "answer": 2,
        "why": "A clock may be too coarse to resolve a small interval; a rate requiring a positive duration is unavailable.",
        "tryit": "Change the positive end from 15 to 18. Confirm 8 ticks and 8 retained on both rejected readings.",
        "input": "",
        "extension": "On a native POSIX host, the separate performance harness uses CLOCK_MONOTONIC only after verifying a real supported adapter. Run python3 tools/check_performance.py --compiler gcc --measure. Report the clock and samples; Browser Linux and the inline runner are not physical-native timing evidence."
      }
    }
  },
  "perf-compiler": {
    "intro": "Connect the compiler optimization options to the actual observable results and compiler-produced evidence. Keep setup and reporting out of an optional native timed interval.",
    "outcomes": [
      "Compare equivalent defined C loops.",
      "Inspect actual O0/O2/O3 compiler listings and run each.",
      "Use a separate kernel and verify results rather than claiming every operation executed."
    ],
    "practicePlan": {
      "goal": "Compare actual compiler choices without changing the result contract.",
      "tasks": [
        "Run the ordinary and pairwise reductions and edited input.",
        "Compute the independent closed-form checksum for the large initialized input, then edit the seed.",
        "Run python3 tools/check_performance.py --compiler gcc on a native compiler; repeat with clang where available. Record actual compiler, target, flags, diagnostic and output. Use --measure only on a supported native POSIX host.",
        "Run the separate optional LTO comparison in tools/check_performance_depth.py; inspect actual linked symbols and main, or record an unsupported toolchain."
      ],
      "checks": [
        "Check full values, all expected counts and empty/singleton behavior.",
        "No speed assertion is inferred from the listing.",
        "No timing comparison includes setup or wrong work."
      ],
      "example": "perf-compiler-2"
    },
    "topics": {
      "1": {
        "intro": "The C abstract machine specifies the result, not the instructions used to obtain it. Compare an ordinary reduction and a pairwise-unrolled form.",
        "explanation": "Both loops consume all five elements, using a wide unsigned accumulator and a bound test on remaining elements. The second uses two independent accumulators and a scalar tail. Inspect actual compiler listings at O0, O2 and O3 on a named target; the emitted instructions depend on compiler, flags and target. Inlining, unrolling or vectorization are possible transformations, not guarantees. Inspect and execute the same source with each flags set.",
        "code": "#include <stdint.h>\n#include <stddef.h>\n#include <inttypes.h>\n#include <stdio.h>\nuint64_t ordinary(const uint32_t *a, size_t n) {\n    uint64_t sum = 0;\n    for (size_t i = 0; i < n; ++i) sum += a[i];\n    return sum;\n}\nuint64_t pairs(const uint32_t *a, size_t n) {\n    uint64_t x = 0, y = 0;\n    size_t i = 0;\n    while (n - i >= 2) { x += a[i]; y += a[i+1]; i += 2; }\n    if (i < n) x += a[i];\n    return x + y;\n}\nint main(void) {\n    const uint32_t a[] = {1,2,3,4,5};\n    printf(\"ordinary=%\" PRIu64 \" pairs=%\" PRIu64 \"\\n\", ordinary(a,5), pairs(a,5));\n    printf(\"empty=%\" PRIu64 \" singleton=%\" PRIu64 \"\\n\", pairs(a,0), pairs(a,1));\n    return 0;\n}\n",
        "expected": "ordinary=15 pairs=15\nempty=0 singleton=1",
        "walkthrough": "The pair loop consumes 1,2 then 3,4, leaving 5 for the tail. The two accumulators combine to 15. The one-element and empty cases run without reading extra elements.",
        "pitfall": "Changing grouping of floating-point or overflowing signed operations can change the C contract; this bounded unsigned sum avoids that problem. Even identical listings are not timing results.",
        "prediction": "Predict all four results; identify the tail in the five-element input.",
        "question": "Does the pairwise C loop guarantee vector instructions?",
        "choices": [
          "Yes on every compiler",
          "Only the actual compiled listing identifies emitted instructions",
          "Yes whenever the count is odd"
        ],
        "answer": 1,
        "why": "Instruction selection is an implementation decision and must be inspected rather than assumed.",
        "tryit": "Change the first element from 1 to 7. Predict sums 21 and singleton 7. Compare actual O0/O2/O3 using the separate native checker.",
        "input": ""
      },
      "2": {
        "intro": "Use a reproducible nontrivial input and an independent checksum before timing. Do not measure setup, printing or an optimized-away calculation.",
        "explanation": "Generate N values with value i modulo 97. For N = 33153, there are 341 full cycles of 0 through 96 and 76 remaining values. The independent arithmetic checksum is 341 × 4656 + 2850 = 1590546. The test harness should compile the kernel in a separate translation unit without LTO, verify each result outside the timed interval, and keep allocation and initialization outside that interval. Even then, inspect actual compiler behavior and avoid claiming that volatile serializes a processor.",
        "code": "#include <stdint.h>\n#include <inttypes.h>\n#include <stddef.h>\n#include <stdio.h>\nenum { N = 257 * 129 };\nint main(void) {\n    static uint32_t values[N];\n    const unsigned seed = 0;\n    for (size_t i = 0; i < N; ++i) values[i] = (uint32_t)((i + seed) % 97);\n    uint64_t sum = 0;\n    for (size_t i = 0; i < N; ++i) sum += values[i];\n    printf(\"seed=%u visits=%zu sum=%\" PRIu64 \"\\n\", seed, (size_t)N, sum);\n    return 0;\n}\n",
        "expected": "seed=0 visits=33153 sum=1590546",
        "walkthrough": "The full cycles sum to 341 times 96 × 97 / 2. The remaining 76 elements sum to 75 × 76 / 2. The output gives the result and intended logical visits, not elapsed time. The native checker uses an independently compiled caller and the closed-form oracle.",
        "pitfall": "Do not time a compiler invocation as if it were the kernel. LTO may change link-time optimization; compare it as a separate experiment, with the actual flags and lists recorded.",
        "prediction": "Compute the independent checksum; changing the seed by one changes each complete cycle by zero and the partial cycle by 76.",
        "question": "The checked original result is identical with and without LTO, but linked main now passes constants to printf instead of calling the kernel. What is established?",
        "choices": [
          "A guaranteed speedup on every CPU",
          "The observed linked implementation changed while preserving the checked result",
          "That both versions executed the same instructions"
        ],
        "answer": 1,
        "why": "The actual linked disassembly is evidence of changed code, not a latency observation.",
        "tryit": "Change seed to 1 and predict sum 1590622 with visits unchanged.",
        "input": "",
        "extension": "Use python3 tools/check_performance.py --compiler gcc for actual original, edited and independent reference fixtures at O0/O2/O3. To opt into native POSIX elapsed samples, add --measure. Compiler diagnostics and listings identify emitted code for a particular build, not dynamic CPU events. Separate linked-code exercise: run python3 tools/check_performance_depth.py --lto --evidence-dir /tmp/lto-evidence on a supported compiler/linker. Compare identical separate translation units at -O2 and -O2 -flto (both compile and link). Predict after=17 stored=17 sum=10; change the final 4 to 9 and predict sum=15. The linked main and symbols may reveal eliminated calls or constant results; neither proves speed. The omitted-fourth-element mutant returns 9 rather than 10 and must fail both builds. Unsupported LTO is a skip, not a result."
      }
    }
  },
  "perf-locality": {
    "intro": "Relate actual C access order to locality hypotheses, then check every coordinate and boundary before optional native measurement.",
    "outcomes": [
      "Trace row, column and tiled access order.",
      "Prove coverage for partial tiles and empty dimensions.",
      "Distinguish logical visits and native timings from modeled cache or hardware events."
    ],
    "practicePlan": {
      "goal": "Build an independently checked traversal experiment.",
      "tasks": [
        "Run the three literal access traces, predict the changed tile width and verify every coordinate.",
        "Test 1×1, larger and partial tiles, empty dimensions and invalid zero width.",
        "Compare repeated native measurements only for an actual supported host using the separate harness; document clock, compiler, target and samples.",
        "For an illustrative 16-element scan in 8 time units, calculate 64 requested bytes / 8 = 8 bytes per unit. Zero time makes the rate unavailable. Run the bounded native sweep and distinguish actual clock readings from this model."
      ],
      "checks": [
        "Every valid coordinate appears once and no out-of-range coordinate is used.",
        "Invalid dimensions or zero tile sizes reject before work.",
        "Label modeled locality and actual measured elapsed separately."
      ],
      "example": "perf-locality-2"
    },
    "topics": {
      "1": {
        "intro": "Traverse identical initialized elements in row-major, column-major and tiled order. The output shows logical access order, not physical cache transactions.",
        "explanation": "The flat array stores consecutive columns in a row next to each other. A column-first traversal jumps by COLS elements between rows. A 2×3 tile traverses an actual bounded block then advances to the next block; a remaining edge can be smaller than the tile. For this finite fixture the bounds are fixed. Compare actual order, full coordinate coverage, and sum before timing. Cache-line size and bandwidth are separate target-dependent questions.",
        "code": "#include <stddef.h>\n#include <stdio.h>\nenum { ROWS = 3, COLS = 4 };\nstatic void visit(const unsigned *a, size_t r, size_t c) {\n    printf(\" %u\", a[r * COLS + c]);\n}\nint main(void) {\n    const unsigned a[ROWS * COLS] = {1,2,3,4,5,6,7,8,9,10,11,12};\n    printf(\"row:\");\n    for (size_t r = 0; r < ROWS; ++r)\n        for (size_t c = 0; c < COLS; ++c) visit(a,r,c);\n    printf(\"\\ncolumn:\");\n    for (size_t c = 0; c < COLS; ++c)\n        for (size_t r = 0; r < ROWS; ++r) visit(a,r,c);\n    size_t tr = 2, tc = 3;\n    printf(\"\\ntile:\");\n    for (size_t rb = 0; rb < ROWS; rb += tr) {\n        size_t re = rb + (ROWS-rb < tr ? ROWS-rb : tr);\n        for (size_t cb = 0; cb < COLS; cb += tc) {\n            size_t ce = cb + (COLS-cb < tc ? COLS-cb : tc);\n            for (size_t r = rb; r < re; ++r)\n                for (size_t c = cb; c < ce; ++c) visit(a,r,c);\n        }\n    }\n    puts(\"\");\n    return 0;\n}\n",
        "expected": "row: 1 2 3 4 5 6 7 8 9 10 11 12\ncolumn: 1 5 9 2 6 10 3 7 11 4 8 12\ntile: 1 2 3 5 6 7 4 8 9 10 11 12",
        "walkthrough": "The first tile visits 1,2,3 and 5,6,7. The right edge contains just column 3; the bottom row also has a smaller height. Each of the three traces visits every element exactly once.",
        "pitfall": "Keep tile dimensions positive and bounded; generalized loops should use the remaining span to advance rather than an overflowing index addition. Do not claim a physical cache hit/miss count from this order.",
        "prediction": "Predict the first six tiled values and the four values in the right/bottom edges.",
        "question": "Which value comes after 7 in the 2×3 tiled order?",
        "choices": [
          "10",
          "4",
          "8"
        ],
        "answer": 1,
        "why": "The next tile in the same band has only column 3; its first value is 4.",
        "tryit": "Change tc from 3 to 2. Predict tile order 1,2,5,6,3,4,7,8,9,10,11,12; compare actual output.",
        "input": "",
        "exampleTable": {
          "caption": "Logical tile positions and partial edges; values stand for coordinates",
          "headings": [
            "Row band",
            "Column band",
            "Visited values"
          ],
          "rows": [
            [
              "0–1",
              "0–2",
              "1 2 3 5 6 7"
            ],
            [
              "0–1",
              "3 only",
              "4 8"
            ],
            [
              "2 only",
              "0–2",
              "9 10 11"
            ],
            [
              "2 only",
              "3 only",
              "12"
            ]
          ]
        },
        "sourceTrace": {
          "title": "Follow the original tiled traversal",
          "scope": "A logical source trace for the original 3×4 matrix and 2×3 tile. It is not a CPU cache trace. Edited tile sizes are explored by running the C program.",
          "stateLabels": [
            "Tile rows",
            "Tile columns",
            "Tiled values printed"
          ],
          "steps": [
            {
              "line": 18,
              "what": "Set the first row band.",
              "why": "Rows 0 and 1 fit; the remaining row is a later partial band.",
              "values": [
                "0–1",
                "not yet selected",
                "none"
              ],
              "output": "tile:"
            },
            {
              "line": 22,
              "what": "Visit the first 2×3 tile.",
              "why": "Both rows have three columns in this tile.",
              "values": [
                "0–1",
                "0–2",
                "1 2 3 5 6 7"
              ],
              "output": "tile: 1 2 3 5 6 7"
            },
            {
              "line": 20,
              "what": "Bound the right edge to column 3.",
              "why": "Only one column remains in this band.",
              "values": [
                "0–1",
                "3",
                "1 2 3 5 6 7"
              ],
              "output": "tile: 1 2 3 5 6 7"
            },
            {
              "line": 22,
              "what": "Visit the two values of the right edge.",
              "why": "The row band still has two rows.",
              "values": [
                "0–1",
                "3",
                "1 2 3 5 6 7 4 8"
              ],
              "output": "tile: 1 2 3 5 6 7 4 8"
            },
            {
              "line": 18,
              "what": "Advance to the bottom row band.",
              "why": "Only row 2 remains, not two rows.",
              "values": [
                "2",
                "not yet selected",
                "1 2 3 5 6 7 4 8"
              ],
              "output": "tile: 1 2 3 5 6 7 4 8"
            },
            {
              "line": 22,
              "what": "Visit columns 0–2 in row 2.",
              "why": "This partial-height tile still has three columns.",
              "values": [
                "2",
                "0–2",
                "1 2 3 5 6 7 4 8 9 10 11"
              ],
              "output": "tile: 1 2 3 5 6 7 4 8 9 10 11"
            },
            {
              "line": 22,
              "what": "Visit the final corner.",
              "why": "Exactly one initialized coordinate remains.",
              "values": [
                "2",
                "3",
                "1 2 3 5 6 7 4 8 9 10 11 12"
              ],
              "output": "tile: 1 2 3 5 6 7 4 8 9 10 11 12"
            },
            {
              "line": 25,
              "what": "Finish the tiled output line.",
              "why": "All twelve coordinates have been visited.",
              "values": [
                "done",
                "done",
                "1 2 3 5 6 7 4 8 9 10 11 12"
              ],
              "output": "tile: 1 2 3 5 6 7 4 8 9 10 11 12"
            }
          ]
        }
      },
      "2": {
        "intro": "Check the full coordinate coverage of every tile size before interpreting performance. A sum alone can hide a missed or repeated position.",
        "explanation": "Use a fixed array of twelve flags for this finite 3×4 fixture. Accept only positive tile sizes and bound each step by the remaining span. Each in-bounds coordinate must be new: mark its flag and increment the visit count during traversal. Uniqueness and the correct cardinality establish coverage. Empty dimensions are valid and produce zero visits. A larger-than-matrix tile visits the whole input once. This checker reports logical invariants, not cache behavior.",
        "code": "#include <stddef.h>\n#include <stdio.h>\n#include <stdbool.h>\nenum { ROWS = 3, COLS = 4 };\nstatic bool check(size_t rows, size_t cols, size_t tr, size_t tc, size_t *visits) {\n    if (rows > ROWS || cols > COLS || tr == 0 || tc == 0) return false;\n    bool seen[ROWS * COLS] = {false};\n    size_t count = 0;\n    for (size_t rb = 0; rb < rows;) {\n        size_t re = rb + (tr < rows-rb ? tr : rows-rb);\n        for (size_t cb = 0; cb < cols;) {\n            size_t ce = cb + (tc < cols-cb ? tc : cols-cb);\n            for (size_t r = rb; r < re; ++r)\n                for (size_t c = cb; c < ce; ++c) {\n                    size_t k = r * COLS + c;\n                    if (seen[k]) return false;\n                    seen[k] = true;\n                    ++count;\n                }\n            cb = ce;\n        }\n        rb = re;\n    }\n    if (count != rows * cols) return false;\n    *visits = count;\n    return true;\n}\nint main(void) {\n    size_t n = 99;\n    bool ok = check(3,4,2,3,&n);\n    printf(\"odd edges=%d visits=%zu\\n\", ok,n);\n    ok = check(3,4,1,1,&n);\n    printf(\"one=%d visits=%zu\\n\", ok,n);\n    ok = check(3,4,8,8,&n);\n    printf(\"large=%d visits=%zu\\n\", ok,n);\n    ok = check(0,4,2,3,&n);\n    printf(\"empty=%d visits=%zu\\n\", ok,n);\n    ok = check(3,4,0,3,&n);\n    printf(\"invalid=%d retained=%zu\\n\", ok,n);\n    return 0;\n}\n",
        "expected": "odd edges=1 visits=12\none=1 visits=12\nlarge=1 visits=12\nempty=1 visits=0\ninvalid=0 retained=0",
        "walkthrough": "Each nonempty valid traversal marks twelve distinct coordinates. The empty case marks none. Zero tile size rejects before starting; the caller's previous result stays zero.",
        "pitfall": "Checking only a final sum can miss a duplicate and an omission. Checking the coordinates is essential in a traversal experiment. Never deliberately access beyond the declared allocation to test an error.",
        "prediction": "Predict visits for tile 1×1, tile 8×8, empty dimensions and zero-height tile.",
        "question": "A 16-element uint32_t scan has 64 useful requested bytes. If elapsed is zero, what useful rate can you report?",
        "choices": [
          "64 bytes per second",
          "Unavailable: no positive denominator",
          "Infinite physical memory bandwidth"
        ],
        "answer": 1,
        "why": "Only positive elapsed duration defines a rate; logical payload is not physical bandwidth.",
        "tryit": "Change only the first check(3,4,2,3,&n) to check(3,3,2,3,&n). Predict 9 distinct visits.",
        "input": "",
        "extension": "On a supported native POSIX host run the separate --measure harness with explicit dimensions and repetitions. Keep the input fixed, rotate traversal order, report median/range and exact checksums; interpret native timings only for that recorded configuration. The separate untimed trace observes the same kernel’s logical index order, not physical load order. Sweep the same existing scan kernel: python3 tools/check_performance_depth.py --sweep. On a native POSIX host add --measure --max-mib 64 to request up to 64 MiB (default 4 MiB). Each size has fixed initialized values across orders. Compare one repeated bank with two disjoint alternating banks where both fit the cap, at the same per-scan extent. Six rotations balance order and bank; bank-specific checksums identify a wrong bank. Useful requested bytes = count times four; divide only by positive elapsed seconds. This is not physical traffic or proved cache residency. In a 16-element example with modeled look-ahead distance four, only source indices 0–11 have a valid future element. Check the remaining extent before forming the pointer; a prefetch hint need not warm the cache. This model computes future indices only. Neither the inline example nor the sweep issues an explicit prefetch instruction. For an optional native comparison, download and extract the course source bundle online from Browser Linux (no guest boot needed). In an external native POSIX terminal at the extracted course root, run python3 tools/check_prefetch.py --compiler gcc --elements 5 --distance 4 --seed 7 --repetitions 2. Predict: source index 0 alone has a valid future index (4); both variants should visit 5 elements and sum to 45. Change the count, distance or seed. See native/performance-checks/README.md for a fresh --evidence-dir and inspect with.linked.txt against without.linked.txt on a qualified target. The guest can exercise correctness only; optional --measure is a host elapsed comparison, not proof of cache warming or physical throughput. At checkpoint 11, the same learner-owned TinyDB operator benchmark in tools/bench_tinydb_operators.py compares fresh versus reused owned columns across a bounded corpus (see the typed joins project guide OPERATORS.md). It does not increase table capacity."
      }
    }
  },
  "perf-counters": {
    "intro": "Distinguish event ratios and sampling attribution from logical work and time. Use only actual supported counters on a native host.",
    "outcomes": [
      "Specify counter denominators and unavailable states.",
      "Summarize illustrative sampled stacks and distinguish inclusive versus leaf attribution.",
      "Record capability/error evidence without fabricated samples."
    ],
    "practicePlan": {
      "goal": "Explain one count ratio and one sampled profile without confusing either with measured latency.",
      "tasks": [
        "Run both portable fixtures, predict changed input and invalid results.",
        "On supported native Linux optionally run the counter capability probe; record tool/event/permission status.",
        "Predict the seven-stack parent widths and the edited eight-stack fixture; run the synthetic stack aggregation and optionally collect native raw stacks with --profile."
      ],
      "checks": [
        "Check exact rational and sample counts, rejection retention and actual support status.",
        "Never infer physical timing from the browser or illustrative records."
      ],
      "example": "perf-counters-2"
    },
    "topics": {
      "1": {
        "intro": "An event total is not a rate. Before interpreting counters, name the numerator, denominator and observed interval.",
        "explanation": "Instructions per cycle (IPC) divides retired instruction events by cycle events from the same observation. Events per interval divide an event count by a stated duration. The following C fixture uses illustrative counts, not a physical counter or a clock. A zero denominator makes the ratio unavailable. Keep the previous output on rejection so zero is not mistaken for a measured ratio. First verify the <a href=\"#/chapter/perf-compiler/1\">equivalent C reduction</a>; counters are meaningful only for a correct, identified workload.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\nstatic bool ratio(unsigned count, unsigned denominator, double *out) {\n    if (!denominator) return false;\n    *out = (double)count / denominator;\n    return true;\n}\nint main(void) {\n    double value = 99;\n    bool ok = ratio(120,60,&value);\n    printf(\"illustrative IPC=%d value=%.2f\\n\",ok,value);\n    ok = ratio(45,3,&value);\n    printf(\"events per unit=%d value=%.2f\\n\",ok,value);\n    ok = ratio(120,0,&value);\n    printf(\"zero denominator=%d retained=%.2f\\n\",ok,value);\n    return 0;\n}\n",
        "expected": "illustrative IPC=1 value=2.00\nevents per unit=1 value=15.00\nzero denominator=0 retained=15.00",
        "walkthrough": "120 / 60 is 2; 45 / 3 is 15 events per stated unit. Zero cycles cannot yield a meaningful IPC and the earlier 15 remains unchanged.",
        "pitfall": "IPC alone does not determine elapsed time, completed useful work or latency. Counters may be unavailable, multiplexed across events, or scoped to a different process; never substitute invented values.",
        "prediction": "Predict each ratio and the retained value on rejection.",
        "question": "If the underlying event counter is unavailable, which result is defensible?",
        "choices": [
          "Report IPC zero",
          "Report unavailable and retain the verified logical result",
          "Use the modeled cycle count as a physical event"
        ],
        "answer": 1,
        "why": "A missing or unsupported counter is not an observation of zero.",
        "tryit": "Change the first 120 to 150. Predict IPC 2.50, unchanged rate and retained value; run and restore.",
        "input": "",
        "exampleTable": {
          "caption": "Synthetic count and denominator, not hardware events",
          "headings": [
            "Quantity",
            "Numerator",
            "Denominator",
            "Result"
          ],
          "rows": [
            [
              "IPC",
              "120 instructions",
              "60 cycles",
              "2"
            ],
            [
              "Event rate",
              "45 events",
              "3 time units",
              "15"
            ],
            [
              "IPC invalid",
              "120 instructions",
              "0 cycles",
              "Unavailable"
            ]
          ]
        },
        "extension": "On an actual native Linux host, run python3 tools/check_performance_d2.py --compiler gcc --counters for the optional perf capability probe. Record the tool version, events and actual permissions/errors. Do not change system permissions or use Browser Linux emulator events as physical measurements."
      },
      "2": {
        "intro": "Sampling a call stack attributes observations, not an exact count of calls or time in each function.",
        "explanation": "Imagine six synthetic stack samples taken while a query is active. In this fixed fixture each stack has the query root and one leaf: scan, parse or plan. A leaf count attributes the sample to its last frame; an inclusive count also credits the root. Several samples can cover one call, and a short call may not appear. The code summarizes only these explicit synthetic stacks.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\n#include <stddef.h>\nenum { SCAN, PARSE, PLAN, LEAVES };\ntypedef struct { unsigned leaf[LEAVES], inclusive; } Counts;\nstatic bool summarize(const unsigned *samples, size_t n, Counts *out) {\n    Counts c = {{0,0,0},0};\n    if (n > 100) return false;\n    for (size_t i=0;i<n;++i) {\n        if (samples[i]>=LEAVES) return false;\n        ++c.leaf[samples[i]];\n        ++c.inclusive;\n    }\n    *out=c;\n    return true;\n}\nint main(void) {\n    const unsigned samples[]={SCAN,PARSE,SCAN,PLAN,SCAN,PARSE};\n    Counts c;\n    if (!summarize(samples,6,&c)) return 1;\n    printf(\"synthetic leaves scan=%u parse=%u plan=%u\\n\",\n           c.leaf[SCAN],c.leaf[PARSE],c.leaf[PLAN]);\n    printf(\"root inclusive=%u\\n\",c.inclusive);\n    const unsigned bad[]={SCAN,LEAVES};\n    bool ok=summarize(bad,2,&c);\n    printf(\"invalid=%d retained=%u\\n\",ok,c.inclusive);\n    return 0;\n}\n",
        "expected": "synthetic leaves scan=3 parse=2 plan=1\nroot inclusive=6\ninvalid=0 retained=6",
        "walkthrough": "The six samples contain three scan leaves, two parse leaves and one plan leaf. All six include the query root. The invalid leaf cannot index the counts and rejects without publishing a partial count.",
        "pitfall": "Sampling can perturb execution; sampling frequency, attribution, stack availability and lost samples matter. A synthetic stack table is not a profiler capture, flame chart or exact elapsed distribution.",
        "prediction": "Predict leaf and inclusive counts, including the invalid record result.",
        "question": "The synthetic root > plan > scan has two samples and root > execute > scan has three. What widths identify their separate paths?",
        "choices": [
          "One merged scan width 5/7",
          "Separate widths 2/7 and 3/7",
          "Exact call counts of two and three"
        ],
        "answer": 1,
        "why": "Attribution keeps the complete parent path; stack sample counts are not exact calls.",
        "tryit": "Change only PLAN in the samples initializer to SCAN. Predict scan=4, parse=2, plan=0 and inclusive=6, then run.",
        "input": "",
        "exampleTable": {
          "caption": "Separate seven-stack synthetic fixture: textual flame widths, not a measured profile",
          "headings": [
            "Full parent path",
            "Inclusive",
            "Self",
            "Width"
          ],
          "rows": [
            [
              "root",
              "7",
              "1",
              "7/7"
            ],
            [
              "root > plan",
              "2",
              "0",
              "2/7"
            ],
            [
              "root > plan > scan",
              "2",
              "2",
              "2/7"
            ],
            [
              "root > execute",
              "4",
              "0",
              "4/7"
            ],
            [
              "root > execute > scan",
              "3",
              "3",
              "3/7"
            ],
            [
              "root > execute > emit",
              "1",
              "1",
              "1/7"
            ]
          ]
        },
        "extension": "Run python3 tools/check_performance_depth.py to aggregate a seven-stack fixture by full parent path. Root includes 7 samples, plan includes 2, execute includes 4; the two scan nodes must remain distinct. Width is inclusive count / total samples; horizontal order is not chronology, height is depth, self count is the samples ending there. Add one root > execute > emit sample: predict root=8, execute=5, emit=2, scan widths 2/8 and 3/8. Optional --profile uses actual Linux perf when available; record the event, frequency, collection errors, unknown/lost frames and any capability skip. Raw stack records are not timing or exact call counts. Add --evidence-dir /tmp/stack-evidence to write the separate synthetic SVG; full paths and counts remain available as text. Recognized complete actual records, if any, get a distinct observed-sample SVG."
      }
    }
  },
  "perf-scaling": {
    "intro": "Separate ideal scaling from actual equal-work threaded execution; verify worker ownership, partial failure and placement limits.",
    "outcomes": [
      "Calculate Amdahl speedup as an exact fraction.",
      "Partition work without gaps or duplicates; handle more workers than items.",
      "Use actual POSIX join and shared/local accumulation evidence, distinguish placement models from measured topology."
    ],
    "practicePlan": {
      "goal": "Validate equal fixed-work parallel candidates before timing or interpreting placement.",
      "tasks": [
        "Run the fixed rational and partition C fixtures; edit workers and predict novel ranges.",
        "On a POSIX host use the actual threaded checker; inspect each worker result and controlled partial-start cleanup."
      ],
      "checks": [
        "Verify exact independent ranges and totals including empty/partial cases.",
        "No physical throughput, cache-line or NUMA claims without supported evidence."
      ],
      "example": "perf-scaling-2"
    },
    "topics": {
      "1": {
        "intro": "Even ideal parallel work leaves a serial fraction that does not speed up.",
        "explanation": "Amdahl's bound assumes fixed total work, a serial fraction s, and perfect parallel scaling of the remaining work over p workers, without overhead. The modeled speedup is 1/(s+(1-s)/p). For s=1/4, the exact fraction is 4p/(p+3). The C example prints rational values for bounded worker counts instead of measured seconds.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\nstatic bool speed(unsigned p, unsigned *num, unsigned *den) {\n    if (p==0 || p>16) return false;\n    *num=4*p;\n    *den=p+3;\n    return true;\n}\nint main(void) {\n    const unsigned workers[]={1,2,4,8};\n    unsigned num=0,den=0;\n    for (unsigned i=0;i<4;++i) {\n        if (!speed(workers[i],&num,&den)) return 1;\n        printf(\"modeled p=%u speedup=%u/%u\\n\",workers[i],num,den);\n    }\n    bool ok=speed(0,&num,&den);\n    printf(\"invalid=%d retained=%u/%u\\n\",ok,num,den);\n    return 0;\n}\n",
        "expected": "modeled p=1 speedup=4/4\nmodeled p=2 speedup=8/5\nmodeled p=4 speedup=16/7\nmodeled p=8 speedup=32/11\ninvalid=0 retained=32/11",
        "walkthrough": "One worker yields speedup one; two yields 1.6; four about 2.29; eight about 2.91. Even as p increases without limit, the ideal model is bounded by 4. Rejection leaves both parts of the last fraction unchanged.",
        "pitfall": "Concurrency is not guaranteed physical parallelism. Real workers may share execution resources, contend for locks or memory bandwidth, and have setup costs. Do not treat modeled ratios as measured speedup or infer topology.",
        "prediction": "Compute the numerator and denominator for p=2 and p=8 before running.",
        "question": "Why does doubling workers not double the modeled speedup?",
        "choices": [
          "The fixed serial fraction remains",
          "The C compiler always disables threading",
          "The fixed input shrinks"
        ],
        "answer": 0,
        "why": "The serial term remains even in the idealized model.",
        "tryit": "Change the last worker count 8 to 16. Predict 64/19 and the retained fraction for invalid p=0.",
        "input": "",
        "exampleTable": {
          "caption": "Fixed-work ideal model, not elapsed measurements",
          "headings": [
            "Workers",
            "Exact speedup",
            "Approximate"
          ],
          "rows": [
            [
              "1",
              "4/4",
              "1.00"
            ],
            [
              "2",
              "8/5",
              "1.60"
            ],
            [
              "4",
              "16/7",
              "2.29"
            ],
            [
              "8",
              "32/11",
              "2.91"
            ],
            [
              "16",
              "64/19",
              "3.37"
            ]
          ]
        }
      },
      "2": {
        "intro": "Equal work requires complete worker partitions and independent results before comparing shared locks and local accumulation.",
        "explanation": "Split n elements into p half-open ranges [start,end). Each gets n/p elements plus one for the first n%p workers. The portable C fixture executes these logical ranges sequentially, not concurrently. In a real POSIX version each worker owns its result; read it only after a successful join. A shared-lock version protects the shared accumulation. Compare equal inputs and verify each result, not just an aggregate. Review <a href=\"#/chapter/coordination/1\">the mutex predicate and ownership</a> and the <a href=\"#/architecture/multicore\">multicore placement models</a> before interpreting contention or first-touch hypotheses.",
        "code": "#include <stdio.h>\n#include <stddef.h>\n#include <stdbool.h>\nstatic bool run(size_t n,size_t p) {\n    if(n>23 || p==0 || p>8)return false;\n    size_t q=n/p,r=n%p,visits=0;\n    unsigned sum=0;\n    for(size_t i=0;i<p;++i){\n        size_t b=i*q+(i<r?i:r), e=b+q+(i<r);\n        unsigned local=0;\n        for(size_t k=b;k<e;++k)local+=(unsigned)(k+1);\n        visits+=e-b;sum+=local;\n        printf(\"worker=%zu range=%zu..%zu visits=%zu sum=%u\\n\",i,b,e,e-b,local);\n    }\n    printf(\"total visits=%zu sum=%u\\n\",visits,sum);\n    return true;\n}\nint main(void){\n    if(!run(23,4))return 1;\n    printf(\"zero workers rejected=%d\\n\",!run(23,0));\n    return 0;\n}\n",
        "expected": "worker=0 range=0..6 visits=6 sum=21\nworker=1 range=6..12 visits=6 sum=57\nworker=2 range=12..18 visits=6 sum=93\nworker=3 range=18..23 visits=5 sum=105\ntotal visits=23 sum=276\nzero workers rejected=1",
        "walkthrough": "Three ranges have six items, one has five. The independent inclusive arithmetic sum 1+...+23 is 276; the four half-open ranges exactly cover indices 0 through 22. A zero worker count rejects before dividing.",
        "pitfall": "Different objects can still share a hardware cache line. False sharing and NUMA first-touch are hypotheses that depend on real layout and platform topology, not a reason to guess a cache-line size. Do not deliberately race on shared data. An actual thread creation failure must join already started threads before returning.",
        "prediction": "Predict the last range and whole sum; why does its length differ?",
        "question": "Before comparing lock-based and local-worker aggregation, what must agree?",
        "choices": [
          "Only elapsed time",
          "Each range, complete results, and total work",
          "Only the number of workers"
        ],
        "answer": 1,
        "why": "Equal verified work is necessary; a missed or duplicated range may change apparent performance.",
        "tryit": "Change only run(23,4) to run(23,3). Predict [0,8), [8,16), [16,23) and sums 36,100,140; total remains 276.",
        "input": "",
        "exampleTable": {
          "caption": "Logical partition, executed sequentially in this portable example",
          "headings": [
            "Worker",
            "Half-open range",
            "Visits",
            "Sum"
          ],
          "rows": [
            [
              "0",
              "[0,6)",
              "6",
              "21"
            ],
            [
              "1",
              "[6,12)",
              "6",
              "57"
            ],
            [
              "2",
              "[12,18)",
              "6",
              "93"
            ],
            [
              "3",
              "[18,23)",
              "5",
              "105"
            ]
          ]
        },
        "extension": "On a native POSIX host run python3 tools/check_performance_d2.py --compiler gcc --threads. Inspect actual independent range totals, locked versus local correctness and controlled partial-start cleanup; do not infer physical parallelism from an emulator. For optional native elapsed samples, add --measure-threads on the supported host. The interval includes mutex setup, thread creation and joins; retain all samples, report median/range, and do not infer physical placement or a speed threshold."
      }
    }
  },
  "perf-intensity": {
    "intro": "Use explicitly stated operation and payload-byte models to interpret resource limits and connect later TinyDB scans.",
    "outcomes": [
      "Compute intensity and a modeled Roofline bound.",
      "Separate logical payload from actual traffic and instructions.",
      "Distinguish different workloads from equivalent benchmark candidates."
    ],
    "practicePlan": {
      "goal": "Explain two intensity cases and state why actual query workload and traffic need independent evidence.",
      "tasks": [
        "Run both complete C fixtures and predict edited results.",
        "Relate the logical byte model to a copied-column scan without claiming measured traffic."
      ],
      "checks": [
        "Check both exact bounds, invalid denominator retention and independent sums.",
        "Keep modeled and measured quantities separate."
      ],
      "example": "perf-intensity-2"
    },
    "topics": {
      "1": {
        "intro": "Arithmetic intensity describes the amount of modeled work relative to a stated byte count.",
        "explanation": "For a modeled peak of eight operations per time unit and bandwidth of four bytes per time unit, the Roofline upper bound is min(peak, bandwidth × operations/bytes). These fixed values are synthetic, not advertised hardware capacities. A zero byte denominator makes this particular intensity model unavailable; do not divide by it. The model neither predicts actual cache traffic nor a measured speed.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\nstatic bool roof(unsigned ops,unsigned bytes,double *intensity,double *bound) {\n    if(!bytes)return false;\n    double i=(double)ops/bytes;\n    double memory=4*i;\n    *intensity=i;\n    *bound=memory<8?memory:8;\n    return true;\n}\nint main(void){\n    double i=0,b=0;\n    bool ok=roof(16,64,&i,&b);\n    printf(\"synthetic low=%d intensity=%.2f bound=%.2f\\n\",ok,i,b);\n    ok=roof(128,64,&i,&b);\n    printf(\"synthetic high=%d intensity=%.2f bound=%.2f\\n\",ok,i,b);\n    ok=roof(16,0,&i,&b);\n    printf(\"zero bytes=%d retained=%.2f/%.2f\\n\",ok,i,b);\n    return 0;\n}\n",
        "expected": "synthetic low=1 intensity=0.25 bound=1.00\nsynthetic high=1 intensity=2.00 bound=8.00\nzero bytes=0 retained=2.00/8.00",
        "walkthrough": "16/64=0.25 operations per byte; four bytes/unit times 0.25 is one operation/unit. 128/64=2, so the memory bound is eight and the compute bound is eight. The minimum is the modeled upper bound.",
        "pitfall": "Do not use max of the two bounds, or equate a logical byte count with actual hardware traffic. A different operation definition changes intensity; always state it. A zero-byte case is not infinite measured performance.",
        "prediction": "Predict both intensity values and bounds.",
        "question": "Which expression gives this modeled upper bound?",
        "choices": [
          "max(peak, bandwidth × intensity)",
          "min(peak, bandwidth × intensity)",
          "peak + bandwidth"
        ],
        "answer": 1,
        "why": "Both capacity constraints must hold at the same time.",
        "tryit": "Change only roof(16,64...) to roof(32,64...). Predict intensity 0.50 and bound 2.00.",
        "input": "",
        "exampleTable": {
          "caption": "Synthetic Roofline inputs and bounds",
          "headings": [
            "Operations",
            "Bytes",
            "Intensity",
            "Memory bound",
            "Final bound"
          ],
          "rows": [
            [
              "16",
              "64",
              "1/4",
              "1",
              "1"
            ],
            [
              "32",
              "64",
              "1/2",
              "2",
              "2"
            ],
            [
              "128",
              "64",
              "2",
              "8",
              "8"
            ]
          ]
        }
      },
      "2": {
        "intro": "Count logical operations and requested bytes explicitly before asking a profiler about physical traffic.",
        "explanation": "The two defined C expressions do different work and have different results. For each four-octet uint32_t input and output, count eight logical payload bytes (one input and one output). Count a multiply and addition as two operations for the first expression, four for the second. These are source-level counts, not executed instructions, cache line transfers, or a fair speed comparison between different results. Revisit <a href=\"#/chapter/perf-locality/1\">the verified locality traversal</a>; the later <a href=\"#/chapter/richer-queries/1\">richer query scans</a> should count actual payload and useful results before optional hardware evidence.",
        "code": "#include <stdio.h>\n#include <stdint.h>\n#include <inttypes.h>\n#include <stddef.h>\nint main(void){\n    const uint32_t a[]={1,2,3,4};\n    uint32_t low[4],high[4];\n    size_t low_ops=0,high_ops=0,bytes=0;\n    for(size_t i=0;i<4;++i){\n        uint32_t x=a[i];\n        low[i]=x*2+1;\n        high[i]=(x*2+1)*3+2;\n        low_ops+=2;high_ops+=4;\n        bytes+=8;\n    }\n    uint32_t ls=0,hs=0;\n    for(size_t i=0;i<4;++i){ls+=low[i];hs+=high[i];}\n    printf(\"low sum=%\" PRIu32 \" ops=%zu model bytes=%zu\\n\",ls,low_ops,bytes);\n    printf(\"high sum=%\" PRIu32 \" ops=%zu model bytes=%zu\\n\",hs,high_ops,bytes);\n    return 0;\n}\n",
        "expected": "low sum=24 ops=8 model bytes=32\nhigh sum=80 ops=16 model bytes=32",
        "walkthrough": "The low outputs are 3,5,7,9; the high outputs are 11,17,23,29. Model intensity is 8/32=1/4 and 16/32=1/2. Counts exclude initialization and reporting, and the logical bytes refer to each expression separately.",
        "pitfall": "A uint32_t has 32 value bits when supplied; this byte model explicitly uses eight-bit octets, not sizeof or a measured transfer. Optimizer choices, register reuse, padding and cache write policies can change actual instruction and memory traffic. Different outputs are not equivalent benchmark work.",
        "prediction": "Calculate both independent sums and intensities before running.",
        "question": "Which byte count is actually established by this C fixture?",
        "choices": [
          "Measured cache line traffic",
          "The stated logical input/output payload model",
          "The exact host memory bandwidth"
        ],
        "answer": 1,
        "why": "The count follows the assumed payload contract, not a hardware event.",
        "tryit": "Change only the last input 4 to 5. Predict low sum 26 and high sum 86, with unchanged operation and model-byte counts.",
        "input": ""
      }
    }
  }
};
