window.PART_TEN = {
  "simd-lanes": {
    "intro": "Begin with the observable C result before discussing packed machine instructions. Relate independent array elements to a modeled batch of lanes.",
    "outcomes": [
      "Trace independent elements through a fixed-width lane model.",
      "Explain modulo arithmetic without relying on signed overflow.",
      "Check empty, short, exact-width and leftover batches."
    ],
    "practicePlan": {
      "goal": "Implement a portable lane-width experiment.",
      "tasks": [
        "Run both readings unchanged.",
        "Change the modeled width from 4 to 2, then try 1, 3 and 8. Keep the positive-width contract.",
        "Compare the per-element results across widths; add an empty and a singleton input."
      ],
      "checks": [
        "No element is read or written past its count.",
        "The five-element sum remains 1,0,10,8,6 for every positive width.",
        "Explain why the model is not evidence of native SIMD instructions."
      ],
      "example": "simd-lanes-2"
    },
    "topics": {
      "1": {
        "intro": "A SIMD instruction can apply one operation to several independent data elements. Start with a portable C loop and the five-element case.",
        "explanation": "The scalar reference uses <code>uint32_t</code> (exactly 32 value bits where provided). A lane is one element in a packed operation, not a thread or a core. The modeled width is four elements; the fifth element still needs a result. A conversion to uint32_t keeps the low 32 bits. See <a href=\"#/chapter/values/5\">unsigned arithmetic</a> and <a href=\"#/architecture/simd\">the architecture SIMD model</a>.",
        "code": "#include <stdint.h>\n#include <inttypes.h>\n#include <stdio.h>\n#include <stddef.h>\n\nint main(void) {\n    const uint32_t a[] = {UINT32_MAX, 0, 7, 9, 1};\n    const uint32_t b[] = {2, 0, 3, UINT32_MAX, 5};\n    const size_t n = sizeof a / sizeof a[0];\n    for (size_t i = 0; i < n; ++i) {\n        uint32_t sum = (uint32_t)((uint64_t)a[i] + b[i]);\n        printf(\"%s%\" PRIu32, i ? \",\" : \"\", sum);\n    }\n    puts(\"\");\n    return 0;\n}\n",
        "expected": "1,0,10,8,6",
        "walkthrough": "Each addition is widened before the sum, then converted to the 32-bit unsigned result. The first sum is 4294967297, which becomes 1; the fourth becomes 8. The scalar loop defines the reference, regardless of the compiler lowering.",
        "pitfall": "Do not transfer modulo behavior to signed overflow, which is undefined in C. Do not assume the CPU actually used a packed instruction.",
        "prediction": "Predict all five results, including the first and fourth conversions.",
        "question": "Which lane depends on an earlier lane result?",
        "choices": [
          "None",
          "The fifth",
          "Every lane"
        ],
        "answer": 0,
        "why": "Each result reads only the input pair at the same index.",
        "tryit": "Change the first 2 in b to 1. Predict 0,0,10,8,6 and run. Then restore the starter.",
        "input": "",
        "exampleTable": {
          "caption": "Modeled lanes, width four (not a hardware measurement)",
          "headings": [
            "Position",
            "A",
            "B",
            "Low 32 bits"
          ],
          "rows": [
            [
              "0",
              "4294967295",
              "2",
              "1"
            ],
            [
              "1",
              "0",
              "0",
              "0"
            ],
            [
              "2",
              "7",
              "3",
              "10"
            ],
            [
              "3",
              "9",
              "4294967295",
              "8"
            ],
            [
              "tail 4",
              "1",
              "5",
              "6"
            ]
          ]
        }
      },
      "2": {
        "intro": "Changing a modeled lane width changes the partition, not the elementwise arithmetic.",
        "explanation": "Use a positive width and compute how many elements remain before deciding whether a complete batch fits. The final scalar loop handles a leftover suffix. This is a portable loop, not an intrinsic or a promise of vector instructions.",
        "code": "#include <stdint.h>\n#include <inttypes.h>\n#include <stdio.h>\n#include <stddef.h>\n\nstatic void add(const uint32_t *a, const uint32_t *b,\n                uint32_t *out, size_t n, size_t width) {\n    size_t i = 0;\n    while (n - i >= width) {\n        for (size_t k = 0; k < width; ++k)\n            out[i+k] = (uint32_t)((uint64_t)a[i+k] + b[i+k]);\n        i += width;\n    }\n    for (; i < n; ++i)\n        out[i] = (uint32_t)((uint64_t)a[i] + b[i]);\n}\nint main(void) {\n    const uint32_t a[] = {UINT32_MAX, 0, 7, 9, 1};\n    const uint32_t b[] = {2, 0, 3, UINT32_MAX, 5};\n    uint32_t out[5] = {0};\n    const size_t width = 4;\n    for (size_t n = 0; n <= 5; ++n) {\n        add(a, b, out, n, width);\n        printf(\"n=%zu full=%zu tail=%zu:\", n, n / width, n % width);\n        for (size_t i = 0; i < n; ++i) printf(\" %\" PRIu32, out[i]);\n        puts(\"\");\n    }\n    return 0;\n}\n",
        "expected": "n=0 full=0 tail=0:\nn=1 full=0 tail=1: 1\nn=2 full=0 tail=2: 1 0\nn=3 full=0 tail=3: 1 0 10\nn=4 full=1 tail=0: 1 0 10 8\nn=5 full=1 tail=1: 1 0 10 8 6",
        "walkthrough": "The loop invariant is i <= n. The full-batch test uses n - i instead of i + width, avoiding overflow in the bound test. For n=0, neither loop reads input.",
        "pitfall": "Width zero is outside this example’s contract; it would prevent progress and make division invalid.",
        "prediction": "For n=5 and width=4, predict the number of complete batches and leftover elements.",
        "question": "For a novel seven-element input at width 3, which indexes are in the scalar tail?",
        "choices": [
          "0,1,2",
          "6",
          "3,4,5"
        ],
        "answer": 1,
        "why": "Two complete batches cover indices 0–5, leaving only index 6.",
        "tryit": "Change width to 2. Predict n=5 full=2 tail=1 and verify that every value stays unchanged.",
        "input": "",
        "sourceTrace": {
          "title": "Follow the five-element call",
          "scope": "This model follows the original source at n=5, width=4; it is not a CPU trace. Edit width above to explore another partition.",
          "stateLabels": [
            "i",
            "Remaining",
            "Written values"
          ],
          "steps": [
            {
              "line": 9,
              "what": "A full batch fits.",
              "why": "5 - 0 >= 4.",
              "values": [
                "0",
                "5",
                "none"
              ],
              "output": "Previous calls already printed n=0 through n=4."
            },
            {
              "line": 11,
              "what": "Write positions 0 through 3.",
              "why": "Each input pair is independent.",
              "values": [
                "0",
                "5",
                "1,0,10,8"
              ],
              "output": "No new output from add."
            },
            {
              "line": 12,
              "what": "Advance by four elements.",
              "why": "Exactly one element remains.",
              "values": [
                "4",
                "1",
                "1,0,10,8"
              ],
              "output": "No new output from add."
            },
            {
              "line": 15,
              "what": "Write the scalar remainder.",
              "why": "Index 4 is still within n.",
              "values": [
                "4",
                "1",
                "1,0,10,8,6"
              ],
              "output": "No new output from add."
            },
            {
              "line": 25,
              "what": "Print the five computed values.",
              "why": "The bounds of this print loop are the same logical count.",
              "values": [
                "5",
                "0",
                "1,0,10,8,6"
              ],
              "output": "n=5 full=1 tail=1: 1 0 10 8 6"
            }
          ]
        },
        "exampleTable": {
          "caption": "Partitions of five positions for selected model widths; change width in the starter to test each row",
          "headings": [
            "Width",
            "Complete batches",
            "Tail"
          ],
          "rows": [
            [
              "1",
              "0; 1; 2; 3; 4",
              "none"
            ],
            [
              "2",
              "0,1; 2,3",
              "4"
            ],
            [
              "3",
              "0,1,2",
              "3,4"
            ],
            [
              "4",
              "0,1,2,3",
              "4"
            ],
            [
              "8",
              "none",
              "0,1,2,3,4"
            ]
          ]
        }
      }
    }
  },
  "simd-compiler": {
    "intro": "Separate C semantics, optimization decisions and actual target instructions. Learn to inspect a compiler without assuming a particular optimization.",
    "outcomes": [
      "Compare actual compiler output at different optimization levels.",
      "State the non-overlap contract for a restricted pointer.",
      "Keep a valid ordinary C fallback for overlapping operands."
    ],
    "practicePlan": {
      "goal": "Compare compiler decisions for two valid array loops.",
      "tasks": [
        "Run both readings and compare reference outputs.",
        "Use the documented compiler-report commands against both native examples. Record compiler identity and target.",
        "Change the starting value in the alias example from 1 to 10. Predict the second array before running."
      ],
      "checks": [
        "Both disjoint paths produce the same elementwise output.",
        "Exact in-place alias is used only by the ordinary C function.",
        "A report or listing is evidence for that invocation, not a universal SIMD or speed claim."
      ],
      "example": "simd-compiler-2"
    },
    "topics": {
      "1": {
        "intro": "An optimizing compiler may transform an ordinary loop; the resulting code must preserve the required C observable behavior.",
        "explanation": "The function receives distinct initialized arrays in this invocation. The compiler can choose scalar operations, vector operations or a runtime-checked combination. Inspect actual diagnostics and assembly in Browser Linux. <a href=\"#/chapter/c-guarantees/3\">Optimization and observable behavior</a> provides the prerequisite.",
        "code": "#include <stdint.h>\n#include <inttypes.h>\n#include <stddef.h>\n#include <stdio.h>\n\nvoid add_arrays(uint32_t *out, const uint32_t *a,\n                const uint32_t *b, size_t n) {\n    for (size_t i = 0; i < n; ++i)\n        out[i] = (uint32_t)((uint64_t)a[i] + b[i]);\n}\nint main(void) {\n    uint32_t a[64], b[64], out[64];\n    for (size_t i = 0; i < 64; ++i) {\n        a[i] = (uint32_t)i;\n        b[i] = 2;\n    }\n    add_arrays(out, a, b, 64);\n    printf(\"first=%\" PRIu32 \" last=%\" PRIu32 \"\\n\", out[0], out[63]);\n    return 0;\n}\n",
        "expected": "first=2 last=65",
        "walkthrough": "The initialized input at index 63 is 63. Adding 2 gives 65. The separately visible add_arrays function gives a stable listing target even when main is optimized. The first and last values are a compact illustration, not a full correctness check; the independent native checker checks every element for the original, edited and nonuniform inputs.",
        "pitfall": "Optimization flags alone do not prove that a vector instruction executed, and the browser inline compiler need not have the guest compiler’s target or optimization options.",
        "prediction": "Predict the first and last outputs without knowing the compiler.",
        "question": "Which evidence can show a compiler chose vector instructions for this function?",
        "choices": [
          "The C loop alone",
          "The target assembly listing and optimization report",
          "The word SIMD in the lesson"
        ],
        "answer": 1,
        "why": "A listing and report describe a specific compiler invocation and target.",
        "tryit": "Change b[i] = 2 to b[i] = 5 in the inline editor. Predict first=5 last=68 and run. For actual compiler listings of that edit, follow the temporary-copy guide in Browser Linux; it does not transfer or overwrite your inline draft.",
        "input": "",
        "guide": [
          {
            "title": "Record the actual compiler",
            "body": "In Browser Linux, from the repository root, record GCC version and target. The commands use the copied native starter, not your inline editor draft.",
            "command": "gcc --version\ngcc -dumpmachine"
          },
          {
            "title": "Compare unoptimized and optimized listings",
            "body": "Output files go into a temporary directory. Inspect add_arrays at each level; report whether the loop was vectorized, missed or not mentioned. Repeat with -O2 in place of -O3.",
            "command": "d=$(mktemp -d)\ngcc -std=c17 -O0 -S native/examples/simd-compiler-1.c -o \"$d/o0.s\"\ngcc -std=c17 -O3 -fopt-info-vec-all -S native/examples/simd-compiler-1.c -o \"$d/o3.s\"\ncat \"$d/o0.s\" \"$d/o3.s\""
          },
          {
            "title": "Clang is a separate observation",
            "body": "If Clang is available, record its version and target and inspect its own loop diagnostics. A missing report is not evidence of vectorization.",
            "command": "clang --version\nclang -dumpmachine\nclang -std=c17 -O3 -Rpass=loop-vectorize -Rpass-missed=loop-vectorize -S native/examples/simd-compiler-1.c -o \"$d/clang.s\"\ncat \"$d/clang.s\""
          },
          {
            "title": "Compile the edited caller in a temporary copy",
            "body": "From the repository root in Browser Linux, run the helper below. It copies the native starter to original.c in a fresh temporary directory, changes exactly b[i] = 2; to b[i] = 5; in edited.c, compiles and runs both copies at -O3, and prints the exact source paths, compiler commands, diagnostics and both assembly listings. Expect first=2 last=65 and first=5 last=68. Compare main as well as add_arrays: this edit changes the caller initialization, not the add_arrays loop, so the loop listing may be identical. The helper reproduces only this specified edit, not arbitrary inline changes; it leaves the native starter and your inline draft unchanged and removes only its temporary copies. If you have Clang, repeat with --compiler clang.",
            "command": "python3 tools/inspect_simd_compiler_edit.py --compiler gcc"
          }
        ]
      },
      "2": {
        "intro": "Help the compiler only when the caller can meet the access contract.",
        "explanation": "For this example, the restricted function requires disjoint output and input arrays. The ordinary version accepts exact in-place alias because each iteration reads and writes the same index; it does not promise arbitrary partial overlap behaves like a snapshot. Read <a href=\"#/chapter/c-guarantees/2\">representation and aliasing</a>.",
        "code": "#include <stdint.h>\n#include <inttypes.h>\n#include <stddef.h>\n#include <stdio.h>\n\nvoid ordinary(uint32_t *out, const uint32_t *in, size_t n) {\n    for (size_t i = 0; i < n; ++i)\n        out[i] = (uint32_t)((uint64_t)in[i] + 3);\n}\nvoid disjoint(uint32_t *restrict out, const uint32_t *restrict in, size_t n) {\n    for (size_t i = 0; i < n; ++i)\n        out[i] = (uint32_t)((uint64_t)in[i] + 3);\n}\nstatic void show(const char *label, const uint32_t *a) {\n    printf(\"%s: %\" PRIu32 \" %\" PRIu32 \" %\" PRIu32 \"\\n\",\n           label, a[0], a[1], a[2]);\n}\nint main(void) {\n    uint32_t input[] = {1, 4, 7}, output[3], reference[3];\n    ordinary(reference, input, 3);\n    disjoint(output, input, 3);\n    show(\"ordinary\", reference);\n    show(\"disjoint\", output);\n    ordinary(input, input, 3);\n    show(\"in-place\", input);\n    return 0;\n}\n",
        "expected": "ordinary: 4 7 10\ndisjoint: 4 7 10\nin-place: 4 7 10",
        "walkthrough": "Both distinct destinations receive the same reference values. The in-place call uses only ordinary, so the array is updated safely under the exact-alias contract.",
        "pitfall": "Never test the restricted function with the same array for out and in. A violated restrict contract can cause undefined behavior.",
        "prediction": "Predict all three lines. Which call changes input itself?",
        "question": "Which call meets the stated restricted-function contract?",
        "choices": [
          "disjoint(input,input,3)",
          "disjoint(output,input,3)",
          "Both"
        ],
        "answer": 1,
        "why": "Only distinct initialized input and separate destination satisfy this contract.",
        "tryit": "Change the first 1 in input to 10. All three lines should start with 13. Restore after the run.",
        "input": ""
      }
    }
  },
  "simd-memory": {
    "intro": "Learn how a contiguous batch relates to actual objects and how a predicate creates a mask. Bounds and alignment are distinct requirements.",
    "outcomes": [
      "Distinguish element indexes, byte strides and alignment.",
      "Partition full batches and scalar tails without overreading.",
      "Convert a modeled mask into stable selected indices."
    ],
    "practicePlan": {
      "goal": "Implement a stable bounded selection oracle.",
      "tasks": [
        "Run the starter for empty, short, full and odd sizes.",
        "Change the threshold from 80 to 81, then compare inclusive and strict predicates.",
        "Change only the final score to 79 and verify the full-batch mask stays the same while selection changes."
      ],
      "checks": [
        "At threshold 80, five elements yield indices 1,3,4.",
        "At threshold 81, only index 3 is selected.",
        "No batch reads beyond n; indices retain input order."
      ],
      "example": "simd-memory-2"
    },
    "topics": {
      "1": {
        "intro": "Adjacent array elements have a known stride; the starting address and object bounds are separate questions.",
        "explanation": "<code>sizeof a[0]</code> gives the size in C bytes of one element. The difference of two pointers in the same array gives an element count. <code>_Alignof</code> reports a type requirement, not an assertion of 16-byte or 32-byte alignment. See <a href=\"#/chapter/arrays-strings/1\">array bounds</a> and <a href=\"#/chapter/structured-data/3\">padding and alignment</a>.",
        "code": "#include <stdio.h>\n#include <stddef.h>\n\nint main(void) {\n    unsigned char a[] = {2, 4, 6, 8, 10};\n    const size_t n = sizeof a / sizeof a[0];\n    const size_t width = 4;\n    size_t i = 0;\n    while (n - i >= width) {\n        printf(\"batch at %zu:\", i);\n        for (size_t k = 0; k < width; ++k) printf(\" %u\", (unsigned)a[i+k]);\n        puts(\"\");\n        i += width;\n    }\n    for (; i < n; ++i) printf(\"tail %zu: %u\\n\", i, (unsigned)a[i]);\n    printf(\"stride=%zu distance=%td\\n\", sizeof a[0], &a[3] - &a[0]);\n    return 0;\n}\n",
        "expected": "batch at 0: 2 4 6 8\ntail 4: 10\nstride=1 distance=3",
        "walkthrough": "The stride for unsigned char is one C byte by definition. The pointer difference is three elements. Nothing here dereferences a vector pointer or asserts a larger alignment.",
        "pitfall": "An aligned address does not grant access to bytes outside the object. A logical array length is not rounded up simply because the modeled width is four.",
        "prediction": "Predict whether index 4 is included in a full batch.",
        "question": "Can a 16-byte aligned address make a five-element object safely readable as 16 bytes?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Alignment says nothing about the object’s available extent.",
        "tryit": "Change width to 2. Predict two full batches and a tail at 4.",
        "input": ""
      },
      "2": {
        "intro": "A lane comparison creates a yes/no result for each active element. Model those results as bits of an unsigned mask.",
        "explanation": "Bit k represents lane k in a complete four-element batch; index i+k is the original position. Use inclusive greater-than-or-equal selection. The scalar tail does not acquire fictitious lanes. Stable output order follows increasing indices.",
        "code": "#include <stdio.h>\n#include <stddef.h>\n\nstatic void select_scores(const unsigned *score, size_t n, unsigned limit) {\n    size_t i = 0;\n    printf(\"n=%zu:\", n);\n    for (; n - i >= 4; i += 4) {\n        unsigned mask = 0;\n        for (unsigned k = 0; k < 4; ++k)\n            if (score[i+k] >= limit) mask |= 1u << k;\n        printf(\" mask=0x%x\", mask);\n        for (unsigned k = 0; k < 4; ++k)\n            if (mask & (1u << k)) printf(\" %zu\", i+k);\n    }\n    for (; i < n; ++i)\n        if (score[i] >= limit) printf(\" %zu\", i);\n    puts(\"\");\n}\nint main(void) {\n    const unsigned score[] = {0, 80, 79, 100, 80};\n    const unsigned limit = 80;\n    for (size_t n = 0; n <= 5; ++n) select_scores(score, n, limit);\n    return 0;\n}\n",
        "expected": "n=0:\nn=1:\nn=2: 1\nn=3: 1\nn=4: mask=0xa 1 3\nn=5: mask=0xa 1 3 4",
        "walkthrough": "The full batch selects lanes 1 and 3, so the mask is 2+8=10 (hex a). Index 4 is a scalar-tail match.",
        "pitfall": "A mask bit is relative to its batch. Printing k instead of i+k fails for later batches. Using > instead of >= drops scores equal to the threshold.",
        "prediction": "Predict the mask in the first complete batch and the selected original indices for n=5.",
        "question": "A second full batch at base 4 has mask 0x5. Which original indices does it select?",
        "choices": [
          "0,2",
          "4,6",
          "5,7"
        ],
        "answer": 1,
        "why": "Bits 0 and 2 are relative to the batch base; add 4 to each.",
        "tryit": "Change limit to 81. Predict n=5: mask=0x8 3. Then restore 80.",
        "input": "",
        "sourceTrace": {
          "title": "Follow the inclusive mask in the five-element call",
          "scope": "The diagram follows the last call in the original scalar C source only; it does not inspect machine lanes.",
          "stateLabels": [
            "Batch base",
            "Mask",
            "Selected indices"
          ],
          "steps": [
            {
              "line": 8,
              "what": "Start the first complete batch with a clear mask.",
              "why": "Four positions fit inside the five-element input.",
              "values": [
                "0",
                "0x0",
                "none"
              ],
              "output": "n=5:"
            },
            {
              "line": 10,
              "what": "The comparisons select lanes 1 and 3.",
              "why": "80 and 100 meet the inclusive limit.",
              "values": [
                "0",
                "0xa",
                "none"
              ],
              "output": "n=5:"
            },
            {
              "line": 13,
              "what": "Print original positions using the base plus lane index.",
              "why": "The set bits have offsets 1 and 3.",
              "values": [
                "0",
                "0xa",
                "1,3"
              ],
              "output": "n=5: mask=0xa 1 3"
            },
            {
              "line": 16,
              "what": "The scalar tail qualifies.",
              "why": "The fifth score is also equal to 80.",
              "values": [
                "4",
                "not applicable",
                "1,3,4"
              ],
              "output": "n=5: mask=0xa 1 3 4"
            }
          ]
        }
      }
    }
  },
  "simd-reductions": {
    "intro": "Unlike elementwise operations, reductions combine values across elements. Establish a scalar oracle and explicit numerical contract before grouping.",
    "outcomes": [
      "Widen integer inputs before accumulation.",
      "Represent empty and nonempty min/max results explicitly.",
      "Explain why floating-point grouping can change a rounded result."
    ],
    "practicePlan": {
      "goal": "Compare two grouping contracts with independent expected results.",
      "tasks": [
        "Run the wide integer and grouping examples unchanged.",
        "Add the empty input case to your own reduction tests.",
        "In the floating example change x to 8.0f and z to -8.0f. Predict both groupings for the documented binary32 target."
      ],
      "checks": [
        "The wide unsigned sum is 8589934591.",
        "Empty has sum zero and no minimum or maximum.",
        "Floating output is labeled as an actual target observation; do not infer equality across arbitrary regrouping."
      ],
      "example": "simd-reductions-2"
    },
    "topics": {
      "1": {
        "intro": "A sum merges several elements into one value; a lane operation does not automatically define the accumulator width.",
        "explanation": "For this three-element fixture, uint64_t holds the sum of all uint32_t values. The same guarantee requires a count bound in general. Use a separate boolean result for an empty minimum or maximum instead of a sentinel that is also a valid value.",
        "code": "#include <stdint.h>\n#include <inttypes.h>\n#include <stdio.h>\n#include <stddef.h>\n#include <stdbool.h>\n\nstatic bool reduce(const uint32_t *a, size_t n, uint64_t *sum,\n                   uint32_t *lo, uint32_t *hi) {\n    *sum = 0;\n    if (!n) return false;\n    *lo = *hi = a[0];\n    for (size_t i = 0; i < n; ++i) {\n        *sum += (uint64_t)a[i];\n        if (a[i] < *lo) *lo = a[i];\n        if (a[i] > *hi) *hi = a[i];\n    }\n    return true;\n}\nint main(void) {\n    const uint32_t a[] = {UINT32_MAX, 1, UINT32_MAX};\n    uint64_t sum;\n    uint32_t lo = 77, hi = 77;\n    bool has = reduce(a, 0, &sum, &lo, &hi);\n    printf(\"empty=%d sum=%\" PRIu64 \" unchanged=%d\\n\", !has, sum, lo==77 && hi==77);\n    has = reduce(a, 3, &sum, &lo, &hi);\n    if (has) printf(\"sum=%\" PRIu64 \" min=%\" PRIu32 \" max=%\" PRIu32 \"\\n\", sum, lo, hi);\n    return 0;\n}\n",
        "expected": "empty=1 sum=0 unchanged=1\nsum=8589934591 min=1 max=4294967295",
        "walkthrough": "The two maxima contribute 8589934590; the middle value contributes 1. The empty path sets sum to zero and leaves the extrema outputs unchanged.",
        "pitfall": "Converting a narrow already-wrapped sum to uint64_t cannot recover lost high bits. For arbitrary lengths, check accumulator range before summing.",
        "prediction": "Predict the sum and extrema separately, including the empty contract.",
        "question": "What should the caller do with extrema when reduce returns false?",
        "choices": [
          "Treat them as zero",
          "Ignore them; no extrema exist",
          "Treat 77 as the minimum"
        ],
        "answer": 1,
        "why": "The false result explicitly indicates absent extrema.",
        "tryit": "Change the middle 1 to 2. Predict sum=8589934592 min=2 max=4294967295.",
        "input": ""
      },
      "2": {
        "intro": "Two parenthesizations of the same mathematical sum can round differently on real targets.",
        "explanation": "On an implementation with binary32 float and round-to-nearest ties-to-even, 16777216 is exactly representable but 16777217 rounds to 16777216. This example uses volatile float intermediate objects so each grouping stores its intermediate in float. It checks the target format and rounding mode indicator before showing a comparison. See <a href=\"#/chapter/c-guarantees/8\">floating-point rounding</a>.",
        "code": "#include <stdio.h>\n#include <float.h>\n\nint main(void) {\n    if (FLT_RADIX != 2 || FLT_MANT_DIG != 24 || FLT_ROUNDS != 1) {\n        puts(\"target outside example contract\");\n        return 0;\n    }\n    volatile float x = 16777216.0f;\n    volatile float y = 1.0f;\n    volatile float z = -16777216.0f;\n    volatile float left = x + y;\n    volatile float right = y + z;\n    volatile float a = left + z;\n    volatile float b = x + right;\n    printf(\"left=%.0f right=%.0f\\n\", (double)a, (double)b);\n    return 0;\n}\n",
        "expected": "left=0 right=1",
        "walkthrough": "The left intermediate rounds away the 1 before cancellation. The right intermediate is -16777215, exactly representable in binary32, so the final cancellation leaves 1. The format and rounding-mode guard checks radix, precision and rounding direction; the illustrated values assume ties-to-even, as on the tested targets.",
        "pitfall": "Do not use fast-math or claim a floating reduction is always associative. Preserve the accumulator’s stated order or specify a justified numerical tolerance.",
        "prediction": "On a binary32 ties-to-even target, predict the two displayed sums.",
        "question": "Can a regrouped floating reduction be assumed bitwise identical?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Rounding happens at intermediate operations, so regrouping can change the result.",
        "tryit": "Change x to 8.0f and z to -8.0f. Predict left=1 right=1. Restore the original values.",
        "input": ""
      }
    }
  },
  "simd-layout": {
    "intro": "Keep row identity while changing how fields occupy memory.",
    "outcomes": [
      "Compare actual object sizes and member stride.",
      "Copy initialized rows into separate contiguous columns.",
      "Partition a count into blocks and an exact tail."
    ],
    "practicePlan": {
      "goal": "Transform row storage into columns and compare both results.",
      "tasks": [
        "Run both examples.",
        "Edit the score in row 1 from 20 to 80.",
        "Change the block width to 2 and verify all rows are visited."
      ],
      "checks": [
        "The same values and row order survive the transformation.",
        "Actual layout is implementation dependent.",
        "No incomplete block is read as a complete vector."
      ],
      "example": "simd-layout-2"
    },
    "topics": {
      "1": {
        "intro": "A row stores its fields together; columns store each field in its own array.",
        "explanation": "Use <code>sizeof</code> and <code>offsetof</code> to ask the implementation about actual object representation. The native and browser targets may differ. A struct array advances by sizeof(struct row), including padding. Separate arrays advance by sizeof their element. Neither arrangement guarantees speed. See <a href=\"#/chapter/structured-data/3\">struct padding</a>.",
        "code": "#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <inttypes.h>\n\nstruct row { int32_t id; unsigned char score; };\nint main(void) {\n    const struct row rows[] = {{30,90},{10,20},{50,90}};\n    int32_t ids[3];\n    unsigned char scores[3];\n    for (size_t i = 0; i < 3; ++i) {\n        ids[i] = rows[i].id;\n        scores[i] = rows[i].score;\n    }\n#ifdef REPORT_LAYOUT\n    printf(\"row=%zu score offset=%zu column stride=%zu\\n\",\n           sizeof(struct row), offsetof(struct row, score), sizeof scores[0]);\n#endif\n    for (size_t i = 0; i < 3; ++i)\n        printf(\"%\" PRId32 \":%u%s\", ids[i], (unsigned)scores[i], i==2?\"\\n\":\" \");\n    printf(\"row stride equals sizeof row: %d\\n\",\n           sizeof rows / 3 == sizeof(struct row));\n    return 0;\n}\n",
        "expected": "30:90 10:20 50:90\nrow stride equals sizeof row: 1",
        "walkthrough": "The pair at position 1 remains ID 10 and score 20. The separate score array has contiguous unsigned char elements, whereas adjacent row scores are separated by the full row size. Define REPORT_LAYOUT in a native build to print actual byte counts.",
        "pitfall": "Never assume rows have no padding or reinterpret a struct array as a score array. A C byte is not universally eight bits.",
        "prediction": "Predict the copied pairs before compiling.",
        "question": "What is the stride between adjacent row scores?",
        "choices": [
          "sizeof(struct row)",
          "sizeof(unsigned char)",
          "Always five bytes"
        ],
        "answer": 0,
        "why": "Each score is at the same member offset in consecutive struct objects.",
        "tryit": "Change {10,20} to {10,80}. Predict 30:90 10:80 50:90.",
        "input": "",
        "guide": [
          {
            "title": "Inspect actual representation",
            "body": "In Browser Linux, from the repository root, observe the compiler target, row size, member offset and column element size. The copied starter is not your unsaved inline draft.",
            "command": "cc -dumpmachine\nd=$(mktemp -d)\ncc -std=c17 -DREPORT_LAYOUT native/examples/simd-layout-1.c -o \"$d/layout\"\n\"$d/layout\""
          }
        ]
      },
      "2": {
        "intro": "Partition contiguous fields into blocks, then process just the remaining initialized elements.",
        "explanation": "Blocking changes visitation boundaries but not row identities. Here four is a modeled block width, not an instruction width. The bound test uses n - i; a separate tail never assumes extra storage. Compare <a href=\"#/chapter/simd-memory/2\">mask and tail handling</a>.",
        "code": "#include <stdio.h>\n#include <stddef.h>\nstatic void show(const int *ids, size_t n, size_t width) {\n    if (!width) { puts(\"width must be positive\"); return; }\n    size_t i = 0;\n    while (n - i >= width) {\n        printf(\"block %zu:\", i);\n        for (size_t k = 0; k < width; ++k) printf(\" %d\", ids[i+k]);\n        puts(\"\");\n        i += width;\n    }\n    printf(\"tail %zu:\", i);\n    for (; i < n; ++i) printf(\" %d\", ids[i]);\n    puts(\"\");\n}\nint main(void) {\n    const int ids[] = {30,10,50,20,40,60,70,80,90};\n    const size_t width = 4;\n    show(ids, 9, width);\n    show(ids, 0, width);\n    return 0;\n}\n",
        "expected": "block 0: 30 10 50 20\nblock 4: 40 60 70 80\ntail 8: 90\ntail 0:",
        "walkthrough": "Two complete blocks fit in nine elements; the tail starts at position eight. An empty input visits no array element.",
        "pitfall": "Zero width would prevent progress; the function rejects it before entering the loop. A block base is an array index, not a row identifier.",
        "prediction": "Predict the second block and tail.",
        "question": "Where does the scalar tail start for nine elements and width four?",
        "choices": [
          "4",
          "8",
          "9"
        ],
        "answer": 1,
        "why": "Two complete four-element blocks consume eight elements.",
        "tryit": "Change width to 2; predict four complete blocks and tail at 8. Then try width 0: both calls report width must be positive and return without visiting elements.",
        "input": ""
      }
    }
  },
  "simd-selection": {
    "intro": "Translate a predicate mask into stable row positions and independently check the resulting data.",
    "outcomes": [
      "Map bits relative to their own batch base.",
      "Gather only valid positions and preserve stable order.",
      "Accumulate selected scores with explicit bounds."
    ],
    "practicePlan": {
      "goal": "Build and check a stable selection over a column.",
      "tasks": [
        "Predict the masks, original positions, IDs and sum.",
        "Change the inclusive threshold from 80 to 81.",
        "Check empty, exact-width, all-selected and none-selected inputs."
      ],
      "checks": [
        "The original selected positions are 0,2,4,5,7,8.",
        "The original IDs and sum match the independent expected result.",
        "A missing tail or wrong batch base changes the independent outcome."
      ],
      "example": "simd-selection-2"
    },
    "topics": {
      "1": {
        "intro": "For each full group, form a mask; translate each set bit to a position in the original column.",
        "explanation": "This portable model uses four-bit masks. Iterate the lanes in increasing order so selected rows remain stable. The final partial group uses scalar comparisons. The logical predicate is inclusive, as in <a href=\"#/chapter/execution/2\">WHERE</a>.",
        "code": "#include <stdio.h>\n#include <stddef.h>\nstatic void select_rows(const int *scores, size_t n, int limit) {\n    size_t i = 0;\n    for (; n-i >= 4; i += 4) {\n        unsigned mask = 0;\n        for (size_t k = 0; k < 4; ++k)\n            if (scores[i+k] >= limit) mask |= 1u << k;\n        printf(\"mask %zu=0x%x:\", i, mask);\n        for (size_t k = 0; k < 4; ++k)\n            if (mask & (1u << k)) printf(\" %zu\", i+k);\n        puts(\"\");\n    }\n    printf(\"tail:\");\n    for (; i < n; ++i) if (scores[i] >= limit) printf(\" %zu\", i);\n    puts(\"\");\n}\nint main(void) {\n    const int scores[] = {90,20,90,0,100,80,79,85,80};\n    const int limit = 80;\n    select_rows(scores, 9, limit);\n    select_rows(scores, 0, limit);\n    return 0;\n}\n",
        "expected": "mask 0=0x5: 0 2\nmask 4=0xb: 4 5 7\ntail: 8\ntail:",
        "walkthrough": "The first mask is 1+4, the second is 1+2+8; their bases differ. Score 80 in the tail must still be selected.",
        "pitfall": "Do not confuse a lane index with the row index. Do not interpret a mask as the number of matching rows.",
        "prediction": "Predict both masks and all selected indices.",
        "question": "Which original row does bit zero of the second mask identify?",
        "choices": [
          "0",
          "4",
          "8"
        ],
        "answer": 1,
        "why": "Its batch starts at original index four.",
        "tryit": "Change limit to 81; predict masks 0x5 and 0x9 and no tail match.",
        "input": "",
        "sourceTrace": {
          "title": "Trace two complete masks and the selected tail",
          "scope": "This diagram follows the original nine-element scalar call; it is a model of positions, not a hardware inspection or the current edited source.",
          "stateLabels": [
            "Batch base",
            "Mask",
            "Selected indices"
          ],
          "steps": [
            {
              "line": 6,
              "what": "Start with a clear first mask.",
              "why": "Four initialized scores fit.",
              "values": [
                "0",
                "0x0",
                "none"
              ],
              "output": ""
            },
            {
              "line": 8,
              "what": "Select relative lanes 0 and 2.",
              "why": "Both scores are 90.",
              "values": [
                "0",
                "0x5",
                "none"
              ],
              "output": ""
            },
            {
              "line": 11,
              "what": "Translate both lanes to original indices.",
              "why": "The original batch base is zero.",
              "values": [
                "0",
                "0x5",
                "0,2"
              ],
              "output": "mask 0=0x5: 0 2"
            },
            {
              "line": 8,
              "what": "Form a separate mask for the second complete batch.",
              "why": "Scores 100, 80 and 85 meet the inclusive limit.",
              "values": [
                "4",
                "0xb",
                "0,2"
              ],
              "output": "mask 0=0x5: 0 2"
            },
            {
              "line": 11,
              "what": "Translate relative lanes 0, 1 and 3 using base four.",
              "why": "The original row positions are 4, 5 and 7.",
              "values": [
                "4",
                "0xb",
                "0,2,4,5,7"
              ],
              "output": "mask 0=0x5: 0 2\nmask 4=0xb: 4 5 7"
            },
            {
              "line": 15,
              "what": "Check the scalar tail at index eight.",
              "why": "Its score equals 80, so it is selected.",
              "values": [
                "8",
                "not applicable",
                "0,2,4,5,7,8"
              ],
              "output": "mask 0=0x5: 0 2\nmask 4=0xb: 4 5 7\ntail: 8"
            }
          ]
        }
      },
      "2": {
        "intro": "Gather reads fields from selected original positions; selection and reduction answer different questions.",
        "explanation": "Use an initialized position list in increasing order. Validate every position before gathering; then read exactly those scores and IDs. A bounded nine-element fixture uses scores from 0 to 100, so the sum fits in int. A shuffle rearranges elements already in a group, while a gather reads by index; a scatter writes by index and would need a separate duplicate-index policy.",
        "code": "#include <stdio.h>\n#include <stddef.h>\nstatic size_t select_rows(const int *scores, size_t n, int limit, size_t *pos) {\n    size_t count = 0;\n    for (size_t i = 0; i < n; ++i)\n        if (scores[i] >= limit) pos[count++] = i;\n    return count;\n}\nstatic int gather(const int *ids, const int *scores,\n                  size_t n, const size_t *pos, size_t count) {\n    for (size_t j = 0; j < count; ++j)\n        if (pos[j] >= n) return 0;\n    int sum = 0;\n    printf(\"ids:\");\n    for (size_t j = 0; j < count; ++j) {\n        printf(\" %d\", ids[pos[j]]);\n        sum += scores[pos[j]];\n    }\n    printf(\" count=%zu sum=%d\\n\", count, sum);\n    return 1;\n}\nint main(void) {\n    const int ids[] = {30,10,50,20,40,60,70,80,90};\n    const int scores[] = {90,20,90,0,100,80,79,85,80};\n    size_t pos[9];\n    const int limit = 80;\n    size_t count = select_rows(scores, 9, limit, pos);\n    if (!gather(ids,scores,9,pos,count)) return 1;\n    if (!gather(ids,scores,0,pos,0)) return 1;\n    const size_t invalid[] = {9};\n    printf(\"invalid rejected=%d\\n\", !gather(ids,scores,9,invalid,1));\n    return 0;\n}\n",
        "expected": "ids: 30 50 40 60 80 90 count=6 sum=525\nids: count=0 sum=0\ninvalid rejected=1",
        "walkthrough": "The IDs are data, not positions. The selected scores are 90,90,100,80,85,80 and their sum is 525. Empty selection has no reads. Validation rejects position 9 before displaying any gathered row.",
        "pitfall": "The caller must allocate position capacity for n elements. Never gather using unvalidated arbitrary positions or treat a duplicate as a unique row unless that is the contract.",
        "prediction": "Predict selected IDs, count and sum independently.",
        "question": "If position 5 is selected, which ID is gathered?",
        "choices": [
          "5",
          "60",
          "80"
        ],
        "answer": 1,
        "why": "The ID array at index 5 contains 60.",
        "tryit": "Change limit to 81. Predict IDs 30 50 40 80, count 4, sum 365.",
        "input": ""
      }
    }
  },
  "simd-dispatch": {
    "intro": "Choose supported instructions without changing the selection contract. Then compile and execute the actual editable C arithmetic, comparisons and filtered reduction with Wasm SIMD128.",
    "outcomes": [
      "Distinguish compile-time target support and runtime feature checks.",
      "Compare an actual packed predicate and forced scalar route.",
      "Explain fixed versus scalable vector widths.",
      "Run and inspect genuine Wasm SIMD128 arithmetic, signed/unsigned masks, safe tails and widened filtered reduction, with a separate scalar reference."
    ],
    "practicePlan": {
      "goal": "Compare scalar and supported target paths with a complete output oracle.",
      "tasks": [
        "Run the guarded native-path examples and inspect the target/path distinction.",
        "Use this same lesson editor, not the portable command workspace. Run the Wasm SIMD128 arithmetic, signed/unsigned mask and selection/reduction examples with REPORT_PATH. Force the scalar source branch and check identical outputs. Record the current module digest or download the compiled module before changing the draft.",
        "In the final example change limit to 0 and compare every prefix, then try an empty and all-selected column."
      ],
      "checks": [
        "Scalar and selected path agree in every row position, count and exact widened sum.",
        "On the qualifying Wasm target the vector path runs for full groups; the portable outcome is explicitly distinguished.",
        "No read or write crosses the exact-sized allocations. No speed or hardware observation is inferred from a model, compiler flag or browser timing."
      ],
      "example": "simd-dispatch-6"
    },
    "topics": {
      "1": {
        "intro": "An intrinsic is implementation-specific, so keep the portable C predicate available.",
        "explanation": "On the guarded GCC/Clang x86-64 target, SSE2 is a baseline feature. The complete four-element input is copied into a vector object with memcpy, avoiding a stricter alignment assumption. Compare signed int32 lanes using greater-than or equality, then extract the four sign bits. The scalar path is also executed for every prefix. AVX2 has eight int32 lanes in a 256-bit vector but is not a baseline x86-64 feature: an AVX2 implementation needs an independently compiled target function and runtime support detection including OS vector-state support; this example never executes AVX2.",
        "code": "#include <stdint.h>\n#include <stddef.h>\n#include <stdio.h>\n#include <stdbool.h>\n#include <string.h>\n\n#ifdef REPORT_PATH\nstatic size_t packed_entries;\n#endif\n\n#if defined(__x86_64__) && (defined(__GNUC__) || defined(__clang__)) && !defined(FORCE_PORTABLE)\n#include <emmintrin.h>\n#define HAVE_SSE2_BASELINE 1\n#endif\n\nstatic unsigned scalar_mask(const int32_t *p, int32_t limit) {\n    unsigned bits = 0;\n    for (size_t k = 0; k < 4; ++k)\n        if (p[k] >= limit) bits |= 1u << k;\n    return bits;\n}\n\nstatic unsigned target_mask(const int32_t *p, int32_t limit) {\n#ifdef HAVE_SSE2_BASELINE\n#ifdef REPORT_PATH\n    ++packed_entries;\n#endif\n    __m128i values;\n    memcpy(&values,p,sizeof values);\n    __m128i threshold = _mm_set1_epi32(limit);\n    __m128i selected = _mm_or_si128(_mm_cmpgt_epi32(values,threshold),\n                                    _mm_cmpeq_epi32(values,threshold));\n    return (unsigned)_mm_movemask_ps(_mm_castsi128_ps(selected));\n#else\n    return scalar_mask(p,limit);\n#endif\n}\n#ifdef REPORT_PATH\nstatic const char *capability_name(void) {\n#ifdef HAVE_SSE2_BASELINE\n    return \"SSE2 x86-64 baseline\";\n#else\n    return \"portable scalar\";\n#endif\n}\n#endif\n\nstatic size_t select_rows(const int32_t *p, size_t n, int32_t limit,\n                          size_t *out, bool force_scalar) {\n    size_t count = 0, i = 0;\n    for (; n-i >= 4; i += 4) {\n        unsigned mask = force_scalar ? scalar_mask(p+i,limit) : target_mask(p+i,limit);\n        for (size_t k = 0; k < 4; ++k)\n            if (mask & (1u << k)) out[count++] = i+k;\n    }\n    for (; i < n; ++i) if (p[i] >= limit) out[count++] = i;\n    return count;\n}\nint main(void) {\n    const int32_t scores[] = {90,20,90,0,100,80,79,85,80};\n    const int32_t limit = 80;\n    size_t a[9], b[9];\n#ifdef REPORT_PATH\n    size_t packed_auto = 0, packed_forced = 0;\n#endif\n    for (size_t n = 0; n <= 9; ++n) {\n#ifdef REPORT_PATH\n        size_t before = packed_entries;\n#endif\n        size_t na = select_rows(scores,n,limit,a,true);\n#ifdef REPORT_PATH\n        packed_forced += packed_entries - before;\n        before = packed_entries;\n#endif\n        size_t nb = select_rows(scores,n,limit,b,false);\n#ifdef REPORT_PATH\n        packed_auto += packed_entries - before;\n#endif\n        if (na != nb) return 1;\n        for (size_t k = 0; k < na; ++k) if (a[k] != b[k]) return 1;\n        printf(\"n=%zu:\",n);\n        for (size_t k = 0; k < nb; ++k) printf(\" %zu\",b[k]);\n        puts(\"\");\n    }\n#ifdef REPORT_PATH\n    printf(\"capability=%s packed-auto=%zu packed-forced=%zu\\n\",\n           capability_name(), packed_auto, packed_forced);\n#endif\n    return 0;\n}\n",
        "expected": "n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4 5\nn=7: 0 2 4 5\nn=8: 0 2 4 5 7\nn=9: 0 2 4 5 7 8",
        "walkthrough": "The packed comparison yields all-one or all-zero lanes; extracting their sign bits produces a mask. For every count zero through nine, both implementations must produce the same original positions. The independent expected listing checks every emitted position. REPORT_PATH reports target capability separately from actual packed-kernel entries. For prefixes zero through nine, a supported automatic path enters the packed kernel 8 times; the forced scalar path enters zero times. An unsupported target reports zero packed entries for both. Entry counts describe calls in this program, not measured instruction throughput.",
        "pitfall": "Never globally enable AVX2 in a binary intended to run on baseline machines, and do not load a full vector from a short tail. The inline browser compiler can choose the scalar preprocessor path.",
        "prediction": "Predict the complete n=9 index list.",
        "question": "Why does this code guard the SSE2 header and function?",
        "choices": [
          "To make all targets x86-64",
          "To use a portable path on other targets",
          "To ignore the tail"
        ],
        "answer": 1,
        "why": "Only the explicitly supported target builds and uses the SSE2 branch.",
        "tryit": "Change limit to 81; predict n=9: 0 2 4 7.",
        "input": "",
        "guide": [
          {
            "title": "Native path observation",
            "body": "Use the guest compiler target, then build both paths with actual diagnostics. The guest is emulated, not a measurement of a physical CPU. Compare capability with packed-auto and packed-forced counts. A supported capability alone does not prove the packed function was entered.",
            "command": "cc -dumpmachine\nd=$(mktemp -d)\ncc -std=c17 -O2 -DREPORT_PATH native/examples/simd-dispatch-1.c -o \"$d/auto\"\n\"$d/auto\"\ncc -std=c17 -O2 -DREPORT_PATH -DFORCE_PORTABLE native/examples/simd-dispatch-1.c -o \"$d/scalar\"\n\"$d/scalar\""
          }
        ]
      },
      "2": {
        "profile": "wasm-simd128",
        "intro": "The same predicate can use different instruction families, but only when the compilation and execution environment support them.",
        "explanation": "The AArch64 NEON path is compiled only for a NEON-enabled target; the Wasm path only for a SIMD-enabled Wasm module. This lesson selects the local Clang/LLD 22.1.8 WebAssembly compiler profile (wasm32-wasi, -msimd128, -O0; about 28 MB additional download on first use unless saved offline). The other inline lessons and the command workspace retain their original portable compiler. A browser engine must support the module feature before instantiation; the runner checks that separately and compiles your current C with the original portable profile if the engine lacks SIMD128. The target label and module SHA-256 in Console identify the new compilation, not the branch actually entered. SVE is scalable: the number of lanes is determined by the active vector length, and predication can handle a partial suffix. This example has no SVE or AVX execution, and its four-lane model cannot stand in for scalable hardware.",
        "code": "#include <stdint.h>\n#include <stddef.h>\n#include <stdio.h>\n#include <stdbool.h>\n#include <string.h>\n\n#ifdef REPORT_PATH\nstatic size_t packed_entries;\n#endif\n\n#if defined(__aarch64__) && defined(__ARM_NEON) && !defined(FORCE_PORTABLE)\n#include <arm_neon.h>\n#define HAVE_NEON 1\n#elif defined(__wasm_simd128__) && !defined(FORCE_PORTABLE)\n#include <wasm_simd128.h>\n#define HAVE_WASM_SIMD 1\n#endif\n\nstatic unsigned scalar_mask(const int32_t *p, int32_t limit) {\n    unsigned bits = 0;\n    for (size_t k = 0; k < 4; ++k)\n        if (p[k] >= limit) bits |= 1u << k;\n    return bits;\n}\n\nstatic unsigned target_mask(const int32_t *p, int32_t limit) {\n#ifdef HAVE_NEON\n#ifdef REPORT_PATH\n    ++packed_entries;\n#endif\n    uint32x4_t selected = vcgeq_s32(vld1q_s32(p),vdupq_n_s32(limit));\n    uint32_t lanes[4];\n    vst1q_u32(lanes,selected);\n    unsigned mask = 0;\n    for (size_t k = 0; k < 4; ++k) if (lanes[k]) mask |= 1u << k;\n    return mask;\n#elif defined(HAVE_WASM_SIMD)\n#ifdef REPORT_PATH\n    ++packed_entries;\n#endif\n    v128_t selected = wasm_i32x4_ge(wasm_v128_load(p),wasm_i32x4_splat(limit));\n    return (unsigned)wasm_i32x4_bitmask(selected);\n#else\n    return scalar_mask(p,limit);\n#endif\n}\n#ifdef REPORT_PATH\nstatic const char *capability_name(void) {\n#ifdef HAVE_NEON\n    return \"NEON target\";\n#elif defined(HAVE_WASM_SIMD)\n    return \"Wasm SIMD target\";\n#else\n    return \"portable scalar\";\n#endif\n}\n#endif\n\nstatic size_t select_rows(const int32_t *p, size_t n, int32_t limit,\n                          size_t *out, bool force_scalar) {\n    size_t count = 0, i = 0;\n    for (; n-i >= 4; i += 4) {\n        unsigned mask = force_scalar ? scalar_mask(p+i,limit) : target_mask(p+i,limit);\n        for (size_t k = 0; k < 4; ++k)\n            if (mask & (1u << k)) out[count++] = i+k;\n    }\n    for (; i < n; ++i) if (p[i] >= limit) out[count++] = i;\n    return count;\n}\nint main(void) {\n    const int32_t scores[] = {90,20,90,0,100,80,79,85,80};\n    const int32_t limit = 80;\n    size_t a[9], b[9];\n#ifdef REPORT_PATH\n    size_t packed_auto = 0, packed_forced = 0;\n#endif\n    for (size_t n = 0; n <= 9; ++n) {\n#ifdef REPORT_PATH\n        size_t before = packed_entries;\n#endif\n        size_t na = select_rows(scores,n,limit,a,true);\n#ifdef REPORT_PATH\n        packed_forced += packed_entries - before;\n        before = packed_entries;\n#endif\n        size_t nb = select_rows(scores,n,limit,b,false);\n#ifdef REPORT_PATH\n        packed_auto += packed_entries - before;\n#endif\n        if (na != nb) return 1;\n        for (size_t k = 0; k < na; ++k) if (a[k] != b[k]) return 1;\n        printf(\"n=%zu:\",n);\n        for (size_t k = 0; k < nb; ++k) printf(\" %zu\",b[k]);\n        puts(\"\");\n    }\n#ifdef REPORT_PATH\n    printf(\"capability=%s packed-auto=%zu packed-forced=%zu\\n\",\n           capability_name(), packed_auto, packed_forced);\n#endif\n    return 0;\n}\n",
        "expected": "n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4 5\nn=7: 0 2 4 5\nn=8: 0 2 4 5 7\nn=9: 0 2 4 5 7 8",
        "walkthrough": "NEON compares four signed 32-bit lanes and stores the result lane flags; Wasm SIMD uses a bitmask instruction. Both translate lane bits exactly as the SSE2 example does, while the ordinary C fallback has no ISA-specific header. For the inline experiment, insert <code>#define REPORT_PATH 1</code> on the first line and run. REPORT_PATH reports target capability separately from actual packed-kernel entries. For prefixes zero through nine, a supported automatic path enters the packed kernel 8 times; the forced scalar path enters zero times. An unsupported target reports zero packed entries for both. Add <code>#define FORCE_PORTABLE 1</code> above the first line to force the scalar source branch; the positions must remain identical and both entry counts must become zero. Entry counts describe calls in this program, not measured instruction throughput.",
        "pitfall": "A compile-time macro says what the compilation target permits; it is not a general runtime CPU feature probe. Do not run a target-specific module on an unsupported engine or infer physical measurements from an emulator.",
        "prediction": "Predict whether the equality at index 8 changes when switching instruction families.",
        "question": "What is different about SVE?",
        "choices": [
          "It always has four lanes",
          "Its active vector length is scalable",
          "It changes the predicate to strict greater-than"
        ],
        "answer": 1,
        "why": "Scalable vectors do not fix the number of int32 lanes at four.",
        "tryit": "Change limit to 81. Predict the same n=9: 0 2 4 7 on every supported path.",
        "input": "",
        "guide": [
          {
            "title": "Observe the compiled target and portable path",
            "body": "These commands run the actual guest compiler target. A displayed scalar route does not demonstrate NEON or Wasm SIMD execution; those need the appropriate supported compiler and execution environment. Compare capability with packed-auto and packed-forced counts. A supported capability alone does not prove the packed function was entered.",
            "command": "cc -dumpmachine\nd=$(mktemp -d)\ncc -std=c17 -O2 -DREPORT_PATH native/examples/simd-dispatch-2.c -o \"$d/auto\"\n\"$d/auto\"\ncc -std=c17 -O2 -DREPORT_PATH -DFORCE_PORTABLE native/examples/simd-dispatch-2.c -o \"$d/scalar\"\n\"$d/scalar\""
          }
        ],
        "orientation": "Use this lesson editor for the Wasm SIMD128 profile. <strong>Copy to portable command workspace</strong> in Editor tools copies only your C source; that workspace uses Clang 8.0.1 and runs the scalar fallback, not this SIMD128 profile. Source export remains ordinary editable C. Console shows the engine decision, target and current module digest after a successful run. Before editing again, record the digest or choose <strong>Download compiled Wasm</strong> to save the exact module. This button is only available for the current successful SIMD128-target run. Use Recorded compiler instruction evidence below this editor for the REPORT_PATH builds; a digest identifies bytes, not a particular instruction or executed branch.",
        "artifact": {
          "href": "compiler/simd/QUALIFIED-INSTRUCTIONS.md",
          "label": "Recorded compiler instruction evidence"
        }
      },
      "3": {
        "intro": "An optional x86 feature must be detected before entering its specialized function.",
        "explanation": "GCC and Clang on x86-64 can compile an individually targeted AVX2 function. Keep the rest of the program at the baseline target. The compiler CPU-support builtin checks AVX2 availability on the running environment, including operating-system vector-state support. Only a true result permits the specialized call. A separate forced portable build omits the target function entirely. Eight int32 lanes fit in a 256-bit vector; only complete groups enter the function.",
        "code": "#include <stdint.h>\n#include <stddef.h>\n#include <stdio.h>\n#include <stdbool.h>\n#include <string.h>\n\n\n#ifdef REPORT_PATH\nstatic size_t packed_entries;\n#endif\n\n#if defined(__x86_64__) && (defined(__GNUC__) || defined(__clang__)) && !defined(FORCE_PORTABLE)\n#include <immintrin.h>\n#define CAN_BUILD_AVX2 1\n#endif\nstatic unsigned scalar_mask(const int32_t *p, int32_t limit) {\n    unsigned bits = 0;\n    for (size_t k = 0; k < 8; ++k)\n        if (p[k] >= limit) bits |= 1u << k;\n    return bits;\n}\n#ifdef CAN_BUILD_AVX2\n__attribute__((target(\"avx2\")))\nstatic unsigned avx2_mask(const int32_t *p, int32_t limit) {\n#ifdef REPORT_PATH\n    ++packed_entries;\n#endif\n    __m256i values;\n    memcpy(&values,p,sizeof values);\n    __m256i threshold = _mm256_set1_epi32(limit);\n    __m256i selected = _mm256_or_si256(_mm256_cmpgt_epi32(values,threshold),\n                                      _mm256_cmpeq_epi32(values,threshold));\n    return (unsigned)_mm256_movemask_ps(_mm256_castsi256_ps(selected));\n}\n#endif\nstatic bool avx2_available(void) {\n#ifdef CAN_BUILD_AVX2\n    return __builtin_cpu_supports(\"avx2\") != 0;\n#else\n    return false;\n#endif\n}\nstatic size_t select_rows(const int32_t *p, size_t n, int32_t limit,\n                          size_t *out, bool force_scalar) {\n    size_t count = 0, i = 0;\n    bool use_avx2 = !force_scalar && avx2_available();\n    for (; n-i >= 8; i += 8) {\n        unsigned mask;\n#ifdef CAN_BUILD_AVX2\n        if (use_avx2) mask = avx2_mask(p+i,limit);\n        else\n#else\n        (void)use_avx2;\n#endif\n        mask = scalar_mask(p+i,limit);\n        for (size_t k = 0; k < 8; ++k)\n            if (mask & (1u << k)) out[count++] = i+k;\n    }\n    for (; i < n; ++i) if (p[i] >= limit) out[count++] = i;\n    return count;\n}\n#ifdef REPORT_PATH\nstatic const char *capability_name(void) {\n    return avx2_available() ? \"AVX2 runtime supported\" : \"portable scalar\";\n}\n#endif\nint main(void) {\n    const int32_t scores[] = {90,20,90,0,100,80,79,85,80};\n    const int32_t limit = 80;\n    size_t a[9], b[9];\n#ifdef REPORT_PATH\n    size_t packed_auto = 0, packed_forced = 0;\n#endif\n    for (size_t n = 0; n <= 9; ++n) {\n#ifdef REPORT_PATH\n        size_t before = packed_entries;\n#endif\n        size_t na = select_rows(scores,n,limit,a,true);\n#ifdef REPORT_PATH\n        packed_forced += packed_entries - before;\n        before = packed_entries;\n#endif\n        size_t nb = select_rows(scores,n,limit,b,false);\n#ifdef REPORT_PATH\n        packed_auto += packed_entries - before;\n#endif\n        if (na != nb) return 1;\n        for (size_t k = 0; k < na; ++k) if (a[k] != b[k]) return 1;\n        printf(\"n=%zu:\",n);\n        for (size_t k = 0; k < nb; ++k) printf(\" %zu\",b[k]);\n        puts(\"\");\n    }\n#ifdef REPORT_PATH\n    printf(\"capability=%s packed-auto=%zu packed-forced=%zu\\n\",\n           capability_name(), packed_auto, packed_forced);\n#endif\n    return 0;\n}\n",
        "expected": "n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4 5\nn=7: 0 2 4 5\nn=8: 0 2 4 5 7\nn=9: 0 2 4 5 7 8",
        "walkthrough": "For n=9, one eight-element group and one scalar tail fit. The selected positions must match the independent literal result whether the specialized branch runs or not. For n below eight, no specialized call is needed. The ordinary reference is exercised on every prefix. REPORT_PATH reports target capability separately from actual packed-kernel entries. For prefixes zero through nine, a supported automatic path enters the packed kernel 2 times; the forced scalar path enters zero times. An unsupported target reports zero packed entries for both. Entry counts describe calls in this program, not measured instruction throughput.",
        "pitfall": "Do not compile the entire program with -mavx2 or assume it is safe merely because the compiler accepted an intrinsic. The target attribute and the runtime gate serve different roles. A compiler or platform outside this guard uses the scalar fallback.",
        "prediction": "Predict the full list for n=8 and n=9 before running.",
        "question": "When may the AVX2 function be called?",
        "choices": [
          "Whenever the header compiles",
          "Only for a complete group after runtime support was detected",
          "For every partial tail"
        ],
        "answer": 1,
        "why": "The runtime gate and the full-width bound are both necessary.",
        "tryit": "Change limit to 81; compare all prefix outputs and predict n=9: 0 2 4 7.",
        "input": "",
        "guide": [
          {
            "title": "Check actual optional feature dispatch",
            "body": "Build at the default target, then inspect both the automatically selected and forced portable routes. An emulated guest may report unavailable despite a host supporting AVX2. Do not add -mavx2 globally. Compare capability with packed-auto and packed-forced counts. A supported capability alone does not prove the packed function was entered.",
            "command": "cc -dumpmachine\nd=$(mktemp -d)\ncc -std=c17 -O2 -DREPORT_PATH native/examples/simd-dispatch-3.c -o \"$d/auto\"\n\"$d/auto\"\ncc -std=c17 -O2 -DREPORT_PATH -DFORCE_PORTABLE native/examples/simd-dispatch-3.c -o \"$d/scalar\"\n\"$d/scalar\""
          }
        ]
      },
      "4": {
        "intro": "Run genuine fixed-width Wasm SIMD: add four unsigned 32-bit values at a time, then finish any leftover elements.",
        "explanation": "Before this lesson, try <a href=\"#/chapter/simd-lanes/2\">the portable batch and tail model</a>. Wasm SIMD128 has 128 bits per vector value: four 32-bit lanes, eight 16-bit lanes or sixteen 8-bit lanes, depending on the instruction. In C, the Clang header <code>wasm_simd128.h</code> provides intrinsics (functions mapped by the compiler to particular operations). The current edited code compiles locally to a Wasm module with <code>-msimd128 -O0</code>; the engine support check chooses the target, not the source result. Unlike native SSE2/AVX or AArch64 NEON, Wasm is a virtual instruction set. SVE and RISC-V RVV can use scalable vector lengths, so do not infer their lane count from this example. The ordinary C fallback remains runnable when SIMD128 is unavailable. The first run may fetch about 28 MB of additional compiler files; saving the offline course includes these files. No server compiles your C.",
        "walkthrough": "The scalar helper computes an unsigned 32-bit sum using a wider unsigned intermediate. The vector kernel reads exactly four initialized elements from each input, adds corresponding lanes modulo 2^32, and stores all four results. Only enter the loop while n−i is at least four; the remaining elements use scalar addition. Each prefix has an exactly sized allocation including the zero case, which passes null pointers without dereferencing them. The aligned arrays at the end have a one-element offset to demonstrate that vector load/store does not require 16-byte alignment, only valid bytes. The original outputs include unsigned wrap at positions 0, 3 and 6.",
        "pitfall": "A Wasm vector integer add wraps modulo the lane width. Ordinary C signed overflow remains undefined; do not replace the unsigned domain with signed arithmetic. Unaligned does not mean out-of-bounds. Do not use a 16-byte load for a three-element tail. Browser timings include compiler and engine startup and are not physical CPU throughput.",
        "prediction": "Predict the first, fourth and seventh results. How many full vector groups fit across all lengths zero to nine, plus the offset test?",
        "question": "Why is there a separate scalar suffix after the full vector loop?",
        "choices": [
          "Wasm can add only positive values",
          "A full vector load could read past a short input",
          "Every vector is necessarily 256 bits"
        ],
        "answer": 1,
        "why": "Only the complete group has four valid elements; the scalar loop reads and writes the remaining elements individually.",
        "tryit": "Run the starter. Change the first 2 in b to 1 and predict the new n=9 line: 0 0 10 8 6 16 0 5 9. Add #define REPORT_PATH 1 on the first line; on the SIMD128 profile expect vector batches=9, on the portable profile 0. Add #define FORCE_PORTABLE 1 on a separate first line and verify the same edited values and zero vector batches. Restore the starter when finished.",
        "extension": "Try replacing the vector addition intrinsic with wasm_i32x4_sub. On a supporting engine the reference comparison fails; recover the add. Record the original module digest before editing, then compare with the digest for the changed C. Download either exact successful module if you want to inspect it later. A changed hash alone does not prove specialized instructions; the recorded WABT instruction evidence and the runtime path count are separate checks.",
        "expected": "n=0:\nn=1: 1\nn=2: 1 0\nn=3: 1 0 10\nn=4: 1 0 10 8\nn=5: 1 0 10 8 6\nn=6: 1 0 10 8 6 16\nn=7: 1 0 10 8 6 16 0\nn=8: 1 0 10 8 6 16 0 5\nn=9: 1 0 10 8 6 16 0 5 9\noffset: 6 8 10 12",
        "profile": "wasm-simd128",
        "code": "#include <stdint.h>\n#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <stddef.h>\n\n#if defined(__wasm_simd128__) && !defined(FORCE_PORTABLE)\n#include <wasm_simd128.h>\n#define PACKED 1\n#else\n#define PACKED 0\n#endif\n\n/* Unsigned sum modulo 2^32, with no signed overflow. */\nstatic uint32_t scalar_add(uint32_t a, uint32_t b) {\n    return (uint32_t)((uint64_t)a + b);\n}\n\nstatic size_t add(const uint32_t *a, const uint32_t *b,\n                  uint32_t *out, size_t n) {\n    size_t i = 0, packed = 0;\n#if PACKED\n    for (; n-i >= 4; i += 4) {\n        v128_t x = wasm_v128_load(a+i);\n        v128_t y = wasm_v128_load(b+i);\n        wasm_v128_store(out+i, wasm_i32x4_add(x,y));\n        ++packed;\n    }\n#endif\n    for (; i < n; ++i) out[i] = scalar_add(a[i],b[i]);\n    return packed;\n}\n\nint main(void) {\n    const uint32_t a[] = {UINT32_MAX,0,7,9,1,8,UINT32_MAX,5,6};\n    const uint32_t b[] = {2,0,3,UINT32_MAX,5,8,1,0,3};\n    size_t batches = 0;\n    for (size_t n = 0; n <= sizeof a/sizeof a[0]; ++n) {\n        /* Three exact-size allocations; zero length makes no accesses. */\n        uint32_t *x = n ? malloc(n*sizeof *x) : NULL;\n        uint32_t *y = n ? malloc(n*sizeof *y) : NULL;\n        uint32_t *out = n ? malloc(n*sizeof *out) : NULL;\n        if (n && (!x || !y || !out)) {\n            free(x); free(y); free(out); return 1;\n        }\n        for (size_t i = 0; i < n; ++i) { x[i]=a[i]; y[i]=b[i]; }\n        size_t packed = add(x,y,out,n);\n        int ok = packed == (PACKED ? n/4 : 0);\n        batches += packed;\n        printf(\"n=%zu:\",n);\n        for (size_t i = 0; i < n; ++i) {\n            if (out[i] != scalar_add(a[i],b[i])) ok = 0;\n            printf(\" %\" PRIu32,out[i]);\n        }\n        puts(\"\");\n        free(x); free(y); free(out);\n        if (!ok) return 1;\n    }\n    /* Four-byte-aligned data, deliberately not aligned to sixteen bytes. */\n    _Alignas(16) uint32_t x[5] = {99,1,2,3,4};\n    _Alignas(16) uint32_t y[5] = {99,5,6,7,8};\n    _Alignas(16) uint32_t z[5] = {99,0,0,0,0};\n    size_t packed = add(x+1,y+1,z+1,4);\n    if (packed != (PACKED ? 1u : 0u) || z[0] != 99) return 1;\n    for (size_t i = 1; i <= 4; ++i)\n        if (z[i] != scalar_add(x[i],y[i])) return 1;\n    printf(\"offset: %\" PRIu32 \" %\" PRIu32 \" %\" PRIu32 \" %\" PRIu32 \"\\n\",\n           z[1],z[2],z[3],z[4]);\n    batches += packed;\n#ifdef REPORT_PATH\n    printf(\"SIMD128 compiled=%d vector batches=%zu\\n\",PACKED,batches);\n#else\n    (void)batches;\n#endif\n    return 0;\n}\n",
        "input": "",
        "orientation": "Use this lesson editor for the Wasm SIMD128 profile. <strong>Copy to portable command workspace</strong> in Editor tools copies only your C source; that workspace uses Clang 8.0.1 and runs the scalar fallback, not this SIMD128 profile. Source export remains ordinary editable C. Console shows the engine decision, target and current module digest after a successful run. Before editing again, record the digest or choose <strong>Download compiled Wasm</strong> to save the exact module. This button is only available for the current successful SIMD128-target run. Use Recorded compiler instruction evidence below this editor for the REPORT_PATH builds; a digest identifies bytes, not a particular instruction or executed branch.",
        "artifact": {
          "href": "compiler/simd/QUALIFIED-INSTRUCTIONS.md",
          "label": "Recorded compiler instruction evidence"
        }
      },
      "5": {
        "intro": "Interpret the same 32-bit patterns with signed and unsigned comparisons, and convert vector flags to an ordinary integer mask.",
        "explanation": "This builds on <a href=\"#/chapter/simd-dispatch/4\">the fixed four-lane Wasm arithmetic example</a> and <a href=\"#/chapter/simd-memory/2\">the mask model</a>. SIMD integer lanes are bit patterns; the comparison instruction determines signed or unsigned interpretation. A signed comparison at threshold −1 accepts −1 and values above it. Converting a negative signed 32-bit value to uint32_t gives its modulo-2^32 value, so the same 32-bit patterns can compare above 2147483648 in the unsigned domain. The intrinsics <code>wasm_i32x4_ge</code> and <code>wasm_u32x4_ge</code> produce all-one or zero lanes, and <code>wasm_i32x4_bitmask</code> extracts one sign bit per lane. That mask has four bits. Bit 0 represents the first lane, bit 3 the fourth; shifting by i maps local lane bits to the original row positions.",
        "walkthrough": "For n=4, the signed comparison accepts positions 1, 2 and 3 (0x00e). The unsigned comparison accepts positions 0 and 1 (0x003). Each full group shifts its local four-bit mask into the nine-position result; the scalar tail sets just the individual bits. The independent oracle enumerates positions directly from the original values instead of calling the mask function again. All lengths have exactly sized input, and the fixture has at most nine elements so shifts stay inside the unsigned type.",
        "pitfall": "Do not interpret the mask as a new array of IDs. It is a set of original positions. Never shift by a count equal to or larger than the integer type width; the accumulated bitset works only under this small fixture bound. Distinct signed and unsigned comparisons can produce different answers even for the same bits.",
        "prediction": "For n=4 predict both hexadecimal masks. Which bit is set for INT32_MIN in the unsigned interpretation?",
        "question": "The lowest bit of a four-lane comparison mask means what?",
        "choices": [
          "The first lane passed the chosen comparison",
          "The first lane has value 1",
          "The vector contains at least one negative value"
        ],
        "answer": 0,
        "why": "The bitmask instruction extracts position-specific truth bits from the all-one or zero comparison lanes.",
        "tryit": "Change signed_limit from -1 to 0; predict the n=9 signed mask 0x0ac while unsigned stays 0x153. Run again. Add #define REPORT_PATH 1 and verify vector batches=8 on the SIMD128 target, or 0 on a portable build. Add #define FORCE_PORTABLE 1 to force the scalar path and compare the edited masks.",
        "extension": "Change unsigned_limit from UINT32_C(2147483648) to UINT32_MAX. Predict unsigned mask 0x102 for n=9, which selects exactly the two -1 patterns. Run to test both comparisons.",
        "expected": "n=0 signed=0x000 unsigned=0x000\nn=1 signed=0x000 unsigned=0x001\nn=2 signed=0x002 unsigned=0x003\nn=3 signed=0x006 unsigned=0x003\nn=4 signed=0x00e unsigned=0x003\nn=5 signed=0x00e unsigned=0x013\nn=6 signed=0x02e unsigned=0x013\nn=7 signed=0x02e unsigned=0x053\nn=8 signed=0x0ae unsigned=0x053\nn=9 signed=0x1ae unsigned=0x153",
        "profile": "wasm-simd128",
        "code": "#include <stdint.h>\n#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <stddef.h>\n\n#if defined(__wasm_simd128__) && !defined(FORCE_PORTABLE)\n#include <wasm_simd128.h>\n#define PACKED 1\n#else\n#define PACKED 0\n#endif\n\nstruct masks { unsigned signed_bits, unsigned_bits; size_t packed; };\n\n/* The fixture has at most nine elements: its masks fit in unsigned. */\nstatic struct masks compare(const int32_t *p, size_t n,\n                            int32_t s, uint32_t u) {\n    struct masks m = {0,0,0};\n    size_t i = 0;\n#if PACKED\n    for (; n-i >= 4; i += 4) {\n        v128_t x = wasm_v128_load(p+i);\n        unsigned sm = (unsigned)wasm_i32x4_bitmask(\n            wasm_i32x4_ge(x,wasm_i32x4_splat(s)));\n        unsigned um = (unsigned)wasm_i32x4_bitmask(\n            wasm_u32x4_ge(x,wasm_u32x4_splat(u)));\n        m.signed_bits |= sm << i;\n        m.unsigned_bits |= um << i;\n        ++m.packed;\n    }\n#endif\n    for (; i < n; ++i) {\n        if (p[i] >= s) m.signed_bits |= 1u << i;\n        if ((uint32_t)p[i] >= u) m.unsigned_bits |= 1u << i;\n    }\n    return m;\n}\n\nint main(void) {\n    const int32_t values[] = {INT32_MIN,-1,0,INT32_MAX,-2,1,-3,7,-1};\n    const int32_t signed_limit = -1;\n    const uint32_t unsigned_limit = UINT32_C(2147483648);\n    size_t batches = 0;\n    for (size_t n = 0; n <= sizeof values/sizeof values[0]; ++n) {\n        int32_t *p = n ? malloc(n*sizeof *p) : NULL;\n        if (n && !p) return 1;\n        for (size_t i = 0; i < n; ++i) p[i] = values[i];\n        const struct masks m = compare(p,n,signed_limit,unsigned_limit);\n        unsigned a = 0, b = 0;\n        /* Independent scalar oracle, not a second call to compare(). */\n        for (size_t i = 0; i < n; ++i) {\n            if (values[i] >= signed_limit) a |= 1u << i;\n            if ((uint32_t)values[i] >= unsigned_limit) b |= 1u << i;\n        }\n        free(p);\n        if (m.signed_bits != a || m.unsigned_bits != b ||\n            m.packed != (PACKED ? n/4 : 0)) return 1;\n        printf(\"n=%zu signed=0x%03x unsigned=0x%03x\\n\",n,m.signed_bits,m.unsigned_bits);\n        batches += m.packed;\n    }\n#ifdef REPORT_PATH\n    printf(\"SIMD128 compiled=%d vector batches=%zu\\n\",PACKED,batches);\n#else\n    (void)batches;\n#endif\n    return 0;\n}\n",
        "input": "",
        "orientation": "Use this lesson editor for the Wasm SIMD128 profile. <strong>Copy to portable command workspace</strong> in Editor tools copies only your C source; that workspace uses Clang 8.0.1 and runs the scalar fallback, not this SIMD128 profile. Source export remains ordinary editable C. Console shows the engine decision, target and current module digest after a successful run. Before editing again, record the digest or choose <strong>Download compiled Wasm</strong> to save the exact module. This button is only available for the current successful SIMD128-target run. Use Recorded compiler instruction evidence below this editor for the REPORT_PATH builds; a digest identifies bytes, not a particular instruction or executed branch.",
        "artifact": {
          "href": "compiler/simd/QUALIFIED-INSTRUCTIONS.md",
          "label": "Recorded compiler instruction evidence"
        }
      },
      "6": {
        "intro": "Filter a copied score column using SIMD masks, keep the original row identity and sum selected values without 32-bit overflow.",
        "explanation": "Continue from <a href=\"#/chapter/simd-dispatch/5\">signed comparison masks</a>, <a href=\"#/chapter/simd-selection/2\">stable IDs and reduction</a> and <a href=\"#/chapter/simd-reductions/1\">wider accumulators</a>. The example represents a bounded copied column, not a second database implementation. The <a href=\"#/chapter/richer-queries\">Advanced TinyDB query chapter</a> subsequently builds on the learner-owned column snapshot. For a four-element group, the comparison mask selects scores; walking the bits in ascending order appends the original positions. A bitwise AND keeps passing score bits and turns rejected lanes into zero. Before summing, sign-extend four 32-bit lanes into two pairs of signed 64-bit lanes, then add the pairs and extract the two partial sums. Here at most nine signed 32-bit scores are included, so every intermediate and total fits int64_t. A 32-bit lane sum could wrap and silently corrupt the result. The tail checks remaining elements one by one.",
        "walkthrough": "The first four scores are INT32_MAX, -1, INT32_MIN and 0. At limit −1 positions 0, 1 and 3 pass, but position 2 does not. Their sum is 2147483646. The next group adds the second maximum score, 5 and −1, so the n=8 sum is beyond INT32_MAX. The ID array is not ordered by value; output order follows original row position. The scalar reference independently enumerates the selected positions and total and checks exact count, order, and sum before display. The dynamic allocation has only n scores and n output positions. The zero case allocates nothing.",
        "pitfall": "A partial group must not trigger a full load. A 32-bit integer accumulator is insufficient for the bounded fixture, and an arbitrary large column would need an explicitly checked wider bound or overflow policy. This is target-specific predicate-and-reduction practice, not evidence that a database query has already been vectorized. Only the actual guarded Wasm branch executes those instructions.",
        "prediction": "Predict n=4 IDs and sum. What happens to the total at n=5 when the second INT32_MAX is included?",
        "question": "Why widen each selected score before rather than after adding lanes?",
        "choices": [
          "To preserve the correct sum before a narrow sum can wrap",
          "To increase the number of 32-bit positions to eight",
          "To sort the IDs"
        ],
        "answer": 0,
        "why": "Widening after a narrow overflow loses information; the widened partial sums and bounded final sum are representable.",
        "tryit": "Change limit from -1 to 0. Predict n=9: ids 30 20 40 70 90, count 5, sum 4294967300. Run, then add #define REPORT_PATH 1 to see the path count (8 on a supported target, 0 on portable). Add #define FORCE_PORTABLE 1 and verify the same IDs, count and sum. A changed result or nonzero forced-path count is a failed check.",
        "extension": "Transfer into the same learner-owned TinyDB column snapshot using the Advanced TinyDB query chapter after its prerequisites. Keep row positions, count and checked aggregate as part of the contract. Do not replace the existing learner project with this bounded fixture. Compare a deliberately empty selection (limit INT32_MAX and all scores below it) and an all-selected case; check position order independently.",
        "expected": "n=0 ids: count=0 sum=0\nn=1 ids: 30 count=1 sum=2147483647\nn=2 ids: 30 10 count=2 sum=2147483646\nn=3 ids: 30 10 count=2 sum=2147483646\nn=4 ids: 30 10 20 count=3 sum=2147483646\nn=5 ids: 30 10 20 40 count=4 sum=4294967293\nn=6 ids: 30 10 20 40 count=4 sum=4294967293\nn=7 ids: 30 10 20 40 70 count=5 sum=4294967298\nn=8 ids: 30 10 20 40 70 80 count=6 sum=4294967297\nn=9 ids: 30 10 20 40 70 80 90 count=7 sum=4294967298",
        "profile": "wasm-simd128",
        "code": "#include <stdint.h>\n#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <stddef.h>\n\n#if defined(__wasm_simd128__) && !defined(FORCE_PORTABLE)\n#include <wasm_simd128.h>\n#define PACKED 1\n#else\n#define PACKED 0\n#endif\n\nstruct selection { size_t count, packed; int64_t sum; };\n\n/* At most nine input rows; a signed 64-bit sum cannot overflow. */\nstatic struct selection select_rows(const int32_t *scores, size_t n,\n                                    int32_t limit, size_t *positions) {\n    struct selection r = {0,0,0};\n    size_t i = 0;\n#if PACKED\n    for (; n-i >= 4; i += 4) {\n        v128_t x = wasm_v128_load(scores+i);\n        v128_t selected = wasm_i32x4_ge(x,wasm_i32x4_splat(limit));\n        unsigned bits = (unsigned)wasm_i32x4_bitmask(selected);\n        for (size_t k = 0; k < 4; ++k)\n            if (bits & (1u<<k)) positions[r.count++] = i+k;\n\n        /* Clear rejected lanes, sign-extend before adding. */\n        v128_t kept = wasm_v128_and(x,selected);\n        v128_t lo = wasm_i64x2_extend_low_i32x4(kept);\n        v128_t hi = wasm_i64x2_extend_high_i32x4(kept);\n        v128_t sums = wasm_i64x2_add(lo,hi);\n        r.sum += wasm_i64x2_extract_lane(sums,0)\n               + wasm_i64x2_extract_lane(sums,1);\n        ++r.packed;\n    }\n#endif\n    for (; i < n; ++i) {\n        if (scores[i] >= limit) {\n            positions[r.count++] = i;\n            r.sum += scores[i];\n        }\n    }\n    return r;\n}\n\nint main(void) {\n    const int32_t scores[] = {INT32_MAX,-1,INT32_MIN,0,INT32_MAX,-2,5,-1,1};\n    const int ids[] = {30,10,50,20,40,60,70,80,90};\n    const int32_t limit = -1;\n    size_t batches = 0;\n    for (size_t n = 0; n <= sizeof scores/sizeof scores[0]; ++n) {\n        int32_t *column = n ? malloc(n*sizeof *column) : NULL;\n        size_t *pos = n ? malloc(n*sizeof *pos) : NULL;\n        if (n && (!column || !pos)) { free(column); free(pos); return 1; }\n        for (size_t i = 0; i < n; ++i) column[i] = scores[i];\n        const struct selection r = select_rows(column,n,limit,pos);\n        /* Independent scalar reference checks count, original identity/order and sum. */\n        size_t count = 0;\n        int64_t sum = 0;\n        int ok = r.count <= n && r.packed == (PACKED ? n/4 : 0);\n        for (size_t i = 0; i < n; ++i) {\n            if (scores[i] >= limit) {\n                if (count >= r.count || pos[count] != i) ok = 0;\n                ++count;\n                sum += scores[i];\n            }\n        }\n        if (count != r.count || sum != r.sum) ok = 0;\n        if (ok) {\n            printf(\"n=%zu ids:\",n);\n            for (size_t j = 0; j < r.count; ++j) printf(\" %d\",ids[pos[j]]);\n            printf(\" count=%zu sum=%\" PRId64 \"\\n\",r.count,r.sum);\n        }\n        free(column); free(pos);\n        if (!ok) return 1;\n        batches += r.packed;\n    }\n#ifdef REPORT_PATH\n    printf(\"SIMD128 compiled=%d vector batches=%zu\\n\",PACKED,batches);\n#else\n    (void)batches;\n#endif\n    return 0;\n}\n",
        "input": "",
        "orientation": "Use this lesson editor for the Wasm SIMD128 profile. <strong>Copy to portable command workspace</strong> in Editor tools copies only your C source; that workspace uses Clang 8.0.1 and runs the scalar fallback, not this SIMD128 profile. Source export remains ordinary editable C. Console shows the engine decision, target and current module digest after a successful run. Before editing again, record the digest or choose <strong>Download compiled Wasm</strong> to save the exact module. This button is only available for the current successful SIMD128-target run. Use Recorded compiler instruction evidence below this editor for the REPORT_PATH builds; a digest identifies bytes, not a particular instruction or executed branch.",
        "artifact": {
          "href": "compiler/simd/QUALIFIED-INSTRUCTIONS.md",
          "label": "Recorded compiler instruction evidence"
        }
      }
    }
  }
};
