window.PART_SEVEN = {
  "standards-evolution": {
    "intro": "Choose the C revision required by a project, then check actual facilities provided by the selected compiler and libraries. A mode flag selects language rules; an extension is outside the selected standard; some facilities are optional or not yet implemented. A compile/link/run probe checks a specific program, not blanket conformance. The course defaults to C17; newer-mode experiments are separate. Read a manual’s STANDARDS and HISTORY sections to choose that baseline; then test the interface you need rather than treating the manual’s Linux provenance as a promise about every C runtime.",
    "outcomes": [
      "Identify major standard revisions and their practical additions.",
      "Separate standard facilities from extensions.",
      "Build feature probes in multiple language modes.",
      "Distinguish ISO C, POSIX, and implementation history from observed compiler and library support."
    ],
    "topics": {
      "1": {
        "intro": "C revisions define language and library rules; implementations may also provide extensions. C17 is this course’s default baseline.",
        "explanation": "C89/C90 established standardized C. C99 added for-loop declarations and fixed-width integer interfaces (exact-width typedefs exist only when supported). C11 introduced alignment and atomic facilities, some optional. C17 primarily corrected defects. C23 adds nullptr, typeof, constexpr objects and inferred auto declarations. A revision label does not prove all facilities work. __STDC_VERSION__, if defined, is the claimed revision macro for the selected mode; actual implementation requires a specific probe. Open <a href=\"#/manual/printf.3/STANDARDS\">printf(3), STANDARDS</a> and <a href=\"#/manual/printf.3/HISTORY\">HISTORY</a>. The former lists the current specification families, the latter describes earlier versions. Although the bundled STANDARDS list says C11 for printf and snprintf, HISTORY records printf in C89 and snprintf in C99. Both remain ISO C facilities in our C17 baseline. The HISTORY entry for snprintf describes a disagreement between SUSv2 and C99 for size zero; the C99 contract permits a null destination with size zero and returns the would-have-written character count, excluding the terminating null. Later POSIX aligned with C99. Choose the current C17 contract, not the oldest behavior in HISTORY.",
        "code": "#include <stdio.h>\n#ifdef __STDC_VERSION__\n#define REVISION __STDC_VERSION__\n#else\n#define REVISION 0L\n#endif\nint main(void) {\n  printf(\"revision=%ld C17_or_later=%d C11_or_later=%d\\n\",\n         (long)REVISION,REVISION>=201710L,REVISION>=201112L);\n  return 0;\n}\n",
        "expected": "revision=201710 C17_or_later=1 C11_or_later=1",
        "walkthrough": "The default inline runner selects C17 and reports revision 201710. Both threshold comparisons are true. These are macro comparisons, not tests of named facilities. The independent standards matrix shows actual compile, link and run outcomes.",
        "pitfall": "Compiler release dates and language-mode macros are not a complete conformance certificate.",
        "question": "What determines the selected language mode?",
        "choices": [
          "The compiler invocation and supported mode",
          "The file extension alone"
        ],
        "answer": 0,
        "why": "A .c file can be compiled under several revisions and extension policies.",
        "tryit": "Run the starter. In Browser Linux, start it and wait for Linux is ready; from ~/work/c-foundry run make standards-matrix. For each compiler actually present, record its version, requested standard, actual flag, baseline compile/link/run and reported revision, then named facility results. Compare one facility in two modes; an accepted baseline flag is not proof of that facility. Before the matrix, find printf and snprintf in both manual sections and name the earlier revision in which each appeared.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        },
        "extension": "Compare the actual matrix’s C90, C99, C11, C17 and available C23/C2x modes. Keep the diagnostics and distinguish a failed compile from failed link or execution; do not claim support from a version alone.",
        "prediction": "Which macro threshold comparisons should be true in the C17 runner?",
        "exampleTable": {
          "caption": "Examples of revision additions, not compiler guarantees",
          "headings": [
            "Revision",
            "Example facility"
          ],
          "rows": [
            [
              "C90",
              "Standardized baseline"
            ],
            [
              "C99",
              "for (int i=0; ...)"
            ],
            [
              "C11",
              "_Alignas and atomic_int"
            ],
            [
              "C17",
              "Defect corrections"
            ],
            [
              "C23",
              "nullptr, typeof_unqual, constexpr, auto inference"
            ]
          ]
        }
      },
      "2": {
        "intro": "Compiler extensions can be useful when isolated behind a checked interface, but they are not portable language guarantees.",
        "explanation": "The source defaults FORCE_PORTABLE=1 to select uint64_t, an exact-width type available on the course targets. With FORCE_PORTABLE=0, the preprocessor checks GNU-compatible and __SIZEOF_INT128__ macros before the guarded __int128 and __extension__ declarations; these macros do not establish compiler identity or every extension operation. Storage bits are sizeof(Wide)×CHAR_BIT. The separate range check confirms the needed UINT64_MAX conversion, not all arithmetic. A real extension-dependent project needs an actual facility probe or explicit target requirement and a checked fallback. The same distinction applies to library APIs. <a href=\"#/manual/printf.3/STANDARDS\">printf(3), STANDARDS</a> marks dprintf as GNU and POSIX.1-2008, not ISO C. Unlike printf, dprintf writes to a file descriptor. <a href=\"#/manual/printf.3/SYNOPSIS\">SYNOPSIS</a> documents that on glibc since 2.10, _POSIX_C_SOURCE >= 200809L exposes dprintf; older glibc used _GNU_SOURCE. These are glibc header rules, not the C standard revision. The bundled <a href=\"#/manual/feature_test_macros.7\">feature_test_macros(7)</a> explains why a requested macro must precede all headers (or be supplied in the compiler command).",
        "code": "#include <limits.h>\n#include <stdint.h>\n#include <stdio.h>\n\n#define FORCE_PORTABLE 1\n#if !FORCE_PORTABLE && defined(__GNUC__) && defined(__SIZEOF_INT128__)\n__extension__ typedef unsigned __int128 Wide;\n#define BRANCH \"extension\"\n#else\ntypedef uint64_t Wide;\n#define BRANCH \"uint64_fallback\"\n#endif\n\nint main(void) {\n  size_t threshold=64,storage_bits=sizeof(Wide)*CHAR_BIT;\n  Wide maximum=UINT64_MAX;\n  printf(\"branch=%s storage_bits=%zu threshold=%zu pass=%d preserves_uint64=%d\\n\",\n         BRANCH,storage_bits,threshold,storage_bits>=threshold,maximum==UINT64_MAX);\n  return 0;\n}\n",
        "expected": "branch=uint64_fallback storage_bits=64 threshold=64 pass=1 preserves_uint64=1",
        "walkthrough": "The conservative default forces the 64-bit uint64_t fallback. The named branch and storage width are observable, not inferred from compiler identity. Enabling the optional extension branch may select a different width on the chosen host.",
        "pitfall": "Defining a compiler-family macro does not guarantee every extension or target-specific type.",
        "question": "Where should extension assumptions be isolated?",
        "choices": [
          "Every call site without checks",
          "A guarded interface with a documented fallback or requirement"
        ],
        "answer": 1,
        "why": "Centralizing the dependency makes supported targets and failures reviewable.",
        "tryit": "Change threshold=64 to threshold=128. Predict fallback pass=0. Restore the threshold; change FORCE_PORTABLE from 1 to 0 and observe actual branch and width. Then set threshold=128 in that configuration: only a width at least 128 reports pass=1. Expand Browser Linux and source files below the example, choose Open Browser Linux, start it and wait for Linux is ready. In the source editor select native/examples/standards-evolution-2/main.c, repeat the edits and choose Run edited source in Linux. Compare the actual branch and width; do not assume every host selects extension.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        },
        "extension": "Reset to FORCE_PORTABLE=1. The fallback preserves UINT64_MAX but cannot supply an unstated wider arithmetic contract. Use an exact compile/link/run probe for any additional required extension facility before making it a target requirement.",
        "prediction": "Which named branch does the default forced-portable configuration select?"
      },
      "3": {
        "intro": "Feature detection should test the facility you need. A standard-version test alone cannot account for partial implementations or optional APIs.",
        "explanation": "This checks whether the claimed macro is at least 202311L; a provisional older C2x macro can coexist with implemented C23 features. Neither branch uses a C23 feature. An actual probe compiles a small source using the exact facility, then links and runs it where relevant. The standards-matrix command reports these stages and diagnostics separately; unsupported optional features do not imply the entire compiler is unusable. A fallback must preserve the actual needed contract. Distinguish these checks: -std=c17 selects language rules, _POSIX_C_SOURCE requests a POSIX API surface, and the actual compile, link and run results establish support for the tested call. The inline WebAssembly runner uses its own C17 library; it is not the prepared Browser Linux guest and neither is necessarily your own host Linux/glibc. An included Linux manual is documentation, not runtime detection.",
        "code": "#include <stdio.h>\n#ifdef __STDC_VERSION__\n#define REVISION __STDC_VERSION__\n#else\n#define REVISION 0L\n#endif\nint main(void) {\n  printf(\"revision=%ld branch=%s\\n\",(long)REVISION,\n         REVISION>=202311L?\"revision_at_least_202311\":\"revision_below_202311\");\n  return 0;\n}\n",
        "expected": "revision=201710 branch=revision_below_202311",
        "walkthrough": "The C17 runner prints revision 201710 and below-202311 branch. This does not compile a newer facility. The separate standards-matrix uses actual source probes such as typeof_unqual and uint64_t and distinguishes compile, link, run and diagnostics.",
        "pitfall": "Do not use an unchecked newer feature merely because a compiler accepts the language-mode flag.",
        "question": "What is stronger evidence of a needed facility?",
        "choices": [
          "A compile/link probe of that actual facility",
          "The compiler executable’s filename"
        ],
        "answer": 0,
        "why": "Language and library support can vary independently.",
        "tryit": "Run the starter, then run make standards-matrix in Browser Linux. Choose typeof_unqual under C17 and the available C23/C2x mode. Compare the actual compile/link/run stages and diagnostic from an unsupported configuration; do not infer support from a flag or macro alone.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        },
        "extension": "Use the explicit PROBES dictionary in tools/standards.py as positive and negative source templates. Record one working facility and one rejected mode/facility combination; preserve the diagnostic. A build may define a capability macro only after the relevant probe succeeds, with a separately tested fallback. Manual transfer: read <a href=\"#/manual/printf.3/HISTORY\">printf(3), HISTORY</a> and predict the C17 sizing result without allocating a destination. Use Editor tools → Export to save your current draft before replacing main.c with the complete source below. Run it; change id from 42 to 7 and then 105, predicting needed each time. Restore the starter if desired or paste back your saved draft. The default path is ISO C; it does not call dprintf at all. For actual POSIX verification, start Browser Linux, wait for Linux is ready, then from /root/work/c-foundry run python3 tools/check_manual_standards.py --compiler gcc and repeat with clang. The checker uses scratch files, first requests dprintf without the feature macro and records whether compilation rejects the call or the toolchain exposes it anyway, then compiles, links and runs the C17 and explicitly requested POSIX paths at all three values. POSIX emits an additional line through the stdout file descriptor; its return includes the newline, unlike the sizing call. Record actual outcomes; do not infer support from the manual or the mode flag. The checker does not overwrite your work.",
        "prediction": "Does the macro branch itself compile or link any C23 facility?",
        "extensionCode": "#include <stdio.h>\n#ifdef USE_POSIX\n#include <unistd.h>\n#endif\n\nint main(void) {\n    int id = 42;\n    int needed = snprintf(NULL, 0, \"id=%d\", id);\n    if (needed < 0) return 1;\n#ifdef USE_POSIX\n    int written = dprintf(STDOUT_FILENO, \"id=%d\\n\", id);\n    if (written < 0 || written != needed + 1) return 1;\n#endif\n    printf(\"needed=%d\\n\", needed);\n    return 0;\n}\n"
      }
    },
    "practicePlan": {
      "goal": "Record actual compiler mode and facility probe evidence separately.",
      "tasks": [
        "Choose Open Browser Linux below and run make standards-matrix from the course root. Record compiler version, requested mode, selected flag, baseline revision macro, and facility compile/link/run statuses for each compiler present. A rejected optional feature is a valid observation.",
        "Read the source templates using cat tools/standards.py in the terminal. Compare uint64_t or for-init and typeof_unqual under C17 and the available C23/C2x mode; preserve actual diagnostics.",
        "Keep a capability configuration only for a facility that passed the applicable compile/link/run probe; separately test the forced fallback in lesson 2. Do not imply overall conformance from mode acceptance.",
        "Using printf(3), STANDARDS, HISTORY and SYNOPSIS, identify the C99 sizing rule and the POSIX.1-2008 dprintf interface. Run python3 tools/check_manual_standards.py --compiler gcc and repeat with clang where available; record C17 sizing, actual feature exposure without the requested macro, and the explicit POSIX compile/link/run results. Compare with the inline C17 sizing experiment in lesson 3."
      ],
      "checks": [
        "Separate compiler identity, flag, macro, specific facility, compile, link and runtime result.",
        "Report unavailable optional modes/features and actual diagnostics rather than inventing support.",
        "Explain why the manual’s glibc feature macro requirements and POSIX history do not establish universal C17 API support; identify which environment produced each observation."
      ],
      "example": "standards-evolution-3",
      "command": "make standards-matrix",
      "workspace": "native/chapters/standards-evolution"
    }
  },
  "c-guarantees": {
    "intro": "Review C17 rules for behavior and objects, then validate integer conversions and arithmetic before evaluation, and finally establish floating-point target assumptions. Distinguish language guarantees, documented implementation choices, allowed unspecified choices and observed compiler/CPU behavior. The checked arithmetic workshop uses an independent arbitrary-precision oracle; the floating examples run natively under their stated binary64/rounding contract, not invalid executable demonstrations.",
    "outcomes": [
      "Classify defined, implementation-defined, unspecified, and undefined behavior.",
      "Respect object lifetime, effective types, and alignment.",
      "Compare optimized builds only on valid programs.",
      "Validate signed/unsigned comparisons and narrowing before values change meaning.",
      "Reject overflow, invalid division/remainder, and unrepresentable negation before evaluating them.",
      "Choose a floating-point error policy for rounding, NaN, infinity, and underflow."
    ],
    "topics": {
      "1": {
        "intro": "Some C rules specify results, some permit implementation or evaluation choices, and undefined behavior imposes no requirements.",
        "explanation": "Unsigned arithmetic is modulo one more than its maximum. Implementation-defined behavior is a documented implementation choice, such as plain char signedness. Unspecified behavior permits alternatives without requiring a single documented or consistent choice, such as evaluation order of independent arguments. Ordinary signed overflow has undefined behavior; do not execute it to compare results. The runnable code demonstrates only a language minimum and specified unsigned behavior, not all valid programs’ determinism.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nint main(void) {\n  unsigned wrapped = UINT_MAX;\n  wrapped += 1;\n  printf(\"char_bits_at_least8=%d unsigned_wrap=%u\\n\", CHAR_BIT >= 8, wrapped);\n  return 0;\n}\n",
        "expected": "char_bits_at_least8=1 unsigned_wrap=0",
        "walkthrough": "wrapped starts at UINT_MAX. Adding one produces zero by unsigned modulo arithmetic, regardless of width. CHAR_BIT>=8 is a C17 minimum. UINT_MAX+1 here names the mathematical modulus, not a C unsigned computation. Signed overflow has no corresponding wrap guarantee.",
        "pitfall": "An observed compiler result cannot turn undefined behavior into a portable rule.",
        "question": "Is signed overflow merely an implementation-defined wrap choice?",
        "choices": [
          "No, it is undefined behavior in standard C",
          "Yes"
        ],
        "answer": 0,
        "why": "Standard unsigned and signed arithmetic have different overflow contracts.",
        "tryit": "Change wrapped += 1 to wrapped += 2. Predict unsigned_wrap=1 and run. Then add printf(\"char_min=%d char_max=%d\\n\", CHAR_MIN, CHAR_MAX); before return to inspect the target’s plain char range. Identify which choice is documented and which evaluation-order choice is unspecified.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        },
        "extension": "Compare actual plain char range across supported targets and their documentation. Do not run signed overflow or rely on a past observed undefined result.",
        "prediction": "Why does UINT_MAX followed by one unsigned increment produce zero?",
        "exampleTable": {
          "caption": "Rule, choice and required evidence",
          "headings": [
            "Category",
            "Example",
            "Evidence"
          ],
          "rows": [
            [
              "Specified rule",
              "unsigned wrap",
              "C language rule"
            ],
            [
              "Implementation-defined",
              "plain char signedness",
              "implementation documentation"
            ],
            [
              "Unspecified",
              "independent argument evaluation order",
              "reason about allowed alternatives"
            ],
            [
              "Undefined",
              "ordinary signed overflow",
              "avoid; no guaranteed result"
            ]
          ]
        }
      },
      "2": {
        "intro": "Typed access needs a live object, correct type/alignment and valid bounds. Representation bytes are not a cast-created object.",
        "explanation": "memcpy copies sizeof source representation bytes between a uint32_t object and an unsigned-char array, then into a compatible existing uint32_t object. Character-type access can inspect object representation. A cast does not turn a declared character array into a uint32_t object; incompatible typed lvalues, incorrect alignment, expired lifetime and out-of-bounds access are separate problems. Copying the valid representation back into an existing compatible object is safe here; arbitrary bytes need not represent a valid value of another type. Allocated storage has its own effective-type rules distinct from declared arrays.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nint main(void) {\n  uint32_t source = UINT32_C(0x12345678), copy = 0;\n  unsigned char bytes[sizeof source];\n  memcpy(bytes, &source, sizeof bytes);\n  memcpy(&copy, bytes, sizeof copy);\n  printf(\"roundtrip=%d bytes=%zu\\n\", copy == source, sizeof bytes);\n  return 0;\n}\n",
        "expected": "roundtrip=1 bytes=4",
        "walkthrough": "On the eight-bit-byte uint32_t targets the valid representation is four bytes and the round trip preserves its value. bytes=4 counts storage bytes, not native byte order. The explicit file codec elsewhere specifies byte order independently.",
        "pitfall": "A byte-for-byte native representation round trip is not a portable external file encoding.",
        "question": "Why avoid reading the unsigned-char bytes array by casting it to uint32_t *?",
        "choices": [
          "memcpy cannot copy integer values",
          "Alignment and object-type requirements may not be satisfied"
        ],
        "answer": 1,
        "why": "memcpy transfers representation bytes without requiring a misaligned typed access.",
        "tryit": "Change source from 0x12345678 to 0x12345679. Predict roundtrip=1 bytes=4. Add for (size_t i=0;i<sizeof bytes;++i) printf(\"%02x \",(unsigned)bytes[i]); then puts(\"\"); before return to inspect actual representation bytes on this target. Do not infer a universal native byte order.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        },
        "extension": "Draw a conceptual lifetime/alignment picture of the original typed object, byte array and destination. Explain why the array bounds and declared destination type matter without dereferencing an invalid cast.",
        "prediction": "Does the byte copy require treating the unsigned-char array as a uint32_t object?"
      },
      "3": {
        "intro": "A compiler may transform valid code while preserving required observable behavior and implementation contract; undefined behavior is not such a contract.",
        "explanation": "The unsigned wrap and sum of 1 through 4 have required results under the supported C17 uint32_t target. Optimization can replace the loop with a constant or change instructions: source-level intermediate objects need not remain visible in assembly. Unspecified choices may still differ. Compare native -O0 and -O2 builds of identical source. If another program unexpectedly changes behavior, first review bounds, initialization, lifetime, aliasing and synchronization rather than assume a compiler defect.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nint main(void) {\n  uint32_t x = UINT32_MAX;\n  x += UINT32_C(1);\n  unsigned sum = 0;\n  for (unsigned i = 1; i <= 4; ++i)\n    sum += i;\n  printf(\"wrapped=%\" PRIu32 \" sum=%u\\n\", x, sum);\n  return 0;\n}\n",
        "expected": "wrapped=0 sum=10",
        "walkthrough": "The source prints wrapped=0 sum=10. The native example uses its declared compiler flags; the inline runner has a configured C17 toolchain. Printed results do not show which instructions ran. Inspect actual assembly separately.",
        "pitfall": "Turning optimization off can hide a defect without fixing it.",
        "question": "What should be checked first after an optimization-sensitive failure?",
        "choices": [
          "Lifetime, bounds, aliasing, initialization, and synchronization",
          "Whether -O0 appears to work"
        ],
        "answer": 0,
        "why": "A valid source contract is the basis for expecting preserved behavior.",
        "tryit": "Change x += UINT32_C(1) to x += UINT32_C(2). Predict wrapped=1 sum=10. Run; Restore before the following native comparison so both builds use identical source.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-O2"
        ],
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        },
        "extension": "In Browser Linux from ~/work/c-foundry run mkdir -p .build/optimization. Compile and run gcc -std=c17 -O0 native/examples/c-guarantees-3/main.c -o .build/optimization/o0 then ./.build/optimization/o0. Repeat gcc -std=c17 -O2 native/examples/c-guarantees-3/main.c -o .build/optimization/o2 then ./.build/optimization/o2. Generate assembly with gcc -std=c17 -O0 -S native/examples/c-guarantees-3/main.c -o .build/optimization/o0.s and the corresponding -O2 command to .build/optimization/o2.s. Use cat on both files and compare main’s actual instructions and output; a compiler may fold the loop. Record compiler/target, not timing.",
        "prediction": "Which printed values are required even if the optimizer folds the loop?"
      },
      "4": {
        "intro": "Identify integer promotions and usual arithmetic conversions before comparing values.",
        "explanation": "For int and unsigned int of the same rank the int converts to unsigned; -1 becomes UINT_MAX, so the comparison against unsigned1 is false. The explicit cast here illustrates that conversion without a warning. To compare mathematical values, handle negative first, otherwise convert nonnegative operands to uintmax_t. Index validation rejects negative and checks the bound. uint8_t values 0–255 fit int on conforming C17 targets where uint8_t exists, so the two operands promote to int before addition; conversion back to uint8_t narrows separately. Other mixed-rank combinations depend on representable ranges.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\n#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n\nbool mathematical_less(int signed_value,unsigned limit){\n  return signed_value<0||(uintmax_t)signed_value<(uintmax_t)limit;\n}\nbool valid_index(int signed_value,size_t count){\n  return signed_value>=0&&(uintmax_t)signed_value<(uintmax_t)count;\n}\nint main(void) {\n  int signed_value=-1;\n  unsigned limit=1;\n  unsigned converted=(unsigned)signed_value;\n  size_t count=3;\n  uint8_t a=250,b=10;\n  int promoted=a+b;\n  printf(\"converted_less=%d mathematical_less=%d valid_index=%d\\n\",\n         converted<limit,mathematical_less(signed_value,limit),valid_index(signed_value,count));\n  printf(\"promoted_sum=%d narrowed_sum=%u\\n\",promoted,(unsigned)(uint8_t)promoted);\n  return 0;\n}\n",
        "expected": "converted_less=0 mathematical_less=1 valid_index=0\npromoted_sum=260 narrowed_sum=4",
        "walkthrough": "signed_value=-1 converts to UINT_MAX, but the mathematical less helper returns true and index helper rejects it. Separately uint8_t 250 and 10 promote to int, sum260, then narrow modulo256 to4.",
        "pitfall": "Casting a negative index to size_t does not validate it. Also, signed/unsigned rules depend on rank and representability; a wider signed type can sometimes represent every value of the unsigned operand.",
        "question": "On the course’s targets, what is the type of the addition result for two uint8_t operands?",
        "choices": [
          "uint8_t, so addition itself must wrap at 255",
          "int after integer promotion"
        ],
        "answer": 1,
        "why": "An int can represent every uint8_t value on the supported targets, so both operands promote to int before addition.",
        "tryit": "Change signed_value=-1 to signed_value=1. Predict converted_less=0 mathematical_less=0 valid_index=1. Restore. Change b=10 to b=5 in a separate run; expect promoted_sum=255 narrowed_sum=255. Explain the separate conversion steps.",
        "input": "",
        "runtime": "browser",
        "extension": "Use make check-numeric for independent negative, endpoint, index==count and unsigned bound cases. The signed-to-unsigned cast is defined, but can produce the wrong mathematical comparison if not guarded.",
        "prediction": "What type holds the sum of the two uint8_t operands before narrowing?"
      },
      "5": {
        "intro": "A cast asks for a conversion; it does not promise that the converted value retains the original meaning. Validate a destination’s range before narrowing.",
        "explanation": "An ordinary integer conversion to an unsigned type gives the value modulo destination maximum plus one. C17 signed conversion of an unrepresentable integer has an implementation-defined outcome or signal; C23 specifies a congruent destination-width value for ordinary integer narrowing, not permission for signed arithmetic overflow. to_signed_char checks representability before assigning to a live output object. This fixture explicitly requires eight-bit bytes and signed char range -128..127; its adjacent int values are representable. Floating-to-integer conversion has different rules and needs finite/truncated representability checks.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\n#include <limits.h>\n#include <stdint.h>\n\nbool to_signed_char(int value,signed char *out){\n  if(value<SCHAR_MIN||value>SCHAR_MAX)return false;\n  *out=(signed char)value;return true;\n}\nint main(void) {\n  _Static_assert(CHAR_BIT==8&&SCHAR_MIN==-128&&SCHAR_MAX==127,\"eight-bit signed char fixture\");\n  signed char out=7;\n  bool accepted=to_signed_char(130,&out);\n  printf(\"unsigned_narrow=%u signed_rejected=%d output=%d\\n\",(unsigned)(uint8_t)260,!accepted,(int)out);\n  out=7;bool low=to_signed_char(SCHAR_MIN,&out);int low_value=out;\n  out=7;bool high=to_signed_char(SCHAR_MAX,&out);\n  printf(\"low_accepted=%d low=%d high_accepted=%d high=%d\\n\",low,low_value,high,(int)out);\n  out=7;bool below=to_signed_char(SCHAR_MIN-1,&out);bool below_kept=out==7;\n  out=7;bool above=to_signed_char(SCHAR_MAX+1,&out);\n  printf(\"below_rejected=%d below_preserved=%d above_rejected=%d above_preserved=%d negative_unsigned=%u\\n\",\n         !below,below_kept,!above,out==7,(unsigned)(uint8_t)-1);\n  return 0;\n}\n",
        "expected": "unsigned_narrow=4 signed_rejected=1 output=7\nlow_accepted=1 low=-128 high_accepted=1 high=127\nbelow_rejected=1 below_preserved=1 above_rejected=1 above_preserved=1 negative_unsigned=255",
        "walkthrough": "260 narrows to uint8_t 4; 130 rejects before signed conversion, preserving 7. Separate sentinel calls verify both resulting endpoint values and preservation immediately outside the range. Negative -1 converted to uint8_t gives255.",
        "pitfall": "Checking whether a value fits after casting it checks the already changed value. Unsigned-to-signed, integer-to-floating, and floating-to-integer conversions also have distinct rules; the integer narrowing rule is not a universal conversion policy.",
        "question": "When should a range check for a narrowing conversion run?",
        "choices": [
          "Before converting, using the original value",
          "After converting, using only the narrowed value"
        ],
        "answer": 0,
        "why": "The original information may be lost or the conversion may already have triggered an invalid or implementation-defined result.",
        "tryit": "Change the first to_signed_char(130,&out) input to SCHAR_MAX. Predict signed_rejected=0 output=127; all independent endpoint and adjacent rejection fields stay unchanged. Run.",
        "input": "",
        "runtime": "browser",
        "extension": "Use a fresh sentinel for each case; make check-numeric compares the actual helper’s outputs with independent signed-char range expectations. Do not infer application correctness from a representational conversion.",
        "prediction": "What output value remains when a checked signed narrowing rejects?"
      },
      "6": {
        "intro": "Reject an unrepresentable signed result before evaluating the operation. Checking for wrap after signed overflow is too late.",
        "explanation": "Check signed addition before evaluation: b>0 rejects a>INT_MAX-b; b<0 rejects a<INT_MIN-b. Subtraction uses a<INT_MIN+b for b>0 and a>INT_MAX+b for b<0. Each branch’s bound arithmetic is itself representable. For nonzero multiplication the sign branches compare against a safe division bound before multiplying; zero is representable. Each helper writes only on success through a valid writable int. None needs a wider signed type. These are C17 guards, not post-overflow checks.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\n#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n\nbool checked_add(int a,int b,int *out){\n    if((b>0&&a>INT_MAX-b)||(b<0&&a<INT_MIN-b))return false;\n    *out=a+b;return true;\n}\nbool checked_subtract(int a,int b,int *out){\n    if((b>0&&a<INT_MIN+b)||(b<0&&a>INT_MAX+b))return false;\n    *out=a-b;return true;\n}\nbool checked_multiply(int a,int b,int *out){\n    if(a>0){if((b>0&&a>INT_MAX/b)||(b<0&&b<INT_MIN/a))return false;}\n    else if(a<0){if((b>0&&a<INT_MIN/b)||(b<0&&a<INT_MAX/b))return false;}\n    *out=a*b;return true;\n}\n\nint main(void) {\n    int value=77;bool added=checked_add(INT_MAX,1,&value);\n    printf(\"add_rejected=%d preserved=%d\\n\",!added,value==77);\n    value=77;\n    bool subtracted=checked_subtract(INT_MIN,1,&value);\n    printf(\"subtract_rejected=%d preserved=%d\\n\",!subtracted,value==77);\n    value=77;\n    bool multiplied=checked_multiply(-7,6,&value);\n    printf(\"multiply_accepted=%d result=%d\\n\",multiplied,value);\n    return 0;\n}\n",
        "expected": "add_rejected=1 preserved=1\nsubtract_rejected=1 preserved=1\nmultiply_accepted=1 result=-42",
        "walkthrough": "INT_MAX+1 and INT_MIN-1 are rejected before the operation, with independently reset sentinel77 retained. The negative-by-positive product -7×6 passes its lower bound and writes -42. The fixture is not exhaustive; the native arbitrary-precision oracle checks more cases.",
        "pitfall": "A test such as a+b<a may itself already execute undefined signed overflow. A larger integer type is useful only when its range is actually sufficient for the operands and intermediate result.",
        "question": "Can a signed-overflow check safely evaluate a+b first and inspect the result?",
        "choices": [
          "Yes, if the result is stored immediately",
          "No, the guard must run before the overflowing expression"
        ],
        "answer": 1,
        "why": "Undefined behavior has already occurred once the unrepresentable signed operation is evaluated.",
        "tryit": "Change only checked_multiply(-7,6,&value) to checked_multiply(INT_MAX,2,&value). Predict multiply_accepted=0 result=77. Restore and try zero, INT_MIN×1, INT_MAX×1 and opposite signs in separate runs. Keep the sentinel for rejection.",
        "input": "",
        "runtime": "browser",
        "extension": "Run make check-numeric in Browser Linux. Its independent Python integer oracle checks the actual lesson helpers and graded reference without evaluating overflowing expectations in C.",
        "prediction": "Which sign branch guards multiplication of INT_MAX and 2?",
        "exampleTable": {
          "caption": "Nonzero multiplication guards matching the helper",
          "headings": [
            "a sign / b sign",
            "Reject before multiply"
          ],
          "rows": [
            [
              "positive / positive",
              "a > INT_MAX / b"
            ],
            [
              "positive / negative",
              "b < INT_MIN / a"
            ],
            [
              "negative / positive",
              "a < INT_MIN / b"
            ],
            [
              "negative / negative",
              "a < INT_MAX / b"
            ]
          ]
        }
      },
      "7": {
        "intro": "Division and remainder require nonzero divisor and a representable quotient. On course two’s-complement int targets INT_MIN/-1 and negation of INT_MIN are unrepresentable.",
        "explanation": "C17 division truncates toward zero. For representable quotient, a=(a/b)×b+a%b mathematically; a nonzero remainder has the dividend’s sign. Division and remainder both lack defined behavior on zero divisor or unrepresentable quotient. value < -INT_MAX detects the extra negative value without evaluating invalid negation; on a symmetric C17 range it is false for INT_MIN. checked_divrem requires two distinct writable int outputs and writes neither on rejection. Check all statuses before use.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\n#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n\nbool checked_negate(int value,int *out){\n    if(value < -INT_MAX)return false;\n    *out=-value;return true;\n}\nbool checked_divrem(int a,int b,int *quotient,int *remainder){\n    if(b==0||(b==-1&&a < -INT_MAX))return false;\n    int q=a/b,r=a%b;\n    *quotient=q;*remainder=r;return true;\n}\n\nint main(void) {\n    int quotient=77,remainder=88,negated=99;\n    bool zero=checked_divrem(7,0,&quotient,&remainder);\n    bool zero_kept=quotient==77&&remainder==88;\n    quotient=77;remainder=88;\n    bool edge=checked_divrem(INT_MIN,-1,&quotient,&remainder);\n    bool edge_kept=quotient==77&&remainder==88;\n    bool negation=checked_negate(INT_MIN,&negated);\n    printf(\"zero_rejected=%d min_div_rejected=%d min_negate_rejected=%d\\n\",!zero,!edge,!negation);\n    printf(\"zero_preserved=%d min_div_preserved=%d min_negate_preserved=%d\\n\",zero_kept,edge_kept,negated==99);\n    if(!checked_divrem(-7,3,&quotient,&remainder))return 1;\n    printf(\"quotient=%d remainder=%d\\n\",quotient,remainder);\n    return 0;\n}\n",
        "expected": "zero_rejected=1 min_div_rejected=1 min_negate_rejected=1\nzero_preserved=1 min_div_preserved=1 min_negate_preserved=1\nquotient=-2 remainder=-1",
        "walkthrough": "On the stated target, all three exceptional calls reject and their reset sentinels remain 77,88,99. The separate successful -7/3 call writes quotient -2, remainder -1; (-2)×3+(-1)=-7.",
        "pitfall": "Replacing division with remainder does not make the INT_MIN/-1 case safe. Also, abs(INT_MIN) has the same representability problem when the positive result cannot fit in int.",
        "question": "On these targets, is INT_MIN % -1 valid just because the mathematical remainder is zero?",
        "choices": [
          "No: the unrepresentable quotient also makes % invalid",
          "Yes: only division can overflow"
        ],
        "answer": 0,
        "why": "C defines both operations in terms of a representable quotient; the exceptional pair invalidates both.",
        "tryit": "Change only checked_divrem(-7,3,...) to checked_divrem(7,-3,...). Predict quotient=-2 remainder=1. Restore between runs and also test -7/-3 and 7/3. Keep the rejection sentinel checks and explain the bounded mathematical identity.",
        "input": "",
        "runtime": "browser",
        "extension": "make check-numeric exercises the actual helper for all sign combinations, INT_MIN/1, -INT_MAX negation and output preservation using independent arbitrary-precision arithmetic.",
        "prediction": "Which sign does a nonzero remainder take?"
      },
      "8": {
        "intro": "Floating-point arithmetic approximates many real-number operations. A type with more precision still cannot represent every decimal fraction exactly.",
        "explanation": "Finite binary64 double represents only some real numbers. This fixture checks the format characteristics, sets nearest rounding and verifies at runtime that the midpoint 2^53+1 rounds to 2^53 and 2^53+2 is the next increment. Relevant additions are stored through volatile double objects before comparison/subtraction, even on targets with excess expression precision; no fast-math. It restores the previous rounding mode. nearly_equal uses max(absolute tolerance, relative tolerance×max(|a|,|b|)); finite input, nonnegative tolerance and deliberately bounded |a|, |b| and relative domain keep arithmetic in range. Choose tolerances by application error budget; near equality is not a consistent ordering.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\n#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <math.h>\n#include <float.h>\n#include <fenv.h>\n_Static_assert(FLT_RADIX==2&&DBL_MANT_DIG==53&&DBL_MAX_EXP==1024,\n               \"This native demonstration requires binary64 double\");\n\nbool nearly_equal(double a,double b,double absolute,double relative){\n    if(!isfinite(a)||!isfinite(b)||!isfinite(absolute)||!isfinite(relative)||\n       absolute<0.0||relative<0.0)return false;\n    /* Domain for this teaching helper: finite |a|,|b|,relative <= 1. */\n    if(fabs(a)>1.0||fabs(b)>1.0||relative>1.0)return false;\n    double scale=fmax(fabs(a),fabs(b));\n    return fabs(a-b)<=fmax(absolute,relative*scale);\n}\n\nint main(void) {\n    int previous=fegetround();if(previous<0||fesetround(FE_TONEAREST)!=0)return 1;\n    volatile double a=0.1,b=0.2,big=0x1p53,one=1.0;\n    volatile double midpoint=big+1.0, next=big+2.0;\n    if(fegetround()!=FE_TONEAREST||midpoint!=big||next-big!=2.0){fesetround(previous);return 1;}\n    volatile double sum=a+b;\n    volatile double rounded_big=big+one;\n    volatile double lost=rounded_big-big;\n    double spacing=nextafter(big,INFINITY)-big;\n    printf(\"sum=%.17g exact=%d close=%d\\n\",sum,sum==0.3,nearly_equal(sum,0.3,1e-15,1e-12));\n    printf(\"rounded_big=%.0f small_increment_lost=%d lost=%.0f spacing=%.0f\\n\",rounded_big,lost==0.0,lost,spacing);\n    if(fesetround(previous)!=0)return 1;\n    return 0;\n}\n",
        "expected": "sum=0.30000000000000004 exact=0 close=1\nrounded_big=9007199254740992 small_increment_lost=1 lost=0 spacing=2",
        "walkthrough": "Stored 0.1+0.2 differs exactly from 0.3 but falls within tolerance. Near 2^53, nextafter spacing is two. A stored nearest-even midpoint addition of one returns the original value, so subtracting it gives zero; adding two reaches the next representable value. Printing more digits reveals stored approximations, not recovered lost information.",
        "pitfall": "Near-equality is generally not transitive and must not define qsort ordering. The safe domain of this helper is deliberately narrower than all finite doubles; a general-purpose comparison must handle overflow in its own calculations.",
        "question": "Should one fixed epsilon be used for every magnitude and application?",
        "choices": [
          "Yes, DBL_EPSILON is a universal error allowance",
          "No, choose absolute/relative tolerances from the problem’s error budget"
        ],
        "answer": 1,
        "why": "DBL_EPSILON describes spacing near one, not every accumulated error or acceptable application difference.",
        "tryit": "In native/examples/c-guarantees-8/main.c change one=1.0 to one=2.0 and choose Run edited source in Linux. Predict rounded_big=9007199254740994 small_increment_lost=0 lost=2 spacing=2 under the verified contract; compare the actual output.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-lm"
        ],
        "extension": "Use make check-numeric for independent near-zero and relative tolerance cases, nontransitivity and invalid finite-domain inputs. The native example links -lm; neither format checks nor setting nearest alone prove every IEEE behavior.",
        "prediction": "Why can adding one near 2^53 be lost before the subtraction?",
        "exampleTable": {
          "caption": "Actual representable points near 2^53",
          "headings": [
            "Exact mathematical point",
            "Stored under nearest-even"
          ],
          "rows": [
            [
              "2^53",
              "9007199254740992"
            ],
            [
              "2^53+1 (midpoint)",
              "9007199254740992"
            ],
            [
              "2^53+2",
              "9007199254740994"
            ]
          ]
        }
      },
      "9": {
        "intro": "A floating-point result can be finite, infinite, or NaN on the supported IEEE-style targets. Test the category you require rather than relying on ordinary comparisons.",
        "explanation": "On the stated targets NAN and INFINITY supply special values without invalid arithmetic. Quiet NaN is unordered; equality with itself and ordered comparisons are false. Use isnan, isinf, isfinite. strtod can accept NaN/infinity spellings, optional signs, leading whitespace and hexadecimal floating literals under the current locale (C locale at startup unless changed). parse_finite rejects no conversion, any remaining suffix including trailing whitespace, ERANGE (overflow or range/underflow errors), and nonfinite value before writing. This is a finite-only conversion policy, not strict decimal protocol grammar. Classification requires appropriate compiler options, not fast-math assumptions.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\n#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <math.h>\n#include <float.h>\n#include <fenv.h>\n_Static_assert(FLT_RADIX==2&&DBL_MANT_DIG==53&&DBL_MAX_EXP==1024,\n               \"This native demonstration requires binary64 double\");\n#include <stdlib.h>\n#include <errno.h>\n#if !defined(NAN)||!defined(INFINITY)\n#error \"This example requires NaN and infinity support\"\n#endif\n\nbool parse_finite(const char *text,double *out){\n    char *end;errno=0;double value=strtod(text,&end);\n    if(end==text||*end!='\\0'||errno==ERANGE||!isfinite(value))return false;\n    *out=value;return true;\n}\n\nint main(void) {\n    double quiet=NAN,infinite=INFINITY,value=7.0;\n    printf(\"nan_self_equal=%d nan_classified=%d infinity_classified=%d\\n\",quiet==quiet,isnan(quiet)!=0,isinf(infinite)!=0);\n    bool bad=parse_finite(\"nan\",&value);printf(\"nan_rejected=%d preserved=%d\\n\",!bad,value==7.0);\n    bool good=parse_finite(\"-1.25\",&value);printf(\"finite_accepted=%d value=%.2f\\n\",good,value);\n    return 0;\n}\n",
        "expected": "nan_self_equal=0 nan_classified=1 infinity_classified=1\nnan_rejected=1 preserved=1\nfinite_accepted=1 value=-1.25",
        "walkthrough": "NaN fails self equality and is classified; infinity is classified. The text nan is rejected, preserving 7.0. The finite -1.25 conversion succeeds. Successful parsing alone does not imply a finite-only contract or later integer range.",
        "pitfall": "A check such as value < minimum || value > maximum can miss NaN because both ordered comparisons are false. Do not compile these classification examples with -ffast-math, whose assumptions can invalidate NaN/infinity reasoning.",
        "question": "Which check establishes a finite value for a finite-only field?",
        "choices": [
          "isfinite(value)",
          "value == value, which also accepts infinity"
        ],
        "answer": 0,
        "why": "Self-equality excludes quiet NaN but still permits infinities; isfinite excludes both categories.",
        "tryit": "In native/examples/c-guarantees-9/main.c change only parse_finite(\"nan\",&value) to parse_finite(\"inf\",&value), rename nan_rejected= to inf_rejected= and run. Predict rejection and preserved=1. Restore between runs; test empty text, suffix, large exponent, leading/trailing whitespace and a hexadecimal finite value with a fresh sentinel.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-lm"
        ],
        "extension": "make check-numeric checks the actual helper’s classification, range, whitespace and hexadecimal policy independently. A decimal-only protocol needs additional grammar validation before strtod.",
        "prediction": "Does strtod accepting a spelling require the finite-only helper to accept it?"
      },
      "10": {
        "intro": "Subnormals extend the positive representable range below the smallest normal; very small results may round with reduced precision or to zero.",
        "explanation": "DBL_MIN is the smallest positive normal double, not the most negative finite value. This target needs binary64 format, gradual subnormals in actual execution and nearest-even rounding. Static format support alone does not prove runtime mode: the fixture stores and classifies below-normal and smallest positive values and verifies the half-smallest midpoint rounds to zero. It restores the previous rounding mode. A finite subnormal can be exact; formal underflow/error reporting depends on operation, inexactness and math-library policy. This example checks categories, not universal errno or exception flags.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\n#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <math.h>\n#include <float.h>\n#include <fenv.h>\n_Static_assert(FLT_RADIX==2&&DBL_MANT_DIG==53&&DBL_MAX_EXP==1024,\n               \"This native demonstration requires binary64 double\");\n\n\n\nint main(void) {\n    _Static_assert(DBL_HAS_SUBNORM==1,\"This fixture requires gradual subnormals\");\n    int previous=fegetround();if(previous<0||fesetround(FE_TONEAREST)!=0)return 1;\n    volatile double below_normal=scalbn(DBL_MIN,-1);\n    volatile double smallest=nextafter(0.0,1.0);\n    volatile double source=smallest;\n    volatile double half=scalbn(source,-1);\n    if(fegetround()!=FE_TONEAREST||fpclassify(below_normal)!=FP_SUBNORMAL||\n       fpclassify(smallest)!=FP_SUBNORMAL||half!=0.0){fesetround(previous);return 1;}\n    volatile double lost=scalbn(source,-1);\n    printf(\"below_min_is_subnormal=%d smallest_positive=%d\\n\",fpclassify(below_normal)==FP_SUBNORMAL,smallest>0.0);\n    printf(\"scaled_to_zero=%d finite_subnormal=%d lost_is_subnormal=%d\\n\",lost==0.0,isfinite(below_normal)!=0,fpclassify(lost)==FP_SUBNORMAL);\n    if(fesetround(previous)!=0)return 1;\n    return 0;\n}\n",
        "expected": "below_min_is_subnormal=1 smallest_positive=1\nscaled_to_zero=1 finite_subnormal=1 lost_is_subnormal=0",
        "walkthrough": "scalbn(DBL_MIN,-1) is positive subnormal; nextafter(0,1) supplies the smallest positive value. Halving it under the checked contract produces zero, not a subnormal. Classification fields are actual runtime evidence on this target.",
        "pitfall": "A finite check alone does not detect every underflow because a tiny result may be a finite subnormal or zero. Decide whether tiny values are acceptable; rejecting every ERANGE in a parser is one strict policy, not the only valid numerical policy.",
        "question": "What does DBL_MIN describe?",
        "choices": [
          "The most negative finite double",
          "The smallest positive normal double"
        ],
        "answer": 1,
        "why": "Use -DBL_MAX for the negative finite endpoint; subnormal values may exist between zero and DBL_MIN.",
        "tryit": "In native/examples/c-guarantees-10/main.c change only lost=scalbn(source,-1) to lost=scalbn(source,0) and Run edited source in Linux. Predict scaled_to_zero=0 finite_subnormal=1 lost_is_subnormal=1. The separate midpoint check remains unchanged.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-lm"
        ],
        "extension": "Restore. Print DBL_MIN and smallest with %a to inspect actual binary scaling representation; formatting may differ across libraries. A zero is not automatically evidence of underflow. Record the host/guest rounding and classification assumptions.",
        "prediction": "Which runtime category does scaling the smallest subnormal by 2^0 preserve?"
      }
    },
    "practicePlan": {
      "goal": "Test checked integer interfaces and document actual floating-point target behavior.",
      "tasks": [
        "Choose Open Browser Linux below and run make check-numeric (read the independent fixture expectations with cat tools/check_numeric.py). It compares the graded arithmetic reference and the actual lesson helpers against independent Python integer expectations, including all operand signs, endpoints, narrowing, invalid division/remainder and output sentinels.",
        "Complete the linked checked arithmetic exercise using the guards and test all provided cases; independent oracle evidence is separate from graded output.",
        "Run the native c-guarantees-8, -9 and -10 examples in Browser Linux, including the documented edits. Record exact target/flags, verified stored midpoint, runtime classifications, finite parser policy and tolerance domain. Do not execute undefined operations or claim all IEEE behavior."
      ],
      "checks": [
        "Reject before arithmetic or unrepresentable conversion, preserve the caller output on failure.",
        "Compare independent arbitrary-precision integer results and actual native floating categories under the stated contract."
      ],
      "example": "c-guarantees-10",
      "command": "make check-numeric",
      "workspace": "native/chapters/c-guarantees"
    },
    "practice": "arithmetic"
  },
  "portable-c": {
    "intro": "Write a portable C17 data core and explicit host adapters. State byte width, encoding, line framing, numeric bounds, file modes and supported guarantees before using operating-system services. Compare the same independently specified fixture across toolchains; portability is a tested contract, not a claim about every C host. Read manual contracts before choosing an API, and separate locale-dependent display from a portable stored representation.",
    "outcomes": [
      "Distinguish ISO C, POSIX, Win32, and Linux-specific contracts.",
      "Specify byte widths, byte order, file modes, and filename policy explicitly.",
      "Handle line endings, byte encodings, locale, bounded records, and numeric conversion.",
      "Check stream errors and use stream positions without assuming text byte offsets.",
      "Compile, link and execute specific capability probes; compare actual Linux, macOS and Windows fixture results, not platform-name guesses.",
      "Adapt a documented formatting example, follow a numbered cross-reference and predict the C-locale result before running."
    ],
    "topics": {
      "1": {
        "intro": "Know which contract an API belongs to before calling it. Portable C is a language-and-library baseline, not a promise that every operating system offers the same services.",
        "explanation": "ISO C includes streams (fopen, fread, fputs, fflush), string processing, allocation, time interfaces, and the limited signal() facility. POSIX provides additional process and clock APIs; Win32 has different process, handle and synchronization services. /proc is a Linux host interface, not a file format or an ISO C facility. tmpfile creates a temporary binary update stream; it can fail on any host. Reposition before changing from writing to reading. Put required OS-specific capabilities behind an explicit interface, not inside the parser. Use the manual’s STANDARDS section to classify an interface, HISTORY to identify earlier versions, and SYNOPSIS to read the actual declaration. The Linux manual describes one implementation family; the inline C17 Wasm runtime and Browser Linux guest are distinct targets.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    FILE *file = tmpfile();\n    if (!file) return 1;\n    int ok = fputs(\"portable\\n\", file) >= 0 && fflush(file) == 0 && fseek(file, 0, SEEK_SET) == 0;\n    char line[32];\n    if (ok) ok = fgets(line, sizeof line, file) != NULL;\n    if (fclose(file) != 0) ok = 0;\n    if (!ok) return 1;\n    printf(\"%s\", line);\n    return 0;\n}\n",
        "expected": "portable",
        "walkthrough": "tmpfile opens the temporary stream; fputs writes text bytes; fflush and fseek prepare it for reading; fgets retrieves the line and fclose releases the stream on every successful-open path. The returned string contains a newline, so printing it does not require a second one.",
        "pitfall": "ISO C signal() exists, but POSIX signal masks, delivery rules, process groups, and signal-safe operations are additional contracts. Do not label all signal handling either universally available or universally Linux-only.",
        "question": "Which dependency belongs outside a portable parser?",
        "choices": [
          "An explicit byte buffer and its length",
          "Reading Linux /proc to discover process state"
        ],
        "answer": 1,
        "why": "The parser can operate on supplied bytes without depending on a particular host filesystem layout.",
        "tryit": "Save your current draft before restoring or editing, and paste it back when finished. Open Browser Linux and select native/examples/portable-c-1/main.c in the source editor. Replace only the text portable in fputs with still portable and choose Run edited source in Linux. Expect still portable. Identify each ISO C call and the checks that prevent reading an unavailable line.",
        "input": "",
        "runtime": "native",
        "exampleTable": {
          "caption": "Which contract supplies the facility?",
          "headings": [
            "Contract",
            "Example",
            "Evidence"
          ],
          "rows": [
            [
              "ISO C17",
              "fputs / fgets / tmpfile",
              "C library contract; check runtime return"
            ],
            [
              "POSIX",
              "clock_gettime / fork",
              "compile/link and runtime evidence"
            ],
            [
              "Win32",
              "native handles",
              "host adapter contract"
            ],
            [
              "Linux-specific",
              "/proc",
              "explicit host capability"
            ]
          ]
        }
      },
      "2": {
        "intro": "Fixed-width types simplify an external protocol only when their availability and byte-size requirements are stated. Endianness still needs explicit encoding.",
        "explanation": "uint32_t exists only when an implementation supplies an exact-width unsigned type. This fixture requires it and CHAR_BIT == 8. For 0x01020304 the prescribed file octets are 04 03 02 01; the first byte is the least significant. The codec handles values and bytes, not native struct padding, alignment, order, or version compatibility. A formatted text example is not a byte encoding contract. The little-endian fixture explicitly fixes its bytes, independent of numeric locale or how printf displays a value.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n_Static_assert(CHAR_BIT == 8, \"This file format uses octets\");\n\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\n\nint main(void) {\n  unsigned char bytes[4];\n  put32(bytes, UINT32_C(0x01020304));\n  printf(\"bytes=%u,%u,%u,%u value_ok=%d\\n\", (unsigned)bytes[0], (unsigned)bytes[1], (unsigned)bytes[2],\n         (unsigned)bytes[3], get32(bytes) == UINT32_C(0x01020304));\n  return 0;\n}\n",
        "expected": "bytes=4,3,2,1 value_ok=1",
        "walkthrough": "put32 extracts four low-to-high octets by shifting the unsigned value 0, 8, 16 and 24 bits. get32 converts each stored byte to uint32_t before shifting it into the result. The test uses a separately specified literal input value; byte order does not depend on host memory layout.",
        "pitfall": "Using uint32_t inside a raw dumped struct does not remove padding or byte-order assumptions.",
        "question": "Does a fixed-width field alone make raw structs portable files?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Layout, padding, byte order, and other representation choices remain.",
        "tryit": "Save your current draft before restoring or editing, and paste it back when finished. In main.c change both 0x01020304 constants to 0x11223344. Run code. Expect bytes=68,51,34,17 value_ok=1 (hexadecimal 44 33 22 11). Explain why the encoder defines this order independently of host layout.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        },
        "exampleTable": {
          "caption": "Encoding the supplied value into four octets",
          "headings": [
            "Byte index",
            "Shift",
            "Hex / decimal"
          ],
          "rows": [
            [
              "0",
              "0",
              "04 / 4"
            ],
            [
              "1",
              "8",
              "03 / 3"
            ],
            [
              "2",
              "16",
              "02 / 2"
            ],
            [
              "3",
              "24",
              "01 / 1"
            ]
          ]
        }
      },
      "3": {
        "intro": "Probe the facility you need with the selected compiler and libraries. A platform name or accepted language-mode flag does not establish that an API can be linked.",
        "explanation": "The source defaults CF_HAVE_MONOTONIC to zero and reports the monotonic service as unconfigured. tools/check_portability.py compiles and links a separately supplied clock_gettime(CLOCK_MONOTONIC, ...) program with the selected toolchain, then executes the successful probe and compiles and tests the configured example. A compile or link failure selects the explicit unavailable branch. A configured service may still return a runtime error. Defining _POSIX_C_SOURCE before headers requests POSIX declarations, not an implementation. Feature-test macros request exposed declarations; compilation, linking and running a valid source establish evidence for that actual toolchain. A locale name is likewise a runtime capability, not guaranteed by a revision macro.",
        "code": "#ifndef CF_HAVE_MONOTONIC\n#define CF_HAVE_MONOTONIC 0\n#endif\n#if CF_HAVE_MONOTONIC\n#define _POSIX_C_SOURCE 200809L\n#include <time.h>\n#endif\n#include <stdio.h>\n\nint main(void) {\n#if CF_HAVE_MONOTONIC\n    struct timespec now;\n    if (clock_gettime(CLOCK_MONOTONIC, &now) != 0) return 1;\n#endif\n    printf(\"monotonic_configured=%d\\n\", CF_HAVE_MONOTONIC);\n    return 0;\n}\n",
        "expected": "monotonic_configured=0",
        "walkthrough": "The normal example does not guess a platform capability. The portability runner records a compile/link result and passes the resulting macro explicitly when testing the other branch. A successful API probe still requires runtime errors to be handled.",
        "pitfall": "Compiler identity is not an API test. Cross-compilation may support compile/link probes while being unable to run the target binary, so separate configuration evidence from target execution evidence.",
        "question": "If the monotonic-clock probe fails, what is an honest fallback?",
        "choices": [
          "Report that the required service is unavailable",
          "Silently return a wall-clock value and promise monotonicity"
        ],
        "answer": 0,
        "why": "A fallback may preserve a contract or explicitly report unsupported behavior; it must not silently change the meaning.",
        "tryit": "Save your current draft before restoring or editing, and paste it back when finished. Run the inline example (monotonic_configured=0). In Browser Linux run cd ~/work/c-foundry && make check-portability CC=gcc and repeat with CC=clang. Inspect the reported compile/link and execution evidence, or diagnostic if the probe fails. Inspect tools/check_portability.py for the exact probe. Compare the configured result with the conservative inline branch; do not infer capability from the compiler name.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        }
      },
      "4": {
        "intro": "Separate portable data operations from the host that stores their bytes. A small interface makes dependencies and unsupported guarantees visible.",
        "explanation": "core.c emits four fixed octets through a ByteSink callback. sink.h describes the signature and borrowed context; host.c implements a FILE adapter. main.c uses the interface with a temporary binary stream, checks flush, seek, every byte and close, then calls two limited sinks: capacity zero rejects without writing; capacity two writes a prefix and reports false. A false return means complete emission did not succeed, not that everything was rolled back. No callback or context ownership is transferred. Read the callback’s signature and return contract together. A portable adapter can choose its own diagnostic formatting, but the core’s byte sink does not depend on locale-specific output.",
        "code": "#include \"sink.h\"\n#include <stdio.h>\n#include <string.h>\n\ntypedef struct { unsigned char bytes[4]; size_t written; size_t capacity; } TestSink;\nstatic bool limited_write(void *context, const unsigned char *bytes, size_t size) {\n    TestSink *target = context;\n    size_t take = size < target->capacity ? size : target->capacity;\n    memcpy(target->bytes, bytes, take);\n    target->written = take;\n    return take == size;\n}\n\nint main(void) {\n    FILE *file = tmpfile();\n    if (!file) return 1;\n    ByteSink sink = {file_write, file};\n    int ok = emit_header(&sink) && fflush(file) == 0 && fseek(file, 0, SEEK_SET) == 0;\n    unsigned char bytes[4];\n    size_t n = ok ? fread(bytes, 1, sizeof bytes, file) : 0;\n    if (fclose(file) != 0) ok = 0;\n    const unsigned char expected[] = {0x54, 0x44, 0x42, 0x31};\n    if (!ok || n != sizeof bytes || memcmp(bytes, expected, sizeof expected) != 0) return 1;\n    printf(\"portable_bytes=%zu\\n\", n);\n    TestSink none = {{0}, 0, 0}, partial = {{0}, 0, 2};\n    ByteSink denied = {limited_write, &none}, short_sink = {limited_write, &partial};\n    bool denied_ok = emit_header(&denied), short_ok = emit_header(&short_sink);\n    printf(\"denied=%d denied_bytes=%zu short_rejected=%d short_bytes=%zu prefix_ok=%d\\n\",\n           !denied_ok, none.written, !short_ok, partial.written,\n           memcmp(partial.bytes, expected, partial.written) == 0);\n    return 0;\n}\n",
        "expected": "portable_bytes=4\ndenied=1 denied_bytes=0 short_rejected=1 short_bytes=2 prefix_ok=1",
        "walkthrough": "The core invokes the chosen callback exactly once, passing the same four bytes. file_write compares fwrite's count with the requested size; limited_write copies at most its stated capacity and returns true only for a complete write. Both test adapters demonstrate how a failure propagates without changing the codec.",
        "pitfall": "Neither false nor fflush proves atomic publication or durable storage. A short write can leave a prefix. A production adapter must document cleanup, failure and publication semantics separately.",
        "question": "Which component should decide how a file is replaced on a particular OS?",
        "choices": [
          "The platform adapter with a documented replacement contract",
          "The byte encoder by assuming rename has identical semantics everywhere"
        ],
        "answer": 0,
        "why": "Replacement semantics belong to the filesystem boundary; portable byte serialization can remain independent.",
        "tryit": "Save your current draft before restoring or editing, and paste it back when finished. In Browser Linux select native/examples/portable-c-4/main.c. Change partial capacity from 2 to 4 in its initializer. Run edited source in Linux. Expect short_rejected=0 short_bytes=4 prefix_ok=1; the zero-capacity case still rejects. Find the single callback invocation in core.c.",
        "input": "",
        "runtime": "native",
        "files": {
          "main.c": "#include \"sink.h\"\n#include <stdio.h>\n#include <string.h>\n\ntypedef struct { unsigned char bytes[4]; size_t written; size_t capacity; } TestSink;\nstatic bool limited_write(void *context, const unsigned char *bytes, size_t size) {\n    TestSink *target = context;\n    size_t take = size < target->capacity ? size : target->capacity;\n    memcpy(target->bytes, bytes, take);\n    target->written = take;\n    return take == size;\n}\n\nint main(void) {\n    FILE *file = tmpfile();\n    if (!file) return 1;\n    ByteSink sink = {file_write, file};\n    int ok = emit_header(&sink) && fflush(file) == 0 && fseek(file, 0, SEEK_SET) == 0;\n    unsigned char bytes[4];\n    size_t n = ok ? fread(bytes, 1, sizeof bytes, file) : 0;\n    if (fclose(file) != 0) ok = 0;\n    const unsigned char expected[] = {0x54, 0x44, 0x42, 0x31};\n    if (!ok || n != sizeof bytes || memcmp(bytes, expected, sizeof expected) != 0) return 1;\n    printf(\"portable_bytes=%zu\\n\", n);\n    TestSink none = {{0}, 0, 0}, partial = {{0}, 0, 2};\n    ByteSink denied = {limited_write, &none}, short_sink = {limited_write, &partial};\n    bool denied_ok = emit_header(&denied), short_ok = emit_header(&short_sink);\n    printf(\"denied=%d denied_bytes=%zu short_rejected=%d short_bytes=%zu prefix_ok=%d\\n\",\n           !denied_ok, none.written, !short_ok, partial.written,\n           memcmp(partial.bytes, expected, partial.written) == 0);\n    return 0;\n}\n",
          "sink.h": "#ifndef CF_SINK_H\n#define CF_SINK_H\n#include <stdbool.h>\n#include <stddef.h>\ntypedef struct { bool (*write)(void *, const unsigned char *, size_t); void *context; } ByteSink;\nbool emit_header(const ByteSink *sink);\nbool file_write(void *context, const unsigned char *bytes, size_t size);\n#endif\n",
          "core.c": "#include \"sink.h\"\nbool emit_header(const ByteSink *sink) {\n    static const unsigned char bytes[] = {0x54, 0x44, 0x42, 0x31};\n    return sink->write(sink->context, bytes, sizeof bytes);\n}\n",
          "host.c": "#include \"sink.h\"\n#include <stdio.h>\nbool file_write(void *context, const unsigned char *bytes, size_t size) {\n    FILE *file = context;\n    return fwrite(bytes, 1, size, file) == size;\n}\n"
        },
        "extension": "Sketch separate POSIX and Win32 file-publication adapters. Document what each platform can establish about file contents and directory entries after successful synchronization."
      },
      "5": {
        "intro": "Choose text mode for logical text and binary mode for specified bytes. Treat line-ending normalization as an explicit input policy.",
        "explanation": "Text mode may translate newline characters to the host representation; its saved position need not be a physical byte count. Binary mode preserves specified octets. The helper accepts an already complete field in writable storage with at least n+1 bytes; it removes one ending LF or CRLF, retains a lone CR and writes a terminating zero at the new end. It does not detect a truncated line. The stored format’s line framing is explicit. Locale-specific display and platform text translation are separate concerns; do not infer a complete record from either.",
        "code": "#include <stdio.h>\n#include <string.h>\n\nsize_t strip_line_ending(char *text, size_t n) {\n    if (n && text[n-1] == '\\n') {\n        --n;\n        if (n && text[n-1] == '\\r') --n;\n    }\n    text[n] = 0;\n    return n;\n}\nint main(void) {\n    char lf[] = \"Ada\\n\", crlf[] = \"Ada\\r\\n\", lone[] = \"Ada\\r\";\n    size_t a = strip_line_ending(lf, strlen(lf));\n    size_t b = strip_line_ending(crlf, strlen(crlf));\n    size_t d = strip_line_ending(lone, strlen(lone));\n    printf(\"lf=%zu crlf=%zu equal=%d lone_cr=%zu\\n\", a, b, strcmp(lf, crlf) == 0, d);\n    return 0;\n}\n",
        "expected": "lf=3 crlf=3 equal=1 lone_cr=4",
        "walkthrough": "Both supported terminators produce the same three-character record. The lone CR remains part of a four-byte payload. The caller owns an array with space for text[n]; this helper does not establish that fgets supplied an entire untruncated record.",
        "pitfall": "Never strip all trailing whitespace from a field unless the grammar permits losing those characters. A buffer ending without LF may be the final complete record or only a prefix of a long line.",
        "question": "Which mode preserves a byte-defined database file on Windows as well as Unix?",
        "choices": [
          "Binary mode, such as rb and wb",
          "Text mode because a newline always occupies one byte"
        ],
        "answer": 0,
        "why": "Binary mode avoids text-stream translations; the format still needs explicit widths, encoding, and validation.",
        "tryit": "Save your current draft before restoring or editing, and paste it back when finished. Change lone from Ada\\r to Ada with no ending; Run code and expect lone_cr=3. Separately use an empty string for lone; expect lone_cr=0. Explain why only a final LF (optionally preceded by CR) changes the length.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        }
      },
      "6": {
        "intro": "A path is interpreted by a host, not by the C language alone. Define filename policy and let callers supply locations instead of baking in Linux conventions.",
        "explanation": "Absolute path syntax, separators, case sensitivity, Unicode path APIs, reserved names, symlinks, and path length limits vary by filesystem and host configuration. Even Windows and macOS have configurable case behavior. strcmp comparing two names does not establish that the filesystem treats them as different files. The example constructs a bounded relative path for a documented Unix-like adapter and checks snprintf truncation; another adapter can use its host rules. The audit project uses an even narrower common ASCII basename policy, including Windows device-name exclusions, to make its supported set testable. The bounded snprintf result is a would-have-written count. The path policy does not depend on locale-specific formatting or case folding; keep that policy explicit even if a host accepts other names.",
        "code": "#include <stdio.h>\n#include <string.h>\n\nstatic int format_path(char *out, size_t capacity, const char *directory, const char *name) {\n    int required = snprintf(NULL, 0, \"%s/%s\", directory, name);\n    if (required < 0 || (size_t)required >= capacity) return 0;\n    int n = snprintf(out, capacity, \"%s/%s\", directory, name);\n    return n == required;\n}\nint main(void) {\n    char path[32];\n    if (!format_path(path, sizeof path, \"data\", \"people.tdb\")) return 1;\n    char short_path[4];\n    int rejected = !format_path(short_path, sizeof short_path, \"data\", \"people.tdb\");\n    printf(\"path=%s truncated_rejected=%d names_differ=%d\\n\", path, rejected, strcmp(\"Data.tdb\", \"data.tdb\") != 0);\n    return 0;\n}\n",
        "expected": "path=data/people.tdb truncated_rejected=1 names_differ=1",
        "walkthrough": "format_path first calls snprintf with size zero to measure the required character count without writing; the count excludes the terminator. Reject if it is negative or at least the capacity. Only the fitting destination is formatted; check the second return against the first. The four-byte destination remains untouched. Comparing two names tests C strings only.",
        "pitfall": "FILENAME_MAX is not a universal promise that every possible path fits. Never treat a lexical basename whitelist as a sandbox against a hostile directory, symlinks, or concurrent filesystem changes.",
        "question": "Does strcmp(\"Data.tdb\", \"data.tdb\") != 0 prove two distinct files exist?",
        "choices": [
          "Yes, C string comparison defines filesystem identity",
          "No, filesystem case and identity rules are a separate contract"
        ],
        "answer": 1,
        "why": "Names can compare differently while referring to the same object on a case-insensitive filesystem.",
        "tryit": "Save your current draft before restoring or editing, and paste it back when finished. Change people.tdb to people-2.tdb in the first format_path call. Run code: path=data/people-2.tdb, truncated_rejected=1. The second call still preflights the original name against four bytes. Does this guarantee the host will accept the longer path? Explain.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        }
      },
      "7": {
        "intro": "Distinguish bytes, encoded characters, and locale-dependent classification. Make the external text encoding part of the format.",
        "explanation": "A char may be signed, and passing a negative value other than EOF to isalpha, isspace, or toupper has undefined behavior. Convert a byte through unsigned char before classification. The C locale is available on hosted implementations, while installed locale names differ by host; a named UTF-8 locale is not universally present. This example sets the C locale and counts ASCII letters in a known UTF-8 byte sequence. Applying byte-wise ctype does not decode a multibyte character, perform Unicode case folding, or count user-perceived characters. UTF-8 validation and a byte-length limit are separate policies in the audit codec. Read <a href=\"#/manual/printf.3/EXAMPLES\">printf(3), EXAMPLES</a>: the pi example uses %.5f to choose five digits after the radix; adapt the idea to a two-place display of a new reading. The date example also demonstrates that a format can depend on locale; its positional argument notation is not an ISO C17 guarantee. Follow <a href=\"#/manual/printf.3/SEE_ALSO\">SEE ALSO</a> to setlocale(3), then its SEE ALSO to localeconv(3). Section 3 means a library function, not Chapter 3. These two cross-references are included offline; external destinations or unavailable manual pages are labelled by the reader. Read <a href=\"#/manual/setlocale.3/DESCRIPTION\">setlocale(3), DESCRIPTION</a> for LC_NUMERIC and <a href=\"#/manual/localeconv.3/SYNOPSIS\">localeconv(3), SYNOPSIS</a> for locale.h and the struct lconv pointer. Read its <a href=\"#/manual/localeconv.3/RETURN_VALUE\">RETURN VALUE</a> before using decimal_point: the returned data may be overwritten, so do not modify it or retain it across later locale calls. The portable C locale uses a period; optional installed locale names and runtime behavior vary.",
        "code": "#include <ctype.h>\n#include <locale.h>\n#include <stdio.h>\n\nint main(void) {\n    if (!setlocale(LC_CTYPE, \"C\")) return 1;\n    const unsigned char text[] = {0x43, 0x68, 0x6c, 0x6f, 0xc3, 0xa9};\n    size_t letters = 0;\n    for (size_t i = 0; i < sizeof text; ++i)\n        if (isalpha((unsigned char)text[i])) ++letters;\n    printf(\"utf8_bytes=%zu ascii_letters=%zu\\n\", sizeof text, letters);\n    return 0;\n}\n",
        "expected": "utf8_bytes=6 ascii_letters=4",
        "walkthrough": "The literal byte array has six bytes, not a terminating zero. The supported ASCII-compatible hosts classify C,h,l,o as letters in the C locale. C3 A9 is the UTF-8 encoding of é, not two decoded characters. The unsigned-char conversion satisfies ctype's input range, not Unicode decoding.",
        "pitfall": "Strlen counts bytes before a zero terminator, not Unicode characters. Setting a process-global locale also affects other library calls and needs coordination in threaded programs. Compare <a href=\"#/manual/printf.3/ATTRIBUTES\">printf(3), ATTRIBUTES</a> (MT-Safe locale) with <a href=\"#/manual/setlocale.3/ATTRIBUTES\">setlocale(3), ATTRIBUTES</a> (MT-Unsafe const:locale env) and <a href=\"#/manual/localeconv.3/ATTRIBUTES\">localeconv(3), ATTRIBUTES</a> (MT-Unsafe race:localeconv locale). These are Linux documentation contracts, not ISO C guarantees. The extension is single-threaded and changes locale before formatting. Do not concurrently change the process-wide locale or use shared locale data without the required coordination; read the <a href=\"#/reference/manual-attributes\">offline attributes(7) course notes</a> and revisit this in Part 8.",
        "question": "What does casting to unsigned char before isalpha accomplish?",
        "choices": [
          "It makes any byte a valid classification argument",
          "It turns each UTF-8 byte into a complete Unicode character"
        ],
        "answer": 0,
        "why": "The cast satisfies the ctype argument requirement. It does not implement Unicode decoding.",
        "tryit": "Save your current draft before restoring or editing, and paste it back when finished. Replace the two bytes 0xc3, 0xa9 with 0x65; expect utf8_bytes=5 ascii_letters=5. Separately replace them with 0x20, 0x31 (space and digit); expect 6 bytes and 4 letters. Which definition of a letter is actually tested?",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        },
        "extension": "Manual transfer: adapt the example’s precision to a reading of 12.5. Predict the exact reading and the snprintf count (not including the terminating zero). Use Editor tools → Export to save the current draft before replacing main.c with the full source below. Run it, then change value from 12.5 to 0.25 and 1000.5, predicting the full text and count each time. The C locale uses a period; the result must fit the bounded buffer. Restore the original starter if desired or paste the saved draft back. In native Linux or Browser Linux run python3 tools/check_manual_locale.py --compiler gcc from the course root, and repeat with clang. This checker runs all three independent C-locale cases, checks the environment-selected C case and tries de_DE.UTF-8, which is optional. If unavailable, record that result; otherwise record the actual decimal point, display and byte count without assuming the same locale exists or behaves identically in the other runtime. The inline runner is a C17 Wasm environment, not the guest. The locale selection is local to this single program process; the checker does not modify course files or your environment. Keep database interchange formats independent of user display locale.",
        "extensionCode": "#include <locale.h>\n#include <stdio.h>\n\nint main(void) {\n    /* Select a numeric locale before doing any work or starting threads. */\n    const char *requested = \"C\";\n    if (setlocale(LC_NUMERIC, requested) == NULL) {\n        puts(\"requested locale unavailable\");\n        return 0;\n    }\n\n    const double value = 12.5;\n    char text[32];\n    int n = snprintf(text, sizeof text, \"reading=%.2f\", value);\n    if (n < 0 || (size_t)n >= sizeof text) return 1;\n\n    const struct lconv *format = localeconv();\n    printf(\"radix=%s\\n\", format->decimal_point);\n    printf(\"%s\\ncount=%d\\n\", text, n);\n    return 0;\n}\n"
      },
      "8": {
        "intro": "Parse a bounded decimal field with a stated grammar, range checks, and full consumption. Do not use a conversion’s numeric result as its success indicator.",
        "explanation": "This parser accepts a span of 1 to 32 decimal digit bytes (leading zeros allowed), not a NUL-terminated input contract. The caller supplies n readable bytes. It checks every digit, copies to a local 33-byte buffer, terminates it, clears errno, converts with strtoumax in base 10, checks range and exact end pointer, then assigns the uint32_t output. A failed check leaves the previous output unchanged. This decimal field accepts only ASCII digits and checks full consumption; it does not accept a locale-specific decimal separator. Keep this storage grammar distinct from a display format chosen in lesson 7. A rejected field keeps the last accepted value; report the invalid record and obtain corrected input before attempting the conversion again. A retry with unchanged bytes has no reason to produce a different grammatical or range result.",
        "code": "#include <errno.h>\n#include <inttypes.h>\n#include <stdbool.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nbool parse_id(const char *text, size_t n, uint32_t *out) {\n    if (!n || n > 32) return false;\n    for (size_t i = 0; i < n; ++i) if (text[i] < '0' || text[i] > '9') return false;\n    char buffer[33]; memcpy(buffer, text, n); buffer[n] = 0;\n    errno = 0; char *end;\n    uintmax_t value = strtoumax(buffer, &end, 10);\n    if (errno == ERANGE || end != buffer + n || value > UINT32_MAX) return false;\n    *out = (uint32_t)value; return true;\n}\nint main(void) {\n    uint32_t value = 7;\n    int maximum = parse_id(\"4294967295\", 10, &value);\n    printf(\"maximum=%d value=%\" PRIu32 \"\\n\", maximum, value);\n    value = 7;\n    int rejected = !parse_id(\"4294967296\", 10, &value);\n    printf(\"overflow_rejected=%d retained=%\" PRIu32 \"\\n\", rejected, value);\n    value = 7;\n    bool sign_ok = parse_id(\"-1\", 2, &value);\n    printf(\"sign_rejected=%d sign_retained=%\" PRIu32 \"\\n\", !sign_ok, value);\n    return 0;\n}\n",
        "expected": "maximum=1 value=4294967295\noverflow_rejected=1 retained=7\nsign_rejected=1 sign_retained=7",
        "walkthrough": "The maximum accepted value is 4294967295. Reset the sentinel before testing 4294967296 and again before testing -1. The second and third calls reject for different reasons while preserving their own sentinel. Conversion and printf are separate statements.",
        "pitfall": "Atoi cannot distinguish a valid zero from a conversion failure and does not provide a safe overflow policy. Checking errno without checking consumption and the destination range is also incomplete.",
        "question": "Why check value against UINT32_MAX after strtoumax succeeds?",
        "choices": [
          "The conversion type may have a wider range than the destination",
          "Successful conversion automatically validates every narrower type"
        ],
        "answer": 0,
        "why": "Conversion success establishes a uintmax_t value, not that it fits the database field.",
        "tryit": "Save your current draft before restoring or editing, and paste it back when finished. Replace 4294967296 with 0000000001 in the second call; leave the length 10. Run code: overflow_rejected=0 retained=1; sign_rejected=1 sign_retained=7. For an empty span use length 0. Explain the difference between accepted leading zeros and rejected non-digits.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        }
      },
      "9": {
        "intro": "Distinguish EOF from an I/O error, and treat a text-stream position as a saved cookie rather than an arithmetic byte offset.",
        "explanation": "tmpfile creates a binary update stream in this fixture; fgetpos/fsetpos also provide portable saved-position operations for text streams. Keep fgetc's result in int; EOF can mean exhaustion or read error. After the loop, the lesson checks both feof and ferror before close. A text-mode position may encode stream state rather than a physical byte count, and fpos_t need not be an integer. The write/flush/seek sequence prepares this update stream for reading. When adapting a manual example, identify the stream mode, each saved position and failure indicator before copying the code. A documented example does not remove the need to check I/O and close failures. A clean EOF after the complete expected record is normal; EOF before all declared fields arrive means truncated data. On a documented I/O failure, save the applicable errno before cleanup and decide whether the cause can change. The TinyDB load API returns FILE_IO for open/read/close failures and FILE_FORMAT for truncated or invalid bytes. Its aggregate status does not identify a particular POSIX errno, and its failed load leaves the existing table usable. Correct the source path or repair the input before retrying. If the cause cannot be corrected, report and propagate the failure while keeping the last valid table. A successful load is separate from any storage durability guarantee.",
        "code": "#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    FILE *file = tmpfile();\n    if (!file) return 1;\n    int ok = fputs(\"Ada\\nGrace\\n\", file) >= 0 && fflush(file) == 0 && fseek(file, 0, SEEK_SET) == 0;\n    char first[16], second[16], again[16]; fpos_t position;\n    if (ok) ok = fgets(first, sizeof first, file) != NULL && fgetpos(file, &position) == 0 && fgets(second, sizeof second, file) != NULL;\n    if (ok) ok = fsetpos(file, &position) == 0 && fgets(again, sizeof again, file) != NULL;\n    int ch; if (ok) while ((ch = fgetc(file)) != EOF) { }\n    if (ok) ok = feof(file) && !ferror(file);\n    if (fclose(file) != 0) ok = 0;\n    if (!ok) return 1;\n    printf(\"revisited=%d clean_eof=1\\n\", strcmp(second, again) == 0);\n    return 0;\n}\n",
        "expected": "revisited=1 clean_eof=1",
        "walkthrough": "The first fgets reads Ada. fgetpos saves the position immediately before Grace; a second fgets reads Grace, fsetpos restores the saved position and the third read retrieves the same line. The fgetc loop reaches EOF and explicitly checks both indicators. fclose is checked even after a failed operation.",
        "pitfall": "Feof predicts nothing about the next read: it is set only after a read reaches EOF. Also, ISO C fseek uses long; very large database files may need a wider, platform-specific seek adapter.",
        "question": "What is the portable way to reuse a text-stream position?",
        "choices": [
          "Save and restore it with fgetpos/fsetpos",
          "Subtract arbitrary text-mode offsets and treat the result as byte length"
        ],
        "answer": 0,
        "why": "The position representation can carry implementation-specific stream state and need not be an arithmetic byte offset.",
        "tryit": "Save your current draft before restoring or editing, and paste it back when finished. In Browser Linux select native/examples/portable-c-9/main.c. Change Ada\\nGrace\\n to Ada\\nLinus, with no final newline. Run edited source in Linux. Expect revisited=1 clean_eof=1. Explain why both reads can still retrieve the final complete record before the EOF test.",
        "input": "",
        "runtime": "native"
      }
    },
    "practicePlan": {
      "goal": "Build portable file and text interfaces in Browser Linux and interpret cross-platform test evidence.",
      "tasks": [
        "Choose Open Browser Linux below and run make check-portability CC=gcc (then CC=clang). Inspect tools/check_portability.py for the exact capability probe, actual lesson checks and independent byte fixtures.",
        "Define filename, text-encoding, complete-record framing and error contracts. Compare the supplied byte codec, line strip and numeric parser against independent input/output examples.",
        "Run the existing zero- and partial-capacity sinks, then change the partial capacity to four. Explain why a false status does not imply rollback.",
        "Read the automated portable and portable-exchange jobs on GitHub Actions. Compare each producer's report and exact artifacts; distinguish local tests from other hosts.",
        "Follow printf(3), EXAMPLES and SEE ALSO to setlocale(3) and localeconv(3). Adapt the formatting example in lesson 7; predict the C-locale output and count, and run python3 tools/check_manual_locale.py --compiler gcc and repeat with clang. Record actual locale availability and contrast the formatted display with the byte/decimal storage grammar.",
        "Recovery transfer: read native/chapters/portable-c/recovery-contract.c. Predict the three TinyDB load statuses and retained or replaced row for a missing file, a TDB3 row with its final name byte missing, and the corrected complete row. Run make check-portability CC=gcc (then CC=clang) in Browser Linux. The independent caller uses the actual checkpoint 3 table and persistence references in a scratch directory. Expect PASS TinyDB recovery transfer."
      ],
      "checks": [
        "Reject numeric fields and incomplete output as specified and check preserved values separately. Explain a prefix write and the difference between string equality and filesystem identity.",
        "Report actual compile/link and runtime results rather than assuming the service exists on a particular operating system.",
        "At ~/work/c-foundry execute make check-portability CC=gcc and CC=clang; note which other producer/consumer fixtures CI verified.",
        "Explain why MT-Safe locale does not permit concurrent locale changes, and why locale-dependent display is not a portable file format; distinguish observed named-locale behavior from the guaranteed C-locale case.",
        "Missing gives FILE_IO and truncated gives FILE_FORMAT; both keep ID 7, Keep, score 88. Corrected input gives FILE_OK and replaces it with ID 42, Lin, score 87 even with a stale errno. Explain why EOF after that complete record is expected, why an unchanged truncated record should be rejected, and what must change before a retry. FILE_IO alone cannot establish EBADF or any other specific POSIX error."
      ],
      "example": "portable-c-9",
      "command": "make check-portability"
    }
  },
  "hardening-tinydb": {
    "intro": "Turn portability and correctness claims into verifiable contracts. Use a bounded eight-row TDB1 slice of TinyDB with the same codec in each fixture. Check arithmetic before allocation, validate before publishing a replacement table, compare complete logical rows and independently specified octets, and distinguish strict builds and instrumentation from proofs.",
    "outcomes": [
      "Record language, integer, encoding, filename, file-mode, and resource assumptions.",
      "Keep portable encode/decode logic independent of filesystem operations.",
      "Verify exact bytes and rejection preservation using independent fixtures.",
      "Interpret automated GCC, Clang, and MSVC builds and file-exchange results across Linux, macOS, and Windows.",
      "Distinguish file compatibility from atomic replacement, crash durability, locking, and concurrent-writer support."
    ],
    "topics": {
      "1": {
        "intro": "An assumption audit checks where input sizes, arithmetic ranges, alignment, and lifetimes cross API boundaries.",
        "explanation": "For a nonzero element width, count <= SIZE_MAX / width ensures the product fits size_t. The helper below uses sizeof(int), which is never zero. This example rejects count zero by policy; it checks the largest representable product without allocating or accessing an array. The bytes parameter must point to a live, writable size_t output object. The helper writes that object through *bytes on success, and leaves it unchanged on rejection. Successful size arithmetic does not promise allocation success. A real owner must check allocation and release on every completed ownership path.",
        "code": "#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n\nbool int_array_bytes(size_t count, size_t *bytes) {\n    if (!count || count > SIZE_MAX / sizeof(int)) return false;\n    *bytes = count * sizeof(int);\n    return true;\n}\nint main(void) {\n    _Static_assert(sizeof(int) > 1, \"fixture requires multi-byte int\");\n    size_t count = SIZE_MAX, bytes = 77;\n    bool accepted = int_array_bytes(count, &bytes);\n    printf(\"oversize_rejected=%d output_preserved=%d\\n\", !accepted, bytes == 77);\n    bytes = 77;\n    bool zero = int_array_bytes(0, &bytes);\n    printf(\"zero_rejected=%d output_preserved=%d\\n\", !zero, bytes == 77);\n    size_t last = SIZE_MAX / sizeof(int);\n    bool fits = int_array_bytes(last, &bytes);\n    printf(\"last_fits=%d exact_product=%d\\n\", fits, bytes == last * sizeof(int));\n    return 0;\n}\n",
        "expected": "oversize_rejected=1 output_preserved=1\nzero_rejected=1 output_preserved=1\nlast_fits=1 exact_product=1",
        "walkthrough": "The SIZE_MAX count fails the division bound, leaving bytes at 77. Reset the sentinel and reject zero by policy. The last mathematically fitting count multiplies safely. None of these calls allocates memory.",
        "pitfall": "A NULL check after an already overflowing multiplication does not repair the requested size.",
        "question": "When must multiplication overflow be checked?",
        "choices": [
          "Before multiplying",
          "Only after malloc fails"
        ],
        "answer": 0,
        "why": "An overflowed size may request a small allocation and later cause an out-of-bounds write.",
        "tryit": "Change the first count from SIZE_MAX to 8. Run code: oversize_rejected=0 output_preserved=0; the output object now holds 8 * sizeof(int), not 77. Then use SIZE_MAX / sizeof(int) + 1: oversize_rejected=1 output_preserved=1, so the sentinel stays 77. In both cases the later lines stay zero_rejected=1 output_preserved=1 and last_fits=1 exact_product=1. No array is allocated or accessed.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        }
      },
      "2": {
        "intro": "Version checks are part of the decoder’s public contract. Unknown formats must not partially replace existing data.",
        "explanation": "The authored header is an independently specified complete empty-table candidate. Byte 4 holds the version; only version 1 is accepted by this codec. Byte 5 is the row width, byte 6 the count, byte 7 reserved zero. port_decode validates header and complete length before building a temporary table; assigns the caller only after all rows pass validation. Unknown version 99 rejects without modifying the live row's id, name, score or count. The existing native/cli/tinydb.c reader also checks version 1 but accepts up to 128 rows and validates the visible name through its first NUL; this eight-row audit codec also requires zero bytes from that terminator through the field end. For an Ada row, an ordinary X at file offset 16 (after the NUL) is accepted by the CLI as visible Ada and rejected by the audit reader. The version byte alone does not imply identical accepted inputs.",
        "code": "#include \"portable.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    unsigned char header[8] = {0x54, 0x44, 0x42, 0x31, 99, 40, 0, 0};\n    PortTable live; memset(&live, 0, sizeof live);\n    live.count = 1;\n    live.rows[0].id = 9;\n    strcpy(live.rows[0].name, \"Keep\");\n    live.rows[0].score = 17;\n    bool accepted = port_decode(header, sizeof header, &live);\n    bool retained = live.count == 1 && live.rows[0].id == 9 &&\n                    strcmp(live.rows[0].name, \"Keep\") == 0 && live.rows[0].score == 17;\n    printf(\"accepted=%d preserved=%d count=%zu\\n\", accepted, retained, live.count);\n    return 0;\n}\n",
        "expected": "accepted=0 preserved=1 count=1",
        "walkthrough": "The eight bytes are otherwise a valid version-1 empty table. With version 99 the codec rejects. The caller checks every logical field of its original row. Version 1 instead accepts an empty table and publishes count zero; no old row is part of the live logical result.",
        "pitfall": "Do not infer support for a new version from the existence of an old reader. A migration should read a verified source, produce a separately validated result and preserve the original file; this fixture does not implement migration. A migration needs an explicitly defined common subset and validation of both source and destination; no migration is implemented here.",
        "question": "What is the live-state result after unknown-version rejection?",
        "choices": [
          "A partially decoded replacement",
          "The previous state remains"
        ],
        "answer": 1,
        "why": "The loader commits its temporary state only after full validation.",
        "tryit": "Select native/examples/hardening-tinydb-2/main.c in Browser Linux. Change header version 99 to 1 and run edited source: accepted=1 preserved=0 count=0. Change it to 2: accepted=0 preserved=1 count=1. Inspect the header checks in codec.c; the version policy, not a guessed struct layout, determines the result. Then run python3 tools/check_reader_compatibility.py --compiler gcc in Browser Linux. It constructs separate ordinary TDB1 fixtures and runs both actual readers, checks visible rows and preservation on audit rejection. No migration or stricter CLI behavior is implemented.",
        "input": "",
        "runtime": "native",
        "files": {
          "main.c": "#include \"portable.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    unsigned char header[8] = {0x54, 0x44, 0x42, 0x31, 99, 40, 0, 0};\n    PortTable live; memset(&live, 0, sizeof live);\n    live.count = 1;\n    live.rows[0].id = 9;\n    strcpy(live.rows[0].name, \"Keep\");\n    live.rows[0].score = 17;\n    bool accepted = port_decode(header, sizeof header, &live);\n    bool retained = live.count == 1 && live.rows[0].id == 9 &&\n                    strcmp(live.rows[0].name, \"Keep\") == 0 && live.rows[0].score == 17;\n    printf(\"accepted=%d preserved=%d count=%zu\\n\", accepted, retained, live.count);\n    return 0;\n}\n",
          "portable.h": "#ifndef CF_PORTABLE_H\n#define CF_PORTABLE_H\n#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#if !defined(UINT32_MAX) || CHAR_BIT != 8\n#error \"TDB1 requires uint32_t and eight-bit bytes\"\n#endif\n\n_Static_assert('A' == 0x41 && 'a' == 0x61 && '0' == 0x30, \"This target requires ASCII-compatible execution characters\");\n\nenum { PORT_CAPACITY = 8, PORT_BYTES = 8 + PORT_CAPACITY * 40 };\ntypedef struct { uint32_t id; char name[32]; uint32_t score; } PortRow;\ntypedef struct { PortRow rows[PORT_CAPACITY]; size_t count; } PortTable;\n/* Decode commits only on success. Encode preserves output and length on failure.\n * Pointers designate live, suitably sized, nonoverlapping objects. */\nbool port_decode(const unsigned char *bytes, size_t size, PortTable *out);\nbool port_encode(const PortTable *table, unsigned char *bytes, size_t capacity, size_t *size);\n/* Host boundary: restricted ASCII basename, binary streams, exclusive new file.\n * No overwrite, replacement, locking, fsync, or crash-durability promise. */\nbool port_name(const char *name);\nbool port_read(const char *name, unsigned char *bytes, size_t capacity, size_t *size);\nbool port_write_new(const char *name, const unsigned char *bytes, size_t size);\n#endif\n",
          "codec.c": "/* Portable core: no filesystem, process, locale, or native-layout dependency. */\n#include \"portable.h\"\n#include <string.h>\n\nstatic uint32_t get32(const unsigned char *bytes) {\n    uint32_t value = 0;\n    for (unsigned i = 0; i < 4; ++i) value |= (uint32_t)bytes[i] << (8 * i);\n    return value;\n}\nstatic void put32(unsigned char *bytes, uint32_t value) {\n    for (unsigned i = 0; i < 4; ++i) bytes[i] = (unsigned char)(value >> (8 * i));\n}\nstatic bool name_ok(const char name[32]) {\n    const unsigned char *p = (const unsigned char *)name;\n    const char *end = memchr(name, 0, 32);\n    if (!end || end == name) return false;\n    size_t n = (size_t)(end - name);\n    for (size_t i = n; i < 32; ++i) if (p[i] != 0) return false;\n    for (size_t i = 0; i < n;) {\n        unsigned char ch = p[i];\n        if (ch < 32 || ch == 127) return false;\n        if (ch < 128) { ++i; continue; }\n        size_t width = ch >= 0xc2 && ch <= 0xdf ? 2 : ch >= 0xe0 && ch <= 0xef ? 3 : ch >= 0xf0 && ch <= 0xf4 ? 4 : 0;\n        if (!width || width > n - i) return false;\n        for (size_t j = 1; j < width; ++j) if ((p[i+j] & 0xc0) != 0x80) return false;\n        if ((ch == 0xe0 && p[i+1] < 0xa0) || (ch == 0xed && p[i+1] >= 0xa0) ||\n            (ch == 0xf0 && p[i+1] < 0x90) || (ch == 0xf4 && p[i+1] >= 0x90)) return false;\n        i += width;\n    }\n    return true;\n}\nstatic bool table_ok(const PortTable *table) {\n    if (table->count > PORT_CAPACITY) return false;\n    for (size_t i = 0; i < table->count; ++i) {\n        if (!table->rows[i].id || !name_ok(table->rows[i].name)) return false;\n        for (size_t j = 0; j < i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n    }\n    return true;\n}\nbool port_encode(const PortTable *table, unsigned char *bytes, size_t capacity, size_t *size) {\n    if (!table_ok(table)) return false;\n    size_t n = 8 + table->count * 40;\n    if (capacity < n) return false;\n    unsigned char next[PORT_BYTES] = {0x54, 0x44, 0x42, 0x31, 1, 40, 0, 0};\n    next[6] = (unsigned char)table->count;\n    for (size_t i = 0; i < table->count; ++i) {\n        unsigned char *row = next + 8 + i * 40;\n        put32(row, table->rows[i].id);\n        memcpy(row + 4, table->rows[i].name, 32);\n        put32(row + 36, table->rows[i].score);\n    }\n    memcpy(bytes, next, n); *size = n;\n    return true;\n}\nbool port_decode(const unsigned char *bytes, size_t size, PortTable *out) {\n    static const unsigned char magic[] = {0x54, 0x44, 0x42, 0x31};\n    if (size < 8 || memcmp(bytes, magic, 4) != 0 || bytes[4] != 1 || bytes[5] != 40 ||\n        bytes[6] > PORT_CAPACITY || bytes[7] != 0 || size != 8 + (size_t)bytes[6] * 40) return false;\n    PortTable next; memset(&next, 0, sizeof next); next.count = bytes[6];\n    for (size_t i = 0; i < next.count; ++i) {\n        const unsigned char *row = bytes + 8 + i * 40;\n        next.rows[i].id = get32(row);\n        memcpy(next.rows[i].name, row + 4, 32);\n        next.rows[i].score = get32(row + 36);\n    }\n    if (!table_ok(&next)) return false;\n    *out = next; return true;\n}\n"
        },
        "exampleTable": {
          "caption": "Independently verified version-1 reader compatibility (all other fields valid unless noted)",
          "headings": [
            "File case",
            "Existing CLI reader (128 rows)",
            "Bounded audit reader (8 rows)"
          ],
          "rows": [
            [
              "Canonical 0–8 rows",
              "Accept",
              "Accept"
            ],
            [
              "Canonical 9–128 rows",
              "Accept",
              "Reject; preserve"
            ],
            [
              "Nonzero byte after name NUL",
              "Accept visible name",
              "Reject; preserve"
            ],
            [
              "Malformed UTF-8",
              "Reject",
              "Reject; preserve"
            ],
            [
              "Unsupported version",
              "Reject",
              "Reject; preserve"
            ]
          ]
        }
      },
      "3": {
        "intro": "Compilers provide complementary diagnostics. Keep the same language baseline and fixtures when comparing their builds.",
        "explanation": "Strict GCC and Clang builds use the same C17 flags and independently specified one-row fixture. main.c constructs a 48-byte expected sequence: eight header bytes followed by the 40-byte row; unspecified initializer positions are zero. It checks every encoded byte and all logical decoded fields. An encode/decode round trip alone can hide a shared format error. Compiler agreement and strict diagnostics are useful evidence, not a proof.",
        "code": "#include \"portable.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    PortTable source, copy;\n    memset(&source, 0, sizeof source); memset(&copy, 0, sizeof copy);\n    source.count = 1;\n    source.rows[0].id = 7;\n    strcpy(source.rows[0].name, \"Ada\");\n    source.rows[0].score = 90;\n    const unsigned char expected[48] = {\n        [0]=0x54,[1]=0x44,[2]=0x42,[3]=0x31,[4]=1,[5]=40,[6]=1,\n        [8]=7,[12]=0x41,[13]=0x64,[14]=0x61,[44]=90\n    };\n    unsigned char bytes[PORT_BYTES]; size_t size = 0;\n    if (!port_encode(&source, bytes, sizeof bytes, &size)) return 1;\n    bool exact = size == sizeof expected && memcmp(bytes, expected, sizeof expected) == 0;\n    if (!port_decode(bytes, size, &copy)) return 1;\n    bool same = copy.count == source.count && copy.rows[0].id == source.rows[0].id &&\n        strcmp(copy.rows[0].name, source.rows[0].name) == 0 &&\n        copy.rows[0].score == source.rows[0].score;\n    printf(\"bytes=%zu exact_fixture=%d logical_roundtrip=%d\\n\", size, exact, same);\n    return 0;\n}\n",
        "expected": "bytes=48 exact_fixture=1 logical_roundtrip=1",
        "walkthrough": "The score occupies the four little-endian octets at offsets 44–47. expected is a literal, not generated by the codec. If the source score changes without updating the fixture, the full logical round trip still matches but the independent byte comparison fails. This is an intentional safe test of the oracle.",
        "pitfall": "Suppressing a warning globally just to make a second compiler pass may hide a real contract problem.",
        "question": "Does agreement between two compilers prove valid C?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "Undiagnosed undefined behavior remains possible.",
        "tryit": "In main.c change only source.rows[0].score from 90 to 95; Run code: bytes=48 exact_fixture=0 logical_roundtrip=1. Then update only [44]=90 to [44]=95 in the independent expected array: both comparisons are 1. In Browser Linux run make example EXAMPLE=hardening-tinydb-3 CC=gcc and repeat CC=clang with the original fixture. Compare actual diagnostics and output.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        },
        "files": {
          "main.c": "#include \"portable.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    PortTable source, copy;\n    memset(&source, 0, sizeof source); memset(&copy, 0, sizeof copy);\n    source.count = 1;\n    source.rows[0].id = 7;\n    strcpy(source.rows[0].name, \"Ada\");\n    source.rows[0].score = 90;\n    const unsigned char expected[48] = {\n        [0]=0x54,[1]=0x44,[2]=0x42,[3]=0x31,[4]=1,[5]=40,[6]=1,\n        [8]=7,[12]=0x41,[13]=0x64,[14]=0x61,[44]=90\n    };\n    unsigned char bytes[PORT_BYTES]; size_t size = 0;\n    if (!port_encode(&source, bytes, sizeof bytes, &size)) return 1;\n    bool exact = size == sizeof expected && memcmp(bytes, expected, sizeof expected) == 0;\n    if (!port_decode(bytes, size, &copy)) return 1;\n    bool same = copy.count == source.count && copy.rows[0].id == source.rows[0].id &&\n        strcmp(copy.rows[0].name, source.rows[0].name) == 0 &&\n        copy.rows[0].score == source.rows[0].score;\n    printf(\"bytes=%zu exact_fixture=%d logical_roundtrip=%d\\n\", size, exact, same);\n    return 0;\n}\n",
          "portable.h": "#ifndef CF_PORTABLE_H\n#define CF_PORTABLE_H\n#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#if !defined(UINT32_MAX) || CHAR_BIT != 8\n#error \"TDB1 requires uint32_t and eight-bit bytes\"\n#endif\n\n_Static_assert('A' == 0x41 && 'a' == 0x61 && '0' == 0x30, \"This target requires ASCII-compatible execution characters\");\n\nenum { PORT_CAPACITY = 8, PORT_BYTES = 8 + PORT_CAPACITY * 40 };\ntypedef struct { uint32_t id; char name[32]; uint32_t score; } PortRow;\ntypedef struct { PortRow rows[PORT_CAPACITY]; size_t count; } PortTable;\n/* Decode commits only on success. Encode preserves output and length on failure.\n * Pointers designate live, suitably sized, nonoverlapping objects. */\nbool port_decode(const unsigned char *bytes, size_t size, PortTable *out);\nbool port_encode(const PortTable *table, unsigned char *bytes, size_t capacity, size_t *size);\n/* Host boundary: restricted ASCII basename, binary streams, exclusive new file.\n * No overwrite, replacement, locking, fsync, or crash-durability promise. */\nbool port_name(const char *name);\nbool port_read(const char *name, unsigned char *bytes, size_t capacity, size_t *size);\nbool port_write_new(const char *name, const unsigned char *bytes, size_t size);\n#endif\n",
          "codec.c": "/* Portable core: no filesystem, process, locale, or native-layout dependency. */\n#include \"portable.h\"\n#include <string.h>\n\nstatic uint32_t get32(const unsigned char *bytes) {\n    uint32_t value = 0;\n    for (unsigned i = 0; i < 4; ++i) value |= (uint32_t)bytes[i] << (8 * i);\n    return value;\n}\nstatic void put32(unsigned char *bytes, uint32_t value) {\n    for (unsigned i = 0; i < 4; ++i) bytes[i] = (unsigned char)(value >> (8 * i));\n}\nstatic bool name_ok(const char name[32]) {\n    const unsigned char *p = (const unsigned char *)name;\n    const char *end = memchr(name, 0, 32);\n    if (!end || end == name) return false;\n    size_t n = (size_t)(end - name);\n    for (size_t i = n; i < 32; ++i) if (p[i] != 0) return false;\n    for (size_t i = 0; i < n;) {\n        unsigned char ch = p[i];\n        if (ch < 32 || ch == 127) return false;\n        if (ch < 128) { ++i; continue; }\n        size_t width = ch >= 0xc2 && ch <= 0xdf ? 2 : ch >= 0xe0 && ch <= 0xef ? 3 : ch >= 0xf0 && ch <= 0xf4 ? 4 : 0;\n        if (!width || width > n - i) return false;\n        for (size_t j = 1; j < width; ++j) if ((p[i+j] & 0xc0) != 0x80) return false;\n        if ((ch == 0xe0 && p[i+1] < 0xa0) || (ch == 0xed && p[i+1] >= 0xa0) ||\n            (ch == 0xf0 && p[i+1] < 0x90) || (ch == 0xf4 && p[i+1] >= 0x90)) return false;\n        i += width;\n    }\n    return true;\n}\nstatic bool table_ok(const PortTable *table) {\n    if (table->count > PORT_CAPACITY) return false;\n    for (size_t i = 0; i < table->count; ++i) {\n        if (!table->rows[i].id || !name_ok(table->rows[i].name)) return false;\n        for (size_t j = 0; j < i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n    }\n    return true;\n}\nbool port_encode(const PortTable *table, unsigned char *bytes, size_t capacity, size_t *size) {\n    if (!table_ok(table)) return false;\n    size_t n = 8 + table->count * 40;\n    if (capacity < n) return false;\n    unsigned char next[PORT_BYTES] = {0x54, 0x44, 0x42, 0x31, 1, 40, 0, 0};\n    next[6] = (unsigned char)table->count;\n    for (size_t i = 0; i < table->count; ++i) {\n        unsigned char *row = next + 8 + i * 40;\n        put32(row, table->rows[i].id);\n        memcpy(row + 4, table->rows[i].name, 32);\n        put32(row + 36, table->rows[i].score);\n    }\n    memcpy(bytes, next, n); *size = n;\n    return true;\n}\nbool port_decode(const unsigned char *bytes, size_t size, PortTable *out) {\n    static const unsigned char magic[] = {0x54, 0x44, 0x42, 0x31};\n    if (size < 8 || memcmp(bytes, magic, 4) != 0 || bytes[4] != 1 || bytes[5] != 40 ||\n        bytes[6] > PORT_CAPACITY || bytes[7] != 0 || size != 8 + (size_t)bytes[6] * 40) return false;\n    PortTable next; memset(&next, 0, sizeof next); next.count = bytes[6];\n    for (size_t i = 0; i < next.count; ++i) {\n        const unsigned char *row = bytes + 8 + i * 40;\n        next.rows[i].id = get32(row);\n        memcpy(next.rows[i].name, row + 4, 32);\n        next.rows[i].score = get32(row + 36);\n    }\n    if (!table_ok(&next)) return false;\n    *out = next; return true;\n}\n"
        }
      },
      "4": {
        "intro": "Sanitizers observe executed behavior and catch selected invalid operations. Combine them with strict builds, input validation, and independent expectations.",
        "explanation": "The actual portable table decoder rejects inputs shorter than its eight-byte header, before reading header fields or assigning caller output. The caller checks count, ID, name and score independently. Instrumentation can detect selected invalid executed operations; it does not replace checking the length or the preserved logical state.",
        "code": "#include \"portable.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    unsigned char bytes[3] = {0};\n    PortTable live; memset(&live, 0, sizeof live);\n    live.count = 1;\n    live.rows[0].id = 9;\n    strcpy(live.rows[0].name, \"Keep\");\n    live.rows[0].score = 17;\n    bool rejected = !port_decode(bytes, sizeof bytes, &live);\n    bool preserved = live.count == 1 && live.rows[0].id == 9 &&\n        strcmp(live.rows[0].name, \"Keep\") == 0 && live.rows[0].score == 17;\n    printf(\"short_rejected=%d output_preserved=%d\\n\", rejected, preserved);\n    return 0;\n}\n",
        "expected": "short_rejected=1 output_preserved=1",
        "walkthrough": "The three-byte array cannot hold a full header. port_decode checks size < 8 first; the rest of the expression is not evaluated. Output remains the initialized one-row table.",
        "pitfall": "A clean sanitizer run does not explore unexecuted paths or establish crash durability.",
        "question": "What does a clean sanitizer run establish?",
        "choices": [
          "All possible inputs are correct",
          "No selected violation was detected on exercised paths"
        ],
        "answer": 1,
        "why": "The scope is the actual instrumentation and executions.",
        "tryit": "Change bytes[3] to bytes[7], leaving all bytes zero. Run code; both printed flags stay 1. In Browser Linux run make example EXAMPLE=hardening-tinydb-4 CC=gcc; the independent host suite can also run with make check-portability SANITIZE=1 when a sanitizer runtime is available. Neither path deliberately executes an invalid access.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        },
        "files": {
          "main.c": "#include \"portable.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    unsigned char bytes[3] = {0};\n    PortTable live; memset(&live, 0, sizeof live);\n    live.count = 1;\n    live.rows[0].id = 9;\n    strcpy(live.rows[0].name, \"Keep\");\n    live.rows[0].score = 17;\n    bool rejected = !port_decode(bytes, sizeof bytes, &live);\n    bool preserved = live.count == 1 && live.rows[0].id == 9 &&\n        strcmp(live.rows[0].name, \"Keep\") == 0 && live.rows[0].score == 17;\n    printf(\"short_rejected=%d output_preserved=%d\\n\", rejected, preserved);\n    return 0;\n}\n",
          "portable.h": "#ifndef CF_PORTABLE_H\n#define CF_PORTABLE_H\n#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#if !defined(UINT32_MAX) || CHAR_BIT != 8\n#error \"TDB1 requires uint32_t and eight-bit bytes\"\n#endif\n\n_Static_assert('A' == 0x41 && 'a' == 0x61 && '0' == 0x30, \"This target requires ASCII-compatible execution characters\");\n\nenum { PORT_CAPACITY = 8, PORT_BYTES = 8 + PORT_CAPACITY * 40 };\ntypedef struct { uint32_t id; char name[32]; uint32_t score; } PortRow;\ntypedef struct { PortRow rows[PORT_CAPACITY]; size_t count; } PortTable;\n/* Decode commits only on success. Encode preserves output and length on failure.\n * Pointers designate live, suitably sized, nonoverlapping objects. */\nbool port_decode(const unsigned char *bytes, size_t size, PortTable *out);\nbool port_encode(const PortTable *table, unsigned char *bytes, size_t capacity, size_t *size);\n/* Host boundary: restricted ASCII basename, binary streams, exclusive new file.\n * No overwrite, replacement, locking, fsync, or crash-durability promise. */\nbool port_name(const char *name);\nbool port_read(const char *name, unsigned char *bytes, size_t capacity, size_t *size);\nbool port_write_new(const char *name, const unsigned char *bytes, size_t size);\n#endif\n",
          "codec.c": "/* Portable core: no filesystem, process, locale, or native-layout dependency. */\n#include \"portable.h\"\n#include <string.h>\n\nstatic uint32_t get32(const unsigned char *bytes) {\n    uint32_t value = 0;\n    for (unsigned i = 0; i < 4; ++i) value |= (uint32_t)bytes[i] << (8 * i);\n    return value;\n}\nstatic void put32(unsigned char *bytes, uint32_t value) {\n    for (unsigned i = 0; i < 4; ++i) bytes[i] = (unsigned char)(value >> (8 * i));\n}\nstatic bool name_ok(const char name[32]) {\n    const unsigned char *p = (const unsigned char *)name;\n    const char *end = memchr(name, 0, 32);\n    if (!end || end == name) return false;\n    size_t n = (size_t)(end - name);\n    for (size_t i = n; i < 32; ++i) if (p[i] != 0) return false;\n    for (size_t i = 0; i < n;) {\n        unsigned char ch = p[i];\n        if (ch < 32 || ch == 127) return false;\n        if (ch < 128) { ++i; continue; }\n        size_t width = ch >= 0xc2 && ch <= 0xdf ? 2 : ch >= 0xe0 && ch <= 0xef ? 3 : ch >= 0xf0 && ch <= 0xf4 ? 4 : 0;\n        if (!width || width > n - i) return false;\n        for (size_t j = 1; j < width; ++j) if ((p[i+j] & 0xc0) != 0x80) return false;\n        if ((ch == 0xe0 && p[i+1] < 0xa0) || (ch == 0xed && p[i+1] >= 0xa0) ||\n            (ch == 0xf0 && p[i+1] < 0x90) || (ch == 0xf4 && p[i+1] >= 0x90)) return false;\n        i += width;\n    }\n    return true;\n}\nstatic bool table_ok(const PortTable *table) {\n    if (table->count > PORT_CAPACITY) return false;\n    for (size_t i = 0; i < table->count; ++i) {\n        if (!table->rows[i].id || !name_ok(table->rows[i].name)) return false;\n        for (size_t j = 0; j < i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n    }\n    return true;\n}\nbool port_encode(const PortTable *table, unsigned char *bytes, size_t capacity, size_t *size) {\n    if (!table_ok(table)) return false;\n    size_t n = 8 + table->count * 40;\n    if (capacity < n) return false;\n    unsigned char next[PORT_BYTES] = {0x54, 0x44, 0x42, 0x31, 1, 40, 0, 0};\n    next[6] = (unsigned char)table->count;\n    for (size_t i = 0; i < table->count; ++i) {\n        unsigned char *row = next + 8 + i * 40;\n        put32(row, table->rows[i].id);\n        memcpy(row + 4, table->rows[i].name, 32);\n        put32(row + 36, table->rows[i].score);\n    }\n    memcpy(bytes, next, n); *size = n;\n    return true;\n}\nbool port_decode(const unsigned char *bytes, size_t size, PortTable *out) {\n    static const unsigned char magic[] = {0x54, 0x44, 0x42, 0x31};\n    if (size < 8 || memcmp(bytes, magic, 4) != 0 || bytes[4] != 1 || bytes[5] != 40 ||\n        bytes[6] > PORT_CAPACITY || bytes[7] != 0 || size != 8 + (size_t)bytes[6] * 40) return false;\n    PortTable next; memset(&next, 0, sizeof next); next.count = bytes[6];\n    for (size_t i = 0; i < next.count; ++i) {\n        const unsigned char *row = bytes + 8 + i * 40;\n        next.rows[i].id = get32(row);\n        memcpy(next.rows[i].name, row + 4, 32);\n        next.rows[i].score = get32(row + 36);\n    }\n    if (!table_ok(&next)) return false;\n    *out = next; return true;\n}\n"
        }
      },
      "5": {
        "intro": "Finish with a concrete audit: publish the supported assumptions, compile a portable codec and file adapter separately, and verify database files produced by other hosts.",
        "explanation": "The native/portability target implements a bounded TDB1 codec with no FILE, path, locale, or operating-system calls in its core. Its separate ISO C adapter uses binary streams and exclusive creation of a new, restricted ASCII basename. The format requires uint32_t, eight-bit bytes, and UTF-8 row names; the target also explicitly requires an ASCII-compatible execution character set. The suite validates a known fixture, every truncated prefix, malformed headers, duplicate IDs, invalid names, and unchanged outputs on codec rejection. Each OS reads the same binary fixture and exports artifacts that all other matrix hosts must validate and copy byte-for-byte. The worked example reads back the actual newly created file and compares all logical fields. The existing CLI's rename behavior remains a separate Windows/POSIX host contract; this slice does not implement replacement.",
        "code": "#include \"portable.h\"\n#include <stdio.h>\n#include <inttypes.h>\n#include <string.h>\n\nint main(void) {\n    PortTable table; memset(&table, 0, sizeof table);\n    table.count = 2; table.rows[0].id = 1; table.rows[0].score = 90;\n    table.rows[1].id = 2; table.rows[1].score = 80;\n    strcpy(table.rows[0].name, \"Ada\"); strcpy(table.rows[1].name, \"Grace\");\n    unsigned char bytes[PORT_BYTES]; size_t size = 0;\n    if (!port_encode(&table, bytes, sizeof bytes, &size) || !port_write_new(\"audit-output.tdb\", bytes, size)) return 1;\n    unsigned char readback[PORT_BYTES]; size_t read_size = 0; PortTable restored; memset(&restored, 0, sizeof restored);\n    if (!port_read(\"audit-output.tdb\", readback, sizeof readback, &read_size) ||\n        read_size != size || memcmp(readback, bytes, size) != 0 ||\n        !port_decode(readback, read_size, &restored)) return 1;\n    bool same = restored.count == table.count;\n    for (size_t i = 0; same && i < table.count; ++i)\n        same = restored.rows[i].id == table.rows[i].id &&\n            strcmp(restored.rows[i].name, table.rows[i].name) == 0 &&\n            restored.rows[i].score == table.rows[i].score;\n    printf(\"rows=%zu bytes=%zu score=%\" PRIu32 \" readback=%d\\n\", table.count, size, table.rows[0].score, same);\n    return 0;\n}\n",
        "expected": "rows=2 bytes=88 score=90 readback=1",
        "walkthrough": "The example creates a new named file audit-output.tdb, reopens it, compares every read byte to the encoded output and decodes it to compare every logical row. The independent original-fixture checker verifies the actual retained file against separately specified bytes. A changed score keeps the size but changes content; only the original sample is expected to pass that checker.",
        "pitfall": "This is an audited portability slice, not a claim that all course components or the complete database run unchanged on every host. The C17 exclusive-create adapter refuses existing destinations; it never implements replacement by deleting the old file first.",
        "question": "Which test provides the strongest evidence that the supported hosts exchange the documented file format correctly?",
        "choices": [
          "Only a same-process encode/decode round trip",
          "Every tested host validates and copies files from all producers against an independent byte fixture"
        ],
        "answer": 1,
        "why": "Independent fixtures catch shared codec mistakes, and cross-host artifact exchange exercises differences that a same-host round trip cannot reveal.",
        "tryit": "Run code, then change table.rows[0].score from 90 to 95. Run again: rows=2 bytes=88 score=95 readback=1. Use Browser Linux with the original source: make example EXAMPLE=hardening-tinydb-5 KEEP_FILES=1 ; then python3 tools/check_release_fixture.py .build/files/hardening-tinydb-5/audit-output.tdb. The original should pass exact independent bytes; the edited score is a different valid file, not the original fixture.",
        "input": "",
        "runtime": "native",
        "files": {
          "main.c": "#include \"portable.h\"\n#include <stdio.h>\n#include <inttypes.h>\n#include <string.h>\n\nint main(void) {\n    PortTable table; memset(&table, 0, sizeof table);\n    table.count = 2; table.rows[0].id = 1; table.rows[0].score = 90;\n    table.rows[1].id = 2; table.rows[1].score = 80;\n    strcpy(table.rows[0].name, \"Ada\"); strcpy(table.rows[1].name, \"Grace\");\n    unsigned char bytes[PORT_BYTES]; size_t size = 0;\n    if (!port_encode(&table, bytes, sizeof bytes, &size) || !port_write_new(\"audit-output.tdb\", bytes, size)) return 1;\n    unsigned char readback[PORT_BYTES]; size_t read_size = 0; PortTable restored; memset(&restored, 0, sizeof restored);\n    if (!port_read(\"audit-output.tdb\", readback, sizeof readback, &read_size) ||\n        read_size != size || memcmp(readback, bytes, size) != 0 ||\n        !port_decode(readback, read_size, &restored)) return 1;\n    bool same = restored.count == table.count;\n    for (size_t i = 0; same && i < table.count; ++i)\n        same = restored.rows[i].id == table.rows[i].id &&\n            strcmp(restored.rows[i].name, table.rows[i].name) == 0 &&\n            restored.rows[i].score == table.rows[i].score;\n    printf(\"rows=%zu bytes=%zu score=%\" PRIu32 \" readback=%d\\n\", table.count, size, table.rows[0].score, same);\n    return 0;\n}\n",
          "portable.h": "#ifndef CF_PORTABLE_H\n#define CF_PORTABLE_H\n#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#if !defined(UINT32_MAX) || CHAR_BIT != 8\n#error \"TDB1 requires uint32_t and eight-bit bytes\"\n#endif\n\n_Static_assert('A' == 0x41 && 'a' == 0x61 && '0' == 0x30, \"This target requires ASCII-compatible execution characters\");\n\nenum { PORT_CAPACITY = 8, PORT_BYTES = 8 + PORT_CAPACITY * 40 };\ntypedef struct { uint32_t id; char name[32]; uint32_t score; } PortRow;\ntypedef struct { PortRow rows[PORT_CAPACITY]; size_t count; } PortTable;\n/* Decode commits only on success. Encode preserves output and length on failure.\n * Pointers designate live, suitably sized, nonoverlapping objects. */\nbool port_decode(const unsigned char *bytes, size_t size, PortTable *out);\nbool port_encode(const PortTable *table, unsigned char *bytes, size_t capacity, size_t *size);\n/* Host boundary: restricted ASCII basename, binary streams, exclusive new file.\n * No overwrite, replacement, locking, fsync, or crash-durability promise. */\nbool port_name(const char *name);\nbool port_read(const char *name, unsigned char *bytes, size_t capacity, size_t *size);\nbool port_write_new(const char *name, const unsigned char *bytes, size_t size);\n#endif\n",
          "codec.c": "/* Portable core: no filesystem, process, locale, or native-layout dependency. */\n#include \"portable.h\"\n#include <string.h>\n\nstatic uint32_t get32(const unsigned char *bytes) {\n    uint32_t value = 0;\n    for (unsigned i = 0; i < 4; ++i) value |= (uint32_t)bytes[i] << (8 * i);\n    return value;\n}\nstatic void put32(unsigned char *bytes, uint32_t value) {\n    for (unsigned i = 0; i < 4; ++i) bytes[i] = (unsigned char)(value >> (8 * i));\n}\nstatic bool name_ok(const char name[32]) {\n    const unsigned char *p = (const unsigned char *)name;\n    const char *end = memchr(name, 0, 32);\n    if (!end || end == name) return false;\n    size_t n = (size_t)(end - name);\n    for (size_t i = n; i < 32; ++i) if (p[i] != 0) return false;\n    for (size_t i = 0; i < n;) {\n        unsigned char ch = p[i];\n        if (ch < 32 || ch == 127) return false;\n        if (ch < 128) { ++i; continue; }\n        size_t width = ch >= 0xc2 && ch <= 0xdf ? 2 : ch >= 0xe0 && ch <= 0xef ? 3 : ch >= 0xf0 && ch <= 0xf4 ? 4 : 0;\n        if (!width || width > n - i) return false;\n        for (size_t j = 1; j < width; ++j) if ((p[i+j] & 0xc0) != 0x80) return false;\n        if ((ch == 0xe0 && p[i+1] < 0xa0) || (ch == 0xed && p[i+1] >= 0xa0) ||\n            (ch == 0xf0 && p[i+1] < 0x90) || (ch == 0xf4 && p[i+1] >= 0x90)) return false;\n        i += width;\n    }\n    return true;\n}\nstatic bool table_ok(const PortTable *table) {\n    if (table->count > PORT_CAPACITY) return false;\n    for (size_t i = 0; i < table->count; ++i) {\n        if (!table->rows[i].id || !name_ok(table->rows[i].name)) return false;\n        for (size_t j = 0; j < i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n    }\n    return true;\n}\nbool port_encode(const PortTable *table, unsigned char *bytes, size_t capacity, size_t *size) {\n    if (!table_ok(table)) return false;\n    size_t n = 8 + table->count * 40;\n    if (capacity < n) return false;\n    unsigned char next[PORT_BYTES] = {0x54, 0x44, 0x42, 0x31, 1, 40, 0, 0};\n    next[6] = (unsigned char)table->count;\n    for (size_t i = 0; i < table->count; ++i) {\n        unsigned char *row = next + 8 + i * 40;\n        put32(row, table->rows[i].id);\n        memcpy(row + 4, table->rows[i].name, 32);\n        put32(row + 36, table->rows[i].score);\n    }\n    memcpy(bytes, next, n); *size = n;\n    return true;\n}\nbool port_decode(const unsigned char *bytes, size_t size, PortTable *out) {\n    static const unsigned char magic[] = {0x54, 0x44, 0x42, 0x31};\n    if (size < 8 || memcmp(bytes, magic, 4) != 0 || bytes[4] != 1 || bytes[5] != 40 ||\n        bytes[6] > PORT_CAPACITY || bytes[7] != 0 || size != 8 + (size_t)bytes[6] * 40) return false;\n    PortTable next; memset(&next, 0, sizeof next); next.count = bytes[6];\n    for (size_t i = 0; i < next.count; ++i) {\n        const unsigned char *row = bytes + 8 + i * 40;\n        next.rows[i].id = get32(row);\n        memcpy(next.rows[i].name, row + 4, 32);\n        next.rows[i].score = get32(row + 36);\n    }\n    if (!table_ok(&next)) return false;\n    *out = next; return true;\n}\n",
          "files.c": "/* ISO C file adapter. The restricted filename policy is deliberately narrower\n * than any supported OS. Relative ASCII basenames avoid a claim of Unicode\n * path portability through narrow fopen APIs. */\n#include \"portable.h\"\n#include <stdio.h>\n#include <string.h>\n\nbool port_name(const char *name) {\n    size_t n = strlen(name);\n    if (!n || n > 64 || name[0] == '.' || name[n-1] == '.') return false;\n    char stem[65]; size_t used = 0;\n    for (size_t i = 0; i < n; ++i) {\n        unsigned char c = (unsigned char)name[i];\n        if (!((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a) ||\n              (c >= 0x30 && c <= 0x39) || c == 0x2d || c == 0x2e || c == 0x5f)) return false;\n        if (used == i && c != 0x2e) stem[used++] = (char)(c >= 0x61 && c <= 0x7a ? c - 32 : c);\n    }\n    stem[used] = 0;\n    if (strcmp(stem, \"CON\") == 0 || strcmp(stem, \"PRN\") == 0 || strcmp(stem, \"AUX\") == 0 || strcmp(stem, \"NUL\") == 0) return false;\n    if (used == 4 && (memcmp(stem, \"COM\", 3) == 0 || memcmp(stem, \"LPT\", 3) == 0) && stem[3] >= '1' && stem[3] <= '9') return false;\n    return true;\n}\nbool port_read(const char *name, unsigned char *bytes, size_t capacity, size_t *size) {\n    if (!port_name(name)) return false;\n    FILE *file = fopen(name, \"rb\");\n    if (!file) return false;\n    size_t n = fread(bytes, 1, capacity, file);\n    bool ok = !ferror(file) && fgetc(file) == EOF && !ferror(file);\n    if (fclose(file) != 0) ok = false;\n    if (ok) *size = n;\n    return ok;\n}\nbool port_write_new(const char *name, const unsigned char *bytes, size_t size) {\n    if (!port_name(name)) return false;\n    FILE *file = fopen(name, \"wbx\");\n    if (!file) return false;\n    bool ok = fwrite(bytes, 1, size, file) == size;\n    if (fflush(file) != 0) ok = false;\n    if (fclose(file) != 0) ok = false;\n    if (!ok) (void)remove(name);\n    return ok;\n}\n"
        },
        "artifact": {
          "href": "assets/tinydb-sample.tdb",
          "label": "Download the shared two-row TDB1 fixture"
        },
        "browser": {
          "note": "This probe runs with the inline browser’s fixed C17 toolchain. Use Browser Linux for GCC/Clang comparisons and supported language modes."
        }
      }
    },
    "practicePlan": {
      "goal": "Audit TinyDB assumptions, separate its codec from file access, and compare browser-lab results with automated cross-platform file checks.",
      "tasks": [
        "Read native/portability/README.md and complete its assumptions table for your assembled database. Keep portable byte logic separate from host operations.",
        "Use Browser Linux with the original topic 5 source: make example EXAMPLE=hardening-tinydb-5 KEEP_FILES=1 ; then python3 tools/check_release_fixture.py .build/files/hardening-tinydb-5/audit-output.tdb. The exact original 88-byte fixture must pass. Change score in a separate draft and compare bytes, size and decoded fields; do not overwrite a file you want to preserve.",
        "Run python3 tools/check_reader_compatibility.py --compiler gcc in Browser Linux; compare the existing CLI and canonical audit reader on independent fixtures (0,1,8,9,128 rows, post-NUL suffix, malformed UTF-8, unknown version). Inspect both reader policies; no format migration is supplied.",
        "Run make check-portability CC=gcc and repeat CC=clang; compare actual reports and hosted producer/consumer jobs. Read the fixture assertions in native/portability/tests.c.",
        "Document what a future replacement/durability interface would promise. The current adapter creates new files only; it does not implement replacement, locks, or power-loss durability."
      ],
      "checks": [
        "Compare the retained original file with the independent 88-byte oracle and verify full decoded fields. A changed score is not the original fixture.",
        "Check length and capacity before accesses or publication; compare every live logical row field on rejection and every tested byte on successful exchange.",
        "Distinguish actual local GCC/Clang evidence from hosted MSVC/macOS results, strict diagnostics from instrumentation, and completed writes from crash durability."
      ],
      "example": "hardening-tinydb-5",
      "command": "make check-portability",
      "workspace": "native/portability"
    }
  },
  "advanced-declarations": {
    "intro": "Read complex declarators, actual row types and qualifier contracts before composing interfaces.",
    "outcomes": [
      "Distinguish an array of pointers from a pointer to a row.",
      "Supply truthful extents and separate pointer const from pointee const.",
      "Reject incompatible declarations before running."
    ],
    "practicePlan": {
      "goal": "Explain the type and bounds of a caller's data without casting away a mismatch.",
      "tasks": [
        "Run both original and edited examples.",
        "Explain where the second row begins and trace the qualifier changes.",
        "Run the independent invalid-declaration diagnostic checker."
      ],
      "checks": [
        "Exact changed row values, unchanged empty result and explicit ownership contract.",
        "No out-of-bounds or invalid restrict access."
      ],
      "example": "advanced-declarations-1"
    },
    "topics": {
      "1": {
        "intro": "Read a C declarator from its identifier outward. Parentheses change what a pointer points to.",
        "explanation": "An array of three int values is a row type. int (*row)[3] is a pointer to a row; int *items[3] is an array of three pointers to int. In a function parameter, int a[][3] adjusts to int (*a)[3]; the first extent is not carried by the pointer. Supply the actual row count separately. Each row in a real multidimensional array is contiguous; moving one row advances sizeof a[0], not a fixed number of host bytes. Compare the <a href=\"#/chapter/pointers/3\">pointer prerequisite</a>.",
        "code": "#include <stdio.h>\n#include <stddef.h>\nstatic int last(size_t rows,int a[][3],int *out){\n    if(!rows)return 0;\n    *out=a[rows-1][2];\n    return 1;\n}\nint main(void){\n    int a[2][3]={{1,2,3},{4,5,6}};\n    int (*row)[3]=a;\n    int *items[3]={&a[0][0],&a[1][0],&a[1][2]};\n    int result=-1;\n    int ok=last(2,row,&result);\n    printf(\"row=%d indirect=%d result=%d ok=%d\\n\",row[1][2],*items[1],result,ok);\n    printf(\"row stride equals row size=%d\\n\",\n           sizeof *row==sizeof a[0] && (row+1)==&a[1]);\n    ok=last(0,row,&result);\n    printf(\"empty=%d retained=%d\\n\",ok,result);\n    return 0;\n}\n",
        "expected": "row=6 indirect=4 result=6 ok=1\nrow stride equals row size=1\nempty=0 retained=6",
        "walkthrough": "The pointer-to-row selects the second row then the third element, 6. The pointer array selects its second stored pointer, whose target is the first element of the second row, 4. An empty count returns without reading or changing result.",
        "pitfall": "Do not flatten a multidimensional object by indexing past an inner row; do not pass an array of pointers as if it were a pointer to a contiguous row. The caller must supply a truthful extent. No specific int or pointer size is assumed.",
        "prediction": "Which value comes from the pointer array and which from the contiguous row?",
        "question": "Which type can receive a in this example without a cast?",
        "choices": [
          "int **",
          "int (*)[3]",
          "int *[3]"
        ],
        "answer": 1,
        "why": "The outer array converts to a pointer to its first element, a three-int row.",
        "tryit": "Change the second row to {8,9,10}. Predict row=10, indirect=8 and result=10; empty retains 10. Run both versions.",
        "input": "",
        "exampleTable": {
          "caption": "Declarator and target shapes",
          "headings": [
            "Declaration",
            "Meaning",
            "Element selected"
          ],
          "rows": [
            [
              "int (*row)[3]",
              "Pointer to whole row",
              "row[1][2] → 6"
            ],
            [
              "int *items[3]",
              "Array of three pointers",
              "*items[1] → 4"
            ]
          ]
        },
        "extension": "Compile the separate invalid-type diagnostic probe with python3 tools/check_advanced_c.py --compiler gcc. It is rejected at compile time; do not cast to suppress the diagnostic or execute the invalid access."
      },
      "2": {
        "intro": "Const on a pointed-to type and const on a pointer protect different things.",
        "explanation": "const int *p permits p to change but disallows writing to *p through that access path. int *const q keeps q bound to the same target but permits changing that int. Neither creates ownership; a const-qualified access does not make an originally mutable object immutable through all aliases. The read-only function receives an explicit length. The non-overlapping output contract matters for restrict: compare the <a href=\"#/chapter/simd-compiler/2\">verified restrict example</a> and never call it with conflicting accesses.",
        "code": "#include <stdio.h>\n#include <stddef.h>\nstatic int sum(const int *p,size_t n){\n    int total=0;\n    for(size_t i=0;i<n;++i)total+=p[i];\n    return total;\n}\nint main(void){\n    int a[]={2,4,6};\n    const int *p=a;\n    int *const q=&a[1];\n    printf(\"before=%d first=%d\\n\",sum(p,3),*p);\n    *q=8;\n    ++p;\n    printf(\"after=%d suffix=%d q=%d\\n\",sum(a,3),sum(p,2),*q);\n    return 0;\n}\n",
        "expected": "before=12 first=2\nafter=16 suffix=14 q=8",
        "walkthrough": "Initially 2+4+6=12. Mutating the second element through q changes the original object. After advancing p, its two-element suffix is 8+6=14; the full sum is 16.",
        "pitfall": "Do not cast away const to write into a genuinely const object. A pointer does not prove an object's lifetime or length; const is not a thread synchronization mechanism. The small fixture keeps all sums representable.",
        "prediction": "Predict the suffix sum after q changes its target value.",
        "question": "Which action is permitted through q?",
        "choices": [
          "Reassign q to another element",
          "Write to the int q points to",
          "Write through p"
        ],
        "answer": 1,
        "why": "q is a const pointer to mutable int, whereas p points to const int.",
        "tryit": "Change *q=8 to *q=10. Predict after=18 suffix=16 q=10; the initial result is unchanged.",
        "input": "",
        "exampleTable": {
          "caption": "Qualifiers on different parts of a declaration",
          "headings": [
            "Type",
            "May change pointer?",
            "May write through pointer?"
          ],
          "rows": [
            [
              "const int *",
              "Yes",
              "No"
            ],
            [
              "int *const",
              "No",
              "Yes"
            ],
            [
              "const int *const",
              "No",
              "No"
            ]
          ]
        }
      }
    }
  },
  "advanced-objects": {
    "intro": "Compose checked dynamically sized objects and explicit representations rather than assuming host packing.",
    "outcomes": [
      "Allocate a flexible tail with overflow and failure handling.",
      "Use memmove for overlap and memcpy for disjoint ranges.",
      "Encode logical fields explicitly; distinguish byte comparison from object equality."
    ],
    "practicePlan": {
      "goal": "Keep an owned payload and its portable representation consistent across success/rejection.",
      "tasks": [
        "Run both original and edited examples.",
        "Trace overflow retention and zero-length ownership.",
        "Compare explicit encoded values and copy equality."
      ],
      "checks": [
        "No invalid access or allocation-size overflow.",
        "The oracle checks each byte, not raw struct padding."
      ],
      "example": "advanced-objects-1"
    },
    "topics": {
      "1": {
        "intro": "A flexible array member is a tail owned by the surrounding allocation.",
        "explanation": "A struct with a final flexible array member can store variable-length data. sizeof the struct may include padding and excludes the flexible elements; allocate sizeof *sample plus the requested payload only after checking addition. Track the logical length separately. An opaque handle in a public header can conceal this representation so callers use checked operations instead of guessing offsets.",
        "code": "#include <stdint.h>\n#include <stddef.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nstruct Sample { size_t n; unsigned char data[]; };\nstatic int make_sample(size_t n,struct Sample **out){\n    if(n>SIZE_MAX-sizeof(struct Sample))return 0;\n    struct Sample *p=malloc(sizeof *p+n);\n    if(!p)return 0;\n    p->n=n;\n    *out=p;\n    return 1;\n}\nint main(void){\n    struct Sample *s=NULL;\n    if(!make_sample(4,&s))return 1;\n    memcpy(s->data,\"abcd\",4);\n    memmove(s->data+1,s->data,3);\n    printf(\"len=%zu bytes=%.*s\\n\",s->n,(int)s->n,(const char *)s->data);\n    struct Sample *old=s;\n    int ok=make_sample(SIZE_MAX,&s);\n    printf(\"overflow=%d retained=%d\\n\",!ok,s==old);\n    free(s);\n    s=NULL;\n    if(!make_sample(0,&s))return 2;\n    printf(\"empty=%zu\\n\",s->n);\n    free(s);\n    return 0;\n}\n",
        "expected": "len=4 bytes=aabc\noverflow=1 retained=1\nempty=0",
        "walkthrough": "Only the requested four bytes are initialized, then memmove shifts the first three one position to the right. The overflow check runs before malloc and leaves the old handle untouched. An empty handle has no accessible payload.",
        "pitfall": "Do not assume padding or flexible-array offsets are file-layout constants. Do not read the empty tail or treat the four bytes as a null-terminated string. The bounded precision prints only initialized characters. A failed allocation must not overwrite a live handle.",
        "prediction": "Name the bytes after the overlapping move and the state of s after the rejected size.",
        "question": "Why use memmove for shifting this payload?",
        "choices": [
          "Because it accepts overlapping regions",
          "Because memcpy always allocates a second array",
          "Because it creates a null terminator"
        ],
        "answer": 0,
        "why": "memmove has defined overlapping-copy semantics; memcpy requires nonoverlap.",
        "tryit": "Change the four input bytes to \"wxyz\". Predict wwxy, retained handle, and empty=0.",
        "input": "",
        "extension": "The independent native checker also tests an injected allocation failure without requiring the host to run out of memory."
      },
      "2": {
        "intro": "Object representation and logical field equality are different contracts.",
        "explanation": "Designated initializers name the fields. Bit-fields may save space but the allocation order, padding and signed plain-int bit-field behavior depend on implementation. Serialize explicit, bounded byte values instead of copying the raw struct. memset assigns a byte pattern; it is not general numeric assignment. memcmp compares the supplied bytes lexicographically as unsigned-char values, including padding if the supplied range contains it. This is not logical field equality; avoid relying on padding.",
        "code": "#include <stdio.h>\n#include <string.h>\nstruct Flags { unsigned ready:1; unsigned level:3; };\nstatic void encode(struct Flags f,unsigned char bytes[2]){\n    bytes[0]=(unsigned char)f.ready;\n    bytes[1]=(unsigned char)f.level;\n}\nint main(void){\n    struct Flags f={.level=5,.ready=1};\n    unsigned char a[2],b[2],blank[2];\n    encode(f,a);\n    memcpy(b,a,sizeof b);\n    memset(blank,0,sizeof blank);\n    printf(\"encoded=%u,%u copy_equal=%d zero=%u,%u\\n\",\n           (unsigned)a[0],(unsigned)a[1],memcmp(a,b,2)==0,\n           (unsigned)blank[0],(unsigned)blank[1]);\n    b[1]=0;\n    printf(\"after_edit_equal=%d\\n\",memcmp(a,b,2)==0);\n    return 0;\n}\n",
        "expected": "encoded=1,5 copy_equal=1 zero=0,0\nafter_edit_equal=0",
        "walkthrough": "The encoded representation contains exactly two unsigned-char values; the copied array matches those two values. Setting b[1] to zero changes the copy, not the original. No byte of the struct representation is inspected.",
        "pitfall": "Do not compare uninitialized padding or persist bit-field storage as a portable protocol. A zero-filled byte array is useful for this explicit encoding; do not assume an all-zero object representation is a null pointer or a floating-point zero.",
        "prediction": "Predict the encoded values and the two equality results.",
        "question": "Which representation is suitable for this documented two-field encoding?",
        "choices": [
          "Raw struct bytes including padding",
          "Two explicit unsigned-char values",
          "The compiler's bit-field packing"
        ],
        "answer": 1,
        "why": "Explicit values make the data contract independent of struct packing.",
        "tryit": "Change .level=5 to .level=3. Predict encoded=1,3; both equality results remain the same.",
        "input": ""
      }
    }
  },
  "advanced-interfaces": {
    "intro": "Choose typed public interfaces and hide implementation details while inspecting language facilities.",
    "outcomes": [
      "Use type-generic selection with single evaluation.",
      "Explain preprocessing tokens and default argument promotions.",
      "Use a typed wrapper and actual separate translation units."
    ],
    "practicePlan": {
      "goal": "Defend the argument and ownership contract of a small C library.",
      "tasks": [
        "Run the generic and variadic original and edited fixtures.",
        "Explain rejection before a mismatched call.",
        "Build the opaque library and inspect actual link results."
      ],
      "checks": [
        "Check increment and numeric outputs exactly.",
        "Never execute an invalid variadic call; no unverified shared-library availability."
      ],
      "example": "advanced-interfaces-1"
    },
    "topics": {
      "1": {
        "intro": "A type-generic selection can choose a typed function without evaluating its controlling expression.",
        "explanation": "_Generic selects an association based on the controlling expression's type, which is not evaluated. Select a function designator, then call with a parenthesized argument exactly once. Function-like macros require care with precedence and repeated evaluation; stringification with # and token pasting with ## operate on preprocessing tokens, not runtime strings.",
        "code": "#include <stdio.h>\nstatic int twice_int(int x){return x*2;}\nstatic double twice_double(double x){return x*2.0;}\n#define TWICE(x) _Generic((x),int:twice_int,double:twice_double)(x)\n#define SPELL(x) #x\n#define JOIN(a,b) a##b\nint main(void){\n    int i=3;\n    int result=TWICE(i++);\n    int JOIN(row,2)=7;\n    printf(\"generic=%d i=%d double=%.1f\\n\",result,i,TWICE(1.25));\n    printf(\"token=%s value=%d\\n\",SPELL(row2),row2);\n    return 0;\n}\n",
        "expected": "generic=6 i=4 double=2.5\ntoken=row2 value=7",
        "walkthrough": "The controlling expression i++ selects int without executing the increment. The function call evaluates it once, passing the old 3 and incrementing i to 4. Token pasting forms the identifier row2; stringification forms the literal text.",
        "pitfall": "Do not assume a macro's arguments are evaluated once unless its expansion establishes that. The arithmetic is safe only for the small demonstrated values. Unsupported types have no matching association here; diagnose rather than silently cast.",
        "prediction": "Predict result and i after the single call.",
        "question": "How many times does i++ execute here?",
        "choices": [
          "Zero",
          "One",
          "Two"
        ],
        "answer": 1,
        "why": "The controlling expression is unevaluated; the selected call receives the evaluated argument once.",
        "tryit": "Change i=3 to i=5. Predict generic=10 i=6 while the double and token results stay unchanged.",
        "input": ""
      },
      "2": {
        "intro": "Variadic interfaces need an explicit agreement about argument count and promoted types.",
        "explanation": "A variadic function uses va_start, va_arg and va_end with the types actually passed after default argument promotions. A float promotes to double, and signed char promotes to int because int can represent its range. An unsigned integer type subject to integer promotion promotes to int if every value fits, otherwise to unsigned int. Reading a missing or incompatible argument is not a valid rejection strategy. Prefer a typed array interface when the input count or types are not known at compile time. The bounded wrapper below validates the array length before using the private variadic helper.",
        "code": "#include <stdio.h>\n#include <stdarg.h>\n#include <stddef.h>\nstatic double total_two(int count,...){\n    va_list ap;\n    va_start(ap,count);\n    double sum=0;\n    for(int i=0;i<count;++i)sum+=va_arg(ap,double);\n    va_end(ap);\n    return sum;\n}\nstatic int total(const double *a,size_t n,double *out){\n    if(n!=2)return 0;\n    *out=total_two(2,a[0],a[1]);\n    return 1;\n}\nint main(void){\n    double a[]={1.25,2.5},answer=99;\n    int ok=total(a,2,&answer);\n    printf(\"ok=%d total=%.2f\\n\",ok,answer);\n    ok=total(a,1,&answer);\n    printf(\"wrong count=%d retained=%.2f\\n\",ok,answer);\n    float x=1.25f;\n    printf(\"promoted float total=%.2f\\n\",total_two(2,x,2.5));\n    return 0;\n}\n",
        "expected": "ok=1 total=3.75\nwrong count=0 retained=3.75\npromoted float total=3.75",
        "walkthrough": "The helper receives exactly two doubles in each valid call; the second call's float is promoted to double. The wrapper rejects an incompatible length before calling the helper and retains the prior answer.",
        "pitfall": "Do not attempt to discover a variadic argument's type or count by reading past a declared contract. A real public library should expose a typed API, hide private helpers, and validate inputs before handing them off.",
        "prediction": "Predict the accepted and rejected results and explain the promotion.",
        "question": "Why must the typed wrapper reject n=1 before the private call?",
        "choices": [
          "A variadic reader cannot safely discover missing arguments",
          "va_arg always returns zero for missing values",
          "A compiler automatically checks runtime count"
        ],
        "answer": 0,
        "why": "The caller and callee must agree on the actual supplied arguments; the wrapper establishes that precondition.",
        "tryit": "Change the second array value from 2.5 to 3.5. Predict total=4.75 and retained=4.75; the separate promotion example is unchanged.",
        "input": "",
        "extension": "Run the separate translation-unit/library checker in the terminal. Inspect the public opaque declaration, private definition and archive linkage; the optional shared-library check identifies only actual supported toolchain output."
      }
    }
  },
  "building-libraries": {
    "intro": "Build a reusable C library rather than a second program. Reuse and explicitly strengthen the ownership contract of the opaque Sample from Typed interfaces and composition to inspect separate translation units, archives, shared ELF libraries, ABI and explicit loading. Then distribute a staged package and apply the same public/private boundary to your actual TinyDB table/query modules. These commands require the supported Linux ELF compiler/linker and POSIX loader in Browser Linux or a native Linux host; no inline WebAssembly or non-Linux binary compatibility is claimed.",
    "outcomes": [
      "Separate a public header, private representation and independent caller; compile each translation unit and inspect real symbols.",
      "Build a static archive and position-independent ELF shared object; explain link order, exported symbols and runtime search.",
      "Distinguish API from ABI and test an old caller with a compatible private change; refuse known local loader failures before using the interface.",
      "Stage an install with declared dependencies, pkg-config metadata and a SONAME; link an installed consumer independently.",
      "Package your already-owned TinyDB table/query implementation as an opaque library and check its copied result, status, ownership and failure contracts using a separate caller."
    ],
    "practicePlan": {
      "goal": "Build and distribute your own TinyDB reusable library using your already-owned checkpoint 1 and 2 modules.",
      "tasks": [
        "Run make project PROJECT=tinydb and make project PROJECT=tinydb-query with your actual learner modules under native/projects/tinydb. Keep table.c and query.c unchanged; resolve prerequisite failures before proceeding.",
        "Edit native/libraries/tinydb/tinydbkit.c (not its .reference copy). Implement open (reject NULL or occupied initialized slot before allocation), statement and close with the public ownership and output contract in tinydbkit.h. Map every private status, stage SELECT through a private DbRow, validate output capacity, and publish only after success. INSERT must preserve outputs, even if they are non-null. The fixed allocation adapter checks malloc or calloc and free in your actual wrapper; use those standard allocation functions.",
        "Run python3 tools/library_lab.py --learner --compiler gcc and repeat with --static. The checker independently compiles the public client from a scratch include directory and builds your actual CP1/CP2 modules and wrapper; no reference file replaces them.",
        "Repeat using --compiler clang if present. Copy native/libraries/tinydb/transfer.c to .build/library-custom.c, change Ada/42 to Lin/17 and update the separate predicted result. Run python3 tools/library_lab.py --learner --caller .build/library-custom.c --compiler gcc. The custom caller tests two independent handles and copied output after close; it does not replace contract.c or its fixed acceptance command.",
        "Inspect the Sample staged install in lessons 6–7 and write a release note for your kit: public header, ABI major and statuses, bounded in-memory grammar, output ownership, toolchain and actual results. Export your edited wrapper with export_file and your complete work archive."
      ],
      "checks": [
        "The original learner wrapper is intentionally incomplete. --learner must pass only after your implementation and prior modules meet the independent caller; --reference is a separate comparison. The independent controlled allocator also verifies NOMEM preserves an empty output slot and exactly two successful allocations are released.",
        "The shared build exports exactly tinydbkit_abi, tinydbkit_open, tinydbkit_statement and tinydbkit_close; no DbTable or query internals appear in the dynamic export list.",
        "Independent callers check two handles, occupied-slot rejection without replacing the owner, explicit null arguments, copied row ownership, rejected short buffer, duplicate and full precedence, missing/error output retention and exact status. Both archive and shared links must work.",
        "Explain why ABI and package versions are related but not interchangeable; identify the Linux ELF target and report actual compiler observations rather than claiming other systems."
      ],
      "example": "building-libraries-8",
      "command": "python3 tools/library_lab.py --learner --compiler gcc",
      "workspace": "native/libraries/tinydb"
    },
    "topics": {
      "1": {
        "intro": "A library is reusable compiled code with a public contract, not a second main function. Revisit the opaque Sample from Chapter 37 as a strengthened library boundary, now built separately from its caller.",
        "explanation": "The original Chapter 37 interface is reused. In this chapter, sample.h additionally documents an initialized empty owner slot and explicit occupied-slot rejection; sample_create checks it before allocating. The public header declares an incomplete Sample type and typed calls; sample.c privately defines its flexible-array representation. The caller can hold Sample * but cannot compute sizeof(Sample), allocate its own representation, or reach data. A translation unit is each C source after preprocessing and its included headers. Compile the caller and implementation separately using -c; undefined references in the caller object are normal until linking. The compiler checks only declarations visible in that unit; both sides must include the same public header. The linker resolves compatible symbol names but cannot establish the whole C contract. A successful link is not proof that ownership or behavior is correct.",
        "code": "#include \"sample.h\"\n#include <stdio.h>\nint main(void) {\n    Sample *s = NULL;\n    unsigned char value = 0;\n    if (!sample_create(2, &s)) return 1;\n    Sample *held = s;\n    if (sample_create(1, &s) || s != held) {\n        if (s != held) sample_free(s);\n        sample_free(held);\n        return 4;\n    }\n    if (!sample_set(s, 1, 9) || !sample_get(s, 1, &value)) {\n        sample_free(s);\n        return 2;\n    }\n    int rejected = !sample_get(s, 2, &value);\n    printf(\"value=%u rejected=%d retained=%d\\n\", (unsigned)value,\n           rejected, value == 9);\n    sample_free(s);\n    return 0;\n}\n",
        "files": {
          "main.c": "#include \"sample.h\"\n#include <stdio.h>\nint main(void) {\n    Sample *s = NULL;\n    unsigned char value = 0;\n    if (!sample_create(2, &s)) return 1;\n    Sample *held = s;\n    if (sample_create(1, &s) || s != held) {\n        if (s != held) sample_free(s);\n        sample_free(held);\n        return 4;\n    }\n    if (!sample_set(s, 1, 9) || !sample_get(s, 1, &value)) {\n        sample_free(s);\n        return 2;\n    }\n    int rejected = !sample_get(s, 2, &value);\n    printf(\"value=%u rejected=%d retained=%d\\n\", (unsigned)value,\n           rejected, value == 9);\n    sample_free(s);\n    return 0;\n}\n",
          "sample.h": "#ifndef SAMPLE_H\n#define SAMPLE_H\n#include <stddef.h>\ntypedef struct Sample Sample;\n/* out points to an initialized Sample * slot. Reject NULL or an occupied\n * slot before allocation; leave it unchanged on failure. Success transfers\n * ownership of the new Sample into an empty (NULL) slot. */\nint sample_create(size_t n,Sample **out);\n/* A live handle is required. Reject NULL/out-of-range; preserve state. */\nint sample_set(Sample *s,size_t i,unsigned char v);\n/* On failure, preserve the separately supplied output byte. */\nint sample_get(const Sample *s,size_t i,unsigned char *out);\n/* Release each owned live Sample exactly once; NULL is allowed. Reset\n * your caller slot to NULL before another create. */\nvoid sample_free(Sample *s);\n#endif\n",
          "sample.c": "#include \"sample.h\"\n#include <stdint.h>\n#include <stdlib.h>\nstruct Sample { size_t n; unsigned char data[]; };\nint sample_create(size_t n,Sample **out){\n    if(!out || *out || n>SIZE_MAX-sizeof(Sample))return 0;\n    Sample *s=calloc(1,sizeof *s+n);\n    if(!s)return 0;\n    s->n=n;\n    *out=s;\n    return 1;\n}\nint sample_set(Sample *s,size_t i,unsigned char v){\n    if(!s || i>=s->n)return 0;\n    s->data[i]=v;\n    return 1;\n}\nint sample_get(const Sample *s,size_t i,unsigned char *out){\n    if(!s || !out || i>=s->n)return 0;\n    *out=s->data[i];\n    return 1;\n}\nvoid sample_free(Sample *s){free(s);}\n"
        },
        "expected": "value=9 rejected=1 retained=1",
        "walkthrough": "The caller initializes its handle slot to NULL, creates two zero-initialized bytes, and proves that a second create into the occupied slot is rejected without replacing its owner. It then assigns index 1 and reads it. Index 2 is out of range, so sample_get returns false and does not change value. The caller releases the one handle exactly once.",
        "pitfall": "Do not include sample.c in main.c, duplicate the struct in the client, or use a value after sample_free. The diagnostic for an incomplete type is compile-only. Do not pass an uninitialized slot or overwrite a live owner; reject an occupied slot rather than leak the allocation.",
        "question": "Which object knows the layout of Sample?",
        "choices": [
          "Only the private implementation translation unit",
          "Every source including sample.h"
        ],
        "answer": 0,
        "why": "The header declares an incomplete type; the implementation supplies its private definition.",
        "prediction": "Predict value, rejected and retained before linking. Would sizeof(Sample) compile in the caller? Will create into the occupied slot allocate or replace the handle?",
        "tryit": "Change the two occurrences of 9 in main.c to 7. Run make example EXAMPLE=building-libraries-1 RUN_ONLY=1 and predict value=7 rejected=1 retained=1.",
        "extension": "Create a separate scratch caller including sample.h and containing sizeof(Sample). Compile it with -c only; retain the diagnostic rather than attempting execution. The independent allocation probe checks rejection before allocation and exact releases for the new chapter copies.",
        "input": "",
        "runtime": "native",
        "guide": [
          {
            "title": "Make separate objects",
            "body": "From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. The lesson command builds and links in a fresh scratch directory. To see both stages yourself, use the explicit commands below.",
            "command": "mkdir -p .build/library-1\ncc -std=c17 -Wall -Wextra -Wpedantic -Werror -c native/examples/building-libraries-1/main.c -o .build/library-1/client.o\ncc -std=c17 -Wall -Wextra -Wpedantic -Werror -c native/examples/building-libraries-1/sample.c -o .build/library-1/sample.o\ncc .build/library-1/client.o .build/library-1/sample.o -o .build/library-1/client\n.build/library-1/client"
          }
        ]
      },
      "2": {
        "intro": "An archive collects object files for link-time selection; it is not an executable.",
        "explanation": "ar rcs creates or updates a static archive with an index. nm lists symbol names and kinds: U marks an undefined reference; T commonly identifies a global text symbol in these ELF objects. The ordinary GNU-compatible one-pass archive search needs unresolved caller references before the archive is visited. Compile without linking, archive sample.o, then link client.o followed by libsample.a. This copies needed member code into the resulting executable; it does not mean every platform dependency is static. The checker also tries the reversed order with the ordinary linker and requires a link diagnostic on the tested toolchain.",
        "code": "#include \"sample.h\"\n#include <stdio.h>\nint main(void) {\n    Sample *s = NULL;\n    unsigned char value = 0;\n    if (!sample_create(2, &s)) return 1;\n    Sample *held = s;\n    if (sample_create(1, &s) || s != held) {\n        if (s != held) sample_free(s);\n        sample_free(held);\n        return 4;\n    }\n    if (!sample_set(s, 1, 12) || !sample_get(s, 1, &value)) {\n        sample_free(s);\n        return 2;\n    }\n    int rejected = !sample_get(s, 2, &value);\n    printf(\"value=%u rejected=%d retained=%d\\n\", (unsigned)value,\n           rejected, value == 12);\n    sample_free(s);\n    return 0;\n}\n",
        "files": {
          "main.c": "#include \"sample.h\"\n#include <stdio.h>\nint main(void) {\n    Sample *s = NULL;\n    unsigned char value = 0;\n    if (!sample_create(2, &s)) return 1;\n    Sample *held = s;\n    if (sample_create(1, &s) || s != held) {\n        if (s != held) sample_free(s);\n        sample_free(held);\n        return 4;\n    }\n    if (!sample_set(s, 1, 12) || !sample_get(s, 1, &value)) {\n        sample_free(s);\n        return 2;\n    }\n    int rejected = !sample_get(s, 2, &value);\n    printf(\"value=%u rejected=%d retained=%d\\n\", (unsigned)value,\n           rejected, value == 12);\n    sample_free(s);\n    return 0;\n}\n",
          "sample.h": "#ifndef SAMPLE_H\n#define SAMPLE_H\n#include <stddef.h>\ntypedef struct Sample Sample;\n/* out points to an initialized Sample * slot. Reject NULL or an occupied\n * slot before allocation; leave it unchanged on failure. Success transfers\n * ownership of the new Sample into an empty (NULL) slot. */\nint sample_create(size_t n,Sample **out);\n/* A live handle is required. Reject NULL/out-of-range; preserve state. */\nint sample_set(Sample *s,size_t i,unsigned char v);\n/* On failure, preserve the separately supplied output byte. */\nint sample_get(const Sample *s,size_t i,unsigned char *out);\n/* Release each owned live Sample exactly once; NULL is allowed. Reset\n * your caller slot to NULL before another create. */\nvoid sample_free(Sample *s);\n#endif\n",
          "sample.c": "#include \"sample.h\"\n#include <stdint.h>\n#include <stdlib.h>\nstruct Sample { size_t n; unsigned char data[]; };\nint sample_create(size_t n,Sample **out){\n    if(!out || *out || n>SIZE_MAX-sizeof(Sample))return 0;\n    Sample *s=calloc(1,sizeof *s+n);\n    if(!s)return 0;\n    s->n=n;\n    *out=s;\n    return 1;\n}\nint sample_set(Sample *s,size_t i,unsigned char v){\n    if(!s || i>=s->n)return 0;\n    s->data[i]=v;\n    return 1;\n}\nint sample_get(const Sample *s,size_t i,unsigned char *out){\n    if(!s || !out || i>=s->n)return 0;\n    *out=s->data[i];\n    return 1;\n}\nvoid sample_free(Sample *s){free(s);}\n"
        },
        "expected": "value=12 rejected=1 retained=1",
        "walkthrough": "The same separately built Sample is linked from libsample.a, not from sample.c. Its public operation preserves the output on a rejected index.",
        "pitfall": "Do not treat archive member order, symbol names or one linker’s search algorithm as ISO C rules. An ordinary static archive link is not automatically a fully static executable.",
        "question": "Why put client.o before libsample.a in this GNU-compatible link?",
        "choices": [
          "The archive is searched for preceding unresolved references",
          "The header is only read after the archive"
        ],
        "answer": 0,
        "why": "The client introduces its references before the archive is searched.",
        "prediction": "Predict which object has undefined sample_get and which defines it.",
        "tryit": "Reverse only the linker arguments in the scratch commands. Record whether your linker rejects the link; repair the order. Do not run a failed output.",
        "extension": "Change both 12 values to 13 and use Run edited source in Linux or make example EXAMPLE=building-libraries-2 RUN_ONLY=1.",
        "input": "",
        "runtime": "native",
        "guide": [
          {
            "title": "Inspect actual archive",
            "body": "From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. Build in a separate directory, then inspect the archive and link the caller.",
            "command": "mkdir -p .build/library-2\ncc -c native/examples/building-libraries-2/sample.c -o .build/library-2/sample.o\ncc -c native/examples/building-libraries-2/main.c -o .build/library-2/client.o\nar rcs .build/library-2/libsample.a .build/library-2/sample.o\nar t .build/library-2/libsample.a\nnm .build/library-2/client.o .build/library-2/libsample.a\ncc .build/library-2/client.o .build/library-2/libsample.a -o .build/library-2/client\n.build/library-2/client"
          }
        ]
      },
      "3": {
        "intro": "Build an actual shared object on Linux ELF and distinguish link-time symbols from runtime loading.",
        "explanation": "Compile library code with -fPIC so generated addressing can accommodate relocation; the compiler and target determine actual instructions. Link with -shared and an ELF SONAME of libsample.so.1. The caller still compiles against the public header. Its dynamic executable records required shared object names; the runtime loader locates the shared object using its platform search rules. The lab uses a private $ORIGIN runpath next to the executable, not a globally installed library. nm -D --defined-only lists defined dynamic symbols, while readelf -d shows dynamic metadata. The explicit anonymous ELF version map at native/libraries/sample/exports.txt permits exactly the five public Sample and ABI functions, making every other defined symbol local. Compiler/startup objects can otherwise expose additional symbols on some Linux targets. Static helpers and those implementation symbols are not the API; inspect the dynamic export list instead of assuming toolchain defaults. The experimental version function is added here separately from Sample ownership.",
        "code": "#include \"sample.h\"\n#include <stdio.h>\nint main(void) {\n    Sample *s = NULL;\n    unsigned char value = 0;\n    if (!sample_create(2, &s)) return 1;\n    Sample *held = s;\n    if (sample_create(1, &s) || s != held) {\n        if (s != held) sample_free(s);\n        sample_free(held);\n        return 4;\n    }\n    if (!sample_set(s, 1, 15) || !sample_get(s, 1, &value)) {\n        sample_free(s);\n        return 2;\n    }\n    int rejected = !sample_get(s, 2, &value);\n    printf(\"value=%u rejected=%d retained=%d\\n\", (unsigned)value,\n           rejected, value == 15);\n    sample_free(s);\n    return 0;\n}\n",
        "files": {
          "main.c": "#include \"sample.h\"\n#include <stdio.h>\nint main(void) {\n    Sample *s = NULL;\n    unsigned char value = 0;\n    if (!sample_create(2, &s)) return 1;\n    Sample *held = s;\n    if (sample_create(1, &s) || s != held) {\n        if (s != held) sample_free(s);\n        sample_free(held);\n        return 4;\n    }\n    if (!sample_set(s, 1, 15) || !sample_get(s, 1, &value)) {\n        sample_free(s);\n        return 2;\n    }\n    int rejected = !sample_get(s, 2, &value);\n    printf(\"value=%u rejected=%d retained=%d\\n\", (unsigned)value,\n           rejected, value == 15);\n    sample_free(s);\n    return 0;\n}\n",
          "sample.h": "#ifndef SAMPLE_H\n#define SAMPLE_H\n#include <stddef.h>\ntypedef struct Sample Sample;\n/* out points to an initialized Sample * slot. Reject NULL or an occupied\n * slot before allocation; leave it unchanged on failure. Success transfers\n * ownership of the new Sample into an empty (NULL) slot. */\nint sample_create(size_t n,Sample **out);\n/* A live handle is required. Reject NULL/out-of-range; preserve state. */\nint sample_set(Sample *s,size_t i,unsigned char v);\n/* On failure, preserve the separately supplied output byte. */\nint sample_get(const Sample *s,size_t i,unsigned char *out);\n/* Release each owned live Sample exactly once; NULL is allowed. Reset\n * your caller slot to NULL before another create. */\nvoid sample_free(Sample *s);\n#endif\n",
          "sample.c": "#include \"sample.h\"\n#include <stdint.h>\n#include <stdlib.h>\nstruct Sample { size_t n; unsigned char data[]; };\nint sample_create(size_t n,Sample **out){\n    if(!out || *out || n>SIZE_MAX-sizeof(Sample))return 0;\n    Sample *s=calloc(1,sizeof *s+n);\n    if(!s)return 0;\n    s->n=n;\n    *out=s;\n    return 1;\n}\nint sample_set(Sample *s,size_t i,unsigned char v){\n    if(!s || i>=s->n)return 0;\n    s->data[i]=v;\n    return 1;\n}\nint sample_get(const Sample *s,size_t i,unsigned char *out){\n    if(!s || !out || i>=s->n)return 0;\n    *out=s->data[i];\n    return 1;\n}\nvoid sample_free(Sample *s){free(s);}\n",
          "version.h": "#ifndef SAMPLE_VERSION_H\n#define SAMPLE_VERSION_H\n#define SAMPLE_ABI 1u\nunsigned sample_abi_version(void);\n#endif\n",
          "version.c": "#include \"version.h\"\n#ifndef IMPLEMENTED_ABI\n#define IMPLEMENTED_ABI SAMPLE_ABI\n#endif\nunsigned sample_abi_version(void) { return IMPLEMENTED_ABI; }\n"
        },
        "expected": "value=15 rejected=1 retained=1",
        "walkthrough": "The executable runs against libsample.so.1. Its observable Sample behavior matches the archive despite a different delivery mechanism; the actual dynamic export list is restricted to five public functions by the explicit map.",
        "pitfall": "Do not assume -fPIC, -shared, ELF or the loader search policy exists in ISO C. No macOS dylib, Windows DLL, or WebAssembly shared loading is verified here.",
        "question": "Which evidence establishes that the executable requests a shared object?",
        "choices": [
          "The filename of sample.c",
          "The dynamic section of the actual executable"
        ],
        "answer": 1,
        "why": "The ELF dynamic section records a NEEDED dependency; the program run then observes loaded behavior.",
        "prediction": "Predict the output and name the difference between the caller’s static and shared links.",
        "tryit": "Change both 15 values to 16. Run the edited source and inspect the same exported dynamic names; changing the data is not an ABI change.",
        "extension": "Run nm -D --defined-only on the scratch DSO: expect exactly sample_create, sample_set, sample_get, sample_free and sample_abi_version. Compare nm without -D; distinguish undefined external dependencies and local implementation symbols from public exports. The independent checker links a harmless non-public definition, verifies the map hides it, and rejects omission of the map.",
        "input": "",
        "runtime": "native",
        "guide": [
          {
            "title": "Build actual ELF files",
            "body": "From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. Use the following commands; the single quotes preserve the literal $ORIGIN for the loader.",
            "command": "mkdir -p .build/library-3\ncc -fPIC -c native/examples/building-libraries-3/sample.c -o .build/library-3/sample.o\ncc -fPIC -c native/examples/building-libraries-3/version.c -o .build/library-3/version.o\ncc -shared -Wl,-soname,libsample.so.1 -Wl,--version-script=native/libraries/sample/exports.txt .build/library-3/sample.o .build/library-3/version.o -o .build/library-3/libsample.so.1\ncc native/examples/building-libraries-3/main.c .build/library-3/libsample.so.1 -Wl,-rpath,'$ORIGIN' -o .build/library-3/client\nnm -D --defined-only .build/library-3/libsample.so.1\nreadelf -d .build/library-3/client\n.build/library-3/client"
          }
        ]
      },
      "4": {
        "intro": "Source compatibility and binary compatibility are related but different contracts.",
        "explanation": "An API describes source-visible declarations, status, lifetime and behavior. An ABI also includes calling convention, target object representation, symbol names and their linkage. Keep the public Sample declarations and calling signatures unchanged. sample_v2.c changes only the private allocation layout, adding a private_tag before the flexible data. Both versions compute allocation size using their own definition, and the caller never uses sizeof or accesses the fields. The lab links a caller once, runs it, replaces only the shared library with the compatible private implementation, and runs the exact same caller again. The separate version function is an application-level major check; it is not comprehensive proof of ABI compatibility. Rebuilding the caller would conceal this specific binary-compatibility test.",
        "code": "#include \"sample.h\"\n#include \"version.h\"\n#include <stdio.h>\nint main(void) {\n    if (sample_abi_version() != SAMPLE_ABI) return 1;\n    Sample *s = NULL;\n    unsigned char value = 0;\n    if (!sample_create(2, &s)) return 2;\n    Sample *held = s;\n    if (sample_create(1, &s) || s != held) {\n        if (s != held) sample_free(s);\n        sample_free(held);\n        return 4;\n    }\n    if (!sample_set(s, 1, 9) || !sample_get(s, 1, &value)) {\n        sample_free(s);\n        return 3;\n    }\n    printf(\"abi=%u value=%u\\n\", sample_abi_version(), (unsigned)value);\n    sample_free(s);\n    return 0;\n}\n",
        "files": {
          "main.c": "#include \"sample.h\"\n#include \"version.h\"\n#include <stdio.h>\nint main(void) {\n    if (sample_abi_version() != SAMPLE_ABI) return 1;\n    Sample *s = NULL;\n    unsigned char value = 0;\n    if (!sample_create(2, &s)) return 2;\n    Sample *held = s;\n    if (sample_create(1, &s) || s != held) {\n        if (s != held) sample_free(s);\n        sample_free(held);\n        return 4;\n    }\n    if (!sample_set(s, 1, 9) || !sample_get(s, 1, &value)) {\n        sample_free(s);\n        return 3;\n    }\n    printf(\"abi=%u value=%u\\n\", sample_abi_version(), (unsigned)value);\n    sample_free(s);\n    return 0;\n}\n",
          "sample.h": "#ifndef SAMPLE_H\n#define SAMPLE_H\n#include <stddef.h>\ntypedef struct Sample Sample;\n/* out points to an initialized Sample * slot. Reject NULL or an occupied\n * slot before allocation; leave it unchanged on failure. Success transfers\n * ownership of the new Sample into an empty (NULL) slot. */\nint sample_create(size_t n,Sample **out);\n/* A live handle is required. Reject NULL/out-of-range; preserve state. */\nint sample_set(Sample *s,size_t i,unsigned char v);\n/* On failure, preserve the separately supplied output byte. */\nint sample_get(const Sample *s,size_t i,unsigned char *out);\n/* Release each owned live Sample exactly once; NULL is allowed. Reset\n * your caller slot to NULL before another create. */\nvoid sample_free(Sample *s);\n#endif\n",
          "sample.c": "#include \"sample.h\"\n#include <stdint.h>\n#include <stdlib.h>\nstruct Sample { size_t n; unsigned char data[]; };\nint sample_create(size_t n,Sample **out){\n    if(!out || *out || n>SIZE_MAX-sizeof(Sample))return 0;\n    Sample *s=calloc(1,sizeof *s+n);\n    if(!s)return 0;\n    s->n=n;\n    *out=s;\n    return 1;\n}\nint sample_set(Sample *s,size_t i,unsigned char v){\n    if(!s || i>=s->n)return 0;\n    s->data[i]=v;\n    return 1;\n}\nint sample_get(const Sample *s,size_t i,unsigned char *out){\n    if(!s || !out || i>=s->n)return 0;\n    *out=s->data[i];\n    return 1;\n}\nvoid sample_free(Sample *s){free(s);}\n",
          "version.h": "#ifndef SAMPLE_VERSION_H\n#define SAMPLE_VERSION_H\n#define SAMPLE_ABI 1u\nunsigned sample_abi_version(void);\n#endif\n",
          "version.c": "#include \"version.h\"\n#ifndef IMPLEMENTED_ABI\n#define IMPLEMENTED_ABI SAMPLE_ABI\n#endif\nunsigned sample_abi_version(void) { return IMPLEMENTED_ABI; }\n",
          "sample_v2.c": "#include \"sample.h\"\n#include <stdint.h>\n#include <stdlib.h>\nstruct Sample { size_t n; unsigned private_tag; unsigned char data[]; };\nint sample_create(size_t n,Sample **out){\n    if(!out || *out || n>SIZE_MAX-sizeof(Sample))return 0;\n    Sample *s=calloc(1,sizeof *s+n);\n    if(!s)return 0;\n    s->n=n;\n    *out=s;\n    return 1;\n}\nint sample_set(Sample *s,size_t i,unsigned char v){\n    if(!s || i>=s->n)return 0;\n    s->data[i]=v;\n    return 1;\n}\nint sample_get(const Sample *s,size_t i,unsigned char *out){\n    if(!s || !out || i>=s->n)return 0;\n    *out=s->data[i];\n    return 1;\n}\nvoid sample_free(Sample *s){free(s);}\n"
        },
        "expected": "abi=1 value=9",
        "walkthrough": "The old executable observes the same ABI version and value after the library replacement. The hidden representation has changed, but the public contract, calling signatures and tested behavior have not.",
        "pitfall": "Do not test ABI breaks by calling an incompatible signature or loading an object with an incompatible representation. A changed public struct, calling convention, ownership rule or status meaning can break clients even with the same symbol name.",
        "question": "What is deliberately not rebuilt for this comparison?",
        "choices": [
          "The private library",
          "The already linked caller"
        ],
        "answer": 1,
        "why": "Keeping exactly the old caller tests binary reuse on this target.",
        "prediction": "Predict whether the caller needs to know the new private field.",
        "tryit": "Change the client’s sample_set value 9 to 11; run the edited example and verify both private implementations print abi=1 value=11.",
        "extension": "Explain which change would require a new ABI major. Write a compile-only check that sizeof(Sample) is unavailable; never call with a deliberately incompatible signature.",
        "input": "",
        "runtime": "native",
        "guide": [
          {
            "title": "Test old client against both builds",
            "body": "From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. The command compiles the caller once, links it once, builds the original DSO and then the changed private DSO at the same private path. It checks that the two executions match.",
            "command": "make example EXAMPLE=building-libraries-4"
          }
        ]
      },
      "5": {
        "intro": "Explicit loading changes when a library is acquired and when the caller must validate its interface.",
        "explanation": "On supported Linux/POSIX, dlopen acquires a handle to a known library built in this lab, with RTLD_NOW for immediate relocation checks and RTLD_LOCAL to avoid exporting its symbols globally. dlsym supplies a symbol address; clear dlerror before lookup and check its result after lookup. A null address alone is not a complete dlsym error test. POSIX defines converting the returned address to the appropriate function-pointer type; GNU-compatible __extension__ marks this single non-ISO-C expression. Call only the documented unsigned(void) version function. Reject a different ABI major before using other API calls. dlclose releases the acquired handle; no function pointer may be used after release. The filename comes from the private workshop path, never a search of unknown plugins.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <dlfcn.h>\n#include <stdio.h>\n#include <string.h>\n#include \"version.h\"\n\ntypedef unsigned (*VersionFn)(void);\nint main(int argc, char **argv) {\n    if (argc != 2 && argc != 3) return 2;\n    /* The caller supplies the exact path to the library built in this lab. */\n    void *handle = dlopen(argv[1], RTLD_NOW | RTLD_LOCAL);\n    if (!handle) { fprintf(stderr, \"open refused: %s\\n\", dlerror()); return 3; }\n    int status = 4;\n    (void)dlerror(); /* clear previous error before symbol lookup */\n    const char *symbol = argc == 3 ? \"sample_missing\" : \"sample_abi_version\";\n    void *raw = dlsym(handle, symbol);\n    const char *error = dlerror();\n    if (error || !raw) {\n        fputs(\"symbol refused\\n\", stderr);\n        goto done;\n    }\n    /* POSIX specifies this conversion; GNU-compatible __extension__\n       suppresses the ISO C pedantic diagnostic for this one expression. */\n    VersionFn version = __extension__ (VersionFn)raw;\n    unsigned abi = version();\n    if (abi != SAMPLE_ABI) {\n        fprintf(stderr, \"ABI refused: %u\\n\", abi);\n        status = 5;\n        goto done;\n    }\n    printf(\"loaded ABI %u\\n\", abi);\n    status = 0;\ndone:\n    if (dlclose(handle) != 0) return 6;\n    return status;\n}\n",
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include <dlfcn.h>\n#include <stdio.h>\n#include <string.h>\n#include \"version.h\"\n\ntypedef unsigned (*VersionFn)(void);\nint main(int argc, char **argv) {\n    if (argc != 2 && argc != 3) return 2;\n    /* The caller supplies the exact path to the library built in this lab. */\n    void *handle = dlopen(argv[1], RTLD_NOW | RTLD_LOCAL);\n    if (!handle) { fprintf(stderr, \"open refused: %s\\n\", dlerror()); return 3; }\n    int status = 4;\n    (void)dlerror(); /* clear previous error before symbol lookup */\n    const char *symbol = argc == 3 ? \"sample_missing\" : \"sample_abi_version\";\n    void *raw = dlsym(handle, symbol);\n    const char *error = dlerror();\n    if (error || !raw) {\n        fputs(\"symbol refused\\n\", stderr);\n        goto done;\n    }\n    /* POSIX specifies this conversion; GNU-compatible __extension__\n       suppresses the ISO C pedantic diagnostic for this one expression. */\n    VersionFn version = __extension__ (VersionFn)raw;\n    unsigned abi = version();\n    if (abi != SAMPLE_ABI) {\n        fprintf(stderr, \"ABI refused: %u\\n\", abi);\n        status = 5;\n        goto done;\n    }\n    printf(\"loaded ABI %u\\n\", abi);\n    status = 0;\ndone:\n    if (dlclose(handle) != 0) return 6;\n    return status;\n}\n",
          "sample.h": "#ifndef SAMPLE_H\n#define SAMPLE_H\n#include <stddef.h>\ntypedef struct Sample Sample;\n/* out points to an initialized Sample * slot. Reject NULL or an occupied\n * slot before allocation; leave it unchanged on failure. Success transfers\n * ownership of the new Sample into an empty (NULL) slot. */\nint sample_create(size_t n,Sample **out);\n/* A live handle is required. Reject NULL/out-of-range; preserve state. */\nint sample_set(Sample *s,size_t i,unsigned char v);\n/* On failure, preserve the separately supplied output byte. */\nint sample_get(const Sample *s,size_t i,unsigned char *out);\n/* Release each owned live Sample exactly once; NULL is allowed. Reset\n * your caller slot to NULL before another create. */\nvoid sample_free(Sample *s);\n#endif\n",
          "sample.c": "#include \"sample.h\"\n#include <stdint.h>\n#include <stdlib.h>\nstruct Sample { size_t n; unsigned char data[]; };\nint sample_create(size_t n,Sample **out){\n    if(!out || *out || n>SIZE_MAX-sizeof(Sample))return 0;\n    Sample *s=calloc(1,sizeof *s+n);\n    if(!s)return 0;\n    s->n=n;\n    *out=s;\n    return 1;\n}\nint sample_set(Sample *s,size_t i,unsigned char v){\n    if(!s || i>=s->n)return 0;\n    s->data[i]=v;\n    return 1;\n}\nint sample_get(const Sample *s,size_t i,unsigned char *out){\n    if(!s || !out || i>=s->n)return 0;\n    *out=s->data[i];\n    return 1;\n}\nvoid sample_free(Sample *s){free(s);}\n",
          "version.h": "#ifndef SAMPLE_VERSION_H\n#define SAMPLE_VERSION_H\n#define SAMPLE_ABI 1u\nunsigned sample_abi_version(void);\n#endif\n",
          "version.c": "#include \"version.h\"\n#ifndef IMPLEMENTED_ABI\n#define IMPLEMENTED_ABI SAMPLE_ABI\n#endif\nunsigned sample_abi_version(void) { return IMPLEMENTED_ABI; }\n"
        },
        "expected": "loaded ABI 1",
        "walkthrough": "The lab builds the known local library, then runs a standalone loader with its exact full pathname. The version symbol is found with its documented type and reports 1, and the handle is released.",
        "pitfall": "Never load arbitrary untrusted libraries; loading may execute their initialization code. A major-version check is not sandboxing or proof of every contract. POSIX dlfcn is not part of ISO C or the inline WebAssembly runner.",
        "question": "When can the caller invoke the typed version function?",
        "choices": [
          "Immediately after dlopen, without lookup",
          "Only after checked lookup for its documented symbol and type"
        ],
        "answer": 1,
        "why": "The handle itself is not the function pointer; the symbol may be absent.",
        "prediction": "Predict which stage rejects a library with no requested symbol and which rejects a returned major of 2.",
        "tryit": "Edit version.c to return 2 instead of IMPLEMENTED_ABI. Run make example EXAMPLE=building-libraries-5 RUN_ONLY=1 and observe a refused ABI plus a nonzero status; restore the edit.",
        "extension": "Run the independent checker to observe missing-file, missing-symbol and wrong-major refusal without invoking any wrong-signature call. The caller closes every successfully acquired handle.",
        "input": "",
        "runtime": "native",
        "guide": [
          {
            "title": "Load the owned fixture",
            "body": "From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. The lab compiles the library and the loader separately, links the loader with -ldl on Linux, and passes an exact temporary library pathname.",
            "command": "make example EXAMPLE=building-libraries-5"
          }
        ]
      },
      "6": {
        "intro": "A reproducible library build declares input dependencies and supplies consumers with public build flags.",
        "explanation": "Inspect native/libraries/sample/Makefile in the prepared source tree. It declares both source and public-header prerequisites for separate objects; changing a header must rebuild dependent objects. The pattern uses a private output directory, an order-only directory prerequisite, ar for the static artifact and a shared link for the shared artifact with the explicit export map as an additional link dependency. install uses DESTDIR to stage public headers and library files under a temporary local root, not system directories. A sample.pc file records package version, include flags and link flags. pkg-config (or pkgconf) resolves the staged package; it is build-time metadata, not runtime loading configuration. The lesson copies the consumer away from the library source tree and compiles it with the staged flags; the runpath is specified separately. The Makefile is intentionally modest: two explicit object rules, not a production dependency discovery system.",
        "code": "#include \"sample.h\"\n#include \"version.h\"\n#include <stdio.h>\nint main(void) {\n    if (sample_abi_version() != SAMPLE_ABI) return 1;\n    Sample *s = NULL;\n    unsigned char value = 0;\n    if (!sample_create(2, &s)) return 2;\n    Sample *held = s;\n    if (sample_create(1, &s) || s != held) {\n        if (s != held) sample_free(s);\n        sample_free(held);\n        return 4;\n    }\n    if (!sample_set(s, 1, 18) || !sample_get(s, 1, &value)) {\n        sample_free(s);\n        return 3;\n    }\n    printf(\"abi=%u value=%u\\n\", sample_abi_version(), (unsigned)value);\n    sample_free(s);\n    return 0;\n}\n",
        "files": {
          "main.c": "#include \"sample.h\"\n#include \"version.h\"\n#include <stdio.h>\nint main(void) {\n    if (sample_abi_version() != SAMPLE_ABI) return 1;\n    Sample *s = NULL;\n    unsigned char value = 0;\n    if (!sample_create(2, &s)) return 2;\n    Sample *held = s;\n    if (sample_create(1, &s) || s != held) {\n        if (s != held) sample_free(s);\n        sample_free(held);\n        return 4;\n    }\n    if (!sample_set(s, 1, 18) || !sample_get(s, 1, &value)) {\n        sample_free(s);\n        return 3;\n    }\n    printf(\"abi=%u value=%u\\n\", sample_abi_version(), (unsigned)value);\n    sample_free(s);\n    return 0;\n}\n",
          "sample.h": "#ifndef SAMPLE_H\n#define SAMPLE_H\n#include <stddef.h>\ntypedef struct Sample Sample;\n/* out points to an initialized Sample * slot. Reject NULL or an occupied\n * slot before allocation; leave it unchanged on failure. Success transfers\n * ownership of the new Sample into an empty (NULL) slot. */\nint sample_create(size_t n,Sample **out);\n/* A live handle is required. Reject NULL/out-of-range; preserve state. */\nint sample_set(Sample *s,size_t i,unsigned char v);\n/* On failure, preserve the separately supplied output byte. */\nint sample_get(const Sample *s,size_t i,unsigned char *out);\n/* Release each owned live Sample exactly once; NULL is allowed. Reset\n * your caller slot to NULL before another create. */\nvoid sample_free(Sample *s);\n#endif\n",
          "sample.c": "#include \"sample.h\"\n#include <stdint.h>\n#include <stdlib.h>\nstruct Sample { size_t n; unsigned char data[]; };\nint sample_create(size_t n,Sample **out){\n    if(!out || *out || n>SIZE_MAX-sizeof(Sample))return 0;\n    Sample *s=calloc(1,sizeof *s+n);\n    if(!s)return 0;\n    s->n=n;\n    *out=s;\n    return 1;\n}\nint sample_set(Sample *s,size_t i,unsigned char v){\n    if(!s || i>=s->n)return 0;\n    s->data[i]=v;\n    return 1;\n}\nint sample_get(const Sample *s,size_t i,unsigned char *out){\n    if(!s || !out || i>=s->n)return 0;\n    *out=s->data[i];\n    return 1;\n}\nvoid sample_free(Sample *s){free(s);}\n",
          "version.h": "#ifndef SAMPLE_VERSION_H\n#define SAMPLE_VERSION_H\n#define SAMPLE_ABI 1u\nunsigned sample_abi_version(void);\n#endif\n",
          "version.c": "#include \"version.h\"\n#ifndef IMPLEMENTED_ABI\n#define IMPLEMENTED_ABI SAMPLE_ABI\n#endif\nunsigned sample_abi_version(void) { return IMPLEMENTED_ABI; }\n"
        },
        "expected": "abi=1 value=18",
        "walkthrough": "The independent consumer has only the installed public headers and the library flags returned by pkg-config. The staged DSO is resolved at runtime using its separate runpath.",
        "pitfall": "Do not put private source headers or absolute developer-machine paths in an installed public interface. Do not run sudo or install files into the real system as part of this exercise.",
        "question": "What does pkg-config --libs sample provide?",
        "choices": [
          "Linker flags, not a promise about runtime loader paths",
          "A copy of each required shared object"
        ],
        "answer": 0,
        "why": "The metadata supplies build flags; runtime search is a separate matter.",
        "prediction": "Predict whether changing sample.h should rebuild sample.o. Does changing main.c need to rebuild the library archive?",
        "tryit": "Inspect native/libraries/sample/Makefile. The scratch commands below copy the complete source before any edits. Run make twice and compare whether the object recipes rerun. Touch only the copied sample.h, rerun, and inspect which object is rebuilt; keep all original and learner project files unchanged.",
        "extension": "Change the sample_set argument 18 to 19 and run the stage/consumer example again; confirm the installed package version stays 1.0.0.",
        "input": "",
        "runtime": "native",
        "guide": [
          {
            "title": "Stage and query metadata",
            "body": "The normal example runs a full temporary stage/consumer build. The commands below create a separate editable source copy and persistent scratch metadata. On ordinary filesystems, the one-second sleep makes the copied header newer than its object.",
            "command": "mkdir -p .build/library-6/source\ncp native/examples/building-libraries-6/sample.c native/examples/building-libraries-6/sample.h native/examples/building-libraries-6/version.c native/examples/building-libraries-6/version.h native/examples/building-libraries-6/main.c .build/library-6/source/\nmake -f native/libraries/sample/Makefile SRC=.build/library-6/source BUILD=.build/library-6/objects DESTDIR=.build/library-6/stage PREFIX=/usr install\nmake -f native/libraries/sample/Makefile SRC=.build/library-6/source BUILD=.build/library-6/objects all\nsleep 1\ntouch .build/library-6/source/sample.h\nmake -f native/libraries/sample/Makefile SRC=.build/library-6/source BUILD=.build/library-6/objects all\nPKG_CONFIG_PATH=\"$PWD/.build/library-6/stage/usr/lib/pkgconfig\" pkg-config --modversion sample\nPKG_CONFIG_PATH=\"$PWD/.build/library-6/stage/usr/lib/pkgconfig\" pkg-config --cflags --libs sample\nmake example EXAMPLE=building-libraries-6"
          }
        ]
      },
      "7": {
        "intro": "A release contains headers, artifacts, metadata and a declared target/compatibility policy.",
        "explanation": "The staged Linux ELF distribution uses libsample.so.1.0.0 as its release file, libsample.so.1 as its ABI-major/runtime link, and libsample.so as the development link used by -lsample. The ELF SONAME controls the NEEDED name in a linked consumer, independently checked with readelf -d. The explicit Sample export map permits exactly the public entry points in both the direct and staged shared builds. The package version 1.0.0 can change for compatible releases without changing the ABI major. An incompatible ABI requires a distinct SONAME/major and compatible headers; do not overwrite an incompatible major under the old name. Keep source licenses, build instructions, target architecture/OS/compiler assumptions and version policy with a release. Native macOS uses Mach-O/dylib and its own install-name and search rules; Windows typically uses DLL and import libraries or explicit loading; inline WebAssembly in this course is not a native ELF loader. Those environments are distinctions, not verified alternate commands.",
        "code": "#include \"sample.h\"\n#include \"version.h\"\n#include <stdio.h>\nint main(void) {\n    if (sample_abi_version() != SAMPLE_ABI) return 1;\n    Sample *s = NULL;\n    unsigned char value = 0;\n    if (!sample_create(2, &s)) return 2;\n    Sample *held = s;\n    if (sample_create(1, &s) || s != held) {\n        if (s != held) sample_free(s);\n        sample_free(held);\n        return 4;\n    }\n    if (!sample_set(s, 1, 21) || !sample_get(s, 1, &value)) {\n        sample_free(s);\n        return 3;\n    }\n    printf(\"abi=%u value=%u\\n\", sample_abi_version(), (unsigned)value);\n    sample_free(s);\n    return 0;\n}\n",
        "files": {
          "main.c": "#include \"sample.h\"\n#include \"version.h\"\n#include <stdio.h>\nint main(void) {\n    if (sample_abi_version() != SAMPLE_ABI) return 1;\n    Sample *s = NULL;\n    unsigned char value = 0;\n    if (!sample_create(2, &s)) return 2;\n    Sample *held = s;\n    if (sample_create(1, &s) || s != held) {\n        if (s != held) sample_free(s);\n        sample_free(held);\n        return 4;\n    }\n    if (!sample_set(s, 1, 21) || !sample_get(s, 1, &value)) {\n        sample_free(s);\n        return 3;\n    }\n    printf(\"abi=%u value=%u\\n\", sample_abi_version(), (unsigned)value);\n    sample_free(s);\n    return 0;\n}\n",
          "sample.h": "#ifndef SAMPLE_H\n#define SAMPLE_H\n#include <stddef.h>\ntypedef struct Sample Sample;\n/* out points to an initialized Sample * slot. Reject NULL or an occupied\n * slot before allocation; leave it unchanged on failure. Success transfers\n * ownership of the new Sample into an empty (NULL) slot. */\nint sample_create(size_t n,Sample **out);\n/* A live handle is required. Reject NULL/out-of-range; preserve state. */\nint sample_set(Sample *s,size_t i,unsigned char v);\n/* On failure, preserve the separately supplied output byte. */\nint sample_get(const Sample *s,size_t i,unsigned char *out);\n/* Release each owned live Sample exactly once; NULL is allowed. Reset\n * your caller slot to NULL before another create. */\nvoid sample_free(Sample *s);\n#endif\n",
          "sample.c": "#include \"sample.h\"\n#include <stdint.h>\n#include <stdlib.h>\nstruct Sample { size_t n; unsigned char data[]; };\nint sample_create(size_t n,Sample **out){\n    if(!out || *out || n>SIZE_MAX-sizeof(Sample))return 0;\n    Sample *s=calloc(1,sizeof *s+n);\n    if(!s)return 0;\n    s->n=n;\n    *out=s;\n    return 1;\n}\nint sample_set(Sample *s,size_t i,unsigned char v){\n    if(!s || i>=s->n)return 0;\n    s->data[i]=v;\n    return 1;\n}\nint sample_get(const Sample *s,size_t i,unsigned char *out){\n    if(!s || !out || i>=s->n)return 0;\n    *out=s->data[i];\n    return 1;\n}\nvoid sample_free(Sample *s){free(s);}\n",
          "version.h": "#ifndef SAMPLE_VERSION_H\n#define SAMPLE_VERSION_H\n#define SAMPLE_ABI 1u\nunsigned sample_abi_version(void);\n#endif\n",
          "version.c": "#include \"version.h\"\n#ifndef IMPLEMENTED_ABI\n#define IMPLEMENTED_ABI SAMPLE_ABI\n#endif\nunsigned sample_abi_version(void) { return IMPLEMENTED_ABI; }\n"
        },
        "expected": "abi=1 value=21",
        "walkthrough": "The independently linked staged consumer reports the version and value from the local installed library. The checker inspects the real executable NEEDED entry for libsample.so.1.",
        "pitfall": "A version string, SONAME or successful link does not prove behavioral compatibility, nor does this small release establish cross-platform binary compatibility.",
        "question": "Which name should a compatible Linux ELF consumer continue to request?",
        "choices": [
          "The development symlink libsample.so",
          "The ABI-major SONAME libsample.so.1"
        ],
        "answer": 1,
        "why": "The shared link embeds the SONAME, not a promise about the exact patch-release filename.",
        "prediction": "Predict the NEEDED entry and explain why 1.0.1 could have the same SONAME.",
        "tryit": "Run the persistent scratch commands below. Inspect the separate copied public consumer source, the actual SONAME in the staged DSO, and the consumer executable’s NEEDED entry. Explain which file is used at link time and which ABI-major name is requested at runtime.",
        "extension": "Create a release note describing supported Linux ELF only, source/header requirements, tested compiler versions, a compatible private change and a breaking public change. Use independent installed-caller checks; do not claim universal portability.",
        "input": "",
        "runtime": "native",
        "guide": [
          {
            "title": "Stage and independently link a persistent consumer",
            "body": "The normal example checks the same contract in a disposable root. The commands below create a persistent local stage and a separately copied consumer that has no source-tree header beside it. The pkg-config flags select only the staged package; the literal local runpath is separate. Inspect the actual consumer NEEDED entry for libsample.so.1 and the library SONAME; other system dependencies may differ by Linux target. The consumer should print abi=1 value=21. The dynamic export list must contain exactly the five named public entry points.",
            "command": "mkdir -p .build/library-7/source .build/library-7/consumer\ncp native/examples/building-libraries-7/sample.c native/examples/building-libraries-7/sample.h native/examples/building-libraries-7/version.c native/examples/building-libraries-7/version.h .build/library-7/source/\ncp native/examples/building-libraries-7/main.c .build/library-7/consumer/main.c\nmake -f native/libraries/sample/Makefile SRC=.build/library-7/source BUILD=.build/library-7/objects DESTDIR=.build/library-7/stage PREFIX=/usr install\n(\n  export PKG_CONFIG_PATH=\"$PWD/.build/library-7/stage/usr/lib/pkgconfig\"\n  export PKG_CONFIG_LIBDIR=\"$PKG_CONFIG_PATH\"\n  cc -std=c17 -Wall -Wextra -Wpedantic -Werror $(pkg-config --cflags sample) .build/library-7/consumer/main.c $(pkg-config --libs sample) -Wl,-rpath,\"$PWD/.build/library-7/stage/usr/lib\" -o .build/library-7/consumer/client\n)\n.build/library-7/consumer/client\nls -l .build/library-7/stage/usr/lib\nreadelf -d .build/library-7/stage/usr/lib/libsample.so.1.0.0\nreadelf -d .build/library-7/consumer/client\nnm -D --defined-only .build/library-7/stage/usr/lib/libsample.so.1.0.0"
          }
        ]
      },
      "8": {
        "intro": "Apply the library boundary to the actual TinyDB checkpoint 1 owned table and checkpoint 2 parser/executor that you already built.",
        "explanation": "This worked comparison builds the separate reference table.c and query.c plus the complete wrapper shown below; it does not test your learner checkpoints. Open requires an initialized empty handle slot; a NULL or occupied slot is rejected before allocation without replacing its live owner. The wrapper owns an initialized DbTable behind TinyDbKit, parses each supported statement via db_parse, delegates INSERT and SELECT via db_execute, maps private statuses to stable public constants and copies a selected row only when all output pointers and capacity meet the contract. A missing/invalid/short-buffer result leaves every caller output unchanged. The client includes only tinydbkit.h; neither DbTable nor DbQuery escapes. The ELF export map restricts dynamic symbols to the four kit entry points. This is a bounded in-memory library, not full SQL, a persistence format, or a later database service. Now implement the separate learner wrapper in native/libraries/tinydb/tinydbkit.c and actually link your own unchanged CP1 and CP2 learner modules. No later checkpoint is required.",
        "code": "#include \"tinydbkit.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    if (tinydbkit_abi() != TINYDBKIT_ABI) return 1;\n    TinyDbKit *db = NULL;\n    if (tinydbkit_open(&db) != TINYDBKIT_OK) return 2;\n    int id = -1, score = -1, exit_code = 3;\n    char name[32] = \"untouched\";\n    if (tinydbkit_statement(db, \"INSERT INTO people VALUES (8, 'Lin', 10);\",\n                             NULL, NULL, 0, NULL) != TINYDBKIT_OK) goto done;\n    if (tinydbkit_statement(db, \"SELECT * FROM people WHERE id = 8;\",\n                             &id, name, sizeof name, &score) != TINYDBKIT_OK) goto done;\n    printf(\"id=%d name=%s score=%d\\n\", id, name, score);\n    if (tinydbkit_statement(db, \"SELECT * FROM people WHERE id = 99;\",\n                             &id, name, sizeof name, &score) != TINYDBKIT_MISSING) goto done;\n    printf(\"missing retained=%d\\n\", id == 8 && score == 10 && strcmp(name, \"Lin\") == 0);\n    exit_code = 0;\ndone:\n    tinydbkit_close(db);\n    return exit_code;\n}\n",
        "files": {
          "main.c": "#include \"tinydbkit.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    if (tinydbkit_abi() != TINYDBKIT_ABI) return 1;\n    TinyDbKit *db = NULL;\n    if (tinydbkit_open(&db) != TINYDBKIT_OK) return 2;\n    int id = -1, score = -1, exit_code = 3;\n    char name[32] = \"untouched\";\n    if (tinydbkit_statement(db, \"INSERT INTO people VALUES (8, 'Lin', 10);\",\n                             NULL, NULL, 0, NULL) != TINYDBKIT_OK) goto done;\n    if (tinydbkit_statement(db, \"SELECT * FROM people WHERE id = 8;\",\n                             &id, name, sizeof name, &score) != TINYDBKIT_OK) goto done;\n    printf(\"id=%d name=%s score=%d\\n\", id, name, score);\n    if (tinydbkit_statement(db, \"SELECT * FROM people WHERE id = 99;\",\n                             &id, name, sizeof name, &score) != TINYDBKIT_MISSING) goto done;\n    printf(\"missing retained=%d\\n\", id == 8 && score == 10 && strcmp(name, \"Lin\") == 0);\n    exit_code = 0;\ndone:\n    tinydbkit_close(db);\n    return exit_code;\n}\n",
          "tinydbkit.h": "#ifndef TINYDBKIT_H\n#define TINYDBKIT_H\n#include <stddef.h>\n#ifdef __cplusplus\nextern \"C\" {\n#endif\n\n/* Public ABI major on the supported Linux ELF target only. */\n#define TINYDBKIT_ABI 1u\ntypedef struct TinyDbKit TinyDbKit;\nenum {\n    TINYDBKIT_OK = 0, TINYDBKIT_INVALID = 1, TINYDBKIT_DUPLICATE = 2,\n    TINYDBKIT_FULL = 3, TINYDBKIT_MISSING = 4, TINYDBKIT_NOMEM = 5\n};\nunsigned tinydbkit_abi(void);\n/* out must point to an initialized handle slot. A NULL out or an\n * occupied slot is rejected with TINYDBKIT_INVALID, before allocation.\n * On any failure, preserve *out. On success into an empty (NULL) slot,\n * caller owns the handle; release it exactly once with tinydbkit_close. */\nint tinydbkit_open(TinyDbKit **out);\n/* INSERT leaves all output pointers/objects untouched (NULL allowed).\n * SELECT requires separate nonoverlapping caller-owned id, name, score;\n * name_capacity is the size in bytes of the provided name buffer.\n * Every failed operation preserves table and outputs. */\nint tinydbkit_statement(TinyDbKit *db, const char *statement,\n                        int *id, char *name, size_t name_capacity, int *score);\n/* Accepts NULL; release exactly once per successful open. Reset your\n * caller handle slot to NULL before using it for another open. */\nvoid tinydbkit_close(TinyDbKit *db);\n#ifdef __cplusplus\n}\n#endif\n#endif\n",
          "tinydbkit.c": "#include \"tinydbkit.h\"\n#include \"query.h\"\n#include <stdlib.h>\n#include <string.h>\n\nstruct TinyDbKit { DbTable table; };\n\nstatic int public_status(DbStatus status) {\n    switch (status) {\n        case DB_OK: return TINYDBKIT_OK;\n        case DB_INVALID: return TINYDBKIT_INVALID;\n        case DB_DUPLICATE: return TINYDBKIT_DUPLICATE;\n        case DB_FULL: return TINYDBKIT_FULL;\n        case DB_NOT_FOUND: return TINYDBKIT_MISSING;\n    }\n    return TINYDBKIT_INVALID;\n}\nunsigned tinydbkit_abi(void) { return TINYDBKIT_ABI; }\nint tinydbkit_open(TinyDbKit **out) {\n    if (!out || *out) return TINYDBKIT_INVALID;\n    TinyDbKit *db = malloc(sizeof *db);\n    if (!db) return TINYDBKIT_NOMEM;\n    db_init(&db->table);\n    *out = db;\n    return TINYDBKIT_OK;\n}\nint tinydbkit_statement(TinyDbKit *db, const char *statement,\n                        int *id, char *name, size_t name_capacity, int *score) {\n    if (!db || !statement) return TINYDBKIT_INVALID;\n    DbQuery q;\n    DbStatus status = db_parse(statement, &q);\n    if (status != DB_OK) return public_status(status);\n    if (q.kind == QUERY_INSERT)\n        return public_status(db_execute(&db->table, &q, NULL));\n    if (q.kind != QUERY_SELECT || !id || !name || !score)\n        return TINYDBKIT_INVALID;\n    DbRow row;\n    status = db_execute(&db->table, &q, &row);\n    if (status != DB_OK) return public_status(status);\n    size_t bytes = strlen(row.name) + 1;\n    if (bytes > name_capacity) return TINYDBKIT_INVALID;\n    memcpy(name, row.name, bytes);\n    *id = row.id;\n    *score = row.score;\n    return TINYDBKIT_OK;\n}\nvoid tinydbkit_close(TinyDbKit *db) { free(db); }\n"
        },
        "expected": "id=8 name=Lin score=10\nmissing retained=1",
        "walkthrough": "The separate public caller inserts Lin, selects a copied row and then attempts a missing lookup. The last successful output stays intact; the caller closes the owned handle. Reference comparison is distinct from the learner contract.",
        "pitfall": "Do not substitute reference table/query sources for your own when checking learner mode; do not copy a DbTable layout into the public header. Never expose a pointer into a row owned by the library.",
        "question": "What must a failed SELECT preserve?",
        "choices": [
          "Only the table; output may be partially overwritten",
          "The table and all caller-owned output objects"
        ],
        "answer": 1,
        "why": "Stage a private row, validate the capacity and only then copy public result fields.",
        "prediction": "Predict the selected row and whether a subsequent missing lookup changes it.",
        "tryit": "Run make example EXAMPLE=building-libraries-8 for the reference comparison. Edit main.c to select ID 9 instead of 99 only in the missing lookup, predict unchanged output, and run with RUN_ONLY=1.",
        "extension": "Complete the actual learner practice below, then create a separate public-only caller from the transfer.c template, choose a different row and predict its output. Run it with --learner --caller .build/library-custom.c after the mandatory fixed caller passes. The custom run is a separate transfer experiment, never the independent acceptance check.",
        "input": "",
        "runtime": "native",
        "guide": [
          {
            "title": "Reference comparison",
            "body": "From the prepared course repository root, choose Open Browser Linux and wait for Linux is ready, or use a supported native Linux ELF toolchain. These reference modules are used only in the worked example.",
            "command": "make example EXAMPLE=building-libraries-8"
          },
          {
            "title": "Actual learner build",
            "body": "First check your own prior table and query modules; then edit the wrapper and run the independent caller. No references are selected by --learner.",
            "command": "make project PROJECT=tinydb\nmake project PROJECT=tinydb-query\npython3 tools/library_lab.py --learner --compiler gcc\npython3 tools/library_lab.py --learner --compiler gcc --static"
          },
          {
            "title": "Run a different public-only caller",
            "body": "Copy the separate transfer example, edit its row and expected values, and execute your caller against your own installed-in-scratch learner library. This experiment never replaces contract.c or its mandatory check. Use the Browser Linux terminal for these scratch commands.",
            "command": "mkdir -p .build\ncp native/libraries/tinydb/transfer.c .build/library-custom.c\npython3 tools/library_lab.py --learner --caller .build/library-custom.c --compiler gcc\npython3 tools/library_lab.py --learner --compiler gcc"
          }
        ]
      }
    }
  }
};
