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
      "Keep a valid ordinary C fallback for overlapping operands.",
      "Contrast actual x86-64 System V and AArch64 AAPCS64 compiler listings from one valid C function."
    ],
    "practicePlan": {
      "goal": "Compare compiler decisions for two valid array loops.",
      "tasks": [
        "Run both readings and compare reference outputs.",
        "Use the documented compiler-report commands against both native examples. Record compiler identity and target.",
        "Change the starting value in the alias example from 1 to 10. Predict the second array before running.",
        "From the two-ISA reading, compare pointer/argument/result registers at -O0 and -O2 and distinguish native execution from cross assembly."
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
      },
      "3": {
        "code": "/* Only valid writable unsigned objects are passed to add_read. */\nunsigned add_read(unsigned *p, unsigned q) {\n    *p += q;\n    return *p;\n}\n\n#ifndef LISTING_ONLY\n#include <stdio.h>\nint main(void) {\n    unsigned value = 10;\n    unsigned result = add_read(&value,7);\n    printf(\"stored=%u returned=%u\\n\",value,result);\n    return 0;\n}\n#endif\n",
        "input": "",
        "intro": "The same valid C source has different register assignments and instruction spellings on x86-64 and AArch64.",
        "explanation": "Read <a href=\"#/architecture/pointer\">Pointer load/store</a> and <a href=\"#/architecture/call\">Function calls and return</a> first. Both use a recorded x86-64 System V listing and step through architectural state. Here, the unsigned add-and-read function updates a live writable object and returns its new value. Unsigned addition wraps when necessary. LISTING_ONLY omits just the driver and its standard library include so the identical function can be compiled for a second target without a foreign system library. A listing is not execution.",
        "expected": "stored=17 returned=17",
        "walkthrough": "The stored value and returned value must both be 17. On the recorded x86-64 Linux System V ABI the pointer arrives in RDI, the unsigned argument in ESI, and the unsigned result in EAX; on the AArch64 Linux AAPCS64 ABI these are X0, W1 and W0 respectively. The pointer is 64 bits, the unsigned object 32 bits on both recorded targets. The -O0 listings save incoming values on the stack; the -O2 listings reduce the work to register arithmetic and one memory update. In the separate caller example the x86 call saves the return address on the stack; AArch64 bl writes the link register X30 (a non-leaf function may save it). Both ABIs require suitable stack alignment at calls. AArch64 Linux is not every ARM ABI, and macOS uses platform-specific conventions; the exact listing and compiler flags matter.",
        "pitfall": "Do not identify an ISA with a particular ABI or assume a compiler must create a frame for every C function. The recorded cross-target assembly was not executed on ARM hardware. Browser Linux emulates a guest x86 target, inline compilation targets WebAssembly, and a native Linux VM does not prove physical performance.",
        "prediction": "If the starting value is 30 and the argument is 7, what must be returned and what must be stored on either target?",
        "question": "In the recorded AArch64 ABI, where does the unsigned result arrive?",
        "choices": [
          "W0",
          "RDI",
          "The first stack argument"
        ],
        "answer": 0,
        "why": "The recorded AAPCS64 convention returns this 32-bit unsigned value in W0. X0 initially held the pointer; the register may be reused.",
        "tryit": "Change value to 30 and predict stored=37 returned=37. Then inspect both -O0 and -O2 native/cross listings. Mark where the pointer lives, where the value loads/adds/stores, and how each result reaches the caller.",
        "guide": [
          {
            "title": "Read the two actual optimized functions",
            "body": "These are complete instruction bodies for Clang 19.1.7, -ffreestanding -std=c17 -Wall -Wextra -Wpedantic -Werror -O2 -DLISTING_ONLY, x86_64-linux-gnu and aarch64-linux-gnu. What: the x86 add reads the object as a memory operand; the ARM ldr reads it into W9 before register arithmetic and str writes it back. Why: the same C update and result can use different ISA operations. Trace the initial value 10 and the argument 7 to the returned register and stored object.",
            "command": "x86-64 System V · add_read\nmovl %esi, %eax\naddl (%rdi), %eax\nmovl %eax, (%rdi)\nretq\n\nAArch64 AAPCS64 · add_read\nldr w9, [x0]\nmov x8, x0\nadd w0, w9, w1\nstr w0, [x8]\nret"
          },
          {
            "title": "Compare the actual -O0 and -O2 stack use",
            "body": "At -O0 x86 uses RBP and spills both arguments; AArch64 explicitly reserves 16 bytes and saves X0 and W1. At -O2 neither leaf needs these argument spills. In the separate -O2 caller, x86 pushq supplies alignment space and callq pushes the continuation; AArch64 stp saves X29/X30 and bl places the continuation into X30. This evidence is not a trace of a physical CPU. Identify the return result in EAX/W0.",
            "command": "x86-64 -O0 excerpt\nmovq %rdi, -8(%rbp)\nmovl %esi, -12(%rbp)\n\nAArch64 -O0 excerpt\nsub sp, sp, #16\nstr x0, [sp, #8]\nstr w1, [sp, #4]\n\nx86-64 -O2 double_next\npushq %rax\ncallq plus_one@PLT\naddl %eax, %eax\npopq %rcx\nretq\n\nAArch64 -O2 double_next\nstp x29, x30, [sp, #-16]!\nmov x29, sp\nbl plus_one\nlsl w0, w0, #1\nldp x29, x30, [sp], #16\nret"
          },
          {
            "title": "Actual native and cross compiler evidence",
            "body": "Download the complete recorded listings below, including both optimization levels for add_read, double_next and plus_one, source hashes, flags and the compiler identity. The host process is a KVM x86-64 Linux virtual machine. The native unsigned add and actual separate-call driver results are verified independently; cross assembly is explicitly not execution. The native source archive includes native/architecture/compiler-depth/clang-19-listings.txt.",
            "command": "python3 tools/check_compiler_simd_depth.py --compiler cc --cross-compiler clang"
          },
          {
            "title": "Native x86-64 and AArch64 hosts",
            "body": "Run the same checker on a compatible native Linux or macOS host with a working C17 compiler. Record its target and OS. The default correctness phase does not require an ARM machine. If cross clang is absent, the checker reports a skip; do not claim that target was executed or infer the Apple ABI from Linux AAPCS64."
          }
        ],
        "artifact": {
          "href": "assets/compiler-depth-listings.txt",
          "label": "Download complete actual Clang x86-64, AArch64, SVE and Wasm listings"
        }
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
      "Accumulate selected scores with explicit bounds.",
      "Count only live mask bits.",
      "Distinguish shuffle and scatter maps; validate a complete permutation before publishing output."
    ],
    "practicePlan": {
      "goal": "Build and check a stable selection over a column.",
      "tasks": [
        "Predict the masks, original positions, IDs and sum.",
        "Change the inclusive threshold from 80 to 81.",
        "Check empty, exact-width, all-selected and none-selected inputs.",
        "Predict the live-mask count for 0xA5 with five live lanes.",
        "Trace the shuffle and scatter maps; try the edited permutation and verify that rejected maps preserve output."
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
      },
      "3": {
        "code": "#include <stdbool.h>\n#include <stdint.h>\n#include <stdio.h>\n\n/* A mask represents at most eight lanes. Bits beyond live do not select rows. */\nstatic bool count_live(uint32_t mask, unsigned live, unsigned *out) {\n    if (live > 8) return false;\n    unsigned count = 0;\n    for (unsigned i = 0; i < live; ++i)\n        count += (mask >> i) & 1u;\n    *out = count;\n    return true;\n}\nint main(void) {\n    const uint32_t mask = 0xa5;\n    unsigned count = 99;\n    if (!count_live(mask,8,&count)) return 1;\n    printf(\"8 live: %u\\n\",count);\n    if (!count_live(mask,5,&count)) return 1;\n    printf(\"5 live: %u\\n\",count);\n    if (!count_live(mask,0,&count)) return 1;\n    printf(\"0 live: %u\\n\",count);\n    if (count_live(mask,9,&count)) return 1;\n    printf(\"invalid width preserves count: %u\\n\",count);\n    return 0;\n}\n",
        "input": "",
        "intro": "Population count is the number of 1 bits, not the list of their positions. Exclude inactive tail lanes.",
        "explanation": "A mask of 0xa5 has bits at lanes 0, 2, 5 and 7. With five live lanes only bits 0 through 4 belong to the current array suffix; the live mask is 0x05. This portable count loop examines only those live bits. It needs no optional hardware POPCNT instruction. A compiler may choose a population-count instruction only under a suitable target contract.",
        "expected": "8 live: 4\n5 live: 2\n0 live: 0\ninvalid width preserves count: 0",
        "walkthrough": "For 8 live lanes all four set bits count. For 5 live lanes bits 5 and 7 cannot contribute. With no live lanes, there is nothing to examine. An invalid width is rejected before modifying the result. The count alone cannot recover the stable selection positions.",
        "pitfall": "Do not count all set bits of a tail mask or use a population count as a row identity. A machine POPCNT feature or compiler builtin does not imply AVX-512 vector population count support.",
        "prediction": "For mask 0xff and five live lanes, predict the population count independently of eight-lane count.",
        "question": "Which lanes contribute for 0xa5 with five live lanes?",
        "choices": [
          "0, 2",
          "0, 2, 5, 7",
          "5, 7"
        ],
        "answer": 0,
        "why": "Only bit positions 0 through 4 are live; bits 5 and 7 are outside the suffix.",
        "tryit": "Change 0xa5 to 0xff, predict 8, 5 and 0; then try 0x00. Explain why neither case gives a list of row positions."
      },
      "4": {
        "code": "#include <stdbool.h>\n#include <stddef.h>\n#include <stdio.h>\n\nenum { MAX_LANES = 4 };\n/* Contract: n <= 4; map_n == n; arrays have n initialized inputs or\n * n writable outputs, in distinct non-overlapping buffers. Zero uses NULL.\n * Both maps must be permutations of 0..n-1. Failure writes no output. */\nstatic bool permute(const int *in, size_t n, const size_t *map,\n                    size_t map_n, int *out, bool scatter) {\n    if (n > MAX_LANES || map_n != n) return false;\n    bool seen[MAX_LANES] = {false};\n    int staged[MAX_LANES];\n    for (size_t i = 0; i < n; ++i) {\n        size_t k = map[i];\n        if (k >= n || seen[k]) return false;\n        seen[k] = true;\n        if (scatter) staged[k] = in[i];\n        else staged[i] = in[k];\n    }\n    /* Every destination has exactly one value now. */\n    for (size_t i = 0; i < n; ++i) out[i] = staged[i];\n    return true;\n}\nstatic void print_values(const char *label, const int *p, size_t n) {\n    printf(\"%s:\",label);\n    for (size_t i = 0; i < n; ++i) printf(\" %d\",p[i]);\n    puts(\"\");\n}\nint main(void) {\n    const int values[] = {11,22,33,44};\n    const size_t shuffle[] = {2,0,3,1};\n    const size_t destinations[] = {3,1,0,2};\n    const size_t duplicate[] = {3,1,1,2};\n    const size_t outside[] = {3,1,4,2};\n    int shuffled[4], out[4];\n    if (!permute(values,4,shuffle,4,shuffled,false) ||\n        !permute(shuffled,4,destinations,4,out,true)) return 1;\n    print_values(\"shuffle\",shuffled,4);\n    print_values(\"scatter\",out,4);\n    if (permute(shuffled,4,duplicate,4,out,true) ||\n        permute(shuffled,4,outside,4,out,true) ||\n        permute(shuffled,4,destinations,3,out,true)) return 1;\n    print_values(\"after rejected maps\",out,4);\n    if (!permute(NULL,0,NULL,0,NULL,true)) return 1;\n    puts(\"empty succeeds\");\n    return 0;\n}\n",
        "input": "",
        "intro": "A shuffle selects input lanes in a new order; a scatter routes each input value to its named destination. Their index maps have opposite meanings.",
        "explanation": "Building on stable gather, the shuffle contract here is a permutation: out[i] = in[map[i]]. Scatter uses out[map[i]] = in[i]. Both maps in this exercise contain each index exactly once. n is the logical number of initialized input elements and writable output elements, never more than four; map length must equal n. The buffers are distinct. Zero needs no reads or writes. The staged array is private until every index and duplicate check succeeds; this is all-or-nothing for a single caller, not a concurrent atomic publication.",
        "expected": "shuffle: 33 11 44 22\nscatter: 44 11 22 33\nafter rejected maps: 44 11 22 33\nempty succeeds",
        "walkthrough": "Shuffle reads lanes 2,0,3,1 to produce 33,11,44,22. Scatter routes 33 to slot 3, 11 to slot 1, 44 to slot 0 and 22 to slot 2. A duplicate leaves one destination missing and might otherwise overwrite another. Rejecting an out-of-range index, duplicate or wrong length never publishes the private staged data. This is a bounded portable permutation, not a claim that the compiler emitted a shuffle/scatter instruction.",
        "pitfall": "Do not use map_n as an array capacity guarantee or skip collision validation. General gather may allow duplicates and a different scatter contract might define last-writer wins, but neither is this contract. Never load nonexistent lanes to fill a batch.",
        "prediction": "On paper, trace both maps by writing the source and destination index for each of the four values. Predict after the invalid calls.",
        "question": "Why does scatter postpone the copy into out?",
        "choices": [
          "To hide duplicate writes permanently",
          "To preserve the old output if a later map entry is invalid",
          "To fill inactive lanes from memory"
        ],
        "answer": 1,
        "why": "Validation and staging must finish successfully before any destination becomes visible to the caller.",
        "tryit": "Change the shuffle map to {1,3,0,2}; predict shuffle 22 44 11 33 and scatter 11 44 33 22. Use the same invalid map calls; the output must remain unchanged.",
        "sourceTrace": {
          "title": "Trace staging and collision rejection",
          "scope": "Follow the original scatter on the shuffled values 33,11,44,22, then the duplicate destination call. This model is not a live view of edited source or machine execution. A dash means no initialized staged value; it is not read.",
          "stateLabels": [
            "Operation",
            "Staged slots 0,1,2,3",
            "Visible output"
          ],
          "steps": [
            {
              "line": 18,
              "what": "Route source lane 0, value 33, to destination 3.",
              "why": "The first destination is 3 and has not appeared before.",
              "values": [
                "valid scatter",
                "—, —, —, 33",
                "not yet initialized"
              ],
              "output": ""
            },
            {
              "line": 18,
              "what": "Route source lanes 1, 2 and 3 to destinations 1, 0 and 2.",
              "why": "Each is a distinct in-range destination; all four staged slots are initialized.",
              "values": [
                "valid scatter",
                "44, 11, 22, 33",
                "not yet initialized"
              ],
              "output": ""
            },
            {
              "line": 22,
              "what": "Copy every staged slot to the output array.",
              "why": "All four map entries passed before publication.",
              "values": [
                "valid scatter",
                "44, 11, 22, 33",
                "44, 11, 22, 33"
              ],
              "output": "scatter: 44 11 22 33"
            },
            {
              "line": 16,
              "what": "Reject the second occurrence of destination 1 in the next call.",
              "why": "The private array is incomplete and is never copied to out.",
              "values": [
                "duplicate scatter",
                "—, 11, —, 33",
                "44, 11, 22, 33"
              ],
              "output": "after rejected maps: 44 11 22 33"
            }
          ]
        }
      }
    }
  },
  "simd-dispatch": {
    "intro": "Choose supported instructions without changing the selection contract.",
    "outcomes": [
      "Distinguish compile-time target support and runtime feature checks.",
      "Compare an actual packed predicate and forced scalar route.",
      "Explain fixed versus scalable vector widths.",
      "Distinguish AVX512F masks and separate AVX-512 subsets.",
      "Compare actual SVE and Wasm compilation with native capability and the scalar result."
    ],
    "practicePlan": {
      "goal": "Compare scalar and supported target paths with a complete output oracle.",
      "tasks": [
        "Run the portable result in the browser.",
        "Build the native examples with the documented target guards and print the observed path.",
        "Change limit to 81 and compare all prefix lengths.",
        "Compare AVX512F automatic and forced portable paths at every prefix 0 through 17.",
        "Reproduce the recorded SVE and Wasm compile-only listings if supported; explicitly label any native execution and skip."
      ],
      "checks": [
        "Scalar and selected path agree element by element.",
        "Unsupported targets use the fallback, not an unsupported instruction.",
        "No speed or hardware observation is inferred from a model or compile flag."
      ],
      "example": "simd-dispatch-3"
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
        "intro": "The same predicate can use different instruction families, but only when the compilation and execution environment support them.",
        "explanation": "The AArch64 NEON path is compiled only for a NEON-enabled target; the Wasm path only for a SIMD-enabled Wasm module. A host must support the module feature before instantiation; a scalar module is a separate fallback when SIMD is unavailable. SVE is scalable: the number of lanes is determined by the active vector length, and predication can handle a partial suffix. This example has no SVE or AVX execution, and its four-lane model cannot stand in for scalable hardware.",
        "code": "#include <stdint.h>\n#include <stddef.h>\n#include <stdio.h>\n#include <stdbool.h>\n#include <string.h>\n\n#ifdef REPORT_PATH\nstatic size_t packed_entries;\n#endif\n\n#if defined(__aarch64__) && defined(__ARM_NEON) && !defined(FORCE_PORTABLE)\n#include <arm_neon.h>\n#define HAVE_NEON 1\n#elif defined(__wasm_simd128__) && !defined(FORCE_PORTABLE)\n#include <wasm_simd128.h>\n#define HAVE_WASM_SIMD 1\n#endif\n\nstatic unsigned scalar_mask(const int32_t *p, int32_t limit) {\n    unsigned bits = 0;\n    for (size_t k = 0; k < 4; ++k)\n        if (p[k] >= limit) bits |= 1u << k;\n    return bits;\n}\n\nstatic unsigned target_mask(const int32_t *p, int32_t limit) {\n#ifdef HAVE_NEON\n#ifdef REPORT_PATH\n    ++packed_entries;\n#endif\n    uint32x4_t selected = vcgeq_s32(vld1q_s32(p),vdupq_n_s32(limit));\n    uint32_t lanes[4];\n    vst1q_u32(lanes,selected);\n    unsigned mask = 0;\n    for (size_t k = 0; k < 4; ++k) if (lanes[k]) mask |= 1u << k;\n    return mask;\n#elif defined(HAVE_WASM_SIMD)\n#ifdef REPORT_PATH\n    ++packed_entries;\n#endif\n    v128_t selected = wasm_i32x4_ge(wasm_v128_load(p),wasm_i32x4_splat(limit));\n    return (unsigned)wasm_i32x4_bitmask(selected);\n#else\n    return scalar_mask(p,limit);\n#endif\n}\n#ifdef REPORT_PATH\nstatic const char *capability_name(void) {\n#ifdef HAVE_NEON\n    return \"NEON target\";\n#elif defined(HAVE_WASM_SIMD)\n    return \"Wasm SIMD target\";\n#else\n    return \"portable scalar\";\n#endif\n}\n#endif\n\nstatic size_t select_rows(const int32_t *p, size_t n, int32_t limit,\n                          size_t *out, bool force_scalar) {\n    size_t count = 0, i = 0;\n    for (; n-i >= 4; i += 4) {\n        unsigned mask = force_scalar ? scalar_mask(p+i,limit) : target_mask(p+i,limit);\n        for (size_t k = 0; k < 4; ++k)\n            if (mask & (1u << k)) out[count++] = i+k;\n    }\n    for (; i < n; ++i) if (p[i] >= limit) out[count++] = i;\n    return count;\n}\nint main(void) {\n    const int32_t scores[] = {90,20,90,0,100,80,79,85,80};\n    const int32_t limit = 80;\n    size_t a[9], b[9];\n#ifdef REPORT_PATH\n    size_t packed_auto = 0, packed_forced = 0;\n#endif\n    for (size_t n = 0; n <= 9; ++n) {\n#ifdef REPORT_PATH\n        size_t before = packed_entries;\n#endif\n        size_t na = select_rows(scores,n,limit,a,true);\n#ifdef REPORT_PATH\n        packed_forced += packed_entries - before;\n        before = packed_entries;\n#endif\n        size_t nb = select_rows(scores,n,limit,b,false);\n#ifdef REPORT_PATH\n        packed_auto += packed_entries - before;\n#endif\n        if (na != nb) return 1;\n        for (size_t k = 0; k < na; ++k) if (a[k] != b[k]) return 1;\n        printf(\"n=%zu:\",n);\n        for (size_t k = 0; k < nb; ++k) printf(\" %zu\",b[k]);\n        puts(\"\");\n    }\n#ifdef REPORT_PATH\n    printf(\"capability=%s packed-auto=%zu packed-forced=%zu\\n\",\n           capability_name(), packed_auto, packed_forced);\n#endif\n    return 0;\n}\n",
        "expected": "n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4 5\nn=7: 0 2 4 5\nn=8: 0 2 4 5 7\nn=9: 0 2 4 5 7 8",
        "walkthrough": "NEON compares four signed 32-bit lanes and stores the result lane flags; Wasm SIMD uses a bitmask instruction. Both translate lane bits exactly as the SSE2 example does, while the ordinary C fallback has no ISA-specific header. REPORT_PATH reports target capability separately from actual packed-kernel entries. For prefixes zero through nine, a supported automatic path enters the packed kernel 8 times; the forced scalar path enters zero times. An unsupported target reports zero packed entries for both. Entry counts describe calls in this program, not measured instruction throughput.",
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
        ]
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
        "code": "#include <stdbool.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#if defined(__x86_64__) && (defined(__GNUC__) || defined(__clang__)) && !defined(FORCE_PORTABLE)\n#include <immintrin.h>\n#define CAN_BUILD_AVX512F 1\n#endif\n\n#ifdef REPORT_PATH\nstatic unsigned wide_entries;\n#endif\n/* Contract: 1 <= n <= 16; exactly n initialized int32_t elements. */\nstatic unsigned scalar_mask(const int32_t *p, size_t n, int32_t limit) {\n    unsigned bits = 0;\n    for (size_t i = 0; i < n; ++i)\n        if (p[i] >= limit) bits |= 1u << i;\n    return bits;\n}\n#ifdef CAN_BUILD_AVX512F\n__attribute__((target(\"avx512f\")))\nstatic unsigned wide_mask(const int32_t *p, size_t n, int32_t limit) {\n#ifdef REPORT_PATH\n    ++wide_entries;\n#endif\n    /* 32-bit unsigned shift, n at most 16 on this guarded target. */\n    __mmask16 live = (__mmask16)((1u << n)-1u);\n    __m512i v = _mm512_maskz_loadu_epi32(live,p);\n    return _mm512_mask_cmpge_epi32_mask(live,v,_mm512_set1_epi32(limit));\n}\n#endif\nstatic bool available(void) {\n#ifdef CAN_BUILD_AVX512F\n    return __builtin_cpu_supports(\"avx512f\") != 0;\n#else\n    return false;\n#endif\n}\n/* Output length at least n; input/output distinct; n=0 allows NULL. */\nstatic size_t select_rows(const int32_t *p, size_t n, int32_t limit,\n                          size_t *out, bool force_scalar) {\n    size_t count = 0, i = 0;\n    bool use_wide = !force_scalar && available();\n    while (i < n) {\n        size_t live = n-i < 16 ? n-i : 16;\n        unsigned mask;\n#ifdef CAN_BUILD_AVX512F\n        if (use_wide) mask = wide_mask(p+i,live,limit);\n        else\n#else\n        (void)use_wide;\n#endif\n        mask = scalar_mask(p+i,live,limit);\n        for (size_t k = 0; k < live; ++k)\n            if (mask & (1u << k)) out[count++] = i+k;\n        i += live;\n    }\n    return count;\n}\nint main(void) {\n    const int32_t fixture[] = {-1,0,1,-2,INT32_MIN,INT32_MAX,0,-1,2,\n                               -3,1,0,-4,3,-5,0,1};\n    const int32_t limit = 0;\n#ifdef REPORT_PATH\n    unsigned forced = 0, automatic = 0;\n#endif\n    for (size_t n = 0; n <= 17; ++n) {\n        int32_t *p = n ? malloc(n*sizeof *p) : NULL;\n        size_t *a = n ? malloc(n*sizeof *a) : NULL;\n        size_t *b = n ? malloc(n*sizeof *b) : NULL;\n        if (n && (!p || !a || !b)) {\n            free(p); free(a); free(b); return 1;\n        }\n        for (size_t k = 0; k < n; ++k) p[k] = fixture[k];\n#ifdef REPORT_PATH\n        unsigned before = wide_entries;\n#endif\n        size_t na = select_rows(p,n,limit,a,true);\n#ifdef REPORT_PATH\n        forced += wide_entries-before;\n        before = wide_entries;\n#endif\n        size_t nb = select_rows(p,n,limit,b,false);\n#ifdef REPORT_PATH\n        automatic += wide_entries-before;\n#endif\n        bool equal = na == nb && na <= n;\n        for (size_t k = 0; equal && k < na; ++k) equal = a[k] == b[k];\n        if (equal) {\n            printf(\"n=%zu:\",n);\n            for (size_t k = 0; k < nb; ++k) printf(\" %zu\",b[k]);\n            puts(\"\");\n        }\n        free(p); free(a); free(b);\n        if (!equal) return 2;\n    }\n#ifdef REPORT_PATH\n    printf(\"capability=%s packed-auto=%u packed-forced=%u\\n\",\n           available() ? \"AVX512F runtime supported\" : \"portable scalar\",\n           automatic,forced);\n#endif\n    return 0;\n}\n",
        "input": "",
        "intro": "An AVX512F masked load can select live lanes of a bounded suffix, when the running CPU and OS support the optional feature.",
        "explanation": "SSE2 has 128-bit packed integer instructions; AVX introduced 256-bit floating-point vectors, while AVX2 adds 256-bit integer operations. AVX512F includes 512-bit int32 operations and mask registers, but does not imply BW (byte/word), VL (128/256-bit encodings) or VPOPCNTDQ (vector population count). Compile only the specialized x86-64 GCC/Clang function with target(\"avx512f\"). The baseline program checks the runtime capability (including OS vector state) before dispatch. In the fallback, an ordinary C loop checks each initialized element. The wide function masks both the load and comparison: zero-filled inactive lanes would otherwise satisfy a nonnegative predicate. It handles up to sixteen lanes at once, including tails.",
        "expected": "n=0:\nn=1:\nn=2: 1\nn=3: 1 2\nn=4: 1 2\nn=5: 1 2\nn=6: 1 2 5\nn=7: 1 2 5 6\nn=8: 1 2 5 6\nn=9: 1 2 5 6 8\nn=10: 1 2 5 6 8\nn=11: 1 2 5 6 8 10\nn=12: 1 2 5 6 8 10 11\nn=13: 1 2 5 6 8 10 11\nn=14: 1 2 5 6 8 10 11 13\nn=15: 1 2 5 6 8 10 11 13\nn=16: 1 2 5 6 8 10 11 13 15\nn=17: 1 2 5 6 8 10 11 13 15 16",
        "walkthrough": "For all prefix lengths from zero through seventeen the example allocates exactly n input and output elements, uses NULL for zero, and compares every selected original position. At n=17, there is one sixteen-lane batch and a one-lane masked suffix. With REPORT_PATH, a supported automatic path enters the wide function 18 times across the 17 nonempty prefixes; forced scalar always enters zero times. A separate literal result oracle checks both paths, including negative values and the equal zero threshold.",
        "pitfall": "Do not enable -mavx512f globally or call wide_mask for n=0. Mask capability is not measured speed, and neither the cross compiler listing nor an unsupported guest proves execution. The inline browser runs an ordinary C fallback unless a specifically guarded supported target exists.",
        "prediction": "Predict n=17 positions for threshold zero. Which tail lane is live? Predict the original index of that lane.",
        "question": "What two operations must respect the live mask?",
        "choices": [
          "The load and the comparison",
          "The load only",
          "The print only"
        ],
        "answer": 0,
        "why": "The load must not read beyond the initialized input, and the comparison must not select masked-off zeros as rows.",
        "tryit": "Change limit to 1. Predict n=17: 2 5 8 10 13 16. Compare complete prefixes in both paths and record the diagnostics.",
        "guide": [
          {
            "title": "Native optional dispatch and forced fallback",
            "body": "Compile at the baseline target. REPORT_PATH distinguishes capability and actual entries. An unsupported target must report zero entries and still satisfy the same output. Do not add a global optional ISA flag.",
            "command": "d=$(mktemp -d)\ncc -std=c17 -O2 -DREPORT_PATH native/examples/simd-dispatch-4.c -o \"$d/auto\"\n\"$d/auto\"\ncc -std=c17 -O2 -DREPORT_PATH -DFORCE_PORTABLE native/examples/simd-dispatch-4.c -o \"$d/scalar\"\n\"$d/scalar\""
          }
        ]
      },
      "5": {
        "code": "#include <stdint.h>\n/* n <= 1000; n initialized elements; NULL allowed for zero. */\n#ifndef DRIVER_ONLY\n#if defined(__ARM_FEATURE_SVE) && defined(LISTING_ONLY)\n#include <arm_sve.h>\nunsigned count_nonnegative(const int32_t *a, uint64_t n) {\n    uint64_t i = 0;\n    unsigned count = 0;\n    while (i < n) {\n        svbool_t live = svwhilelt_b32(i,n);\n        svint32_t v = svld1_s32(live,a+i);\n        count += (unsigned)svcntp_b32(live,svcmpge_n_s32(live,v,0));\n        i += svcntw();\n    }\n    return count;\n}\n#elif defined(__wasm_simd128__)\n#include <wasm_simd128.h>\nunsigned count_nonnegative(const int32_t *a, uint64_t n) {\n    uint64_t i = 0;\n    unsigned count = 0;\n    for (; n-i >= 4; i += 4) {\n        v128_t selected = wasm_i32x4_ge(wasm_v128_load(a+i),wasm_i32x4_splat(0));\n        unsigned bits = (unsigned)wasm_i32x4_bitmask(selected);\n        for (unsigned k = 0; k < 4; ++k) count += (bits >> k) & 1u;\n    }\n    for (; i < n; ++i) if (a[i] >= 0) ++count;\n    return count;\n}\n#else\nunsigned count_nonnegative(const int32_t *a, uint64_t n) {\n    unsigned count = 0;\n    for (uint64_t i = 0; i < n; ++i) if (a[i] >= 0) ++count;\n    return count;\n}\n#endif\n#endif /* DRIVER_ONLY */\n\n#ifndef LISTING_ONLY\n#include <stdio.h>\n#include <stdlib.h>\n#ifdef SVE_RUNTIME\n#include <sys/auxv.h>\n#include <asm/hwcap.h>\n#include <sys/prctl.h>\n#endif\n\nunsigned count_nonnegative(const int32_t *, uint64_t);\nint main(void) {\n#ifdef SVE_RUNTIME\n    /* This driver is compiled at the default AArch64 Linux target. */\n    if (!(getauxval(AT_HWCAP) & HWCAP_SVE)) {\n        puts(\"SKIP SVE runtime: OS capability unavailable\");\n        return 77;\n    }\n    int vl = prctl(PR_SVE_GET_VL);\n    if (vl < 0) {\n        puts(\"SKIP SVE runtime: active vector length unavailable\");\n        return 77;\n    }\n    unsigned active_bytes = (unsigned)vl & PR_SVE_VL_LEN_MASK;\n    if (!active_bytes || active_bytes > 256 || active_bytes % 16 != 0) return 1;\n    unsigned lanes = active_bytes / 4;\n    printf(\"SVE active vector bytes=%u\\n\",active_bytes);\n#endif\n    const int32_t fixture[] = {-1,0,1,-2,INT32_MIN,INT32_MAX,0,-1,2};\n    for (unsigned n = 0; n <= 9; ++n) {\n        int32_t *p = n ? malloc(n*sizeof *p) : NULL;\n        if (n && !p) return 1;\n        unsigned expected = 0;\n        for (unsigned i = 0; i < n; ++i) {\n            p[i] = fixture[i];\n            if (fixture[i] >= 0) ++expected;\n        }\n        unsigned actual = count_nonnegative(p,n);\n        free(p);\n        if (actual != expected) return 2;\n        printf(\"n=%u count=%u\\n\",n,actual);\n    }\n#ifdef SVE_RUNTIME\n    /* These exact allocations cross the active vector width twice. */\n    const unsigned sizes[] = {lanes-1,lanes,lanes+1,2*lanes+3};\n    for (unsigned k=0; k<4; ++k) {\n        unsigned n = sizes[k];\n        int32_t *p = malloc(n*sizeof *p);\n        if (!p) return 1;\n        unsigned expected = 0;\n        for (unsigned i=0; i<n; ++i) {\n            p[i] = fixture[i%9];\n            if (p[i] >= 0) ++expected;\n        }\n        unsigned actual = count_nonnegative(p,n);\n        free(p);\n        if (actual != expected) return 2;\n        printf(\"SVE boundary n=%u count=%u\\n\",n,actual);\n    }\n#endif\n    return 0;\n}\n#endif\n",
        "input": "",
        "intro": "NEON and Wasm SIMD use fixed-width vectors; SVE chooses a scalable vector length at execution. Test the compiler target separately from the runtime.",
        "explanation": "NEON on AArch64 has fixed 128-bit vectors, as does Wasm SIMD. The optional SVE kernel instead uses svcntw() to discover active 32-bit lanes, svwhilelt_b32 to mark live positions and a predicated load and comparison followed by svcntp_b32. The Wasm path uses a fixed four-element full load and scalar suffix. With neither compile-time feature the ordinary C loop runs. LISTING_ONLY builds just the kernel for cross evidence. On supported native AArch64 Linux the isolated SVE-targeted object is linked with a baseline DRIVER_ONLY driver that checks OS HWCAP_SVE and reports active vector bytes before calling it. Never enable SVE globally in a baseline binary.",
        "expected": "n=0 count=0\nn=1 count=0\nn=2 count=1\nn=3 count=2\nn=4 count=2\nn=5 count=2\nn=6 count=3\nn=7 count=4\nn=8 count=4\nn=9 count=5",
        "walkthrough": "The independent expected counts for prefixes 0 through 9 follow selected positions 1,2,5,6,8. The kernel handles zero without accessing memory. SVE uses no assumed four-lane width; its predication also protects a short tail. The Wasm full-width loop checks n-i >= 4 before loading and handles the suffix separately. A native x86 Linux VM may supply AVX512F but cannot execute SVE; a cross listing is evidence only. A Wasm engine feature probe is different from whether the C compiler emits SIMD or a module actually instantiates. On native SVE the four additional exact-sized arrays cross the active lane count (VL-1, VL, VL+1, twice VL+3), so even a wide active VL is tested across multiple vectors. These extra results appear only in the guarded native driver.",
        "pitfall": "Do not run a target-specific module on an engine that cannot validate it, or call SVE without OS support. The actual inline runner and emulated Browser Linux guest are not physical CPU performance evidence.",
        "prediction": "At n=5 how many nonnegative values exist? With the minimum 128-bit SVE vector (four int32 lanes), which index needs the next predicated group?",
        "question": "If the active SVE length changes, what must stay invariant?",
        "choices": [
          "Four lanes per loop",
          "The selected count for the same input",
          "The number of machine instructions"
        ],
        "answer": 1,
        "why": "The C selection contract is independent of vector width; predication and the loop preserve the logical range.",
        "tryit": "Change the first -1 to 0 and predict counts 0,1,2,3,3,3,4,5,5,6. Run the scalar example; reproduce both compile-only listings and record any explicitly skipped native capability.",
        "guide": [
          {
            "title": "Read compiled target instructions, not just feature names",
            "body": "The Clang 19.1.7 cross invocation for AArch64 produces cntw, whilelo, ld1w, cmpge and cntp; the separate wasm32 invocation produces v128.load, i32x4.gt_s and i32x4.bitmask. These are extracts from the actual complete listings. The Wasm compiler implements signed >= 0 as signed > -1. Neither listing was linked or executed for this record. The actual browser inline compiler may still produce a scalar module even if the engine supports SIMD.",
            "command": "SVE (AArch64)\ncntw x10\nwhilelo p0.s, x9, x1\nld1w { z0.s }, p0/z, [x0, x9, lsl #2]\ncmpge p1.s, p0/z, z0.s, #0\ncntp x11, p0, p1.s\n\nWasm SIMD\nv128.load 0:p2align=0\nv128.const -1, -1, -1, -1\ni32x4.gt_s\ni32x4.bitmask"
          },
          {
            "title": "Capability matrix and cross-target compilation",
            "body": "Use the script to compile the actual source for SVE and Wasm SIMD, independently of the scalar result. A compatible native AArch64 Linux compiler/driver may also run the guarded path; absence is an explicit skip. The recorded Wasm and SVE listings are not evidence of physical execution.",
            "command": "python3 tools/check_compiler_simd_depth.py --compiler cc --cross-compiler clang"
          }
        ],
        "artifact": {
          "href": "assets/compiler-depth-listings.txt",
          "label": "Download complete actual Clang x86-64, AArch64, SVE and Wasm listings"
        }
      }
    }
  }
};
