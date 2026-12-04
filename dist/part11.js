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
        "Run python3 tools/check_performance.py --compiler gcc on a native compiler; repeat with clang where available. Record actual compiler, target, flags, diagnostic and output. Use --measure only on a supported native POSIX host."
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
        "question": "What is the purpose of consuming and verifying each measured result?",
        "choices": [
          "It guarantees all physical loads execute",
          "It checks correctness and gives the work an observable result",
          "It disables all optimization"
        ],
        "answer": 1,
        "why": "It checks observable work, but the compiler can still transform valid code.",
        "tryit": "Change seed to 1 and predict sum 1590622 with visits unchanged.",
        "input": "",
        "extension": "Use python3 tools/check_performance.py --compiler gcc for actual original, edited and independent reference fixtures at O0/O2/O3. To opt into native POSIX elapsed samples, add --measure. Compiler diagnostics and listings identify emitted code for a particular build, not dynamic CPU events."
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
        "Compare repeated native measurements only for an actual supported host using the separate harness; document clock, compiler, target and samples."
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
        "question": "Why advance cb to ce rather than adding an arbitrary tile size?",
        "choices": [
          "It guarantees native SIMD",
          "It advances exactly to the next valid tile boundary",
          "It increases cache capacity"
        ],
        "answer": 1,
        "why": "The computed end is bounded by the remaining columns and strictly greater for a positive tile size.",
        "tryit": "Change only the first check(3,4,2,3,&n) to check(3,3,2,3,&n). Predict 9 distinct visits.",
        "input": "",
        "extension": "On a supported native POSIX host run the separate --measure harness with explicit dimensions and repetitions. Keep the input fixed, rotate traversal order, report median/range and exact checksums; interpret native timings only for that recorded configuration. The separate untimed trace observes the same kernel’s logical index order, not physical load order."
      }
    }
  }
};
