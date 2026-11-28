window.PART_TWO = {
  "pointers": {
    "intro": "Use an address to read or change an object. Follow the stored address as you redirect a pointer, step through array elements and apply const restrictions. This chapter builds on passing arguments by value, array bounds and object lifetime.",
    "outcomes": [
      "Distinguish a pointer object, its value, and its live target.",
      "Pass addresses and pointer-to-pointer outputs deliberately.",
      "Respect array endpoints, const declarations, and aliasing."
    ],
    "practice": "pointers",
    "topics": {
      "1": {
        "intro": "A pointer value can identify an object by its address. In this program, p holds an address and value holds an integer.",
        "explanation": "The expression <code>&amp;value</code> obtains the address of value. <code>int *p = &amp;value;</code> initializes a pointer to int with that address. In an expression, <code>*p</code> accesses the object at the stored address. This is called dereferencing. A null pointer designates no object. Before accessing an object through a pointer, make sure the object is still alive and the access is within bounds.",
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
        "explanation": "A caller is the function making a call. When main calls <code>swap(&amp;a, &amp;b)</code>, the two parameters receive copies of its integers’ addresses. Writing through the parameters reaches the caller’s integers. Start with that call, then trace how <code>point_to</code> uses the address of a pointer variable.",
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
        "explanation": "The array values has three int elements. In most expressions, values becomes a pointer to its first element. Adding one to such a pointer advances by one int element. Pointer arithmetic can reach elements of that array and its one-past endpoint. Use the endpoint for comparison or subtraction within the same array. Dereferencing it is outside the array. Subtracting two pointers in that permitted range gives their distance in elements, as ptrdiff_t, if the result is representable. An array parameter such as int a[] is adjusted to a pointer, so pass its length separately.",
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
        "explanation": "<code>const int *read</code> can be redirected, and access through it cannot modify the int. <code>int *const fixed</code> keeps its initial address and can write to a modifiable int. <code>const int *const</code> imposes both restrictions. A different permitted access path can still change a modifiable object. These restrictions leave object lifetime and allocation ownership separate.",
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
        "explanation": "Save *a in an ordinary local int, assign *b into *a, then assign the saved int into *b. The saved value is a copy, so a later write through a cannot change it. This version also works when both pointers designate the same int. Aliasing means that multiple access paths can reach one object; do not assume different parameter names imply different storage.",
        "code": "#include <stdio.h>\n\nvoid swap(int *a, int *b) {\n    int saved = *a;\n    *a = *b;\n    *b = saved;\n}\n\nint main(void) {\n    int x = 10, y = 42;\n    swap(&x, &y);\n    int same = 7;\n    swap(&same, &same);\n    printf(\"%d %d %d\\n\", x, y, same);\n    return 0;\n}\n",
        "expected": "42 10 7",
        "walkthrough": "In the first call, saved receives 10. *a = *b; writes 42 to x. *b = saved; writes 10 to y. The second call passes the same address twice. Both parameters designate same, so each write stores the existing 7 in that one integer. Using two names to access the same object is a form of aliasing.",
        "pitfall": "Overwriting *a before saving it loses the original value. Conversely, changing a rather than *a changes only a pointer copy.",
        "question": "In swap, why does saved retain its value after *a = *b?",
        "choices": [
          "It stores its own int value",
          "It is another name for *a"
        ],
        "answer": 0,
        "why": "The initializer copies the integer into a separate local object.",
        "tryit": "Set x to 3 and y to 8 in main.c. Keep same at 7. Predict x, y and same after both calls and choose Run code. Explain why the same-object call leaves 7 unchanged, then implement swap in the chapter practice.",
        "input": "",
        "runtime": "browser",
        "prediction": "What do x and y contain after the first write and before the second?",
        "extension": "Change *b = saved; to *b = *a; and add (void)saved; before that line. Predict the duplicated value, then run. Restore *b = saved; to repair the swap.",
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
        }
      }
    },
    "practiceIntro": "Practise reading and changing caller-owned integers by implementing swap. Compare a call with two integers to a call that passes the same object twice."
  },
  "allocation": {
    "intro": "Allocate storage, keep track of who releases it and handle failed requests. Use array bounds, pointer arguments and string terminators from the previous chapters to build growable buffers.",
    "outcomes": [
      "Use malloc, calloc, realloc, and free with a clear owner.",
      "Reject overflowing sizes and handle deterministic failure paths.",
      "Build a growable array and understand the matching string-builder pattern."
    ],
    "practice": "grow",
    "topics": {
      "1": {
        "intro": "An ordinary local array has automatic storage, so its lifetime ends when execution leaves its block. Use dynamic allocation when the lifetime needs to continue until an explicit release.",
        "explanation": "<code>malloc</code> requests a number of bytes. It returns NULL on failure. Here <code>count * sizeof *values</code> computes space for count ints. The storage starts with indeterminate contents. The program checks for failure, writes each element before reading it and calls free after the final access. The owner is the code responsible for that release.",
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
        "intro": "Use calloc to allocate and zero the bytes of an array. Use realloc to request a new size and keep a live pointer until you know whether the request succeeded.",
        "explanation": "For a nonzero size, <code>realloc</code> preserves the earlier contents up to the smaller of the old and new sizes on success. The returned pointer identifies the replacement allocation. Use that pointer for future access, even if the allocation stayed at the same address. On failure the original allocation stays live. Save the result in a temporary pointer to keep both outcomes usable.",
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
        "intro": "Check that an array’s byte count fits in size_t before calling the allocator. A wrapped byte count can make the requested allocation smaller than the array.",
        "explanation": "<code>SIZE_MAX</code> is the largest value of size_t. Divide it by <code>sizeof(int)</code> to get the largest int count that fits the byte calculation. Reject larger counts before multiplying. Handle a zero count according to the function’s contract. The helper returns NULL immediately when fail is true, giving a repeatable failure path without exhausting memory.",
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
        "intro": "Ownership is a program convention explaining who releases an allocation. Copying a pointer does not copy the allocation or create another independent owner.",
        "explanation": "A borrowed pointer lets a function access an object during a stated period. The caller keeps responsibility for that object. <code>copy_text</code> borrows source during the call. It returns a separate allocation on success and transfers responsibility for releasing the copy to the caller.",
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
        "intro": "Length tells you how many elements are in use. Capacity tells you how many fit in the allocated buffer. A string also needs a byte for its zero terminator.",
        "explanation": "This starter is a builder for a zero-terminated string. It begins with a null pointer, length zero and capacity zero. After initialization, <code>length + 1</code> fits within capacity. append receives the addresses of the pointer, length and capacity so it can update them. It borrows a separate zero-terminated suffix. Keep the suffix outside the builder’s storage because growing can end that storage’s lifetime and memcpy requires disjoint areas.",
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
    "practiceIntro": "Allocate and release an array in the square-number exercise. Then practise growing an integer buffer while keeping length and capacity separate."
  },
  "structured-data": {
    "intro": "Group related values into records and connect records with pointers. Inspect a struct’s layout, then find and update records in a collection. This chapter builds on arrays, pointers and ownership.",
    "outcomes": [
      "Choose fields, tags, and ownership rules for records.",
      "Inspect padding without treating memory layout as a file format.",
      "Find and update records while respecting collection lifetime."
    ],
    "practice": "records",
    "topics": {
      "1": {
        "intro": "A struct groups fields into one object with a defined type. Each field has a name and type, so a record can express more meaning than parallel arrays with matching indexes.",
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
        "intro": "An enum names a set of integer choices. A union lets several member types use overlapping storage. A tagged union pairs that storage with a tag field that tells the program which member holds the intended value.",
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
        "intro": "A struct can contain unused bytes between members or after the last member. These bytes are padding. Alignment constrains where an object may start. The compiler chooses a valid layout for its target.",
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
        "intro": "A struct can contain a pointer to another object of the same type. This lets objects represent relationships, but each relationship needs a clear ownership and lifetime policy.",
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
        "intro": "Find a row by ID and update its score when the row exists. The helper returns a borrowed pointer into the existing collection.",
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
    "intro": "Split a program into source files and headers. Build them together, control which names the files share, and state what functions own or return on failure. This chapter builds on prototypes, structs, pointers and ownership.",
    "outcomes": [
      "Separate header declarations from source definitions.",
      "Explain internal/external linkage, include guards, and configuration.",
      "Implement and test a small owned-record module across multiple files."
    ],
    "nativePractice": {
      "id": "record-store",
      "title": "Build an owned record-store module"
    },
    "topics": {
      "1": {
        "intro": "A header describes an interface that several source files can use. Compile the implementation and caller separately, then combine their compiled code.",
        "explanation": "Preprocessing a source file and its included headers produces a translation unit. Compile each unit and link the results. Both main.c and operations.c include operations.h so the compiler can check the function declaration and definition against the same header. The declaration gives the name, parameter type and return type. The definition provides the function body.",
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
        "extension": "In the Browser Linux terminal, run cd ~/work/c-foundry/native/examples/larger-programs-1. Run gcc -std=c17 -c main.c -o /tmp/c-foundry-main.o to compile just the caller. Try gcc /tmp/c-foundry-main.o -o /tmp/c-foundry-twice and read the linker diagnostic. Run gcc -std=c17 /tmp/c-foundry-main.o operations.c -o /tmp/c-foundry-twice and then /tmp/c-foundry-twice. Explain what the second source file supplies."
      },
      "2": {
        "intro": "Linkage determines whether declarations refer to the same object or function. Scope controls where a name is visible. Storage duration controls how long an object exists.",
        "explanation": "<code>extern int operations;</code> in counter.h lets other translation units name operations. counter.c defines that object once with <code>int operations = 0;</code>. At file scope, <code>static int private_count;</code> gives private_count internal linkage. Other translation units can use read_private to obtain its value. Both counters have static storage duration and live for the whole program.",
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
        "explanation": "<code>#ifndef SCALE_H</code> checks whether the preprocessing macro SCALE_H exists. The first inclusion defines it and supplies the body. A later inclusion in the same translation unit skips that body. The inner guard supplies the default FACTOR only when there is no earlier definition. A macro gives a name to a preprocessing replacement. <code>static</code> gives the function scale internal linkage.",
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
        "explanation": "<code>qsort</code> calls the comparison function you supply. It passes each element’s address as a const void pointer. compare_ints converts each address to const int * because the elements are ints. A negative result places a before b, zero makes them compare equal, and a positive result places a after b. Pass the array’s element count and size to qsort, and use the required callback type.",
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
        "explanation": "A contract states the inputs a caller provides and the results the function promises. copy_name borrows a valid terminated source and writes through the caller’s pointer slot. If out is NULL, it returns BAD_INPUT. For a valid output slot, it first stores NULL. A null source gives BAD_INPUT and a failed allocation gives NO_MEMORY. On OK, the slot points to a new allocation whose owner must free it.",
        "code": "#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\ntypedef enum { OK, BAD_INPUT, NO_MEMORY } Status;\n\nStatus copy_name(const char *source, char **out) {\n    if (!out) return BAD_INPUT;\n    *out = NULL;\n    if (!source) return BAD_INPUT;\n    size_t bytes = strlen(source) + 1;\n    char *copy = malloc(bytes);\n    if (!copy) return NO_MEMORY;\n    memcpy(copy, source, bytes);\n    *out = copy;\n    return OK;\n}\n\nint main(void) {\n    char *name = NULL;\n    Status result = copy_name(\"Ada\", &name);\n    if (result != OK) return 1;\n    printf(\"%s\\n\", name);\n    free(name);\n    name = NULL;\n    printf(\"bad input=%d\\n\", copy_name(NULL, &name) == BAD_INPUT);\n    return 0;\n}\n",
        "expected": "Ada\nbad input=1",
        "walkthrough": "name begins as NULL. The first call returns OK and writes the address of its own copy of Ada into name. main prints that string and releases it, then resets name to NULL. The next call uses a null source and returns BAD_INPUT. The status line reports that result. An additional check can confirm that the output slot holds NULL.",
        "pitfall": "Use an output slot that can safely be overwritten. Release any allocation it already owns first, or use a separate slot. A present source must point to a valid terminated string.",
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
    "practiceIntro": "After practising the interface, open the owned record-store project in Browser Linux. Its separate test program checks the module through its header."
  },
  "files-bytes": {
    "intro": "Move from in-memory objects to explicitly encoded bytes. Check stream operations, investigate invariants with native tools, and finish with a documented record format.",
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
        "intro": "A FILE stream combines an underlying resource with buffering and state. Opening a stream creates a cleanup obligation even when a later operation fails.",
        "explanation": "Check open, read, write, positioning, and close results according to their contracts. Text and binary modes can differ across platforms; use rb and wb for a binary format. This temporary update stream demonstrates writing and then repositioning before reading. Reaching EOF and encountering an I/O error are different conditions; use feof and ferror to distinguish them when a read stops.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    FILE *file = tmpfile();\n    if (!file) return 1;\n    if (fputs(\"Ada\\n\", file) == EOF || fflush(file) != 0 ||\n        fseek(file, 0, SEEK_SET) != 0) { fclose(file); return 1; }\n    char line[16];\n    if (!fgets(line, sizeof line, file)) { fclose(file); return 1; }\n    printf(\"%s\", line);\n    if (fclose(file) != 0) return 1;\n    return 0;\n}\n",
        "expected": "Ada",
        "walkthrough": "tmpfile creates a temporary binary update stream. The program checks the write, flushes buffered data, seeks back to the start, and reads the line. fclose releases the stream and removes its temporary file. Every path after a successful open attempts to close it.",
        "pitfall": "Successful fprintf or fwrite can mean bytes reached a library buffer, not that they are durable on storage. Durability needs platform-specific guarantees discussed with the database log.",
        "question": "Does a buffered successful write alone prove crash durability?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Buffering and persistence are different stages; even flush is not a universal crash-durability guarantee.",
        "tryit": "In native/examples/files-bytes-1/main.c, add another fgets after printf and print whether it returned NULL alongside feof(file) and ferror(file). Repeat the terminal run. What separates an exhausted file from a read error?",
        "input": "",
        "runtime": "native"
      },
      "2": {
        "intro": "Bitwise operators manipulate the representation of unsigned values. Use them to define flags and packed fields deliberately, with shifts constrained to the type’s width.",
        "explanation": "OR sets mask bits, AND selects them, XOR toggles them, and complement inverts them. Fixed-width uint32_t is available on our target platforms; its existence is a format requirement, not a promise for every imaginable C implementation. Use a suitably typed unsigned left operand for shifts and keep the shift count below the width. inttypes.h supplies portable printf format macros for fixed-width types.",
        "code": "#include <stdio.h>\n#include <stdint.h>\n#include <inttypes.h>\n\nint main(void) {\n    uint32_t flags = 0;\n    flags |= UINT32_C(1) << 2;\n    flags |= UINT32_C(1) << 5;\n    flags &= ~(UINT32_C(1) << 2);\n    printf(\"hex=%\" PRIx32 \" bit2=%d bit5=%d\\n\", flags,\n           (flags & (UINT32_C(1) << 2)) != 0,\n           (flags & (UINT32_C(1) << 5)) != 0);\n    return 0;\n}\n",
        "expected": "hex=20 bit2=0 bit5=1",
        "walkthrough": "The program first sets bits 2 and 5, then clears only bit 2 with an inverted mask. The remaining value is hexadecimal 20, meaning bit 5 is set. The two comparisons turn selected bit fields into ordinary truth values for printing.",
        "pitfall": "Shifting by a negative count or by a count at least as large as the promoted operand’s width is undefined. Bitwise & also does not short-circuit like logical &&.",
        "question": "Which operation clears the selected bit while preserving the others?",
        "choices": [
          "flags &= ~mask",
          "flags = ~mask"
        ],
        "answer": 0,
        "why": "The AND limits the change to bits selected by the inverted mask.",
        "tryit": "In main.c, remove the line that clears bit 2 and choose Run code. Compare hex=, bit2=, and bit5=. Which field confirms that clearing one bit in the starter preserves the other?",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run here, or use Browser Linux for a full GCC build."
        }
      },
      "3": {
        "intro": "Serialization defines a byte representation independently of an object’s in-memory layout. Pick a byte order and widths explicitly, and make the decoder validate the format before constructing values.",
        "explanation": "This format requires eight-bit bytes and a uint32_t. Encoding extracts the low-order byte first, defining little-endian order regardless of the host’s native order. Decoding casts each byte to uint32_t before shifting so the shift is performed in an appropriate unsigned type. A production decoder must also verify the available length before indexing its input.",
        "code": "#include <stdio.h>\n#include <stdint.h>\n#include <limits.h>\n\nint main(void) {\n    if (CHAR_BIT != 8) return 1;\n    uint32_t value = UINT32_C(0x12345678);\n    unsigned char bytes[4];\n    for (unsigned i = 0; i < 4; i++) bytes[i] = (unsigned char)(value >> (8 * i));\n    uint32_t decoded = (uint32_t)bytes[0] | ((uint32_t)bytes[1] << 8) |\n                       ((uint32_t)bytes[2] << 16) | ((uint32_t)bytes[3] << 24);\n    printf(\"%02x %02x %02x %02x\\nround trip=%d\\n\",\n           (unsigned)bytes[0], (unsigned)bytes[1],\n           (unsigned)bytes[2], (unsigned)bytes[3], decoded == value);\n    return 0;\n}\n",
        "expected": "78 56 34 12\nround trip=1",
        "walkthrough": "The hexadecimal value becomes four specified bytes, then the decoder reconstructs the original value from them. A machine with another host byte order would use the same extraction rules. There is no unaligned cast from a byte buffer to a uint32_t pointer.",
        "pitfall": "Writing a raw struct bakes in padding and representation assumptions. Casting the input buffer to an integer pointer can also violate alignment or aliasing rules.",
        "question": "What establishes the file’s byte order here?",
        "choices": [
          "The explicit extraction and reconstruction rules",
          "The host’s native layout"
        ],
        "answer": 0,
        "why": "The representation is specified by the algorithm rather than a raw memory dump.",
        "tryit": "In main.c, replace 0x12345678 with 0x00000102. Choose Run code and compare the four printed bytes and round trip=. Which byte appears first, and what does the check say about decoding?",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run here, or use Browser Linux for a full GCC build."
        }
      },
      "4": {
        "intro": "Undefined behavior is a broken language contract, not a particular error message. A program can appear to work while reading a dead object or crossing an array boundary.",
        "explanation": "Validate external inputs before use, and use assertions to document internal invariants while developing. A debugger can show values, call stacks, and control flow, but an observed run cannot turn an invalid operation into a guarantee. Build with debug information and warnings. Keep required behavior outside assert, because NDEBUG can remove assertions. The example’s caller explicitly validates the index before calling the helper.",
        "code": "#include <stdio.h>\n#include <assert.h>\n\nint at(const int *values, size_t count, size_t index) {\n    assert(values != NULL);\n    assert(index < count);\n    return values[index];\n}\n\nint main(void) {\n    const int values[] = {4, 8, 12};\n    size_t index = 2;\n    if (index >= 3) return 1;\n    printf(\"%d\\n\", at(values, 3, index));\n    return 0;\n}\n",
        "expected": "12",
        "walkthrough": "The runtime guard protects the external boundary, while the assertions express assumptions inside at. The program accesses a live array element. To investigate in Browser Linux, build with -g, set a breakpoint in at using GDB, and inspect values, count, and index before continuing.",
        "pitfall": "A dangling pointer is not safe because its address is non-null. Likewise, changing optimization settings may expose a bug, but does not make undefined behavior valid at another setting.",
        "question": "Should an assertion be the only validation of untrusted input?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Assertions can disappear; external input still needs a runtime error-handling policy.",
        "tryit": "In main.c, change index from 2 to 1 and choose Run code. Compare Console with 12. Both indices are valid; which element does each access?",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This program runs with the browser’s fixed C17 toolchain. Use Browser Linux for compiler warnings and GCC/Clang comparisons; optional sanitizer tooling is described separately."
        }
      },
      "5": {
        "intro": "Combine tests with compiler diagnostics, sanitizers, and portability checks. Each tool detects a different set of mistakes; none is a proof that a program is correct.",
        "explanation": "The copy helper requires valid nonoverlapping source and destination objects and a terminated source. It rejects text that cannot fit including the terminator. Test both the boundary that fits and the first value that does not. AddressSanitizer helps detect many invalid memory accesses, and UndefinedBehaviorSanitizer detects selected invalid operations. These are optional tools on separately configured builds. Neither is required to complete this browser lab.",
        "code": "#include <stdio.h>\n#include <string.h>\n#include <stdbool.h>\n\nbool copy_checked(char *destination, size_t capacity, const char *source) {\n    size_t length = strlen(source);\n    if (length >= capacity) return false;\n    memcpy(destination, source, length + 1);\n    return true;\n}\n\nint main(void) {\n    char small[4];\n    printf(\"short=%s\\n\", copy_checked(small, sizeof small, \"Ada\") ? \"ok\" : \"rejected\");\n    printf(\"too-long=%s\\n\", copy_checked(small, sizeof small, \"Grace\") ? \"ok\" : \"rejected\");\n    return 0;\n}\n",
        "expected": "short=ok\ntoo-long=rejected",
        "walkthrough": "Ada needs four characters including its terminator and fits; Grace does not, so the helper returns without copying it. Add independent capacity-boundary checks and compare GCC and Clang in Browser Linux. Sanitizer scope is covered in the optional tooling reading.",
        "pitfall": "Sanitizers have coverage and platform limits. They do not generally prove ownership, absence of logical errors, or race freedom; concurrency needs additional tools and reasoning.",
        "question": "Does a sanitizer-clean run prove there are no bugs?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "It checks the executed behavior for the classes of problems that sanitizer can detect.",
        "tryit": "In main.c, change small[4] to small[6]. Choose Run code and compare short= and too-long=. How many bytes does Grace need including its terminator? Use Browser Linux to repeat the same boundary check with GCC; sanitizer tooling is optional further reading.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This program runs with the browser’s fixed C17 toolchain. Use Browser Linux for compiler warnings and GCC/Clang comparisons; optional sanitizer tooling is described separately."
        }
      },
      "6": {
        "intro": "A portable record format starts with a written specification and a decoder that rejects malformed input. An exact-size record is a useful first step before the database introduces pages and variable-length values.",
        "explanation": "Our ten-byte format is: bytes 0–1 ASCII C and F, byte 2 version 1, byte 3 reserved zero, bytes 4–7 a little-endian uint32_t ID, and bytes 8–9 a little-endian uint16_t score. The API requires non-null pointers to valid objects, and eight-bit bytes. The decoder checks the length before inspecting fields and commits its output only after validation. IDs and scores may span their entire unsigned type ranges.",
        "code": "#include <stdio.h>\n#include <stdint.h>\n#include <inttypes.h>\n#include <stdbool.h>\n#include <limits.h>\n\ntypedef struct { uint32_t id; uint16_t score; } Record;\n\nvoid encode(unsigned char out[10], Record row) {\n    out[0] = 0x43; out[1] = 0x46; out[2] = 1; out[3] = 0;\n    for (unsigned i = 0; i < 4; i++) out[4 + i] = (unsigned char)(row.id >> (i * 8));\n    out[8] = (unsigned char)row.score;\n    out[9] = (unsigned char)(row.score >> 8);\n}\n\nbool decode(const unsigned char *bytes, size_t length, Record *out) {\n    if (length != 10 || bytes[0] != 0x43 || bytes[1] != 0x46 ||\n        bytes[2] != 1 || bytes[3] != 0) return false;\n    Record row = {0, 0};\n    for (unsigned i = 0; i < 4; i++) row.id |= (uint32_t)bytes[4 + i] << (i * 8);\n    row.score = (uint16_t)((uint16_t)bytes[8] | ((uint16_t)bytes[9] << 8));\n    *out = row;\n    return true;\n}\n\nint main(void) {\n    if (CHAR_BIT != 8) return 1;\n    Record original = {513, 90}, restored;\n    unsigned char bytes[10];\n    encode(bytes, original);\n    if (!decode(bytes, sizeof bytes, &restored)) return 1;\n    printf(\"id=%\" PRIu32 \" score=%\" PRIu16 \"\\n\", restored.id, restored.score);\n    bytes[2] = 2;\n    printf(\"bad version=%d\\n\", !decode(bytes, sizeof bytes, &restored));\n    return 0;\n}\n",
        "expected": "id=513 score=90\nbad version=1",
        "walkthrough": "The first round trip restores the two fields without copying struct padding. Changing the version byte makes decoding fail. The chapter project moves the encoder and decoder behind a header and tests exact bytes, truncation, unknown versions, and an actual temporary-file round trip.",
        "pitfall": "Do not silently accept a format version you cannot interpret. Also, a round trip alone can miss a shared mistake in encoder and decoder, so test against independently specified byte fixtures.",
        "question": "Why test a known byte fixture as well as a round trip?",
        "choices": [
          "Encoder and decoder could share the same mistake",
          "Round trips never exercise decoding"
        ],
        "answer": 0,
        "why": "A fixed independently defined representation catches errors that two mutually consistent functions can hide.",
        "tryit": "In main.c, change Record original from {513, 90} to {514, 95}. Choose Run code and compare id=, score=, and bad version=. Which results depend on payload bytes and which depend on byte 2?",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Files created by this example last for this run only. Use the command workspace or a native build to keep program files."
        },
        "extension": "Use the native binary-record project linked from the chapter overview to implement the format and verify its test fixture byte by byte."
      },
      "7": {
        "intro": "Investigate a reproducible logical bug using breakpoints, stepping, variables, call stacks, and a watchpoint. Read here; run the optional lab in Browser Linux.",
        "explanation": "A useful debugging loop is: reproduce a failure, state the expected behavior, form one hypothesis, observe the running program, make a source fix, and add a regression test. GDB supplies observations; it does not decide whether the behavior meets your contract. This starter should sum 4, 8, and 12 to 24, but prints 20 without any deliberate invalid memory access. The lab builds with <code>-g -O0</code> so source locations and variables are easier to follow. This investigation is optional. Use the Continue to Part 3 link to proceed without running GDB.",
        "code": "/* Deliberately faulty lab starter. All accesses stay within the array. */\n#include <stddef.h>\n#include <stdio.h>\n#include <string.h>\n\n/* The caller supplies a live array and values whose sum fits in int. */\nint sum_values(const int *values, size_t count) {\n    int total = 0;\n    for (size_t i = 1; i < count; ++i) {\n        total += values[i];\n    }\n    return total;\n}\n\nint main(int argc, char **argv) {\n    const int ordinary[] = {4, 8, 12};\n    const int single[] = {7};\n    const int negative[] = {-5, 2, 1};\n    const int *values = ordinary;\n    size_t count = sizeof ordinary / sizeof ordinary[0];\n    if (argc > 1 && strcmp(argv[1], \"single\") == 0) {\n        values = single;\n        count = 1;\n    } else if (argc > 1 && strcmp(argv[1], \"empty\") == 0) {\n        count = 0;\n    } else if (argc > 1 && strcmp(argv[1], \"negative\") == 0) {\n        values = negative;\n        count = sizeof negative / sizeof negative[0];\n    }\n    int result = sum_values(values, count);\n    printf(\"total=%d\\n\", result);\n    return 0;\n}\n",
        "expected": "total=20",
        "runtime": "native",
        "input": "",
        "exampleTitle": "Reproduce the original failure",
        "walkthrough": "The faulty starter begins at element 1 and produces 20. The original-output check confirms that reproduction. Use debug-check on the repaired student file to require 24 and exercise single, empty, and negative inputs.",
        "pitfall": "A watchpoint reports a value change; it does not prove that the right value was written. Changing a variable inside GDB repairs only the current execution. Save a source fix, rebuild, and rerun the independent checks. Run GDB in Browser Linux; the small C command workspace does not provide it.",
        "question": "You use GDB to set total to 24 and the output becomes correct. What still needs doing?",
        "choices": [
          "Mark the defect fixed because this run passed",
          "Fix the source, rebuild, and add a regression test"
        ],
        "answer": 1,
        "why": "The debugger changed one live process. The faulty loop remains in the source until you edit it and verify the rebuilt program.",
        "tryit": "For the optional repair, edit native/debugging/basics/main.c as described in the GDB instructions. Run its four regression cases after the repair. The separate terminal command below reproduces the faulty starter output total=20.",
        "lab": {
          "id": "basics",
          "title": "Optional GDB lab: investigate, repair, verify",
          "workspace": "native/debugging/basics",
          "command": "make debug-lab LAB=basics",
          "steps": [
            {
              "title": "Reproduce and state a hypothesis",
              "body": "The editable copy is native/debugging/basics/main.c. The check command initially fails; expected totals are 24, 7, 0, and -2. Write down which input you suspect is skipped.",
              "command": "make debug-lab LAB=basics\nmake debug-check LAB=basics"
            },
            {
              "title": "Open real GDB",
              "body": "Run this in the full Browser Linux terminal. GDB stops inside sum_values before the total initializer.",
              "command": "make debug-gdb LAB=basics"
            },
            {
              "title": "Observe the call and the first write",
              "body": "At the (gdb) prompt, run these one at a time. count is 3, the array is {4, 8, 12}, and the first change to total is 0 → 8 with i = 1. The software watchpoint works without hardware watchpoint slots.",
              "command": "list\ninfo args\nprint count\nprint *values@count\nbacktrace\nnext\nprint total\nset can-use-hw-watchpoints 0\nwatch total\nstep\ncontinue\nprint i"
            },
            {
              "title": "Practice stepping and call frames",
              "body": "next steps over calls; step can enter them; Disable this session’s watchpoint 2 before using finish to run until the selected function returns. backtrace shows the call chain, and frame 1 selects the caller. Observe variables only while their scope exists. Quit GDB before rebuilding.",
              "command": "disable 2\nfinish\nbacktrace\nquit"
            },
            {
              "title": "Repair the source and keep the regression",
              "body": "Edit the starter and rebuild. All four cases must pass. Add another bounded case and record the symptom, hypothesis, observation, source fix, and test.",
              "command": "make debug-check LAB=basics"
            }
          ],
          "skip": {
            "href": "#/chapter/big-o/1",
            "label": "Continue to Part 3: Correctness and Big O"
          },
          "hint": "Compare the first visited index with the array’s first element. After trying, the separate reference is available with make debug-check LAB=basics REFERENCE=1. A reference pass does not grade the student copy."
        }
      }
    }
  }
};
