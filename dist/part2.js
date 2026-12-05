window.PART_TWO = {
  "pointers": {
    "intro": "Use an address to read or change an object. Follow the stored address as you redirect a pointer, step through array elements and apply const restrictions. This chapter builds on passing arguments by value, array bounds and object lifetime. Return to the formatted-output manual to read pointer qualifiers, buffer ownership and a variadic forwarding signature.",
    "outcomes": [
      "Distinguish a pointer object, its value, and its live target.",
      "Pass addresses and pointer-to-pointer outputs deliberately.",
      "Respect array endpoints, const declarations, and aliasing.",
      "Explain the restrict access promise, separate input and output storage, and forward a matched va_list safely."
    ],
    "practice": "pointers",
    "topics": {
      "1": {
        "intro": "A pointer value can identify an object by its address. In this program, p holds an address and value holds an integer.",
        "explanation": "The expression <code>&amp;value</code> obtains the address of value. <code>int *p = &amp;value;</code> initializes a pointer to int with that address. In an expression, <code>*p</code> accesses the object at the stored address. This is called dereferencing. A null pointer designates no object. Before accessing an object through a pointer, make sure the object is still alive and the access is within bounds. In <a href=\"#/manual/printf.3/SYNOPSIS\">printf(3), SYNOPSIS</a>, a pointer parameter can designate an existing string or writable buffer. The Linux manual’s size-aware parameter annotations describe the interface and are not necessarily literal C17 declarations. Include stdio.h to obtain the actual declaration for this toolchain.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    int value = 10;\n    int *p = &value;\n    *p = 42;\n    printf(\"value=%d\\n\", value);\n    p = NULL;\n    printf(\"null=%d\\n\", p == NULL);\n    return 0;\n}\n",
        "expected": "value=42\nnull=1",
        "walkthrough": "p first holds the address of value. The statement *p = 42; changes value through that address. The first printf reads value directly. Assigning NULL changes the value held in p. The integer is still alive and contains 42. The second printf reports 1 because p == NULL.",
        "pitfall": "Initialize an automatic pointer before reading its value. A usable pointer must designate a live object that the access is allowed to reach. NULL fails that condition, and other pointer values can fail it too.",
        "question": "When p points to a live, modifiable int, which statement writes a new value into that int?",
        "choices": [
          "p = NULL;",
          "*p = 42;"
        ],
        "answer": 1,
        "why": "The left-hand side *p names the object reached by dereferencing p. The assignment writes to that object.",
        "tryit": "In main.c, change *p = 42; to *p = 21;. Predict value= and null=, then choose Run code and compare both Console lines. Explain which assignment changes value and which changes p.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which of the two assignments changes the integer, and which changes the pointer?",
        "extension": "With the edit still in place, insert printf(\"after=%d\\n\", value); immediately after p = NULL;. Predict the new line and run. Explain how the program can still read value directly.",
        "sourceTrace": {
          "title": "Follow the pointer and its target",
          "scope": "A stands for value’s address in this model. Run code to see the program’s output for your actual edits.",
          "stateLabels": [
            "p holds",
            "value at A"
          ],
          "steps": [
            {
              "line": 4,
              "what": "Create value and initialize it to 10.",
              "why": "The integer has storage before its address is assigned to p.",
              "output": "",
              "values": [
                "",
                "10"
              ],
              "linked": false
            },
            {
              "line": 5,
              "what": "Store the address of value in p.",
              "why": "Dereferencing p can now reach the integer.",
              "output": "",
              "values": [
                "A",
                "10"
              ],
              "linked": true
            },
            {
              "line": 6,
              "what": "Write 42 through p.",
              "why": "The write changes the integer at A. p still holds A.",
              "output": "",
              "values": [
                "A",
                "42"
              ],
              "linked": true
            },
            {
              "line": 7,
              "what": "Print value directly.",
              "why": "The previous write through p changed this same integer.",
              "output": "value=42",
              "values": [
                "A",
                "42"
              ],
              "linked": true
            },
            {
              "line": 8,
              "what": "Assign NULL to p.",
              "why": "p no longer designates value. The integer keeps its value and lifetime.",
              "output": "value=42",
              "values": [
                "NULL",
                "42"
              ],
              "linked": false
            },
            {
              "line": 9,
              "what": "Print the result of p == NULL.",
              "why": "The comparison tests the pointer value without dereferencing it.",
              "output": "value=42\nnull=1",
              "values": [
                "NULL",
                "42"
              ],
              "linked": false
            }
          ],
          "pointerLink": true
        }
      },
      "2": {
        "intro": "Passing a pointer still passes a value: the callee receives a copy of an address. That copy can reach a caller-owned object, so writing through it can change that object.",
        "explanation": "A caller is the function making a call. When main calls <code>swap(&amp;a, &amp;b)</code>, the two parameters receive copies of its integers’ addresses. Writing through the parameters reaches the caller’s integers. Start with that call, then trace how <code>point_to</code> uses the address of a pointer variable. A formatted-output helper may receive the destination address and a separate format-string address by value. Writing through the destination changes the caller’s buffer, not the caller’s pointer object. An address copy does not copy or extend the lifetime of the object.",
        "code": "#include <stdio.h>\n\nvoid swap(int *a, int *b) {\n    int saved = *a;\n    *a = *b;\n    *b = saved;\n}\n\nvoid point_to(int **destination, int *target) {\n    *destination = target;\n}\n\nint main(void) {\n    int a = 10, b = 42;\n    swap(&a, &b);\n    int *p = &a;\n    point_to(&p, &b);\n    printf(\"%d %d %d\\n\", a, b, *p);\n    return 0;\n}\n",
        "expected": "42 10 10",
        "walkthrough": "After swap, a contains 42 and b contains 10. p first points to a. In point_to(&amp;p, &amp;b), destination holds the address of p and target holds the address of b. destination has type int **. The assignment through destination stores an int * in main’s p. The third printed number comes from b and is 10. The two ints remain live, modifiable objects for these operations.",
        "pitfall": "Assigning a different address to a pointer parameter updates its local copy. To change the caller’s pointer variable, return and assign the pointer, or pass the address of the variable as point_to does.",
        "question": "What parameter type allows a helper to replace a caller’s int *?",
        "choices": [
          "int",
          "int *",
          "int **"
        ],
        "answer": 2,
        "why": "The helper needs access to the pointer object itself, through its address.",
        "tryit": "In main.c, change point_to(&p, &b) to point_to(&p, &a). Predict the three printed numbers and choose Run code. Explain why only the third number changes.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which object does point_to update, and which object does the final *p read?",
        "extension": "Add *p = 99; immediately after point_to. Predict all three fields and run. Change the second argument back to &b, then predict and run again. Identify which integer gets 99 in each run."
      },
      "3": {
        "intro": "Pointer arithmetic moves in elements of the pointed-to type. It is constrained by the array object involved; it is not permission to inspect arbitrary neighboring memory.",
        "explanation": "The array values has three int elements. In most expressions, values becomes a pointer to its first element. Adding one to such a pointer advances by one int element. Pointer arithmetic can reach elements of that array and its one-past endpoint. Use the endpoint for comparison or subtraction within the same array. Dereferencing it is outside the array. Subtracting two pointers in that permitted range gives their distance in elements, as ptrdiff_t, if the result is representable. An array parameter such as int a[] is adjusted to a pointer, so pass its length separately. When passing a char array to snprintf, supply its capacity explicitly, including space for the zero terminator. After adjustment to a pointer, sizeof the parameter gives the pointer size, not the available array capacity. Review <a href=\"#/chapter/arrays-strings/4\">Chapter 5’s return-count experiment</a> before forwarding formatted output.",
        "code": "#include <stdio.h>\n#include <stddef.h>\n\nint main(void) {\n    int values[] = {2, 4, 6};\n    int *p = values + 1;\n    int *end = values + 3;\n    printf(\"%d %d %td\\n\", *p, *(p + 1), end - values);\n    return 0;\n}\n",
        "expected": "4 6 3",
        "walkthrough": "p points to values[1], so *p reads 4. p + 1 points to values[2], so *(p + 1) reads 6. end is one position beyond the last element. The difference end - values is 3 elements, so %td prints 3.",
        "pitfall": "Subtracting unrelated pointers or dereferencing the endpoint has undefined behavior. An apparently plausible address is not evidence that an access is valid.",
        "question": "For int values[] = {2, 4, 6} and int *end = values + 3, may the program read *end?",
        "choices": [
          "Yes: it is an endpoint",
          "No: it is one past the array"
        ],
        "answer": 1,
        "why": "The one-past position supports iteration boundaries, not reading another element.",
        "tryit": "In main.c, change int *p = values + 1; to int *p = values;. Predict the three fields, then choose Run code. Explain why the first two fields change while end - values stays the same.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which elements will *p and *(p + 1) read, and what distance will the program print?",
        "extension": "Add printf(\"remaining=%td\\n\", end - p); before return 0;. Compare runs with the two initial positions of p. Explain why the result counts elements."
      },
      "4": {
        "intro": "A pointer declaration can restrict redirecting the pointer, writing through it, or both. Ask those two questions for read and fixed.",
        "explanation": "<code>const int *read</code> can be redirected, and access through it cannot modify the int. <code>int *const fixed</code> keeps its initial address and can write to a modifiable int. <code>const int *const</code> imposes both restrictions. A different permitted access path can still change a modifiable object. These restrictions leave object lifetime and allocation ownership separate. Read the const char *restrict format parameter in <a href=\"#/manual/printf.3/SYNOPSIS\">printf(3), SYNOPSIS</a>. const prevents modification through this path. restrict qualifies the pointer and expresses an access promise when the object reached through it is also modified during the relevant block. It neither performs a runtime check nor makes the pointed-to object const. Lesson 5 revisits that promise with separate buffers.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    int a = 10, b = 20;\n    const int *read = &a;\n    int *const fixed = &a;\n    *fixed = 11;\n    read = &b;\n    printf(\"%d %d\\n\", a, *read);\n    return 0;\n}\n",
        "expected": "11 20",
        "walkthrough": "fixed points to a and cannot be reassigned. *fixed = 11; changes a. read is redirected to b, which contains 20. The final printf displays 11 and 20. Trying to write through read or reassign fixed violates a type constraint that the compiler must diagnose.",
        "pitfall": "const leaves lifetime and synchronization unchanged. A target can cease to exist, and shared access from multiple threads needs its own rules.",
        "question": "Which assignment is allowed by const int *read?",
        "choices": [
          "read = &b;",
          "*read = 7;"
        ],
        "answer": 0,
        "why": "The pointer may change, but this access path does not permit modifying the int.",
        "tryit": "Run the starter and confirm 11 20 in Console. Replace read = &b; with *read = 20;, run and read the diagnostic. Restore the starter, then insert fixed = &b; after *fixed = 11; and read that diagnostic. Restore the starter again and run it. Explain the two restrictions.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which statement changes a, and which statement changes the address read holds?",
        "extension": "With the starter restored, insert printf(\"through read=%d\\n\", *read); after *fixed = 11; and before read = &b;. Predict the new first line, then run. Explain how read can observe a change made through fixed."
      },
      "5": {
        "intro": "Swap two integers without losing an original value. Follow the three assignments, then implement the operation in the chapter practice.",
        "explanation": "Save *a in an ordinary local int, assign *b into *a, then assign the saved int into *b. The saved value is a copy, so a later write through a cannot change it. This version also works when both pointers designate the same int. Aliasing means that multiple access paths can reach one object; do not assume different parameter names imply different storage. The restrict promise concerns access paths to objects that are modified during the block, not simply whether pointer values compare equal. If an object is accessed through a restricted pointer and also modified, the required accesses to it must be based on that restricted pointer. Read-only inputs may alias without violating this promise just because they share storage. Keep this swap unrestricted because it deliberately supports two paths to the same int. For the formatting extension below, use a separate writable destination and valid source and format strings; overlapping source and destination objects violate the documented snprintf/vsnprintf contract. See <a href=\"#/manual/printf.3/CAVEATS\">printf(3), CAVEATS</a>.",
        "code": "#include <stdio.h>\n\nvoid swap(int *a, int *b) {\n    int saved = *a;\n    *a = *b;\n    *b = saved;\n}\n\nint main(void) {\n    int x = 10, y = 42;\n    swap(&x, &y);\n    int same = 7;\n    swap(&same, &same);\n    printf(\"%d %d %d\\n\", x, y, same);\n    return 0;\n}\n",
        "expected": "42 10 7",
        "walkthrough": "In the first call, saved receives 10. *a = *b; writes 42 to x. *b = saved; writes 10 to y. The second call passes the same address twice. Both parameters designate same, so each write stores the existing 7 in that one integer. Using two names to access the same object is a form of aliasing.",
        "pitfall": "Overwriting *a before saving it loses the original value. Conversely, changing a rather than *a changes only a pointer copy. Read <a href=\"#/manual/printf.3/DESCRIPTION\">DESCRIPTION</a> and <a href=\"#/manual/printf.3/RETURN_VALUE\">RETURN VALUE</a> for the formatting wrapper. It uses va_start with its last named parameter, forwards the initialized va_list to vsnprintf, then pairs the initialization with va_end. The display wrapper does the same for vprintf. The list is consumed by the called formatting function, so do not read or forward it again afterward. Review <a href=\"#/chapter/functions/5\">Chapter 4’s va_list and va_copy example</a> for independent traversals. The printf manual’s DESCRIPTION names stdarg(3); that separate page is not included in the offline inventory.",
        "question": "In swap, why does saved retain its value after *a = *b?",
        "choices": [
          "It stores its own int value",
          "It is another name for *a"
        ],
        "answer": 0,
        "why": "The initializer copies the integer into a separate local object.",
        "tryit": "Before editing or choosing Restore starter, open Editor tools and choose Export to save any draft you want to keep. Use the original swap for these steps. Set x to 3 and y to 8 in main.c. Keep same at 7. Predict x, y and same after both calls and choose Run code. Explain why the same-object call leaves 7 unchanged, then implement swap in the chapter practice.",
        "input": "",
        "runtime": "browser",
        "prediction": "What do x and y contain after the first write and before the second?",
        "extension": "Before changing the swap or choosing Restore starter, open Editor tools and choose Export to save your current main.c draft. For the swap repair experiment, restore the starter only after saving, if needed. Change *b = saved; to *b = *a; and add (void)saved; before that line. Predict the duplicated value, then run. Restore *b = saved; and remove the added (void)saved; to repair the swap. Optional manual-based transfer: if you skipped the repair, export your current draft before replacing main.c. Restoring the starter is optional before copying the complete program below into main.c. If you want to keep your repaired swap as a separate version, export it before replacing the source. The format_label helper has separate destination, capacity and format parameters followed by matched arguments. Read printf(3), SYNOPSIS and DESCRIPTION, then predict the original count and label. Choose Run code. Change only name from \"Ada\" to \"Grace\" and predict whether it fits. Then change name to \"Ada123\" and predict the exact-capacity outcome. Restore \"Ada\" and change the numeric argument from 7 to 123, predict and run. The program checks a negative count before conversion and rejects a count at least as large as capacity; only a complete label reaches display. Keep the format and name separate from label, and never make a mismatched variadic call. When finished, choose Restore starter if you want the original swap, or paste your exported draft back to resume your earlier work; you can do both in that order.",
        "sourceTrace": {
          "title": "Follow both calls to swap",
          "scope": "These steps model the original starter. Run code to check your edits.",
          "stateLabels": [
            "x",
            "y",
            "same",
            "saved during this call"
          ],
          "steps": [
            {
              "line": 10,
              "what": "Initialize x and y.",
              "why": "The two integers are separate objects.",
              "output": "",
              "values": [
                "10",
                "42",
                "",
                ""
              ]
            },
            {
              "line": 4,
              "what": "Save the value reached by a.",
              "why": "In the first call a holds the address of x, so saved gets 10.",
              "output": "",
              "values": [
                "10",
                "42",
                "",
                "10"
              ]
            },
            {
              "line": 5,
              "what": "Write the value reached by b into x.",
              "why": "b holds the address of y. x now contains 42 as well.",
              "output": "",
              "values": [
                "42",
                "42",
                "",
                "10"
              ]
            },
            {
              "line": 6,
              "what": "Copy the saved value into y.",
              "why": "This write completes the exchange between the two objects.",
              "output": "",
              "values": [
                "42",
                "10",
                "",
                "10"
              ]
            },
            {
              "line": 12,
              "what": "Initialize same to 7.",
              "why": "The previous call has returned and its saved object has reached the end of its lifetime.",
              "output": "",
              "values": [
                "42",
                "10",
                "7",
                ""
              ]
            },
            {
              "line": 4,
              "what": "Save the value reached by a again.",
              "why": "Both pointers now hold the address of same. This call creates its own saved object.",
              "output": "",
              "values": [
                "42",
                "10",
                "7",
                "7"
              ]
            },
            {
              "line": 5,
              "what": "Write 7 through a.",
              "why": "The read through b reached the same object.",
              "output": "",
              "values": [
                "42",
                "10",
                "7",
                "7"
              ]
            },
            {
              "line": 6,
              "what": "Write the saved 7 through b.",
              "why": "The same object still contains 7.",
              "output": "",
              "values": [
                "42",
                "10",
                "7",
                "7"
              ]
            },
            {
              "line": 14,
              "what": "Print all three integers.",
              "why": "The two-object call exchanged values. The same-object call preserved 7.",
              "output": "42 10 7",
              "values": [
                "42",
                "10",
                "7",
                ""
              ]
            }
          ]
        },
        "extensionCode": "#include <stdio.h>\n#include <stdarg.h>\n\nint format_label(char *restrict out, size_t capacity,\n                 const char *restrict format, ...) {\n    va_list args;\n    va_start(args, format);\n    int count = vsnprintf(out, capacity, format, args);\n    va_end(args);\n    return count;\n}\n\nint display(const char *format, ...) {\n    va_list args;\n    va_start(args, format);\n    int count = vprintf(format, args);\n    va_end(args);\n    return count;\n}\n\nint main(void) {\n    char label[8];\n    const char name[] = \"Ada\";\n    int count = format_label(label, sizeof label, \"%s=%d\", name, 7);\n    printf(\"count=%d capacity=%zu\\n\", count, sizeof label);\n    if (count < 0) {\n        puts(\"format failed\");\n        return 1;\n    }\n    if ((size_t)count >= sizeof label) {\n        puts(\"label did not fit\");\n        return 0;\n    }\n    if (display(\"label=%s\\n\", label) < 0) return 1;\n    return 0;\n}\n"
      }
    },
    "practiceIntro": "Practise reading and changing caller-owned integers by implementing swap. Compare a call with two integers to a call that passes the same object twice. Preserve support for the same-address swap. The separate formatting extension has its own non-overlap contract."
  },
  "allocation": {
    "intro": "Allocate storage, keep track of who releases it and handle failed requests. Use array bounds, pointer arguments and string terminators from the previous chapters to build growable buffers. Connect allocation lifetime and ownership to the process address space in the machine model. Distinguish C object storage and lifetime from the separate teaching model of page-table translation and TLB state.",
    "outcomes": [
      "Use malloc, calloc, realloc, and free with a clear owner.",
      "Reject overflowing sizes and handle deterministic failure paths.",
      "Build a growable array and understand the matching string-builder pattern.",
      "Distinguish a C pointer and allocated object from a virtual page, physical frame and page-table mapping."
    ],
    "practice": "grow",
    "topics": {
      "1": {
        "intro": "An ordinary local array has automatic storage, so its lifetime ends when execution leaves its block. Use dynamic allocation when the lifetime needs to continue until an explicit release. A host virtual mapping provides byte storage; its existence alone does not establish the lifetime of a C object.",
        "explanation": "<code>malloc</code> requests a number of bytes. It returns NULL on failure. Here <code>count * sizeof *values</code> computes space for count ints. The storage starts with indeterminate contents. The program checks for failure, writes each element before reading it and calls free after the final access. The owner is the code responsible for that release. The pointer variable and the allocated object have different lifetimes. On a typical OS, an address used by the process is virtual. An allocator may reuse existing mapped storage. <a href=\"#/architecture/virtual\">Follow virtual address translation</a> after the original example; the model maps invented addresses independently of this C program.",
        "code": "#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n    size_t count = 5;\n    int *values = malloc(count * sizeof *values);\n    if (values == NULL) return 1;\n    int total = 0;\n    for (size_t i = 0; i < count; i++) {\n        values[i] = (int)i + 1;\n        total += values[i];\n    }\n    printf(\"%d\\n\", total);\n    free(values);\n    return 0;\n}\n",
        "expected": "15",
        "walkthrough": "The program asks for space for five ints, then fills them with 1 through 5 and adds them to total. printf reads total. free ends the allocation’s lifetime after the loop is done with it. The local pointer variable has its own lifetime.",
        "pitfall": "A pointer to an ordinary local array loses its valid target when execution leaves the array’s block. An allocated object has a separate lifetime, so its owner must release it.",
        "question": "Does malloc initialize every int to zero?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "The bytes have indeterminate contents until you establish values in them.",
        "tryit": "In main.c, move free(values); to immediately before printf, after the loop. Predict the result. Choose Run code and check Console. Explain which object printf reads after the allocation is released.",
        "input": "",
        "runtime": "browser",
        "prediction": "What can the program still print if it releases the allocation after summing the elements?",
        "extension": "With free above printf, change count from 5 to 3. Predict the new total, run and explain why no array access happens after free."
      },
      "2": {
        "intro": "Use calloc to allocate and zero the bytes of an array. Use realloc to request a new size and keep a live pointer until you know whether the request succeeded. A successful reallocation may move an object; the translation model does not predict allocator decisions.",
        "explanation": "For a nonzero size, <code>realloc</code> preserves the earlier contents up to the smaller of the old and new sizes on success. The returned pointer identifies the replacement allocation. Use that pointer for future access, even if the allocation stayed at the same address. On failure the original allocation stays live. Save the result in a temporary pointer to keep both outcomes usable. Whether realloc returns a different address or the same one, C lifetime and ownership rules apply. A changed pointer value does not tell you which physical frame backs the replacement.",
        "code": "#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n    int *values = calloc(3, sizeof *values);\n    if (!values) return 1;\n    printf(\"first=%d\\n\", values[0]);\n    int *grown = realloc(values, 6 * sizeof *values);\n    if (!grown) { free(values); return 1; }\n    values = grown;\n    for (int i = 3; i < 6; i++) values[i] = i + 1;\n    printf(\"last=%d\\n\", values[5]);\n    free(values);\n    return 0;\n}\n",
        "expected": "first=0\nlast=6",
        "walkthrough": "calloc gives the three ints an initial value of zero. When growth succeeds, values is updated to the replacement allocation, and the loop initializes the newly added indexes 3, 4 and 5. Console prints first=0 and last=6. If realloc fails, the original storage remains live. The failure branch releases it and returns 1.",
        "pitfall": "Writing values = realloc(values, bytes) directly can lose the only pointer to the old allocation when realloc returns NULL.",
        "question": "When a nonzero realloc request fails, who still owns the original allocation?",
        "choices": [
          "The caller",
          "Nobody: it was automatically freed"
        ],
        "answer": 0,
        "why": "Failure preserves the original allocation and its contents.",
        "tryit": "In main.c, add values[0] = 12; after the first printf. After values = grown;, add printf(\"preserved_first=%d\\n\", values[0]);. Predict the three Console lines for successful growth. Run and identify the preserved value and the newly initialized value.",
        "input": "",
        "runtime": "browser",
        "prediction": "What are the first value before growth and the last value after the loop on a successful run?",
        "extension": "Keep values[0] = 12;. Replace the grown initializer with NULL to simulate failure without calling realloc. Replace the failure block with if (!grown) { printf(\"still_owned=%d\\n\", values[0]); free(values); return 0; }. Predict the output and run. The printed value shows why this branch still needs to release values."
      },
      "3": {
        "intro": "Check that an array’s byte count fits in size_t before calling the allocator. A wrapped byte count can make the requested allocation smaller than the array. Check the C byte count before allocation; an OS page fault is a separate event from a failed allocation request.",
        "explanation": "<code>SIZE_MAX</code> is the largest value of size_t. Divide it by <code>sizeof(int)</code> to get the largest int count that fits the byte calculation. Reject larger counts before multiplying. Handle a zero count according to the function’s contract. The helper returns NULL immediately when fail is true, giving a repeatable failure path without exhausting memory. A size check prevents invalid arithmetic before a request. A successful allocation does not reveal physical page residency, and the simulated failure below does not measure memory pressure or trigger an actual OS fault.",
        "code": "#include <stdio.h>\n#include <stdlib.h>\n#include <stdint.h>\n#include <stdbool.h>\n\nvoid *allocate_for_demo(size_t bytes, bool fail) {\n    if (fail) return NULL;\n    return malloc(bytes);\n}\n\nint main(void) {\n    size_t count = SIZE_MAX;\n    if (count > SIZE_MAX / sizeof(int)) puts(\"overflow rejected\");\n    int *values = allocate_for_demo(4 * sizeof *values, true);\n    if (!values) puts(\"simulated failure handled\");\n    free(values);\n    return 0;\n}\n",
        "expected": "overflow rejected\nsimulated failure handled",
        "walkthrough": "On the course targets, sizeof(int) exceeds one, so the check rejects count = SIZE_MAX before a multiplication. The separate request for four ints passes true to the helper and gets NULL. free(NULL) is allowed and has no effect.",
        "pitfall": "Do not deliberately consume the machine’s memory to test failure handling. It is unreliable and can disrupt other work. Also distinguish arithmetic validation from the allocator’s own ability to satisfy a valid request.",
        "question": "Should count * sizeof(int) be evaluated before checking for size overflow?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "For this course target, an oversized size_t product can wrap. Comparing against the quotient before multiplying prevents an incorrect byte count.",
        "tryit": "In main.c, change the last argument of allocate_for_demo to false. Replace the if line with if (!values) puts(\"allocation failed\"); else { values[0] = 5; printf(\"allocated=%d\\n\", values[0]); }. Keep free(values); after both branches. Predict the output if the small request succeeds. Run and identify the bound check that still rejects SIZE_MAX.",
        "input": "",
        "runtime": "browser",
        "prediction": "What two messages will the starter print, and which one comes from deliberately bypassing malloc?",
        "extension": "Restore the starter. Change count to SIZE_MAX / sizeof(int); and predict whether overflow rejected appears. Then add + 1 to the initializer and run again. Both edits test the comparison without attempting a large allocation.",
        "exampleTable": {
          "caption": "An illustrative byte limit of 255 with four bytes per element",
          "headings": [
            "Element count",
            "Bytes needed",
            "Representable?"
          ],
          "rows": [
            [
              "63",
              "252",
              "Yes"
            ],
            [
              "64",
              "256",
              "No"
            ]
          ]
        }
      },
      "4": {
        "intro": "Ownership is a program convention explaining who releases an allocation. Copying a pointer does not copy the allocation or create another independent owner. A cached translation cannot make a dangling C pointer valid again.",
        "explanation": "A borrowed pointer lets a function access an object during a stated period. The caller keeps responsibility for that object. <code>copy_text</code> borrows source during the call. It returns a separate allocation on success and transfers responsibility for releasing the copy to the caller. Two pointer variables may name the same allocated object. Copying a pointer creates neither a second allocation nor a new page-table mapping.",
        "code": "#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nchar *copy_text(const char *source) {\n    size_t bytes = strlen(source) + 1;\n    char *copy = malloc(bytes);\n    if (copy) memcpy(copy, source, bytes);\n    return copy;\n}\n\nint main(void) {\n    char original[] = \"Hi\";\n    char *copy = copy_text(original);\n    if (!copy) return 1;\n    copy[0] = 'B';\n    printf(\"%s %s\\n\", original, copy);\n    free(copy);\n    copy = NULL;\n    return 0;\n}\n",
        "expected": "Hi Bi",
        "walkthrough": "original is a local array. copy_text allocates enough bytes for Hi and its terminator and copies all those bytes. Changing the copy to Bi leaves original as Hi. The caller releases copy after printing both strings and then assigns NULL to the pointer variable.",
        "pitfall": "A leak leaves an allocation unreachable without releasing it. A dangling pointer has lost its live target. A double free tries to release the same allocation a second time. Check that each return path transfers or releases every allocation it owns. Assigning NULL to one pointer leaves other aliases unchanged.",
        "question": "If p and copy are char * variables, does p = copy allocate a second string?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "It copies an address. Both pointers would reach the same allocation.",
        "tryit": "In main.c, change copy[0] from B to P. Predict both strings, run and compare Console. Identify which code allocates the copy and which code must release it.",
        "input": "",
        "runtime": "browser",
        "prediction": "When you change the first character through copy, what will each printed string contain?",
        "extension": "Before copy[0] = 'P'; add char *alias = copy;. Change the assignment to alias[0] = 'P';. Predict both strings and run. Both pointers refer to one allocated string. Keep its single free and use alias only before that call."
      },
      "5": {
        "intro": "Length tells you how many elements are in use. Capacity tells you how many fit in the allocated buffer. A string also needs a byte for its zero terminator. Buffer capacity counts usable elements, not host pages or cache lines.",
        "explanation": "This starter is a builder for a zero-terminated string. It begins with a null pointer, length zero and capacity zero. After initialization, <code>length + 1</code> fits within capacity. append receives the addresses of the pointer, length and capacity so it can update them. It borrows a separate zero-terminated suffix. Keep the suffix outside the builder’s storage because growing can end that storage’s lifetime and memcpy requires disjoint areas. Capacity is an application measure in bytes. The allocator and OS may use other units internally, including virtual pages. A cache line and a database-format page are separate concepts; an allocation can span one or more virtual pages.",
        "code": "#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include <stdint.h>\n#include <stdbool.h>\n\nbool append(char **text, size_t *length, size_t *capacity, const char *suffix) {\n    size_t extra = strlen(suffix);\n    if (*length == SIZE_MAX || extra > SIZE_MAX - *length - 1) return false;\n    size_t needed = *length + extra + 1;\n    if (needed > *capacity) {\n        size_t next = *capacity ? *capacity : 8;\n        while (next < needed) {\n            if (next > SIZE_MAX / 2) { next = needed; break; }\n            next *= 2;\n        }\n        char *grown = realloc(*text, next);\n        if (!grown) return false;\n        *text = grown;\n        *capacity = next;\n    }\n    memcpy(*text + *length, suffix, extra + 1);\n    *length += extra;\n    return true;\n}\n\nint main(void) {\n    char *text = NULL;\n    size_t length = 0, capacity = 0;\n    if (!append(&text, &length, &capacity, \"hello\") ||\n        !append(&text, &length, &capacity, \" C\")) {\n        free(text);\n        return 1;\n    }\n    printf(\"%s\\nlength=%zu fits=%d\\n\", text, length, capacity >= length + 1);\n    free(text);\n    return 0;\n}\n",
        "expected": "hello C\nlength=7 fits=1",
        "walkthrough": "The helper checks the addition before computing needed. It grows through a temporary pointer when needed exceeds capacity. A failed request leaves the previous bytes, length and capacity intact. After securing room, memcpy copies the suffix and its terminating zero over the previous terminator, and the helper updates length. The original first append needs six bytes and chooses capacity 8. The second needs eight bytes total and fits without another allocation.",
        "pitfall": "Capacity is not the number of initialized elements. Never traverse unused capacity as though it were meaningful content, and never discard the owner on a failed growth request.",
        "question": "For a string of length 7, what minimum capacity is needed?",
        "choices": [
          "7",
          "8"
        ],
        "answer": 1,
        "why": "The terminator needs one additional char element.",
        "tryit": "In main.c, replace the second append argument \" C\" with \" C17\". Replace the final printf with printf(\"%s\\nlength=%zu capacity=%zu\\n\", text, length, capacity);. Predict the string, length and capacity. Run, then restore only the suffix to \" C\" and compare the two runs.",
        "input": "",
        "runtime": "browser",
        "extension": "Keep the printf that displays capacity. Compare second suffixes \"\", \" C\" and \" C!\". Predict which one first grows the capacity and use Console to check. The growable integer array in chapter practice tracks its length and capacity in elements and has no string terminator.",
        "prediction": "How many bytes are in use after each append, including the terminator? Does the second append require more capacity?",
        "sourceTrace": {
          "title": "Follow the original builder",
          "scope": "These steps show the original successful run. Run code to check changes or simulated failures.",
          "stateLabels": [
            "String bytes",
            "Length",
            "Capacity"
          ],
          "steps": [
            {
              "line": 29,
              "what": "Initialize an empty builder.",
              "why": "The pointer is NULL, so the two sizes start at zero.",
              "output": "",
              "values": [
                "",
                "0",
                "0"
              ]
            },
            {
              "line": 17,
              "what": "Request space for the first append.",
              "why": "hello needs six bytes with the terminator. The initial capacity choice is eight.",
              "output": "",
              "values": [
                "",
                "0",
                "0"
              ]
            },
            {
              "line": 20,
              "what": "Save capacity 8.",
              "why": "The caller can now write within eight allocated bytes.",
              "output": "",
              "values": [
                "",
                "0",
                "8"
              ]
            },
            {
              "line": 23,
              "what": "Record five bytes of content.",
              "why": "The copied bytes include a zero terminator at index 5.",
              "output": "",
              "values": [
                "hello\\0",
                "5",
                "8"
              ]
            },
            {
              "line": 10,
              "what": "Calculate the second append’s space requirement.",
              "why": "Five current bytes, two suffix bytes and the terminator need eight bytes. The request fits.",
              "output": "",
              "values": [
                "hello\\0",
                "5",
                "8"
              ]
            },
            {
              "line": 23,
              "what": "Record seven bytes of content.",
              "why": "The suffix starts where the previous terminator was. Its own terminator lands at index 7.",
              "output": "",
              "values": [
                "hello C\\0",
                "7",
                "8"
              ]
            },
            {
              "line": 35,
              "what": "Print the string, length and fit check.",
              "why": "The allocated space includes the terminator.",
              "output": "hello C\nlength=7 fits=1",
              "values": [
                "hello C\\0",
                "7",
                "8"
              ]
            },
            {
              "line": 36,
              "what": "Release the allocated storage.",
              "why": "The program is finished with the builder’s contents.",
              "output": "hello C\nlength=7 fits=1",
              "values": [
                "",
                "7",
                "8"
              ]
            }
          ]
        }
      }
    },
    "practiceIntro": "Allocate and release an array in the square-number exercise. Then practise growing an integer buffer while keeping length and capacity separate. Keep length, capacity and lifetime separate from the OS mapping granularity."
  },
  "structured-data": {
    "intro": "Group related values into records and connect records with pointers. Inspect a struct’s layout, then find and update records in a collection. This chapter builds on arrays, pointers and ownership. Use measured record sizes and a separate cache model to reason about access order without assuming hardware timing.",
    "outcomes": [
      "Choose fields, tags, and ownership rules for records.",
      "Inspect padding without treating memory layout as a file format.",
      "Find and update records while respecting collection lifetime."
    ],
    "practice": "records",
    "topics": {
      "1": {
        "intro": "A struct groups fields into one object with a defined type. Each field has a name and type, so a record can express more meaning than parallel arrays with matching indexes. A layout includes embedded members; a pointer member does not embed the object it points to.",
        "explanation": "<code>struct Row</code> defines the integer id and the character array name. These named parts are members. Use a dot to access row.id or row.name. A designated initializer selects a member by name, as in <code>.id = 1</code>. Unspecified members receive the initialization used for static storage, such as zero for an omitted int. Assigning one Row to another copies its member values, including the elements of its embedded array.",
        "code": "#include <stdio.h>\n\nstruct Row { int id; char name[32]; };\n\nint main(void) {\n    struct Row row = {.id = 1, .name = \"Ada\"};\n    struct Row copy = row;\n    copy.id = 2;\n    printf(\"%d | %s\\n%d | %s\\n\", row.id, row.name, copy.id, copy.name);\n    return 0;\n}\n",
        "expected": "1 | Ada\n2 | Ada",
        "walkthrough": "row starts with id 1 and the string Ada. The initialization of copy makes another row object with its own name array. Assigning 2 to copy.id leaves row.id at 1. The two local objects remain alive through the printf.",
        "pitfall": "An embedded array is part of the struct. If a struct has a pointer member, a struct assignment copies the address and both pointers can reach the same object. To make an independent copy of dynamically allocated data, copy the bytes into a separate allocation and document who frees it.",
        "question": "Does struct assignment automatically duplicate a heap string reached by a pointer member?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Pointer members are copied as values; the pointed-to allocation is not duplicated.",
        "tryit": "In main.c, add copy.name[0] = 'E'; after copy.id = 2;. Predict both lines, then choose Run code. Compare the IDs and names in Console and explain which object each assignment changes.",
        "input": "",
        "runtime": "browser",
        "prediction": "After the edit to copy.name, what ID and name will each row print?",
        "exampleTable": {
          "caption": "The two row objects after changing copy.id",
          "headings": [
            "Object",
            "id",
            "Beginning of its name array"
          ],
          "rows": [
            [
              "row",
              "1",
              "A, d, a, \\0"
            ],
            [
              "copy",
              "2",
              "A, d, a, \\0"
            ]
          ]
        },
        "extension": "Keep the first edit and add row.name[1] = 'l'; after it. Predict both lines and run. Identify which array each assignment reaches."
      },
      "2": {
        "intro": "An enum names a set of integer choices. A union lets several member types use overlapping storage. A tagged union pairs that storage with a tag field that tells the program which member holds the intended value. This application tag names a payload choice; it is different from a cache tag that identifies a modeled memory block.",
        "explanation": "Kind names NUMBER and TEXT. <code>typedef</code> gives the struct the name Value. It holds a Kind tag and a union named data. NUMBER goes with data.number. TEXT goes with data.text pointing to a valid string. This rule is an invariant because it must hold whenever show reads the two fields. The text literal lives for the whole program.",
        "code": "#include <stdio.h>\n\ntypedef enum { NUMBER, TEXT } Kind;\ntypedef struct {\n    Kind kind;\n    union { int number; const char *text; } data;\n} Value;\n\nvoid show(Value value) {\n    switch (value.kind) {\n        case NUMBER: printf(\"number=%d\\n\", value.data.number); break;\n        case TEXT: printf(\"text=%s\\n\", value.data.text); break;\n    }\n}\n\nint main(void) {\n    Value value = {.kind = NUMBER, .data.number = 7};\n    show(value);\n    value.kind = TEXT;\n    value.data.text = \"Ada\";\n    show(value);\n    return 0;\n}\n",
        "expected": "number=7\ntext=Ada",
        "walkthrough": "The first initializer sets the tag to NUMBER and stores 7. show gets a copy of the Value and selects the NUMBER case. The next two assignments prepare a matching TEXT tag and text pointer before the second call. show copies the pointer value when copying the struct. The string literal itself stays in its original storage.",
        "pitfall": "Assigning kind changes just the tag. Prepare the matching payload before passing the Value to show. The example’s contract admits the two named kinds. A parser accepting other values needs to reject them before treating data as a payload.",
        "question": "Which field tells show whether to read value.data.number or value.data.text?",
        "choices": [
          "The tag",
          "The size of the union"
        ],
        "answer": 0,
        "why": "The program’s invariant associates each Kind value with an established payload member.",
        "tryit": "In main.c, change value.data.text = \"Ada\"; to value.data.text = \"Grace\";. Predict the two Console lines and run. Match each line with its tag.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which case of show handles each call after changing the text literal?",
        "extension": "After the second show(value);, add value.kind = NUMBER; value.data.number = 9; show(value);. Predict all three lines and run. Explain why changing both fields matters.",
        "sourceTrace": {
          "title": "Follow the tag and overlapping payload",
          "scope": "These steps show the original calls. Choose Run code to test an edited program.",
          "stateLabels": [
            "kind",
            "Payload for this tag"
          ],
          "steps": [
            {
              "line": 17,
              "what": "Initialize the NUMBER alternative.",
              "why": "The tag and stored integer agree.",
              "output": "",
              "values": [
                "NUMBER",
                "number = 7"
              ]
            },
            {
              "line": 18,
              "what": "Call show with a copy.",
              "why": "The switch selects the NUMBER case and prints the int.",
              "output": "number=7",
              "values": [
                "NUMBER",
                "number = 7"
              ]
            },
            {
              "line": 19,
              "what": "Change kind to TEXT.",
              "why": "The tag now expects a text pointer. The corresponding payload is still being prepared.",
              "output": "number=7",
              "values": [
                "TEXT",
                "Text pointer pending"
              ]
            },
            {
              "line": 20,
              "what": "Store the address of Ada in data.text.",
              "why": "The payload now agrees with the TEXT tag.",
              "output": "number=7",
              "values": [
                "TEXT",
                "text points to Ada"
              ]
            },
            {
              "line": 21,
              "what": "Call show again.",
              "why": "The TEXT case uses the stored pointer to print the string.",
              "output": "number=7\ntext=Ada",
              "values": [
                "TEXT",
                "text points to Ada"
              ]
            }
          ]
        }
      },
      "3": {
        "intro": "A struct can contain unused bytes between members or after the last member. These bytes are padding. Alignment constrains where an object may start. The compiler chooses a valid layout for its target. After measuring the layout, predict how byte offsets select cache sets in the separate cache geometry lesson.",
        "explanation": "<code>sizeof(Row)</code> counts every byte of the struct, including padding. <code>offsetof(Row, count)</code> from stddef.h gives the count member’s byte offset from the start. <code>_Alignof(int)</code> gives the alignment requirement of int. Inspect these quantities on the active target before drawing a byte layout. A file format specifies its field widths and byte order separately.",
        "code": "#include <stdio.h>\n#include <stddef.h>\n\ntypedef struct { char flag; int count; } Row;\n\nint main(void) {\n    printf(\"fields fit=%d\\n\", sizeof(Row) >= sizeof(char) + sizeof(int));\n    printf(\"count aligned=%d\\n\", offsetof(Row, count) % _Alignof(int) == 0);\n    return 0;\n}\n",
        "expected": "fields fit=1\ncount aligned=1",
        "walkthrough": "The first output field checks that the complete struct has storage for both member sizes. The second checks one alignment property: whether the count offset is a multiple of int alignment. Both print 1. Add a printf to see the measured byte sizes and offsets.",
        "pitfall": "Compare member values explicitly for equality. memcmp compares whole bytes, including padding that may differ. Writing a raw struct with fwrite also writes its target-specific representation. The files chapter shows how to encode chosen bytes.",
        "question": "Does sizeof(Row) necessarily equal the sum of its field sizes?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Padding can make the complete object larger.",
        "tryit": "Before return 0; add printf(\"size=%zu offset=%zu alignment=%zu\\n\", sizeof(Row), offsetof(Row, count), _Alignof(int));. Run and record all three quantities. Then change the declaration to typedef struct { int count; char flag; } Row; and run again. Compare size and offset. If size stays the same, locate the padding in each layout.",
        "input": "",
        "runtime": "browser",
        "prediction": "If count moves to the front, must sizeof(Row) also change?",
        "extension": "Keep the added printf. Compare typedef struct { char flag; int count; char state; } Row; with typedef struct { int count; char flag; char state; } Row;. Predict where each layout can place padding. Run both declarations and check the two measured sizes."
      },
      "4": {
        "intro": "A struct can contain a pointer to another object of the same type. This lets objects represent relationships, but each relationship needs a clear ownership and lifetime policy. Following a link does not imply the next object is stored next to the current one.",
        "explanation": "A Node contains a value and a pointer named next. A pointer fits even while the Node type is being defined. The arrow operator reads or writes a member through a pointer: first->value means (*first).value. The expression <code>(Node){.value = 1, .next = second}</code> builds a struct value to assign to the allocated object. A NULL next marks the end of the chain.",
        "code": "#include <stdio.h>\n#include <stdlib.h>\n\ntypedef struct Node { int value; struct Node *next; } Node;\n\nint main(void) {\n    Node *first = malloc(sizeof *first);\n    Node *second = malloc(sizeof *second);\n    if (!first || !second) { free(first); free(second); return 1; }\n    *first = (Node){.value = 1, .next = second};\n    *second = (Node){.value = 2, .next = NULL};\n    printf(\"sum=%d\\n\", first->value + first->next->value);\n    while (first) {\n        Node *next = first->next;\n        free(first);\n        first = next;\n    }\n    return 0;\n}\n",
        "expected": "sum=3",
        "walkthrough": "first points to the node storing 1. Its next leads to the node storing 2. first->next->value follows that reference and reads 2. To release the nodes, the loop saves the current next pointer while the node is alive, frees the node, then continues at the saved next. If either allocation fails, the early branch calls free for each result. free(NULL) has no effect.",
        "pitfall": "Reads from a node after free have undefined behavior. Save the successor while the node is live. Copying a Node by value copies the next pointer and gives another way to reach the same successor.",
        "question": "When must the loop read the next pointer?",
        "choices": [
          "Before freeing the current node",
          "After freeing the current node"
        ],
        "answer": 0,
        "why": "Accessing a member requires the current node to still be alive.",
        "tryit": "In main.c, set .value = 20 in the second node initializer. Predict sum=, then run and check Console. Follow first->next->value to the changed field, then trace the two cleanup iterations.",
        "input": "",
        "runtime": "browser",
        "prediction": "What sum will the starter print, and which node will each cleanup iteration release?",
        "extension": "Restore the starter. Set the second allocation’s initializer to NULL. Inside the early failure branch, add puts(\"allocation failed\"); before the calls to free. Change that branch to return 0 after cleanup so you can inspect the message. Run and identify which pointer still needs to be released.",
        "sourceTrace": {
          "title": "Follow the two cleanup iterations",
          "scope": "The model follows the original successful run. The names node 1 and node 2 stand for allocations.",
          "stateLabels": [
            "Node reached by first",
            "Saved successor",
            "Live nodes"
          ],
          "steps": [
            {
              "line": 11,
              "what": "Finish the two-node chain.",
              "why": "first reaches node 1. Its next reaches node 2, whose next is NULL.",
              "output": "",
              "values": [
                "Node 1",
                "",
                "1 and 2"
              ]
            },
            {
              "line": 12,
              "what": "Read and print the sum.",
              "why": "The two nodes are still live when main reads their values.",
              "output": "sum=3",
              "values": [
                "Node 1",
                "",
                "1 and 2"
              ]
            },
            {
              "line": 14,
              "what": "Save the address of node 2.",
              "why": "Read the next member while node 1 exists.",
              "output": "sum=3",
              "values": [
                "Node 1",
                "Node 2",
                "1 and 2"
              ]
            },
            {
              "line": 15,
              "what": "Release node 1.",
              "why": "The saved pointer still reaches the separate live node 2.",
              "output": "sum=3",
              "values": [
                "",
                "Node 2",
                "2"
              ]
            },
            {
              "line": 16,
              "what": "Advance to node 2.",
              "why": "Assign the saved pointer to first for the next iteration.",
              "output": "sum=3",
              "values": [
                "Node 2",
                "Node 2",
                "2"
              ]
            },
            {
              "line": 14,
              "what": "Save node 2’s next value.",
              "why": "NULL marks the end of the chain.",
              "output": "sum=3",
              "values": [
                "Node 2",
                "NULL",
                "2"
              ]
            },
            {
              "line": 15,
              "what": "Release node 2.",
              "why": "Both allocations have been released.",
              "output": "sum=3",
              "values": [
                "",
                "NULL",
                ""
              ]
            },
            {
              "line": 16,
              "what": "Assign NULL to first.",
              "why": "The loop test will stop before another member access.",
              "output": "sum=3",
              "values": [
                "NULL",
                "NULL",
                ""
              ]
            }
          ]
        }
      },
      "5": {
        "intro": "Find a row by ID and update its score when the row exists. The helper returns a borrowed pointer into the existing collection. An array of records has a fixed element stride; later database scans use this fact when comparing access orders.",
        "explanation": "<code>find</code> checks count initialized rows in order. It returns the address of the first match, or NULL if every ID differs. The caller checks the result before assigning through it. The returned pointer is valid while that row remains alive at that location. Resizing the underlying array can end the old storage’s lifetime. Moving rows within it can change which logical row occupies a location.",
        "code": "#include <stdio.h>\n\ntypedef struct { int id; char name[32]; int score; } Row;\n\nRow *find(Row *rows, size_t count, int id) {\n    for (size_t i = 0; i < count; i++) {\n        if (rows[i].id == id) return &rows[i];\n    }\n    return NULL;\n}\n\nint main(void) {\n    Row rows[] = {{1, \"Ada\", 80}, {2, \"Grace\", 90}};\n    Row *found = find(rows, 2, 2);\n    if (found) found->score = 99;\n    printf(\"%s %d\\n\", rows[1].name, rows[1].score);\n    return 0;\n}\n",
        "expected": "Grace 99",
        "walkthrough": "ID 2 belongs to Grace at index 1. find returns that row’s address. The assignment through found changes the score at rows[1] to 99. The returned pointer borrows the existing array member, so responsibility for storage stays with the caller. With a missing ID, the conditional skips the write.",
        "pitfall": "Give the helper a count within the number of initialized rows in the array. Keep its borrowed result only while the row locations are stable. State which operations can move or release rows.",
        "question": "When find returns a pointer into the caller’s automatic rows array, should the caller free that pointer?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "It designates an element inside an existing array, not an independently owned allocation.",
        "tryit": "In main.c, change find(rows, 2, 2) to find(rows, 2, 3). Predict the name and score that Console will show. Run and use the return value of find to explain whether the write runs.",
        "input": "",
        "runtime": "browser",
        "prediction": "What score will Grace keep if the lookup requests an absent ID?",
        "extension": "Add printf(\"found=%d\\n\", found != NULL); before the final printf. Compare find(rows, 2, 2), find(rows, 2, 1), and find(rows, 0, 2). Predict both fields and explain why the zero-count call checks no row."
      }
    },
    "practiceIntro": "Use the readings to update a bounded name in a record. Check that an absent ID or invalid name leaves the collection intact."
  },
  "larger-programs": {
    "intro": "Split a program into source files and headers. Build them together, control which names the files share, and state what functions own or return on failure. This chapter builds on prototypes, structs, pointers and ownership. Use LIBRARY and SYNOPSIS in a C manual to distinguish a declaration from its linked implementation.",
    "outcomes": [
      "Separate header declarations from source definitions.",
      "Explain internal/external linkage, include guards, and configuration.",
      "Implement and test a small owned-record module across multiple files.",
      "Read a documented header and library requirement and distinguish an actual compile diagnostic from a link diagnostic."
    ],
    "nativePractice": {
      "id": "record-store",
      "title": "Build an owned record-store module"
    },
    "topics": {
      "1": {
        "intro": "A header describes an interface that several source files can use. Compile the implementation and caller separately, then combine their compiled code.",
        "explanation": "Preprocessing a source file and its included headers produces a translation unit. Compile each unit and link the results. Both main.c and operations.c include operations.h so the compiler can check the function declaration and definition against the same header. The declaration gives the name, parameter type and return type. The definition provides the function body. Compare <a href=\"#/manual/printf.3/LIBRARY\">printf(3), LIBRARY</a> (libc, -lc) with <a href=\"#/manual/sqrt.3/LIBRARY\">sqrt(3), LIBRARY</a> (libm, -lm). A usual C compiler driver already links the standard C runtime and libc. A native Linux toolchain may require an explicit extra library option such as -lm. Read <a href=\"#/manual/sqrt.3/SYNOPSIS\">sqrt(3), SYNOPSIS</a> for math.h and double sqrt(double x). Include the header to compile against its declaration; a header alone does not supply the external definition.",
        "code": "#include <stdio.h>\n#include \"operations.h\"\n\nint main(void) {\n    printf(\"%d\\n\", twice(21));\n    return 0;\n}\n",
        "expected": "42",
        "walkthrough": "main.c calls twice(21). operations.h declares twice, and operations.c defines it. Run code builds both source files in the inline runner. In the usual native build, compiling main.c to an object file succeeds, then linking needs the compiled definition of twice.",
        "pitfall": "Do not include operations.c into main.c to simulate a module boundary. Include the header and compile the implementation separately.",
        "question": "Which file belongs in an #include in the caller?",
        "choices": [
          "operations.h",
          "operations.c"
        ],
        "answer": 0,
        "why": "The public header describes the interface; the implementation is a separately compiled translation unit.",
        "tryit": "Choose operations.c above the editor. In twice, change return value * 2; to return value * 3;. Predict Console, then choose Run code. Identify which file supplies the changed behavior.",
        "input": "",
        "runtime": "native",
        "files": {
          "operations.h": "#ifndef OPERATIONS_H\n#define OPERATIONS_H\nint twice(int value);\n#endif\n",
          "operations.c": "#include \"operations.h\"\n\nint twice(int value) {\n    return value * 2;\n}\n",
          "main.c": "#include <stdio.h>\n#include \"operations.h\"\n\nint main(void) {\n    printf(\"%d\\n\", twice(21));\n    return 0;\n}\n"
        },
        "browser": {
          "note": "Run here, or use Browser Linux for a full GCC build."
        },
        "prediction": "What will change in Console when the definition changes and main.c stays the same?",
        "extension": "In the Browser Linux terminal, run cd ~/work/c-foundry/native/examples/larger-programs-1. Run gcc -std=c17 -c main.c -o /tmp/c-foundry-main.o to compile just the caller. Try gcc /tmp/c-foundry-main.o -o /tmp/c-foundry-twice and read the linker diagnostic. Run gcc -std=c17 /tmp/c-foundry-main.o operations.c -o /tmp/c-foundry-twice and then /tmp/c-foundry-twice. Explain what the second source file supplies. Optional documentation transfer: after testing the original multi-file example, open sqrt(3), LIBRARY and SYNOPSIS. Select main.c and use Editor tools → Export to save its current draft. Copy the complete program below into main.c only. Predict and run, then change x from 81.0 to 49.0 and to 0.0. Paste the exported caller back when finished so other source-file drafts stay intact. In Browser Linux, from /root/work/c-foundry run python3 tools/check_math_link.py --compiler gcc, then repeat with clang. This checker uses isolated scratch files and strict C17 at -O0 with -fno-builtin-sqrt to keep a real external call. It first compiles a copy missing math.h (read the compiler diagnostic), then compiles with the header, links the object without -lm and reports the actual outcome, and finally links with -lm and checks all three outputs. In the recorded native GCC x86-64 Linux run, linking without -lm failed. The prepared Browser Linux guest resolved sqrt without -lm with both GCC and Clang. All three compiler runs linked successfully with the documented -lm. Observe your own toolchain rather than assume failure. To reproduce the documented working link in your own scratch directory, use work=$(mktemp -d), then cp native/demos/math-link.c \"$work/main.c\", then gcc -std=c17 -O0 -fno-builtin-sqrt -c \"$work/main.c\" -o \"$work/main.o\", then gcc \"$work/main.o\" -lm -o \"$work/program\", then \"$work/program\". The driver option follows the object that needs its symbol. The checker does not edit your course files. The inline browser runner chooses its own WebAssembly library/link options; it is not this Linux experiment.",
        "extensionCode": "#include <stdio.h>\n#include <math.h>\n\nint main(void) {\n    double x = 81.0;\n    double root = sqrt(x);\n    printf(\"root=%.1f\\n\", root);\n    return 0;\n}\n"
      },
      "2": {
        "intro": "Linkage determines whether declarations refer to the same object or function. Scope controls where a name is visible. Storage duration controls how long an object exists.",
        "explanation": "<code>extern int operations;</code> in counter.h lets other translation units name operations. counter.c defines that object once with <code>int operations = 0;</code>. At file scope, <code>static int private_count;</code> gives private_count internal linkage. Other translation units can use read_private to obtain its value. Both counters have static storage duration and live for the whole program. An external function declaration permits compilation of a call but the implementation must be supplied during linking. In the sqrt transfer, the math.h declaration and the actual provider of sqrt are distinct. A missing declaration is a compile problem; an unresolved symbol after a successful compile is a link problem. Read the actual diagnostic to distinguish them.",
        "code": "#include <stdio.h>\n#include \"counter.h\"\n\nint main(void) {\n    tick();\n    tick();\n    printf(\"calls=%d private=%d\\n\", operations, read_private());\n    return 0;\n}\n",
        "expected": "calls=2 private=2",
        "walkthrough": "Both counters start at zero. Each tick increments both. main reads operations through the declaration in counter.h and obtains private_count by calling read_private. The header supplies a declaration of operations. Its one definition is in counter.c.",
        "pitfall": "Defining a shared mutable global in a header can produce multiple definitions at link time. Prefer module functions when they make state ownership clearer.",
        "question": "How many source files should define the exported operations object?",
        "choices": [
          "Exactly one",
          "Every file that includes the header"
        ],
        "answer": 0,
        "why": "The extern declaration may appear in several translation units. The used external object has one definition in the program.",
        "tryit": "Choose main.c above the editor. Insert tick(); immediately before printf. Predict calls= and private=, then choose Run code. Which counter does main name directly, and which does it read through a function?",
        "input": "",
        "runtime": "native",
        "files": {
          "counter.h": "#ifndef COUNTER_H\n#define COUNTER_H\nextern int operations;\nvoid tick(void);\nint read_private(void);\n#endif\n",
          "counter.c": "#include \"counter.h\"\n\nint operations = 0;\nstatic int private_count;\n\nvoid tick(void) { operations++; private_count++; }\nint read_private(void) { return private_count; }\n",
          "main.c": "#include <stdio.h>\n#include \"counter.h\"\n\nint main(void) {\n    tick();\n    tick();\n    printf(\"calls=%d private=%d\\n\", operations, read_private());\n    return 0;\n}\n"
        },
        "browser": {
          "note": "Run here, or use Browser Linux for a full GCC build."
        },
        "prediction": "What values reach Console after a third tick, and how does main read each one?",
        "extension": "Restore the starter. In main.c, add extern int private_count; before main. Replace read_private() in the printf call with private_count. Choose Run code and read the diagnostic. Restore the starter and run again. Explain why this declaration in main.c has no matching external definition."
      },
      "3": {
        "intro": "The preprocessor handles directives before ordinary C compilation. This example uses a guard to process the contents of a header once per translation unit.",
        "explanation": "<code>#ifndef SCALE_H</code> checks whether the preprocessing macro SCALE_H exists. The first inclusion defines it and supplies the body. A later inclusion in the same translation unit skips that body. The inner guard supplies the default FACTOR only when there is no earlier definition. A macro gives a name to a preprocessing replacement. <code>static</code> gives the function scale internal linkage. Some Linux manual SYNOPSIS sections also list feature-test macros for a particular libc. For example, <a href=\"#/manual/sqrt.3/SYNOPSIS\">sqrt(3), SYNOPSIS</a> lists glibc conditions for sqrtf and sqrtl, not for the basic sqrt used in the earlier transfer. The referenced <a href=\"#/manual/feature_test_macros.7\">feature_test_macros(7)</a> is included. Such macros affect declarations exposed by headers; they do not supply a linked function body. Part 7 revisits portable feature detection and version contracts.",
        "code": "#include <stdio.h>\n#include \"scale.h\"\n#include \"scale.h\"\n\nint main(void) {\n    printf(\"%d\\n\", scale(7));\n    return 0;\n}\n",
        "expected": "21",
        "walkthrough": "main.c includes scale.h twice. Preprocessing leaves one function definition. With FACTOR set to 3, scale(7) returns 21. Another source file including scale.h would get its own internal definition of scale. The compiler can choose whether a call turns into inline machine instructions.",
        "pitfall": "A guard applies within one translation unit. Put the declaration of an ordinary external function in the shared header and put its one definition in a source file.",
        "question": "Does an include guard protect against every linker multiple-definition problem?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "It prevents repetition within one translation unit; separate translation units still need a correct linkage design.",
        "tryit": "Choose scale.h above the editor. Replace #define FACTOR 3 with #define FACTOR 4. Predict the output and choose Run code. Explain how the two includes use the changed header.",
        "input": "",
        "runtime": "native",
        "files": {
          "scale.h": "#ifndef SCALE_H\n#define SCALE_H\n#ifndef FACTOR\n#define FACTOR 3\n#endif\nstatic inline int scale(int value) { return value * FACTOR; }\n#endif\n",
          "main.c": "#include <stdio.h>\n#include \"scale.h\"\n#include \"scale.h\"\n\nint main(void) {\n    printf(\"%d\\n\", scale(7));\n    return 0;\n}\n"
        },
        "browser": {
          "note": "Run here, or use Browser Linux for a full GCC build."
        },
        "prediction": "What will Console show after you change the default factor?",
        "extension": "In Browser Linux, run cd ~/work/c-foundry/native/examples/larger-programs-3. Enter gcc -E -P main.c | grep \"static inline int scale\" to find the single definition. Then enter gcc -std=c17 -DFACTOR=5 main.c -o /tmp/c-foundry-scale and /tmp/c-foundry-scale. The guest files begin with the original header. Explain why the command-line macro takes precedence over its default."
      },
      "4": {
        "intro": "A function pointer identifies a function of a compatible type. A callback is a function you supply for another component to call through that pointer.",
        "explanation": "<code>qsort</code> calls the comparison function you supply. It passes each element’s address as a const void pointer. compare_ints converts each address to const int * because the elements are ints. A negative result places a before b, zero makes them compare equal, and a positive result places a after b. Pass the array’s element count and size to qsort, and use the required callback type. Open <a href=\"#/manual/qsort.3/SYNOPSIS\">qsort(3), SYNOPSIS</a>. The standard-library header is stdlib.h, and the comparison callback receives two const void pointers and returns int. Match the documented function-pointer type rather than casting an incompatible function. The <a href=\"#/manual/qsort.3/DESCRIPTION\">DESCRIPTION</a> section explains the negative, zero and positive contract.",
        "code": "#include <stdio.h>\n#include <stdlib.h>\n\nint compare_ints(const void *left, const void *right) {\n    int a = *(const int *)left;\n    int b = *(const int *)right;\n    return (a > b) - (a < b);\n}\n\nint main(void) {\n    int values[] = {7, -3, 0, 7};\n    qsort(values, 4, sizeof values[0], compare_ints);\n    for (size_t i = 0; i < 4; i++) printf(\"%s%d\", i ? \" \" : \"\", values[i]);\n    puts(\"\");\n    return 0;\n}\n",
        "expected": "-3 0 7 7",
        "walkthrough": "The expressions a > b and a < b each yield 0 or 1. Their difference gives the comparison sign using only those small values. qsort uses a consistent order to place the integers. The C interface leaves the sorting algorithm and the relative order of equal elements to the implementation.",
        "pitfall": "Subtracting a and b can overflow for extreme ints. Subtract their comparison results instead. Supply a compatible callback type so the library calls it with the correct arguments.",
        "question": "Why would return a - b be unsafe for a comparator that must support every int pair?",
        "choices": [
          "It can overflow",
          "qsort only accepts positive results"
        ],
        "answer": 0,
        "why": "A comparator should handle every supported int pair without undefined signed overflow.",
        "tryit": "In compare_ints, replace return (a > b) - (a < b); with return (a < b) - (a > b);. Predict the four values and choose Run code. Check where both copies of 7 appear.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run here, or use Browser Linux for a full GCC build."
        },
        "prediction": "How will reversing the comparison order move the four values, including both copies of 7?",
        "exampleTable": {
          "caption": "Comparison signs in the original comparator",
          "headings": [
            "Relationship",
            "a > b",
            "a < b",
            "Result"
          ],
          "rows": [
            [
              "a < b",
              "0",
              "1",
              "-1"
            ],
            [
              "a == b",
              "0",
              "0",
              "0"
            ],
            [
              "a > b",
              "1",
              "0",
              "1"
            ]
          ]
        },
        "extension": "Restore the starter. Add #include <limits.h> and use {INT_MAX, INT_MIN, 0, INT_MAX} for values. Predict the order and run. Reverse the comparator again and run. The printed integer bounds depend on the target."
      },
      "5": {
        "intro": "A usable interface explains more than parameter types. State what it borrows, what it owns, how it reports failure, and what its outputs mean after failure.",
        "explanation": "A contract states the inputs a caller provides and the results the function promises. copy_name borrows a valid terminated source and writes through the caller’s pointer slot. If out is NULL, it returns BAD_INPUT. For a valid output slot, it first stores NULL. A null source gives BAD_INPUT and a failed allocation gives NO_MEMORY. On OK, the slot points to a new allocation whose owner must free it. This interface uses its own Status values, not errno. Check the returned status first; a nonzero errno left by an unrelated call would tell you nothing about copy_name. BAD_INPUT needs a corrected argument; NO_MEMORY can be propagated to a caller that owns the recovery decision. Do not retry either unconditionally. For a documented POSIX stream failure, save the actual error before cleanup as shown in <a href=\"#/chapter/files-bytes/1\">Text and binary file I/O</a>. A successful compile and link do not establish a function’s runtime contract. Use the manual’s DESCRIPTION and RETURN VALUE for a library function, and its documented failure conditions for the actual interface. The project below has an application contract written in its header; a caller uses its own Status values rather than importing a different API’s error rule.",
        "code": "#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\ntypedef enum { OK, BAD_INPUT, NO_MEMORY } Status;\n\nStatus copy_name(const char *source, char **out) {\n    if (!out) return BAD_INPUT;\n    *out = NULL;\n    if (!source) return BAD_INPUT;\n    size_t bytes = strlen(source) + 1;\n    char *copy = malloc(bytes);\n    if (!copy) return NO_MEMORY;\n    memcpy(copy, source, bytes);\n    *out = copy;\n    return OK;\n}\n\nint main(void) {\n    char *name = NULL;\n    Status result = copy_name(\"Ada\", &name);\n    if (result != OK) return 1;\n    printf(\"%s\\n\", name);\n    free(name);\n    name = NULL;\n    printf(\"bad input=%d\\n\", copy_name(NULL, &name) == BAD_INPUT);\n    return 0;\n}\n",
        "expected": "Ada\nbad input=1",
        "walkthrough": "name begins as NULL. The first call returns OK and writes the address of its own copy of Ada into name. main prints that string and releases it, then resets name to NULL. The next call uses a null source and returns BAD_INPUT. The status line reports that result. An additional check can confirm that the output slot holds NULL.",
        "pitfall": "Use an output slot that can safely be overwritten. Release any allocation it already owns first, or use a separate slot. A present source must point to a valid terminated string. Do not replace an explicit application status with errno or report success after a failed operation.",
        "question": "Which returned status transfers ownership of a newly allocated string through the output slot?",
        "choices": [
          "OK",
          "BAD_INPUT",
          "NO_MEMORY"
        ],
        "answer": 0,
        "why": "OK means the output slot points to the allocated copy. The caller takes responsibility for freeing it.",
        "tryit": "Change copy_name(\"Ada\", &name) to copy_name(\"Grace\", &name). Predict and run. After the bad input printf, add printf(\"output_null=%d\\n\", name == NULL);. Run again and identify which result transferred a copy that needed free.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run here, or use the native command below with your own C toolchain."
        },
        "extension": "After the output_null check, add printf(\"slot_missing=%d\\n\", copy_name(\"Ada\", NULL) == BAD_INPUT);. Run and identify which argument prevents this call from writing an output. The chapter’s Browser Linux project uses a separately compiled caller to check its record-store contract.",
        "prediction": "What will the two calls report after changing the first source to Grace?",
        "exampleTable": {
          "caption": "Results when the caller provides an output slot",
          "headings": [
            "Result",
            "Value stored through out",
            "Release responsibility"
          ],
          "rows": [
            [
              "OK",
              "Pointer to the new copy",
              "Caller releases the new copy"
            ],
            [
              "BAD_INPUT",
              "NULL for a null source",
              "No new allocation"
            ],
            [
              "NO_MEMORY",
              "NULL",
              "No new allocation"
            ]
          ]
        }
      }
    },
    "practiceIntro": "After practising the interface, open the owned record-store project in Browser Linux. Its separate test program checks the module through its header. Read the public header as the local interface reference: identify declarations and their provider source before running the project checks."
  },
  "files-bytes": {
    "intro": "Read and write C streams, work with bits, and encode records as specified bytes. Build on arrays, unsigned values, ownership, structs and multiple source files. Browser Linux runs the file project and the optional GDB investigation. Export a work archive to keep files from the guest.",
    "outcomes": [
      "Manage FILE resources and distinguish buffering from durability.",
      "Use unsigned masks and explicit endian encoding.",
      "Validate a binary record format with fixtures, malformed input, and native diagnostics."
    ],
    "nativePractice": {
      "id": "binary-record",
      "title": "Build a portable binary record codec"
    },
    "topics": {
      "1": {
        "intro": "A C stream is an interface for reading or writing a sequence of data. A buffer holds bytes temporarily. A FILE * identifies an open stream and lets the program use its buffer and position. This example uses a temporary stream in the Browser Linux POSIX environment; no existing learner file is opened for writing.",
        "explanation": "<code>tmpfile</code> opens a temporary binary stream for writing and reading. Check the pointer before using it. <code>fputs</code> writes a string and returns EOF on failure. <code>fflush</code> sends buffered output to the host environment and <code>fseek</code> moves the position to the start here; each reports failure through its own return value. <code>fgets</code> returns NULL on either EOF or an error; use <code>ferror</code> to distinguish an error. Read the POSIX contract for errno; the ISO C return/stream indicators are not a general guarantee that errno was set. This prepared guest has also been observed returning EOF on fputs to a read-only stream without setting errno, while the host supplied EBADF. The example clears errno immediately before fputs so this observed failure can be reported even when the guest leaves the number at zero. The other calls use their documented POSIX failure contracts to get the error number. Check the documented failure indicator first, then save errno before cleanup. A nonzero errno value alone does not establish that the current call failed. The open-failure branch calls <a href=\"#/manual/perror.3\">perror(3)</a> immediately; it prints the operation and the current error description to stderr. For a failed operation on an open stream, close_failed receives the saved error number by value, closes once, and uses <a href=\"#/manual/strerror.3\">strerror(3)</a> for the saved error number. A zero saved after the observed fputs failure gets a message that names the operation and reports the missing number. fclose can fail too; even then the stream is no longer usable. The separate cleanup message cannot replace the original diagnostic. See <a href=\"#/manual/errno.3\">errno(3)</a> and <a href=\"#/manual/fclose.3\">fclose(3)</a>.",
        "code": "#include <errno.h>\n#include <stdio.h>\n#include <string.h>\n\nstatic int close_failed(FILE *file, const char *operation, int saved) {\n    // The caller saved the primary error before cleanup.\n    if (fclose(file) == EOF) perror(\"cleanup fclose\");\n    if (saved != 0)\n        fprintf(stderr, \"%s: %s\\n\", operation, strerror(saved));\n    else\n        fprintf(stderr, \"%s failed (no error number supplied)\\n\", operation);\n    return 1;\n}\n\nint main(void) {\n    FILE *file = tmpfile();\n    if (!file) { perror(\"open stream\"); return 1; }\n    errno = 0; // Distinguish an absent fputs error number from a stale one.\n    if (fputs(\"Ada\\n\", file) == EOF)\n        return close_failed(file, \"fputs\", errno);\n    if (fflush(file) == EOF)\n        return close_failed(file, \"fflush\", errno);\n    if (fseek(file, 0, SEEK_SET) != 0)\n        return close_failed(file, \"fseek\", errno);\n    char line[16];\n    if (!fgets(line, sizeof line, file)) {\n        int saved = errno;\n        if (ferror(file)) return close_failed(file, \"fgets\", saved);\n        fputs(\"unexpected EOF\\n\", stderr);\n        if (fclose(file) == EOF) perror(\"fclose\");\n        return 1;\n    }\n    if (printf(\"%s\", line) < 0)\n        return close_failed(file, \"printf\", errno);\n    if (fclose(file) == EOF) { perror(\"fclose\"); return 1; }\n    return 0;\n}\n",
        "expected": "Ada",
        "walkthrough": "On success the checks write Ada, flush the buffer, seek to the start, read the line, check the printf result and close the stream. On a documented write, flush or seek failure, the third argument copies errno before close_failed executes. If fgets returns NULL, capture errno before inspecting the stream; use that saved number only if ferror is set. Unexpected EOF is a separate failure of this program’s expectation, not evidence of an errno error. If opening fails there is no stream to close. Every other exit closes exactly once. The caller can use the nonzero exit status to decide whether to report, recover or propagate failure.",
        "pitfall": "Do not inspect errno on success or treat clean EOF as an errno failure. Do not close or use a stream again after fclose, even if the close reports failure. Do not blindly retry a failed write: some data may already have been written. Buffering and persistence are different stages; successful fflush is not a crash-durability guarantee. For a specified byte format, open named files in binary mode using rb or wb.",
        "question": "Suppose fseek returns failure and sets errno to EINVAL (invalid argument) in the POSIX environment, and subsequent fclose changes errno. Which value should the primary diagnostic describe?",
        "choices": [
          "The errno value after fclose",
          "The saved EINVAL value from the failed fseek",
          "No error if fclose succeeds"
        ],
        "answer": 1,
        "why": "The failed fseek is the primary operation. Copy its documented error number before cleanup, report that saved value and report cleanup failure separately if it occurs.",
        "tryit": "In the Browser Linux source editor, select native/examples/files-bytes-1/main.c. Run the original and predict Ada and exit status 0. Restore the original if needed. Change only fseek(file, 0, SEEK_SET) to fseek(file, -1, SEEK_SET). Seeking before the start of this temporary file fails with EINVAL on the POSIX target. Predict the operation named on stderr and exit status, then choose Run edited source in Linux. The error description text may vary. Explain why no later fgets runs and why fclose is called once. No existing learner file is modified.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the original. After the complete if (printf(...)) check (including its return statement), insert int no_more = fgets(line, sizeof line, file) == NULL; and printf(\"no_more=%d eof=%d error=%d\\n\", no_more, feof(file) != 0, ferror(file) != 0);. Predict the three fields and run. Compare clean EOF with the negative-seek failure. For another Linux experiment, restore the original and change FILE *file = tmpfile(); to FILE *file = fopen(\"/dev/null\", \"r\");. The write fails, but the prepared guest may not supply errno. Compare the reported diagnostic with the host if available; in both cases the return value signals failure. For TinyDB, a failed read must not be mistaken for a valid empty record or a successful save; leave existing data unchanged and propagate failure to the caller that decides recovery.",
        "prediction": "For the original and the negative-seek edit, predict stdout, the operation named on stderr (if any) and whether the process exits successfully."
      },
      "2": {
        "intro": "Use an unsigned integer to store several on/off flags. A mask selects the bits to change or test. Bit zero is the least significant bit.",
        "explanation": "<code>UINT32_C(1) &lt;&lt; 2</code> forms a mask with bit 2 set. flags |= mask sets that bit and flags &amp; mask tests it. flags &amp;= ~mask clears selected bits because ~ inverts the mask. flags ^= mask toggles selected bits. These edits use a 32-bit mask on the course targets. A shift count must be within the width of the promoted left operand. PRIx32 supplies the format for printing a uint32_t in hexadecimal.",
        "code": "#include <stdio.h>\n#include <stdint.h>\n#include <inttypes.h>\n\nint main(void) {\n    uint32_t flags = 0;\n    flags |= UINT32_C(1) << 2;\n    flags |= UINT32_C(1) << 5;\n    flags &= ~(UINT32_C(1) << 2);\n    printf(\"hex=%\" PRIx32 \" bit2=%d bit5=%d\\n\", flags,\n           (flags & (UINT32_C(1) << 2)) != 0,\n           (flags & (UINT32_C(1) << 5)) != 0);\n    return 0;\n}\n",
        "expected": "hex=20 bit2=0 bit5=1",
        "walkthrough": "flags begins at zero. Setting bits 2 and 5 gives 0x24, or decimal 36. Clearing bit 2 leaves 0x20, or decimal 32. The final comparisons print bit2=0 and bit5=1.",
        "pitfall": "Shifting by a negative count or by a count at least as large as the promoted operand’s width is undefined. Bitwise & also does not short-circuit like logical &&.",
        "question": "Which operation clears the selected bit while preserving the others?",
        "choices": [
          "flags &= ~mask",
          "flags = ~mask"
        ],
        "answer": 0,
        "why": "The inverted mask puts a zero at each selected bit. AND clears those bits and preserves each bit where the inverted mask has a one.",
        "tryit": "Remove only flags &= ~(UINT32_C(1) << 2);. Predict hex=, bit2= and bit5=, then choose Run code. Explain which mask operation would change the differing bit.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run here, or use Browser Linux for a full GCC build."
        },
        "prediction": "What happens to each output field if you remove the clear operation?",
        "extension": "Restore the starter. Immediately before printf, add flags ^= UINT32_C(1) << 5;. Predict the three fields, run, and explain what toggling does to a flag that is already set."
      },
      "3": {
        "intro": "Serialization converts values into a specified sequence of bytes. Define each field’s width and byte order so another program can reconstruct the values.",
        "explanation": "This program requires eight-bit bytes and uint32_t. Shifting by 0, 8, 16 and 24 bits brings each group of eight into the low positions. Converting to unsigned char keeps those low eight bits. The encoder stores the least significant byte first, giving little-endian order. The decoder shifts each byte back into place as uint32_t and combines the pieces with OR. With data from outside the program, first check that four input bytes are available.",
        "code": "#include <stdio.h>\n#include <stdint.h>\n#include <limits.h>\n\nint main(void) {\n    if (CHAR_BIT != 8) return 1;\n    uint32_t value = UINT32_C(0x12345678);\n    unsigned char bytes[4];\n    for (unsigned i = 0; i < 4; i++) bytes[i] = (unsigned char)(value >> (8 * i));\n    uint32_t decoded = (uint32_t)bytes[0] | ((uint32_t)bytes[1] << 8) |\n                       ((uint32_t)bytes[2] << 16) | ((uint32_t)bytes[3] << 24);\n    printf(\"%02x %02x %02x %02x\\nround trip=%d\\n\",\n           (unsigned)bytes[0], (unsigned)bytes[1],\n           (unsigned)bytes[2], (unsigned)bytes[3], decoded == value);\n    return 0;\n}\n",
        "expected": "78 56 34 12\nround trip=1",
        "walkthrough": "The number 0x12345678 has byte groups 12, 34, 56 and 78 from highest to lowest significance. The array stores 78, 56, 34 and 12 at offsets 0 through 3. These byte positions follow the encoding on any supported host byte order. The decoder reconstructs the original value.",
        "pitfall": "Writing a raw struct bakes in padding and representation assumptions. Casting the input buffer to an integer pointer can also violate alignment or aliasing rules.",
        "question": "What determines the byte order in this encoded array?",
        "choices": [
          "The explicit extraction and reconstruction rules",
          "The host’s native layout"
        ],
        "answer": 0,
        "why": "The representation is specified by the algorithm rather than a raw memory dump.",
        "tryit": "Change 0x12345678 to 0x00000102. Predict the four hexadecimal bytes and round trip=. Choose Run code and explain how the shift and conversion determine the first byte.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run here, or use Browser Linux for a full GCC build."
        },
        "prediction": "Which byte will be stored at index 0 after changing the number to 0x00000102?",
        "extension": "Set value to UINT32_C(0x00001234). Initialize the array as unsigned char bytes[4] = {0x34, 0x12, 0, 0}; and remove the encoding loop. Change the output label round trip to fixture. Run the decoder on these known bytes and check fixture=1."
      },
      "4": {
        "intro": "Undefined behavior means the C standard places no requirements on what happens for an invalid operation. Validate an index before an array access.",
        "explanation": "The helper at assumes values points to a live array of at least count elements and index is below count. The assertions document part of that contract. Defining NDEBUG can disable assertions, so main also checks index before calling at. That check represents the boundary where a program rejects an invalid input.",
        "code": "#include <stdio.h>\n#include <assert.h>\n\nint at(const int *values, size_t count, size_t index) {\n    assert(values != NULL);\n    assert(index < count);\n    return values[index];\n}\n\nint main(void) {\n    const int values[] = {4, 8, 12};\n    size_t index = 2;\n    if (index >= 3) return 1;\n    printf(\"%d\\n\", at(values, 3, index));\n    return 0;\n}\n",
        "expected": "12",
        "walkthrough": "The starter sets index to 2. The guard accepts it, so the program reads values[2] and prints 12. With index 3, main returns 1 before at receives the call.",
        "pitfall": "A dangling pointer is not safe because its address is non-null. Likewise, changing optimization settings may expose a bug, but does not make undefined behavior valid at another setting.",
        "question": "Should an assertion be the only validation of untrusted input?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Assertions can disappear; external input still needs a runtime error-handling policy.",
        "tryit": "Change size_t index = 2; to size_t index = 1;. Predict the value and choose Run code. Next set index to 3 and predict which guard runs. Inspect the run status and diagnostics, then restore index 2. Explain why the invalid index never reaches the array access.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This program runs in the inline C17 toolchain. Use the optional GDB lesson for step-by-step inspection in Browser Linux."
        },
        "prediction": "Which part of the program decides whether index 3 reaches the helper?",
        "extension": "With index set to 3, replace the guard with if (index >= 3) { puts(\"index rejected\"); return 0; }. Run again. The explicit message shows the branch taken, while the successful exit lets Console display it."
      },
      "5": {
        "intro": "Combine tests with compiler diagnostics, sanitizers, and portability checks. Each tool detects a different set of mistakes; none is a proof that a program is correct.",
        "explanation": "copy_checked receives valid separate source and destination storage. The source must be terminated, and the destination must have the stated capacity. The helper rejects a source whose length reaches capacity because copying needs one extra byte for the terminator. Compiler diagnostics report selected issues when building. AddressSanitizer and UndefinedBehaviorSanitizer check selected operations while a supported build runs. Optional external 64-bit Linux diagnostic and repair experiment: choose <a href=\"assets/qualified-execution-guide.txt\">Read the standalone guide</a> (no guest; readable after saving the offline course). While online, open <a href=\"#/linux\">Browser Linux</a> only to choose Download course source bundle (optional); do not start the guest. On the external computer, extract with <code>tar -xzf c-foundry-browser.tar.gz</code> and read <code>c-foundry/docs/qualified-execution.md</code>. To edit here first, use Edit a course file in this browser and Download edited file, not Run edited source in Linux; browser Back returns to this lesson. The guide supplies editable C files and actual ASan/LeakSanitizer and UBSan reports followed by checked repairs. Current i586 and inline browser runners are not qualified for these sanitizer commands; export the saved source to external Linux. The ordinary copy exercise remains available here.",
        "code": "#include <stdio.h>\n#include <string.h>\n#include <stdbool.h>\n\nbool copy_checked(char *destination, size_t capacity, const char *source) {\n    size_t length = strlen(source);\n    if (length >= capacity) return false;\n    memcpy(destination, source, length + 1);\n    return true;\n}\n\nint main(void) {\n    char small[4];\n    printf(\"short=%s\\n\", copy_checked(small, sizeof small, \"Ada\") ? \"ok\" : \"rejected\");\n    printf(\"too-long=%s\\n\", copy_checked(small, sizeof small, \"Grace\") ? \"ok\" : \"rejected\");\n    return 0;\n}\n",
        "expected": "short=ok\ntoo-long=rejected",
        "walkthrough": "Ada needs four bytes including the terminator and fits in small[4]. Grace needs six bytes. The second call returns false before it copies. The printed fields show return values. Test the stored string after rejection to check that it still contains the earlier value.",
        "pitfall": "Sanitizers have coverage and platform limits. They do not generally prove ownership, absence of logical errors, or race freedom; concurrency needs additional tools and reasoning.",
        "question": "Does a sanitizer-clean run prove there are no bugs?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "A clean run reports the absence of a detected problem on the executed paths. Test additional paths and compare their results with the contract.",
        "tryit": "Change small[4] to small[6]. Predict both status fields and choose Run code. Repeat with small[5]. Explain how the terminator determines which capacity is sufficient, then restore small[4].",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "The inline runner uses C17. Sanitizers are optional native tools with their own setup. The source also runs with GCC in Browser Linux."
        },
        "prediction": "What is the smallest capacity that lets both calls succeed?",
        "extension": "With small[4], change the first printf to bool short_ok = copy_checked(small, sizeof small, \"Ada\"); followed by printf(\"short=%s\\n\", short_ok ? \"ok\" : \"rejected\");. Add if (short_ok) printf(\"stored=%s\\n\", small); after the second printf. Predict whether the rejected copy changed the destination and check Console."
      },
      "6": {
        "intro": "A portable record format starts with a written specification and a decoder that rejects malformed input. An exact-size record is a useful first step before the database introduces pages and variable-length values.",
        "explanation": "The record has ten bytes. Offsets 0 and 1 store ASCII C and F. Offset 2 stores version 1. Offset 3 is reserved and must be zero. Offsets 4 through 7 store a little-endian uint32_t ID. Offsets 8 and 9 store a little-endian uint16_t score. Use eight-bit bytes and live input and output objects. encode requires ten writable bytes. decode checks the length and header before reading the payload and assigns the output record only after those checks.",
        "code": "#include <stdio.h>\n#include <stdint.h>\n#include <inttypes.h>\n#include <stdbool.h>\n#include <limits.h>\n\ntypedef struct { uint32_t id; uint16_t score; } Record;\n\nvoid encode(unsigned char out[10], Record row) {\n    out[0] = 0x43; out[1] = 0x46; out[2] = 1; out[3] = 0;\n    for (unsigned i = 0; i < 4; i++) out[4 + i] = (unsigned char)(row.id >> (i * 8));\n    out[8] = (unsigned char)row.score;\n    out[9] = (unsigned char)(row.score >> 8);\n}\n\nbool decode(const unsigned char *bytes, size_t length, Record *out) {\n    if (length != 10 || bytes[0] != 0x43 || bytes[1] != 0x46 ||\n        bytes[2] != 1 || bytes[3] != 0) return false;\n    Record row = {0, 0};\n    for (unsigned i = 0; i < 4; i++) row.id |= (uint32_t)bytes[4 + i] << (i * 8);\n    row.score = (uint16_t)((uint16_t)bytes[8] | ((uint16_t)bytes[9] << 8));\n    *out = row;\n    return true;\n}\n\nint main(void) {\n    if (CHAR_BIT != 8) return 1;\n    Record original = {513, 90}, restored;\n    unsigned char bytes[10];\n    encode(bytes, original);\n    if (!decode(bytes, sizeof bytes, &restored)) return 1;\n    printf(\"id=%\" PRIu32 \" score=%\" PRIu16 \"\\n\", restored.id, restored.score);\n    bytes[2] = 2;\n    printf(\"bad version=%d\\n\", !decode(bytes, sizeof bytes, &restored));\n    return 0;\n}\n",
        "expected": "id=513 score=90\nbad version=1",
        "walkthrough": "For ID 513 and score 90, the specified bytes are 43 46 01 00 01 02 00 00 5a 00. encode fills the array and decode reconstructs both fields. Changing byte 2 to 2 makes the version check reject the next decode. The second output line reports rejection. The binary-record project verifies independent byte fixtures and a temporary-file round trip.",
        "pitfall": "Do not silently accept a format version you cannot interpret. Also, a round trip alone can miss a shared mistake in encoder and decoder, so test against independently specified byte fixtures.",
        "question": "Why test a known byte fixture as well as a round trip?",
        "choices": [
          "Encoder and decoder could share the same mistake",
          "Round trips never exercise decoding"
        ],
        "answer": 0,
        "why": "A fixed independently defined representation catches errors that two mutually consistent functions can hide.",
        "tryit": "Change Record original = {513, 90} to {514, 95}. Write down the ten expected hexadecimal bytes, then choose Run code. Compare the decoded id= and score= fields and the bad version= result.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This example uses an array of ten bytes. The native project also checks a temporary file. Use a work archive to preserve files you create in Browser Linux."
        },
        "extension": "After the bad version printf, repeat the id and score printf with the same restored record. Predict those two fields after rejection. Use the binary-record project to test the byte fixture independently of an encode-then-decode check.",
        "prediction": "What ten bytes would store ID 514 and score 95, and which byte controls version rejection?"
      },
      "7": {
        "intro": "Investigate a program that runs but calculates a wrong total. GDB can stop the program and show the values that lead to the result. This investigation is optional and runs in Browser Linux.",
        "explanation": "The program should sum 4, 8 and 12 to 24. The original prints 20. Its array accesses stay within bounds. Form a hypothesis about the missing contribution, then inspect the inputs and first loop iteration before changing the source. The lab builds with debug information so GDB can show the C variables and locations.",
        "code": "/* Deliberately faulty lab starter. All accesses stay within the array. */\n#include <stddef.h>\n#include <stdio.h>\n#include <string.h>\n\n/* The caller supplies a live array and values whose running totals fit in int. */\nint sum_values(const int *values, size_t count) {\n    int total = 0;\n    for (size_t i = 1; i < count; ++i) {\n        total += values[i];\n    }\n    return total;\n}\n\nint main(int argc, char **argv) {\n    const int ordinary[] = {4, 8, 12};\n    const int single[] = {7};\n    const int negative[] = {-5, 2, 1};\n    const int *values = ordinary;\n    size_t count = sizeof ordinary / sizeof ordinary[0];\n    if (argc > 1 && strcmp(argv[1], \"single\") == 0) {\n        values = single;\n        count = 1;\n    } else if (argc > 1 && strcmp(argv[1], \"empty\") == 0) {\n        count = 0;\n    } else if (argc > 1 && strcmp(argv[1], \"negative\") == 0) {\n        values = negative;\n        count = sizeof negative / sizeof negative[0];\n    }\n    int result = sum_values(values, count);\n    printf(\"total=%d\\n\", result);\n    return 0;\n}\n",
        "expected": "total=20",
        "runtime": "native",
        "input": "",
        "exampleTitle": "Reproduce the original failure",
        "walkthrough": "The original-output check reproduces total=20. The repair check expects total=24 and also tests a single value, an empty input and mixed signs. Compare your explanation with the separate reference after the investigation.",
        "pitfall": "A watchpoint pauses when its watched value changes. Use the program’s contract to decide whether that change was correct. A debugger edit applies to the running process. An enduring repair requires a source edit and rebuild.",
        "question": "You use GDB to set total to 24 and the output becomes correct. What still needs doing?",
        "choices": [
          "Mark the defect fixed because this run passed",
          "Fix the source, rebuild, and add a regression test"
        ],
        "answer": 1,
        "why": "The debugger changed one live process. The faulty loop remains in the source until you edit it and verify the rebuilt program.",
        "tryit": "For the optional repair, edit native/debugging/basics/main.c after the GDB investigation. Use the repair command to check all four cases. The original command runs the separate starter that reproduces total=20.",
        "lab": {
          "id": "basics",
          "title": "Optional GDB lab: investigate, repair, verify",
          "workspace": "native/debugging/basics",
          "command": "make debug-lab LAB=basics",
          "steps": [
            {
              "title": "Reproduce and state a hypothesis",
              "body": "The editable copy is native/debugging/basics/main.c. The repair check initially fails three cases and passes the empty case. Calculate the ordinary total and form a hypothesis about the missing contribution.",
              "command": "make debug-lab LAB=basics\nmake debug-check LAB=basics"
            },
            {
              "title": "Open real GDB",
              "body": "Run this in the full Browser Linux terminal and wait for the (gdb) prompt. A breakpoint pauses at a chosen location. This command links the debug program for the guest and stops in sum_values before its total initializer.",
              "command": "make debug-gdb LAB=basics GDB_STATIC=1"
            },
            {
              "title": "Inspect the inputs and call stack",
              "body": "Enter one command at a time. list shows nearby source, info args shows the inputs, and backtrace shows the call chain. The @ in print *values@count is GDB syntax for viewing several elements. frame 1 selects the caller and frame 0 returns to the current function.",
              "command": "list\ninfo args\nprint *values@count\nbacktrace\nframe 1\nframe 0"
            },
            {
              "title": "Pause at the first addition",
              "body": "Delete the first breakpoint. Set a temporary breakpoint at the addition and run the program again. GDB pauses before the first addition and removes the temporary breakpoint. Record the index, the current total and the value about to be added. Quit before rebuilding. The native guide includes single-step and watchpoint commands for local Linux or WSL.",
              "command": "delete breakpoints\ntbreak native/debugging/basics/main.c:10\nrun\nprint i\nprint total\nprint values[i]\nquit"
            },
            {
              "title": "Repair the source and keep the regression",
              "body": "After leaving GDB, edit the source and use the repair check. Then add const int extra[] = {-4, 4, 0}; alongside the other arrays. Add an else if branch matching argv[1] to \"extra\", and select extra and its element count as the negative case does. Rebuild with the same check command and run the executable with extra. Compare its total with your independent calculation.",
              "command": "make debug-check LAB=basics\n.build/debugging/basics/program extra"
            }
          ],
          "skip": {
            "href": "#/chapter/big-o/1",
            "label": "Continue to Part 3: Correctness and Big O"
          },
          "hint": "Compare the first visited index with the array’s first element. After trying, the separate reference is available with make debug-check LAB=basics REFERENCE=1. A reference pass does not grade the student copy."
        }
      }
    },
    "practiceIntro": "The binary-record project checks a separate codec and a file round trip. Use it to verify the format after the readings. The GDB investigation is optional."
  }
};
