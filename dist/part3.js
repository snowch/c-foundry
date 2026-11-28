window.PART_THREE = {
  "big-o": {
    "intro": "An algorithm is a method for solving a problem. A C program implements that method. Count the work on specific inputs, explain why the result is correct, then describe how work and storage grow. This chapter builds on arrays, loops, functions, size_t and integer division.",
    "outcomes": [
      "Define input size and the operation being counted.",
      "State a growth bound with its case and assumptions.",
      "State a loop invariant, use it to prove the result, and give a decreasing measure to justify termination."
    ],
    "topics": {
      "1": {
        "intro": "Choose what makes the input larger and what operation to count. Here size is the number of elements in the search range. The unit of work is one comparison of an element with the target.",
        "explanation": "scan receives a live array of at least n elements. It checks no element if n is zero. For each inspected element the function increments comparisons and tests that element against target. A match stops the loop. An absent target makes the loop visit all n elements. The function returns the count of comparisons.",
        "code": "#include <stdio.h>\n\nsize_t scan(const int *a, size_t n, int target) {\n  size_t comparisons = 0;\n  for (size_t i = 0; i < n; ++i) {\n    ++comparisons;\n    if (a[i] == target)\n      break;\n  }\n  return comparisons;\n}\n\nint main(void) {\n  int a[] = {2, 4, 6, 8};\n  printf(\"comparisons=%zu\\n\", scan(a, 4, 7));\n  return 0;\n}\n",
        "expected": "comparisons=4",
        "walkthrough": "The array holds 2, 4, 6 and 8, and the target is 7. The loop makes four comparisons and never finds a match. It stops when i reaches 4, before reading that index.",
        "pitfall": "State which operation the count includes. This counter increments for element-to-target comparisons. Loop tests, updates and the runner’s elapsed time measure other work.",
        "question": "In the original call scan(a, 4, 7), what does the size argument 4 count?",
        "choices": [
          "The number of initialized elements supplied to scan",
          "The number of bytes occupied by the array"
        ],
        "answer": 0,
        "why": "The loop uses n as an element bound. Here the call supplies the four initialized elements.",
        "tryit": "Replace a with {2, 4, 6, 8, 10, 12, 14, 16}, then change scan(a, 4, 7) to scan(a, 8, 7). Predict comparisons= and run. Change the target to 2, predict again, and explain why the same size can give a different count.",
        "input": "",
        "runtime": "browser",
        "prediction": "How many comparisons will scan make with eight elements when the target is absent and when it is first?",
        "extension": "Keep the array and set the length argument to 0. Predict comparisons=, then run. Explain why no element access is needed.",
        "sourceTrace": {
          "title": "Follow the counted comparisons",
          "scope": "These steps model the original scan. Choose Run code to test another input.",
          "stateLabels": [
            "Index",
            "Array element",
            "Comparisons"
          ],
          "steps": [
            {
              "line": 7,
              "what": "Compare a[0] with 7.",
              "why": "The first available element is 2. The comparison fails.",
              "output": "",
              "values": [
                "0",
                "2",
                "1"
              ]
            },
            {
              "line": 7,
              "what": "Compare a[1] with 7.",
              "why": "The loop advances to the next available element.",
              "output": "",
              "values": [
                "1",
                "4",
                "2"
              ]
            },
            {
              "line": 7,
              "what": "Compare a[2] with 7.",
              "why": "The third value is 6 and also differs.",
              "output": "",
              "values": [
                "2",
                "6",
                "3"
              ]
            },
            {
              "line": 7,
              "what": "Compare a[3] with 7.",
              "why": "The last value is 8. All four tests have failed.",
              "output": "",
              "values": [
                "3",
                "8",
                "4"
              ]
            },
            {
              "line": 5,
              "what": "Stop when i reaches 4.",
              "why": "The condition prevents a read at index 4.",
              "output": "",
              "values": [
                "4",
                "",
                "4"
              ]
            },
            {
              "line": 15,
              "what": "Print the number of comparisons.",
              "why": "scan returns the count after visiting the allowed prefix.",
              "output": "comparisons=4",
              "values": [
                "",
                "",
                "4"
              ]
            }
          ]
        }
      },
      "2": {
        "intro": "A growth bound describes what happens for large inputs. Big O is an upper bound. Ω, or Omega, is a lower bound. Θ, or Theta, is a tight bound that combines both.",
        "explanation": "For every integer n ≥ 1, 3n ≤ 3n + 2 ≤ 5n. The work function 3n + 2 therefore grows as Θ(n). In general, O(g(n)) requires f(n) ≤ Cg(n) for some positive constant C above a threshold. Ω reverses the inequality with its own constant. Θ requires both. Choose the particular work function and case before giving a bound.",
        "code": "#include <stdio.h>\n\nint main(void) {\n  for (size_t n = 1; n <= 4; n *= 2)\n    printf(\"n=%zu count=%zu upper=%zu\\n\", n, 3 * n + 2, 5 * n);\n  return 0;\n}\n",
        "expected": "n=1 count=5 upper=5\nn=2 count=8 upper=10\nn=4 count=14 upper=20",
        "walkthrough": "The program computes the formula and its upper bound at 1, 2 and 4. Those rows illustrate the inequality. The bound follows generally because 2 ≤ 2n when n ≥ 1. O(n²) is another valid upper bound on this function, with a larger order of growth.",
        "pitfall": "O(n) does not mean exactly n operations or a fixed number of milliseconds.",
        "question": "Which is the tight growth class of 3n+2?",
        "choices": [
          "Θ(n²)",
          "Θ(n)"
        ],
        "answer": 1,
        "why": "Both a constant-times-n upper and lower bound exist.",
        "tryit": "Change n <= 4 to n <= 8 in main.c. Predict count= and upper= at n=8, then run. Compare the last row and explain why 3n + 2 fits below 5n at each integer n ≥ 1.",
        "input": "",
        "runtime": "browser",
        "prediction": "What count and upper bound will the program compute for n=8?",
        "exampleTable": {
          "caption": "Calculated bounds on 3n + 2",
          "headings": [
            "n",
            "Lower 3n",
            "Count",
            "Upper 5n"
          ],
          "rows": [
            [
              "1",
              "3",
              "5",
              "5"
            ],
            [
              "2",
              "6",
              "8",
              "10"
            ],
            [
              "4",
              "12",
              "14",
              "20"
            ]
          ]
        },
        "extension": "Add lower=%zu to the printf format after count=%zu and insert 3 * n before the 5 * n argument. Predict the lower field at n=8 and run. Give a separate upper constant for 4n + 3 when n ≥ 1."
      },
      "3": {
        "intro": "Compare how five work functions change as the input doubles. A problem that halves at each step can have a logarithmic count. Visiting every ordered pair of elements gives a quadratic count.",
        "explanation": "For positive powers of two, integer halving to one takes exactly log₂(n) steps. The program counts those steps and calculates 1, n, n log₂(n) and n². The expression n log₂(n) gives linearithmic growth. Merge sort is an example because it does linear work per splitting level. These values are calculated work models.",
        "code": "#include <stdio.h>\n\nint main(void) {\n  for (size_t n = 4; n <= 8; n *= 2) {\n    size_t levels = 0;\n    for (size_t m = n; m > 1; m /= 2)\n      ++levels;\n    printf(\"n=%zu constant=1 log=%zu linear=%zu nlog=%zu square=%zu\\n\", n,\n           levels, n, n * levels, n * n);\n  }\n  return 0;\n}\n",
        "expected": "n=4 constant=1 log=2 linear=4 nlog=8 square=16\nn=8 constant=1 log=3 linear=8 nlog=24 square=64",
        "walkthrough": "As n goes from 4 to 8, constant stays at 1 and log goes from 2 to 3. Linear doubles, nlog goes from 8 to 24, and square quadruples. The factor for nlog changes with the starting value.",
        "pitfall": "For other positive integers, repeated integer halving to one counts the whole steps, or the floor of log₂(n). Keep this example’s loop bounds small so each computed product fits.",
        "question": "What happens to n² when n doubles?",
        "choices": [
          "It becomes four times as large",
          "It becomes twice as large"
        ],
        "answer": 0,
        "why": "(2n)² equals 4n².",
        "tryit": "Change n <= 8 to n <= 16. Predict the five fields at n=16 and choose Run code. Identify which count stays constant, grows by one, doubles or quadruples. Calculate the change for nlog separately.",
        "input": "",
        "runtime": "browser",
        "prediction": "How will each formula change when n doubles from 8 to 16?",
        "exampleTable": {
          "caption": "Calculated work as the input doubles",
          "headings": [
            "Work",
            "n = 4",
            "n = 8"
          ],
          "rows": [
            [
              "1",
              "1",
              "1"
            ],
            [
              "log₂(n)",
              "2",
              "3"
            ],
            [
              "n",
              "4",
              "8"
            ],
            [
              "n log₂(n)",
              "8",
              "24"
            ],
            [
              "n²",
              "16",
              "64"
            ]
          ]
        }
      },
      "4": {
        "intro": "The same algorithm can do different amounts of work for different inputs of the same size. Name the case before quoting a bound.",
        "explanation": "With n distinct elements, a successful linear search takes as many comparisons as the first matching position counted from one. An absent key takes n comparisons. The best successful case takes one and the worst case takes n. If each present position is equally likely and every query succeeds, the average is (1 + 2 + … + n) / n = (n + 1) / 2.",
        "code": "#include <stdio.h>\n\nsize_t scan(const int *a, size_t n, int target) {\n  size_t comparisons = 0;\n  for (size_t i = 0; i < n; ++i) {\n    ++comparisons;\n    if (a[i] == target)\n      break;\n  }\n  return comparisons;\n}\n\nint main(void) {\n  int a[] = {2, 4, 6, 8};\n  printf(\"first=%zu last=%zu absent=%zu\\n\", scan(a, 4, 2), scan(a, 4, 8),\n         scan(a, 4, 7));\n  return 0;\n}\n",
        "expected": "first=1 last=4 absent=4",
        "walkthrough": "The starter searches for 2, 8 and 7 in the same array. The first target takes one comparison. Both the last and absent targets take four. Under the uniform successful-query assumption the average grows linearly with n.",
        "pitfall": "State the query distribution you used for an average-case claim. A workload concentrated on the first value gives a smaller mean. Counted work and elapsed time answer different questions.",
        "question": "Does average-case analysis require an input distribution?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 1,
        "why": "An expectation is defined relative to probabilities over inputs.",
        "tryit": "Run the unchanged starter and record first= and last=. Change scan(a, 4, 2) to scan(a, 4, 4) and rename first= to target4=. Predict and run. Repeat for target 6 and rename the field target6=. Calculate the mean of the four successful-position counts.",
        "input": "",
        "runtime": "browser",
        "prediction": "How many comparisons will targets 4 and 6 take in the same array?",
        "extension": "Imagine 70 of 100 queries target the first element and 10 target each of the other three. Multiply each count by its frequency and divide the total by 100. Compare this mean with the evenly distributed case."
      },
      "5": {
        "intro": "Time complexity describes how work grows. Auxiliary space measures extra workspace beyond the input under a stated convention. Amortized analysis bounds the work of a sequence, including its expensive operations.",
        "explanation": "When length equals capacity before an append, grow to capacity 1 or double the existing capacity. The model charges one copy for every existing element at that growth. The copy counts form a geometric sum smaller than 2N over N positive appends. Including a write for each new element gives O(N) total work and O(1) amortized work per append. One growth can still copy every current element. The capacity measures the data structure’s storage. A real allocator can resize in place or move the allocation.",
        "code": "#include <stdio.h>\n\nint main(void) {\n  const size_t appends = 8;\n  size_t cap = 0, moves = 0;\n  for (size_t length = 0; length < appends; ++length) {\n    if (length == cap) {\n      moves += length;\n      cap = cap ? cap * 2 : 1;\n    }\n  }\n  printf(\"appends=%zu copied=%zu capacity=%zu\\n\", appends, moves, cap);\n  return 0;\n}\n",
        "expected": "appends=8 copied=7 capacity=8",
        "walkthrough": "The first append grows from zero to one and copies zero elements. The second, third and fifth append account for 1, 2 and 4 copies. After eight appends the model reports seven copies and capacity 8. The program updates counts to model these costs.",
        "pitfall": "Amortized O(1) is neither worst-case O(1) for each append nor an average over random inputs.",
        "question": "Can one append still cost Θ(n)?",
        "choices": [
          "Yes, when it grows the buffer",
          "No, amortized means every call is constant"
        ],
        "answer": 0,
        "why": "The total sequence bound permits occasional expensive operations.",
        "tryit": "Change appends from 8 to 9 in main.c. Predict copied= and capacity= before choosing Run code. Identify the append that triggers the extra growth. Change appends to 0 and compare.",
        "input": "",
        "runtime": "browser",
        "prediction": "When will the ninth append need to grow, and what total copy count will it report?",
        "exampleTable": {
          "caption": "The modeled growth events in eight appends",
          "headings": [
            "Append",
            "Capacity before → after",
            "Copies",
            "Total copies"
          ],
          "rows": [
            [
              "1",
              "0 → 1",
              "0",
              "0"
            ],
            [
              "2",
              "1 → 2",
              "1",
              "1"
            ],
            [
              "3",
              "2 → 4",
              "2",
              "3"
            ],
            [
              "5",
              "4 → 8",
              "4",
              "7"
            ]
          ]
        },
        "extension": "Restore appends to 8. Replace cap = cap ? cap * 2 : 1; with cap += 1;. Predict the copy count and run. Compare this fixed increment with doubling."
      },
      "6": {
        "intro": "A loop invariant is a statement that holds at a chosen point on each trip through a loop. Show that it holds initially and stays true after an iteration. Then use it at the stopping point to explain the result.",
        "explanation": "Just before the loop test at index i, sum equals the sum of the prefix [0, i), and 0 ≤ i ≤ n. The prefix is empty at i = 0 and sum starts at zero. When i < n, adding a[i] and increasing i extends the prefix by one. The nonnegative measure n − i decreases each iteration, so the loop stops. When i = n, the prefix contains the whole input. This assumes a live array and representable running totals.",
        "code": "#include <stdio.h>\n\nint main(void) {\n  int a[] = {3, 1, 4}, sum = 0;\n  size_t n = sizeof a / sizeof a[0];\n  for (size_t i = 0; i < n; ++i) {\n    printf(\"before i=%zu sum=%d\\n\", i, sum);\n    sum += a[i];\n  }\n  printf(\"total=%d\\n\", sum);\n  return 0;\n}\n",
        "expected": "before i=0 sum=0\nbefore i=1 sum=3\nbefore i=2 sum=4\ntotal=8",
        "walkthrough": "The first before line reports sum 0. The second reports 3. The third reports 4. After adding the final element, total is 8. The printed lines illustrate the invariant on this run.",
        "pitfall": "A statement that holds only after the loop is a postcondition, not enough to explain preservation.",
        "question": "In the summing loop, what does sum represent just before iteration i adds a[i]?",
        "choices": [
          "The sum of every element in the array",
          "The sum of a[0] through a[i - 1]"
        ],
        "answer": 1,
        "why": "At the condition test, sum covers exactly the earlier prefix. The next element a[i] enters that prefix after the update.",
        "tryit": "Change the middle element of a from 1 to 7. Predict each before i= line and total=. Run and identify the first changed row. Explain which prefix it represents.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which before line changes first if the middle element becomes 7?",
        "extension": "Restore the array and set sum = 1 in its declaration. Predict the first before line and find where the invariant fails. Restore sum = 0, replace n’s initializer with 0, and predict the total for an empty prefix.",
        "sourceTrace": {
          "title": "Track the sum before each update",
          "scope": "These steps show the original three-element array. Use Run code for an edited input.",
          "stateLabels": [
            "Index",
            "Earlier elements in the sum",
            "Sum"
          ],
          "steps": [
            {
              "line": 7,
              "what": "Print the state before adding a[0].",
              "why": "The earlier prefix is empty.",
              "output": "before i=0 sum=0",
              "values": [
                "0",
                "",
                "0"
              ]
            },
            {
              "line": 8,
              "what": "Add a[0].",
              "why": "The prefix will contain 3 at the next loop test.",
              "output": "before i=0 sum=0",
              "values": [
                "0",
                "3",
                "3"
              ]
            },
            {
              "line": 7,
              "what": "Print the state before adding a[1].",
              "why": "Only the first element has contributed.",
              "output": "before i=0 sum=0\nbefore i=1 sum=3",
              "values": [
                "1",
                "3",
                "3"
              ]
            },
            {
              "line": 8,
              "what": "Add a[1].",
              "why": "The accumulated value is now 3 + 1.",
              "output": "before i=0 sum=0\nbefore i=1 sum=3",
              "values": [
                "1",
                "3, 1",
                "4"
              ]
            },
            {
              "line": 7,
              "what": "Print the state before adding a[2].",
              "why": "The sum covers the first two elements.",
              "output": "before i=0 sum=0\nbefore i=1 sum=3\nbefore i=2 sum=4",
              "values": [
                "2",
                "3, 1",
                "4"
              ]
            },
            {
              "line": 8,
              "what": "Add a[2].",
              "why": "All three elements have now contributed.",
              "output": "before i=0 sum=0\nbefore i=1 sum=3\nbefore i=2 sum=4",
              "values": [
                "2",
                "3, 1, 4",
                "8"
              ]
            },
            {
              "line": 10,
              "what": "Print the final total.",
              "why": "At termination the prefix includes every element.",
              "output": "before i=0 sum=0\nbefore i=1 sum=3\nbefore i=2 sum=4\ntotal=8",
              "values": [
                "",
                "3, 1, 4",
                "8"
              ]
            }
          ]
        }
      },
      "7": {
        "intro": "State a prediction that a run could show is wrong. Keep the target case and operation count fixed while changing the input length.",
        "explanation": "For an absent key this scan compares every element once. Predict the counts for two lengths and compare them with the counter. A timing experiment would use a larger repeated workload and measure only the intended region after checking correctness. Record the input and conditions with each observation.",
        "code": "#include <stdio.h>\n\nsize_t scan(const int *a, size_t n, int target) {\n  size_t comparisons = 0;\n  for (size_t i = 0; i < n; ++i) {\n    ++comparisons;\n    if (a[i] == target)\n      break;\n  }\n  return comparisons;\n}\n\nint main(void) {\n  int a[] = {1, 2, 3, 4, 5, 6, 7, 8};\n  size_t small = scan(a, 4, 99), large = scan(a, 8, 99);\n  printf(\"small=%zu large=%zu ratio=%zu\\n\", small, large, large / small);\n  return 0;\n}\n",
        "expected": "small=4 large=8 ratio=2",
        "walkthrough": "scan returns a count. The program compares 4 and 8 for the absent key. Its ratio divides two size_t integers, which gives exactly two for these chosen counts. Another pair of lengths can give an integer quotient that drops a fraction.",
        "pitfall": "Benchmarking a different target distribution changes the question being answered.",
        "question": "Which should come before timing?",
        "choices": [
          "Correctness checks and a stated workload",
          "Choosing the fastest-looking result"
        ],
        "answer": 0,
        "why": "A fast incorrect program is not an implementation of the required algorithm.",
        "tryit": "Change the two scan lengths from 4 and 8 to 2 and 4 and keep the key 99. Record your prediction, then choose Run code and compare small=, large= and ratio=. Open Compare counted search operations from the chapter overview. Identify the target used there before comparing its counts with this experiment.",
        "input": "",
        "runtime": "browser",
        "prediction": "What three fields do you expect when the two lengths change to 2 and 4?",
        "extension": "Use lengths 3 and 8. Predict both counts and the printed integer ratio. Explain how the printed ratio differs from the mathematical quotient."
      }
    },
    "practicePlan": {
      "goal": "Compare counted search operations and explain what changes when the input doubles.",
      "tasks": [
        "In the editor, keep key 99 and use prefixes of length 2 and 4. Write down both predicted counts and the ratio before choosing Run code.",
        "Open Compare counted search operations from the chapter overview. Predict linear and binary probe counts at 8 and 16 sorted elements for the last-element target. Move the slider and compare with the displayed counts."
      ],
      "checks": [
        "Check both absent-key counts and explain the ratio using the loop.",
        "Name the target case in the explorer. Compare the display with the predictions for that case, then state why the observed counts alone cannot establish a growth bound."
      ],
      "example": "big-o-7"
    }
  },
  "searching": {
    "intro": "Find values in arrays and records. Start with a linear scan, then use sorted order to narrow an interval. Build on array bounds, pointer and length parameters, Boolean guards and growth notation. This chapter uses half-open intervals to find insertion positions.",
    "outcomes": [
      "Implement linear and binary search with a precise absence result.",
      "Preserve a half-open interval invariant.",
      "Distinguish finding one match from finding a duplicate range."
    ],
    "topics": {
      "1": {
        "intro": "A linear search is a good baseline: inspect each initialized element until a match is found or the collection ends.",
        "explanation": "The variable found starts at n. This sentinel is a value with a special meaning, here no matching index. The loop examines indexes below n and stores the first matching index before it stops. Check found against n before using it as an index. The method accepts unsorted data, uses constant extra space and takes Θ(n) comparisons in its worst case.",
        "code": "#include <stdio.h>\n\nint main(void) {\n  int a[] = {8, 3, 8};\n  const size_t n = sizeof a / sizeof a[0];\n  const int key = 8;\n  size_t found = n;\n  for (size_t i = 0; i < n; ++i)\n    if (a[i] == key) {\n      found = i;\n      break;\n    }\n  printf(\"first=%zu\\n\", found);\n  return 0;\n}\n",
        "expected": "first=0",
        "walkthrough": "The array holds 8, 3 and 8. The first comparison succeeds and sets found to 0. The loop stops before inspecting the second occurrence. Console reports first=0, the index of the first match.",
        "pitfall": "Returning a plausible index without a distinct absence value can make an unsuccessful search look successful.",
        "question": "Does linear search require sorted input?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "It checks each candidate directly rather than discarding an ordered interval.",
        "tryit": "Set key to 99 in main.c. Predict first=, then choose Run code. Explain why the value reports absence. Repeat with key 3 and compare the result with the position of 3.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which index will the loop report for key 3? What will it report for a missing key?"
      },
      "2": {
        "intro": "Binary search uses sorted order to rule out a portion of the remaining positions on each iteration. This version finds the lower bound, the earliest position where a key can be inserted in sorted order.",
        "explanation": "The array is sorted in nondecreasing order. The half-open interval [lo, hi) holds elements still to classify. Values before lo are smaller than key, and values at or after hi are at least key. If a[mid] is smaller than key, move lo to mid + 1. Otherwise move hi to mid. The answer lies between the boundaries, including the endpoint hi, and can equal n. Each step reduces the interval roughly by half. To test membership, check the resulting index against n before reading the element.",
        "code": "#include <stdio.h>\n\nsize_t lower(const int *a, size_t n, int key) {\n  size_t lo = 0, hi = n;\n  while (lo < hi) {\n    size_t mid = lo + (hi - lo) / 2;\n    if (a[mid] < key)\n      lo = mid + 1;\n    else\n      hi = mid;\n  }\n  return lo;\n}\n\nint main(void) {\n  int a[] = {2, 4, 6, 8, 10};\n  const size_t n = sizeof a / sizeof a[0];\n  const int key = 8;\n  size_t i = lower(a, n, key);\n  printf(\"position=%zu found=%d\\n\", i, i < n && a[i] == key);\n  return 0;\n}\n",
        "expected": "position=3 found=1",
        "walkthrough": "For key 8, the loop probes indexes 2, 4 and 3. It finishes with lo and hi both 3. The expression i < n succeeds, and a[3] is 8, so found is 1. When the answer is n, the first comparison makes the right operand of && unnecessary.",
        "pitfall": "Applying the same code to an unsorted array removes the argument that discarded values cannot match.",
        "question": "Why can binary search discard a half?",
        "choices": [
          "The target is an integer",
          "The array is sorted under the same ordering"
        ],
        "answer": 1,
        "why": "Sorted order lets the comparison rule out a portion of the remaining range while preserving the possible boundary.",
        "tryit": "Set key to 9 in main.c. Predict position= and found=, choose Run code and explain where 9 could be inserted. Repeat with key 11 and explain how the membership test handles the endpoint.",
        "input": "",
        "runtime": "browser",
        "prediction": "Where would key 9 go, and will the equality check report a match?",
        "sourceTrace": {
          "title": "Follow the lower-bound interval",
          "scope": "These steps model the original sorted array and key 8. Use Run code to check an edited key.",
          "stateLabels": [
            "lo",
            "hi",
            "Probe index",
            "Element"
          ],
          "steps": [
            {
              "line": 4,
              "what": "Start with boundaries 0 and 5.",
              "why": "This includes all five unclassified elements.",
              "output": "",
              "values": [
                "0",
                "5",
                "",
                ""
              ]
            },
            {
              "line": 6,
              "what": "Probe index 2 and read 6.",
              "why": "6 is smaller than the key.",
              "output": "",
              "values": [
                "0",
                "5",
                "2",
                "6"
              ]
            },
            {
              "line": 8,
              "what": "Move lo to 3.",
              "why": "Every position through index 2 contains a value smaller than 8.",
              "output": "",
              "values": [
                "3",
                "5",
                "2",
                "6"
              ]
            },
            {
              "line": 6,
              "what": "Probe index 4 and read 10.",
              "why": "10 is at least the key, so the first such position can be here or earlier.",
              "output": "",
              "values": [
                "3",
                "5",
                "4",
                "10"
              ]
            },
            {
              "line": 10,
              "what": "Move hi to 4.",
              "why": "Index 4 is classified and remains a possible answer boundary.",
              "output": "",
              "values": [
                "3",
                "4",
                "4",
                "10"
              ]
            },
            {
              "line": 6,
              "what": "Probe index 3 and read 8.",
              "why": "Equality also qualifies for lower bound.",
              "output": "",
              "values": [
                "3",
                "4",
                "3",
                "8"
              ]
            },
            {
              "line": 10,
              "what": "Move hi to 3.",
              "why": "The two boundaries now meet at the first position whose value is at least 8.",
              "output": "",
              "values": [
                "3",
                "3",
                "3",
                "8"
              ]
            },
            {
              "line": 12,
              "what": "Return the boundary.",
              "why": "lo is the insertion position.",
              "output": "",
              "values": [
                "3",
                "3",
                "",
                ""
              ]
            },
            {
              "line": 20,
              "what": "Print the position and match check.",
              "why": "The position is in bounds and has the requested value.",
              "output": "position=3 found=1",
              "values": [
                "3",
                "3",
                "",
                ""
              ]
            }
          ]
        }
      },
      "3": {
        "intro": "Choose what each interval endpoint means. The half-open convention includes lo and excludes hi. An inclusive exact-match search includes both endpoints while its interval has candidates.",
        "explanation": "When lo equals hi in a half-open search, every element has been classified. When lo < hi, lo + (hi - lo) / 2 picks an element inside the interval. Move lo past mid when its value is too small. Otherwise move hi to mid, preserving that position as a possible answer boundary. For an empty prefix, n is zero and the loop makes no reads, even if the pointer is NULL.",
        "code": "#include <stdio.h>\n\nsize_t lower(const int *a, size_t n, int key) {\n  size_t lo = 0, hi = n;\n  while (lo < hi) {\n    size_t mid = lo + (hi - lo) / 2;\n    if (a[mid] < key)\n      lo = mid + 1;\n    else\n      hi = mid;\n  }\n  return lo;\n}\n\nint main(void) {\n  printf(\"empty=%zu\\n\", lower(NULL, 0, 7));\n  int a[] = {7};\n  const size_t n = sizeof a / sizeof a[0];\n  const int key = 8;\n  size_t position = lower(a, n, key);\n  printf(\"before=%zu after=%zu\\n\", lower(a, n, 6), position);\n  return 0;\n}\n",
        "expected": "empty=0\nbefore=0 after=1",
        "walkthrough": "The empty call returns 0 without reading anything. For the array containing 7, key 6 returns position 0 and key 8 returns position 1. Position 1 is the endpoint. It describes an insertion after 7.",
        "pitfall": "Mixing hi=n with an inclusive lo≤hi condition can read one past the array.",
        "question": "What represents an empty half-open interval?",
        "choices": [
          "lo == hi",
          "lo == hi + 1"
        ],
        "answer": 0,
        "why": "The number of candidate positions is hi−lo.",
        "tryit": "Change the initializer to {7, 9}. After the final printf, add if (position < n) printf(\"at=%d\\n\", a[position]); else puts(\"at=end\");. Predict both positions and the status of position for key 8, then choose Run code.",
        "input": "",
        "runtime": "browser",
        "prediction": "What will the same position of 1 mean after adding a second element with value 9?",
        "exampleTable": {
          "caption": "Two interval conventions used in this chapter",
          "headings": [
            "Search",
            "Positions to inspect",
            "Empty interval"
          ],
          "rows": [
            [
              "Lower bound",
              "From lo through hi − 1",
              "lo equals hi"
            ],
            [
              "Exact search practice",
              "From lo through hi",
              "lo exceeds hi"
            ]
          ]
        },
        "extension": "Keep the two values and the added status line. Change key to 10. Predict the endpoint and run again. Explain why the guard keeps this endpoint out of the array access."
      },
      "4": {
        "intro": "Finding any matching element does not locate every duplicate. Use two boundary searches to describe the full matching range.",
        "explanation": "lower finds the first value at least key. upper finds the first value greater than key. If no such value exists the helper returns n. For lower, equality moves hi to mid. For upper, equality moves lo past mid. The matching indexes occupy [lower, upper), so subtract the two boundaries to count matches.",
        "code": "#include <stdio.h>\n\nsize_t lower(const int *a, size_t n, int key) {\n  size_t lo = 0, hi = n;\n  while (lo < hi) {\n    size_t mid = lo + (hi - lo) / 2;\n    if (a[mid] < key)\n      lo = mid + 1;\n    else\n      hi = mid;\n  }\n  return lo;\n}\nsize_t upper(const int *a, size_t n, int key) {\n  size_t lo = 0, hi = n;\n  while (lo < hi) {\n    size_t mid = lo + (hi - lo) / 2;\n    if (a[mid] <= key)\n      lo = mid + 1;\n    else\n      hi = mid;\n  }\n  return lo;\n}\n\nint main(void) {\n  int a[] = {1, 3, 3, 3, 8};\n  const size_t n = sizeof a / sizeof a[0];\n  const int key = 3;\n  size_t lo = lower(a, n, key), hi = upper(a, n, key);\n  printf(\"range=[%zu,%zu) count=%zu\\n\", lo, hi, hi - lo);\n  return 0;\n}\n",
        "expected": "range=[1,4) count=3",
        "walkthrough": "For key 3, lower returns 1 and upper returns 4. The matches occupy indexes 1, 2 and 3. The end boundary excludes index 4, which contains 8.",
        "pitfall": "An exact-match binary search can stop at any matching occurrence. Keep searching toward the appropriate boundary when you need the full duplicate range.",
        "question": "If lower and upper give the matching range [lo,hi) for one key, how many elements match?",
        "choices": [
          "hi - lo + 1",
          "hi - lo"
        ],
        "answer": 1,
        "why": "The endpoint hi is excluded.",
        "tryit": "Set key to 4 and predict the two boundaries and count. Run and explain the empty matching range. Repeat for keys 1, 8 and 9. Record the interval and count each time.",
        "input": "",
        "runtime": "browser",
        "prediction": "Where do the two boundaries meet for missing key 4?",
        "exampleTable": {
          "caption": "The array positions and duplicate range for key 3",
          "headings": [
            "Index",
            "Value",
            "Matching range"
          ],
          "rows": [
            [
              "0",
              "1",
              "Before"
            ],
            [
              "1",
              "3",
              "Start"
            ],
            [
              "2",
              "3",
              "Inside"
            ],
            [
              "3",
              "3",
              "Inside"
            ],
            [
              "4",
              "8",
              "End boundary"
            ]
          ]
        },
        "extension": "Restore key 3 and use {3, 3, 3, 3, 3} as the initializer. Predict the full duplicate range and run. Then replace the initializer of n with 0. The backing array still exists, and both helpers search the empty prefix."
      },
      "5": {
        "intro": "Search records by a field, such as ID. This example finds an insertion position in a sorted collection, then checks whether that position actually holds the requested ID.",
        "explanation": "find_id searches rows arranged by nondecreasing ID. It returns the first index whose ID is at least the key, or n at the end. Check the index and the ID before reading the located row. Keep the IDs sorted when adding or moving records. Every name in this example points to a string literal that lives for the whole program.",
        "code": "#include <stdio.h>\n\ntypedef struct {\n  int id;\n  const char *name;\n} Row;\nsize_t find_id(const Row *rows, size_t n, int id) {\n  size_t lo = 0, hi = n;\n  while (lo < hi) {\n    size_t mid = lo + (hi - lo) / 2;\n    if (rows[mid].id < id)\n      lo = mid + 1;\n    else\n      hi = mid;\n  }\n  return lo;\n}\n\nint main(void) {\n  Row rows[] = {{2, \"Ada\"}, {5, \"Grace\"}, {9, \"Linus\"}};\n  const size_t n = sizeof rows / sizeof rows[0];\n  const int key = 5;\n  size_t i = find_id(rows, n, key);\n  if (i < n && rows[i].id == key)\n    printf(\"%d %s\\n\", rows[i].id, rows[i].name);\n  else\n    puts(\"not found\");\n  return 0;\n}\n",
        "expected": "5 Grace",
        "walkthrough": "The input IDs are 2, 5 and 9. Key 5 reaches index 1 and matches its ID, so the program prints 5 Grace. Other keys can reach a valid insertion position and still be missing.",
        "pitfall": "Searching by one field in a table ordered by another field does not satisfy binary search’s precondition.",
        "question": "Which row order does the ID-based binary search in find_id require?",
        "choices": [
          "Ascending ID order",
          "Alphabetical name order"
        ],
        "answer": 0,
        "why": "Every comparison is against rows[mid].id.",
        "tryit": "Set key to 9 in main.c. Predict the row and choose Run code. Repeat with key 8. Explain why a valid insertion position can produce the missing message.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which row is printed for key 9? What does the same program report for key 8?",
        "extension": "Compare keys 1, 2 and 10 for the same array, then set n to 0 and search for 5. Predict whether each query prints a row. The bounds check must make the empty and past-end cases usable."
      }
    },
    "practice": "search",
    "practicePlan": {
      "goal": "Insert one row at a lower-bound position and preserve sorted IDs.",
      "tasks": [
        "In the workshop editor, give rows four slots with Row rows[4] = {{2, \"Ada\"}, {5, \"Grace\"}, {9, \"Linus\"}};. Set the number of initialized rows to three and keep it in a mutable variable.",
        "Use find_id to locate the position for {7, \"Sam\"}. Check for a duplicate and spare capacity. Shift the initialized suffix one position right, starting with its last row, then store the new row and increase the count.",
        "Print the initialized IDs in order. Try a duplicate ID and an insertion with all four slots filled. Check that a rejected insertion leaves the IDs and count unchanged."
      ],
      "checks": [
        "Inserting ID 7 into the original three rows should produce 2 5 7 9.",
        "Use a fresh three-row array to check a duplicate 5. The expected IDs stay 2 5 9. After the successful insert, a request for ID 10 must leave 2 5 7 9."
      ],
      "example": "searching-5"
    },
    "practiceIntro": "The graded exact-match search keeps an inclusive interval and reports -1 for a miss. The later workshop uses a half-open search to insert a row at a checked position."
  },
  "sorting": {
    "intro": "Rearrange values into order and preserve every occurrence. Count selected operations, track extra storage and compare the order of equal keys. This chapter uses arrays, loop invariants, growth bounds and the comparison callback from Chapter 9.",
    "outcomes": [
      "Maintain sorted regions without losing values.",
      "Compare quadratic worst-case work with merge sort’s Θ(n log n) work and quicksort’s dependence on partition balance.",
      "Use callbacks and auxiliary storage safely."
    ],
    "topics": {
      "1": {
        "intro": "Selection sort searches the unsorted suffix for its smallest value. Insertion sort places the next value into the sorted prefix. Both extend a sorted region.",
        "explanation": "Before selection iteration i, the prefix contains the i smallest values in order. Find the smallest remaining value and swap it into position i. Before insertion iteration i, the prefix contains the original first i values in order. Save a[i] as x, shift the larger prefix values right, then insert x. Using a strict comparison preserves the order of equal values in this insertion method. Both algorithms have quadratic worst-case work and use constant extra space here.",
        "code": "#include <stdio.h>\n\nvoid show(const int *a, size_t n) {\n  for (size_t i = 0; i < n; ++i)\n    printf(\"%s%d\", i ? \" \" : \"\", a[i]);\n  puts(\"\");\n}\nsize_t insertion(int *a, size_t n) {\n  size_t moves = 0;\n  for (size_t i = 1; i < n; ++i) {\n    int x = a[i];\n    size_t j = i;\n    while (j && a[j - 1] > x) {\n      a[j] = a[j - 1];\n      --j;\n      ++moves;\n    }\n    a[j] = x;\n  }\n  return moves;\n}\ntypedef struct { size_t comparisons, swaps; } Work;\n\nWork selection(int *a, size_t n) {\n  Work work = {0, 0};\n  for (size_t i = 0; i < n; ++i) {\n    size_t least = i;\n    for (size_t j = i + 1; j < n; ++j) {\n      ++work.comparisons;\n      if (a[j] < a[least]) least = j;\n    }\n    if (least != i) {\n      int t = a[i];\n      a[i] = a[least];\n      a[least] = t;\n      ++work.swaps;\n    }\n  }\n  return work;\n}\n\nint main(void) {\n  int a[] = {4, 1, 3, 2}, b[] = {4, 1, 3, 2};\n  Work selection_work = selection(a, 4);\n  size_t shifts = insertion(b, 4);\n  show(a, 4);\n  show(b, 4);\n  printf(\"comparisons=%zu swaps=%zu shifts=%zu\\n\", selection_work.comparisons, selection_work.swaps, shifts);\n  return 0;\n}\n",
        "expected": "1 2 3 4\n1 2 3 4\ncomparisons=6 swaps=2 shifts=4",
        "walkthrough": "Both arrays begin with 4, 1, 3 and 2. Selection locates 1 and swaps it into index 0. Insertion saves 1, shifts 4 and fills the gap. Both arrays finish with 1, 2, 3 and 4. The counters report selection’s key comparisons and swaps between distinct indexes, and insertion’s rightward shifts.",
        "pitfall": "Shifting without saving the insertion value first destroys information. Saving x makes the gap conceptual: the array still has storage at every index.",
        "question": "Which region is sorted before insertion iteration i?",
        "choices": [
          "a[0..i)",
          "a[i..n)"
        ],
        "answer": 0,
        "why": "The next value at i has not yet been inserted.",
        "tryit": "Set both initializers to {1, 2, 3, 4}. Predict the two sorted rows and the three counters, then run. Repeat with {4, 3, 2, 1} for both. Explain why each comparison count uses the same input size.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which counters will change when both algorithms receive an already sorted array?",
        "extension": "Use {2, 1, 2, 1} for both arrays. Predict the number of occurrences of each key after sorting. Compare the complete rows with the original values.",
        "sourceTrace": {
          "title": "Selection and insertion on the same values",
          "scope": "The selection pass is shown first, followed by the first insertion on its separate input copy.",
          "stateLabels": [
            "Method",
            "Array",
            "Cursor or saved key"
          ],
          "steps": [
            {
              "line": 27,
              "what": "Start the minimum search at index 0.",
              "why": "The selected prefix is empty.",
              "values": [
                "Selection",
                "4, 1, 3, 2",
                "least=0"
              ],
              "output": ""
            },
            {
              "line": 30,
              "what": "Find the smaller value 1 at index 1.",
              "why": "Later values in this suffix are larger.",
              "values": [
                "Selection",
                "4, 1, 3, 2",
                "least=1"
              ],
              "output": ""
            },
            {
              "line": 34,
              "what": "Copy the minimum to index 0.",
              "why": "The old 4 is held in t.",
              "values": [
                "Selection",
                "1, 1, 3, 2",
                "t=4"
              ],
              "output": ""
            },
            {
              "line": 35,
              "what": "Put the old first value into index 1.",
              "why": "The swap restores every occurrence.",
              "values": [
                "Selection",
                "1, 4, 3, 2",
                "prefix: 1"
              ],
              "output": ""
            },
            {
              "line": 11,
              "what": "Now consider insertion on its own original copy. Save 1.",
              "why": "The original first value is the sorted prefix.",
              "values": [
                "Insertion",
                "4, 1, 3, 2",
                "x=1"
              ],
              "output": ""
            },
            {
              "line": 14,
              "what": "Shift 4 right.",
              "why": "The saved key is still separate.",
              "values": [
                "Insertion",
                "4, 4, 3, 2",
                "x=1"
              ],
              "output": ""
            },
            {
              "line": 18,
              "what": "Fill the gap with 1.",
              "why": "The two-element prefix is sorted.",
              "values": [
                "Insertion",
                "1, 4, 3, 2",
                "prefix: 1, 4"
              ],
              "output": ""
            }
          ]
        }
      },
      "2": {
        "intro": "Start by merging two already sorted runs into one sorted sequence. The complete code also shows how merge sort uses the same operation after sorting smaller halves.",
        "explanation": "In merge_runs, i and j mark the unread positions in the two sorted runs, and k marks the next scratch slot. Copy the smaller value while both runs have elements. Take the left value first on equality. Copy the remainder when one run is empty. The scratch array contains all consumed values in order. merge_sort first handles two smaller halves, then merges and copies back. The recursion chapter explains why these smaller calls terminate.",
        "code": "#include <stdio.h>\n\nvoid show(const int *a, size_t n) {\n  for (size_t i = 0; i < n; ++i)\n    printf(\"%s%d\", i ? \" \" : \"\", a[i]);\n  puts(\"\");\n}\nvoid merge_runs(const int *a, size_t m, size_t n, int *tmp) {\n  size_t i = 0, j = m, k = 0;\n  while (i < m && j < n)\n    tmp[k++] = a[i] <= a[j] ? a[i++] : a[j++];\n  while (i < m)\n    tmp[k++] = a[i++];\n  while (j < n)\n    tmp[k++] = a[j++];\n}\n\nvoid merge_sort(int *a, int *tmp, size_t n) {\n  if (n < 2)\n    return;\n  size_t m = n / 2;\n  merge_sort(a, tmp, m);\n  merge_sort(a + m, tmp + m, n - m);\n  merge_runs(a, m, n, tmp);\n  for (size_t k = 0; k < n; ++k)\n    a[k] = tmp[k];\n}\n\nint main(void) {\n  int a[] = {5, 1, 4, 1, 3}, tmp[5];\n  merge_sort(a, tmp, 5);\n  show(a, 5);\n  return 0;\n}\n",
        "expected": "1 1 3 4 5",
        "walkthrough": "The input splits into 5, 1 and 4, 1, 3. After sorting the halves, merge_runs receives 1, 5 and 1, 3, 4. It first chooses the left 1 on equality. It then takes 1, 3 and 4 from the right, followed by 5. The finished array contains both occurrences of 1.",
        "pitfall": "Provide a separate writable scratch array with room for n elements. This implementation uses Θ(n log n) work for n of at least two, an n-element scratch buffer and logarithmic logical call depth. Scratch storage must not overlap the input array. Its cell count is separate from the logical recursive call state.",
        "question": "How much temporary array space does the original merge-sort implementation use for n elements?",
        "choices": [
          "O(1)",
          "O(n)"
        ],
        "answer": 1,
        "why": "The merge buffer has one slot per input element.",
        "tryit": "Change the input to {1, 5, 1, 3, 4}. Replace merge_sort(a, tmp, 5); with merge_runs(a, 2, 5, tmp); and show(a, 5); with show(tmp, 5);. Predict the merged array and run. Identify the left and right input runs.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which run supplies the first value when the two current keys are equal?",
        "extension": "Restore the starter and change the first 5 in a to 4. Predict the two occurrences of 1 and 4 in the final array. Run and check that both values appear twice.",
        "sourceTrace": {
          "title": "Merge two sorted runs",
          "scope": "This model follows the final merge of the original example. The smaller calls have already sorted their runs.",
          "stateLabels": [
            "Left index",
            "Right index",
            "Scratch prefix"
          ],
          "steps": [
            {
              "line": 9,
              "what": "Start at the first value of each run.",
              "why": "The sorted runs are [1, 5] and [1, 3, 4].",
              "output": "",
              "values": [
                "0",
                "2",
                ""
              ]
            },
            {
              "line": 11,
              "what": "Copy the left 1.",
              "why": "The comparison prefers the left run on equality.",
              "output": "",
              "values": [
                "1",
                "2",
                "1"
              ]
            },
            {
              "line": 11,
              "what": "Copy the right 1.",
              "why": "It is smaller than the current left value 5.",
              "output": "",
              "values": [
                "1",
                "3",
                "1, 1"
              ]
            },
            {
              "line": 11,
              "what": "Copy the right 3.",
              "why": "It is the next smallest unread value.",
              "output": "",
              "values": [
                "1",
                "4",
                "1, 1, 3"
              ]
            },
            {
              "line": 11,
              "what": "Copy the right 4.",
              "why": "The right run is now exhausted.",
              "output": "",
              "values": [
                "1",
                "5",
                "1, 1, 3, 4"
              ]
            },
            {
              "line": 13,
              "what": "Copy the remaining left 5.",
              "why": "There is no other unread value to compare.",
              "output": "",
              "values": [
                "2",
                "5",
                "1, 1, 3, 4, 5"
              ]
            },
            {
              "line": 32,
              "what": "Print the array after copying back.",
              "why": "The scratch prefix now contains all values in order.",
              "output": "1 1 3 4 5",
              "values": [
                "",
                "",
                "1, 1, 3, 4, 5"
              ]
            }
          ]
        }
      },
      "3": {
        "intro": "Partition a range around a pivot before sorting its subranges. Here the last element provides the pivot. Partition places strictly smaller values to its left and all other values to its right.",
        "explanation": "boundary marks the end of the known smaller region. Before checking j, every scanned element between boundary and j is at least the pivot. A smaller value moves to boundary and advances it. At the end, place the pivot at boundary. The complete quick function skips the pivot and sorts the two smaller regions. Calls with fewer than two elements return immediately. Balanced splits give Θ(n log n) work. Repeated extreme splits give Θ(n²) work and linear logical call depth.",
        "code": "#include <stdio.h>\n\nvoid show(const int *a, size_t n) {\n  for (size_t i = 0; i < n; ++i)\n    printf(\"%s%d\", i ? \" \" : \"\", a[i]);\n  puts(\"\");\n}\nsize_t partition(int *a, size_t n) {\n  int pivot = a[n - 1];\n  size_t boundary = 0;\n  for (size_t j = 0; j + 1 < n; ++j)\n    if (a[j] < pivot) {\n      int t = a[j];\n      a[j] = a[boundary];\n      a[boundary++] = t;\n    }\n  a[n - 1] = a[boundary];\n  a[boundary] = pivot;\n  return boundary;\n}\n\nsize_t quick(int *a, size_t n) {\n  if (n < 2) return 0;\n  size_t boundary = partition(a, n);\n  size_t left = quick(a, boundary);\n  size_t right = quick(a + boundary + 1, n - boundary - 1);\n  return n - 1 + left + right;\n}\n\nint main(void) {\n  int a[] = {5, 2, 4, 1, 3};\n  quick(a, 5);\n  show(a, 5);\n  return 0;\n}\n",
        "expected": "1 2 3 4 5",
        "walkthrough": "For 5, 2, 4, 1 and 3 the pivot is 3. The scan moves 2 and 1 to the left. Placing the pivot produces 2, 1, 3, 5, 4. The two subranges still need sorting. The complete call finishes with 1, 2, 3, 4, 5.",
        "pitfall": "This simple partition degenerates on many equal keys. Three-way partitioning is one useful improvement. The partition helper requires a nonempty valid range. Three-way partitioning can group equal elements together without recursively sorting that middle group.",
        "question": "Does choosing the final element guarantee balanced partitions?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "On increasing distinct input the last pivot is the maximum. The first partition leaves n − 1 elements to its left and none to its right.",
        "tryit": "Set a to {5, 5, 5, 1, 1}. Replace quick(a, 5); with printf(\"position=%zu\\n\", partition(a, 5));. Predict the pivot position and run. Check that values equal to the pivot belong to the right of that chosen pivot.",
        "input": "",
        "runtime": "browser",
        "prediction": "Where will the first pivot land if it is equal to the minimum?",
        "extension": "Restore the original quick call but save its return in a size_t named comparisons. Add printf(\"comparisons=%zu\\n\", comparisons); after show. Compare the original array, {1, 2, 3, 4, 5}, and {4, 4, 4, 4, 4}. Explain which splits lead to repeated work.",
        "sourceTrace": {
          "title": "Follow the first partition",
          "scope": "The model follows partition once on the original five elements; recursive sorting comes later.",
          "stateLabels": [
            "Array",
            "Boundary",
            "Scan or pivot"
          ],
          "steps": [
            {
              "line": 10,
              "what": "Save pivot 3 and begin the scan.",
              "why": "No smaller values have been classified.",
              "values": [
                "5, 2, 4, 1, 3",
                "0",
                "pivot=3"
              ],
              "output": ""
            },
            {
              "line": 12,
              "what": "Inspect 5.",
              "why": "It is greater than the pivot.",
              "values": [
                "5, 2, 4, 1, 3",
                "0",
                "j=0"
              ],
              "output": ""
            },
            {
              "line": 15,
              "what": "Move 2 into the smaller region.",
              "why": "The boundary advances.",
              "values": [
                "2, 5, 4, 1, 3",
                "1",
                "j=1"
              ],
              "output": ""
            },
            {
              "line": 12,
              "what": "Inspect 4.",
              "why": "It stays outside the smaller region.",
              "values": [
                "2, 5, 4, 1, 3",
                "1",
                "j=2"
              ],
              "output": ""
            },
            {
              "line": 15,
              "what": "Move 1 into the smaller region.",
              "why": "The boundary advances again.",
              "values": [
                "2, 1, 4, 5, 3",
                "2",
                "j=3"
              ],
              "output": ""
            },
            {
              "line": 17,
              "what": "Move 4 to the last slot.",
              "why": "The pivot is still saved in its own variable.",
              "values": [
                "2, 1, 4, 5, 4",
                "2",
                "pivot=3"
              ],
              "output": ""
            },
            {
              "line": 18,
              "what": "Place the saved pivot at index 2.",
              "why": "The two remaining regions need sorting.",
              "values": [
                "2, 1, 3, 5, 4",
                "2",
                "pivot=3"
              ],
              "output": ""
            }
          ]
        }
      },
      "4": {
        "intro": "A stable sort preserves the relative order of records that compare equal. An in-place sort uses little extra storage under a stated accounting convention.",
        "explanation": "Each record has a sort key and a tag that identifies it. Insertion shifts an earlier record only when its key is greater than the saved key. This leaves equal records in their original order. A greater-or-equal condition can shift an equal record past the saved record. Selection can also change that order with a swap. Selection illustrates the risk: swapping the minimum 1C to the front of 2A, 2B, 1C produces 1C, 2B, 2A.",
        "code": "#include <stdio.h>\n\nint main(void) {\n  struct Item {\n    int key;\n    char tag;\n  } a[] = {{2, 'A'}, {1, 'B'}, {2, 'C'}};\n  for (size_t i = 1; i < 3; ++i) {\n    struct Item x = a[i];\n    size_t j = i;\n    while (j && a[j - 1].key > x.key) {\n      a[j] = a[j - 1];\n      --j;\n    }\n    a[j] = x;\n  }\n  for (size_t i = 0; i < 3; ++i)\n    printf(\"%d%c%s\", a[i].key, a[i].tag, i == 2 ? \"\\n\" : \" \");\n  return 0;\n}\n",
        "expected": "1B 2A 2C",
        "walkthrough": "The input holds 2A, 1B and 2C. The first insertion places 1B before 2A. The strict comparison preserves 2A before 2C. The output shows both the key order and the two tagged records.",
        "pitfall": "Sorted keys alone cannot reveal whether a sort is stable.",
        "question": "What must remain ordered for a stable sort?",
        "choices": [
          "Every record’s original array index",
          "The original order among equal keys"
        ],
        "answer": 1,
        "why": "Stability describes relative order among equal keys even when their positions change.",
        "tryit": "Change only a[j - 1].key > x.key to a[j - 1].key >= x.key. Predict the positions of tags A and C, then run. Compare the key order and tag order separately.",
        "input": "",
        "runtime": "browser",
        "prediction": "What happens to the two tags with key 2 if the comparison includes equality?",
        "exampleTable": {
          "caption": "Extra storage used by the supplied methods",
          "headings": [
            "Method",
            "Temporary data",
            "Logical call depth"
          ],
          "rows": [
            [
              "Insertion",
              "One saved record and indexes",
              "Constant"
            ],
            [
              "Merge sort",
              "One n-element scratch array",
              "Logarithmic"
            ],
            [
              "Quicksort",
              "A saved pivot and indexes per call",
              "Logarithmic on balanced splits, linear on repeated extreme splits"
            ]
          ]
        },
        "extension": "Restore the original comparison and give all three records key 2. Run it, then try >= again. Use the tags to check how each comparison treats equal keys."
      },
      "5": {
        "intro": "Use the callback contract from Chapter 9 to sort a complete array. Pass the element count, element size and compare_int to qsort.",
        "explanation": "The comparison callback receives element addresses as const void pointers. compare_int converts them to pointers to const int. A negative, zero or positive result orders the two values. Subtracting the results of two Boolean comparisons produces the sign without subtracting the potentially extreme keys. The library chooses the algorithm and the relative order of ties.",
        "code": "#include <limits.h>\n#include <stdio.h>\n#include <stdlib.h>\n\nint compare_int(const void *x, const void *y) {\n  int a = *(const int *)x, b = *(const int *)y;\n  return (a > b) - (a < b);\n}\n\nint main(void) {\n  int a[] = {INT_MAX, -7, 0, INT_MIN};\n  qsort(a, 4, sizeof a[0], compare_int);\n  printf(\"ordered=%d extremes=%d\\n\",\n         a[0] <= a[1] && a[1] <= a[2] && a[2] <= a[3],\n         a[0] == INT_MIN && a[3] == INT_MAX);\n  return 0;\n}\n",
        "expected": "ordered=1 extremes=1",
        "walkthrough": "The input contains INT_MAX, −7, 0 and INT_MIN. The output checks nondecreasing order and the two extremes. To check that every value survived, inspect the complete array and compare the number of occurrences of each value.",
        "pitfall": "Casting an incompatible callback type does not make the function call valid. Supply the actual element size and count of initialized elements, with a consistent comparison function.",
        "question": "Why avoid returning a-b for arbitrary int keys?",
        "choices": [
          "Signed subtraction can overflow",
          "qsort requires a Boolean return value"
        ],
        "answer": 0,
        "why": "Only the sign is needed, and relational comparisons avoid the overflow.",
        "tryit": "Change -7 to INT_MIN. Predict ordered= and extremes=. Run, then add for (size_t i = 0; i < 4; ++i) printf(\"%d\\n\", a[i]); before return 0;. Compare the printed values with the input, including the two copies of the minimum.",
        "input": "",
        "runtime": "browser",
        "prediction": "What remains true if the input contains two INT_MIN values?",
        "extension": "Change the callback to return (a < b) - (a > b);. Predict the descending array. The original ordered check expects ascending order, so use the full array output to verify your edit."
      },
      "6": {
        "intro": "Input order changes work even when both algorithms receive the same input length. This program counts key comparisons in insertion and merge sort, and rightward shifts in insertion sort.",
        "explanation": "Insertion increments comparisons just before testing a[j - 1] <= x, including a test that stops shifting. It increments shifts after a rightward assignment. Merge increments comparisons only when both runs have unread elements and the next two keys are compared. These counts use explicit operations; merge also copies remaining values and copies scratch data back. Compare each metric independently.",
        "code": "#include <stdio.h>\n\ntypedef struct { size_t comparisons, shifts; } Work;\n\nvoid insertion(int *a, size_t n, Work *work) {\n  for (size_t i = 1; i < n; ++i) {\n    int x = a[i];\n    size_t j = i;\n    while (j > 0) {\n      ++work->comparisons;\n      if (a[j - 1] <= x) break;\n      a[j] = a[j - 1];\n      --j;\n      ++work->shifts;\n    }\n    a[j] = x;\n  }\n}\n\nvoid merge_runs(const int *a, size_t m, size_t n, int *tmp,\n                Work *work) {\n  size_t i = 0, j = m, k = 0;\n  while (i < m && j < n) {\n    ++work->comparisons;\n    tmp[k++] = a[i] <= a[j] ? a[i++] : a[j++];\n  }\n  while (i < m) tmp[k++] = a[i++];\n  while (j < n) tmp[k++] = a[j++];\n}\n\nvoid merge_sort(int *a, int *tmp, size_t n, Work *work) {\n  if (n < 2) return;\n  size_t m = n / 2;\n  merge_sort(a, tmp, m, work);\n  merge_sort(a + m, tmp + m, n - m, work);\n  merge_runs(a, m, n, tmp, work);\n  for (size_t i = 0; i < n; ++i) a[i] = tmp[i];\n}\n\nvoid show(const int *a, size_t n) {\n  for (size_t i = 0; i < n; ++i)\n    printf(\"%s%d\", i ? \" \" : \"\", a[i]);\n  puts(\"\");\n}\n\nint main(void) {\n  int a[] = {4, 3, 2, 1}, b[] = {4, 3, 2, 1}, tmp[4];\n  Work iw = {0, 0}, mw = {0, 0};\n  insertion(a, 4, &iw);\n  merge_sort(b, tmp, 4, &mw);\n  show(a, 4);\n  show(b, 4);\n  printf(\"insertion comparisons=%zu shifts=%zu\\n\", iw.comparisons, iw.shifts);\n  printf(\"merge comparisons=%zu\\n\", mw.comparisons);\n  return 0;\n}\n",
        "expected": "1 2 3 4\n1 2 3 4\ninsertion comparisons=6 shifts=6\nmerge comparisons=4",
        "walkthrough": "Both input arrays start with 4, 3, 2 and 1. Insertion needs 1, 2 and 3 shifts and six key comparisons. Merge compares once for each two-element half and twice for the final merge, for four key comparisons. Both sorted rows contain all four values.",
        "pitfall": "A count labeled moves is ambiguous unless you define whether final placement and swaps count once or multiple times.",
        "question": "What does the shifts counter in the insertion-sort example count?",
        "choices": [
          "Every executed C statement",
          "Rightward shifts of existing elements"
        ],
        "answer": 1,
        "why": "The counter changes only inside the shift loop.",
        "tryit": "Set both initializers to {1, 2, 3, 4}. Predict the two sorted rows and counters. Run and compare with the original. Repeat with {1, 3, 2, 4} to isolate the one rightward shift.",
        "input": "",
        "runtime": "browser",
        "prediction": "How many insertion shifts and comparisons will an already sorted four-element input need?",
        "extension": "Give both arrays {3, 1, 3, 2}. Predict the complete output, including both occurrences of 3. Then compare the counts. Explain which operations the merge comparison count excludes."
      }
    },
    "practice": "sort",
    "practicePlan": {
      "goal": "Compare sorting work on identical input copies.",
      "tasks": [
        "The supplied editor contains instrumented insertion and merge sort. Read the two comparison increments and the insertion shift increment.",
        "Run the unchanged reverse-order input. Set both initializers to {1, 2, 3, 4} and then {3, 1, 3, 2}. Before each run, predict both sorted rows and all three counters.",
        "Extend show to print a label identifying the algorithm. Keep the original input copies identical, then test {4, 4, 4, 4} and compare the results."
      ],
      "checks": [
        "Both output rows must preserve the values and their multiplicities. The first three input orders should produce 1 2 3 4, 1 2 3 4 and 1 2 3 3.",
        "On reverse distinct input the counts are insertion comparisons 6, shifts 6 and merge comparisons 4. On sorted distinct input the counts are insertion comparisons 3, shifts 0 and merge comparisons 4.",
        "Record each kind of operation separately. These counts are not elapsed times."
      ],
      "example": "sorting-6"
    },
    "practiceIntro": "Implement insertion sort, merge two sorted runs and partition around the last value. Then compare work counts on identical inputs in the workshop."
  },
  "recursion": {
    "intro": "Learn how a function calls itself on a smaller problem, how callers wait for the result, and how to reason about termination and extra storage. Traverse a small tree and compare recursive and explicit stacks.",
    "outcomes": [
      "Identify a base case and a decreasing measure.",
      "Account for recursive auxiliary space.",
      "Traverse a directory-like tree without assuming parent data disappears."
    ],
    "topics": {
      "1": {
        "intro": "A recursive function calls itself. A base case returns without another recursive call, and every recursive path must progress toward a base case.",
        "explanation": "For nonnegative n, factorial is n × (n − 1) × … × 1, with 0! = 1. For n at least two, multiply n by factorial(n − 1). At n below two, return 1. Each recursive call reduces n by one, so it reaches the base case. The supported input range is 0 through 8: even an unsigned int with the smallest range ISO C permits can represent 8! = 40320. Larger inputs may wrap to incorrect results or exhaust execution resources.",
        "code": "#include <stdio.h>\n\nunsigned factorial(unsigned n) {\n  if (n < 2) return 1;\n  return n * factorial(n - 1);\n}\n\nint main(void) {\n  printf(\"zero=%u five=%u\\n\", factorial(0), factorial(5));\n  return 0;\n}\n",
        "expected": "zero=1 five=120",
        "walkthrough": "factorial(0) immediately returns 1. factorial(5) descends through 4, 3, 2 and 1. The base case returns 1, and the unfinished multiplications produce 2, 6, 24 and 120 on return.",
        "pitfall": "A base case must be reachable. Mathematical termination and available execution resources are separate requirements.",
        "question": "In factorial, what decreases on each recursive call made when n is at least 2?",
        "choices": [
          "n, the argument",
          "The size of the result"
        ],
        "answer": 0,
        "why": "Each recursive call receives n−1 only when n is at least two.",
        "tryit": "In main.c, replace factorial(5) with factorial(4) and rename five= to four=. Predict the result, run and draw the calls and multiplications. Explain why zero= still reports 1.",
        "input": "",
        "runtime": "browser",
        "prediction": "What value returns from the deepest call during factorial(4)?",
        "extension": "Change the second call to factorial(1) and rename its label. Predict and test the other input that reaches the base case immediately."
      },
      "2": {
        "intro": "Each recursive call has its own parameters and local state. Trace entry and return to distinguish the active call from its caller.",
        "explanation": "visit(n) prints enter n, then calls visit(n − 1) if n is nonzero. Its own parameter n stays unchanged while the child invocation runs. At n=0, the function prints leave 0 and returns. Every suspended caller resumes after the recursive call and prints its own leave line. An active invocation has entered and has yet to return. At the deepest point there are n + 1 active visit invocations, excluding main and runtime calls. Logical depth and compiled machine stack bytes are separate measures.",
        "code": "#include <stdio.h>\n\nvoid visit(unsigned n) {\n  printf(\"enter %u\\n\", n);\n  if (n)\n    visit(n - 1);\n  printf(\"leave %u\\n\", n);\n}\n\nint main(void) {\n  visit(2);\n  return 0;\n}\n",
        "expected": "enter 2\nenter 1\nenter 0\nleave 0\nleave 1\nleave 2",
        "walkthrough": "With visit(2), active invocations are successively [2], [2, 1] and [2, 1, 0]. The base invocation prints leave 0 and returns. The two suspended callers print leave 1 and leave 2, respectively.",
        "pitfall": "The trace describes logical call nesting, not a portable memory-address layout of the native stack.",
        "question": "In the original visit(2) trace, which call returns first?",
        "choices": [
          "The initial call with n=2",
          "The base-case call with n=0"
        ],
        "answer": 1,
        "why": "A caller cannot continue past the recursive call until the invocation returns. visit returns no value.",
        "tryit": "Change visit(2) to visit(3). Predict every enter and leave line, then run. Draw the active invocations, including the base case, just after enter 0.",
        "input": "",
        "runtime": "browser",
        "prediction": "How many active visit invocations will there be when enter 0 appears?",
        "extension": "Restore the starter and change visit(2) to visit(0). Explain why there is only one enter and one leave.",
        "sourceTrace": {
          "title": "Follow the active invocations",
          "scope": "The active invocation list shows n from outermost to innermost. The highlighted source line produces the modeled output.",
          "stateLabels": [
            "Active visit calls",
            "Depth"
          ],
          "steps": [
            {
              "line": 4,
              "what": "Enter with n=2.",
              "why": "The main function has called visit(2).",
              "values": [
                "2",
                "1"
              ],
              "output": "enter 2"
            },
            {
              "line": 4,
              "what": "Enter with n=1.",
              "why": "visit(2) is suspended at the call.",
              "values": [
                "2 → 1",
                "2"
              ],
              "output": "enter 2\nenter 1"
            },
            {
              "line": 4,
              "what": "Enter with n=0.",
              "why": "Both callers wait at the call.",
              "values": [
                "2 → 1 → 0",
                "3"
              ],
              "output": "enter 2\nenter 1\nenter 0"
            },
            {
              "line": 7,
              "what": "Print leave 0.",
              "why": "The base invocation skips the call and is still active until return.",
              "values": [
                "2 → 1 → 0",
                "3"
              ],
              "output": "enter 2\nenter 1\nenter 0\nleave 0"
            },
            {
              "line": 7,
              "what": "Resume with n=1.",
              "why": "The n=0 invocation has returned.",
              "values": [
                "2 → 1",
                "2"
              ],
              "output": "enter 2\nenter 1\nenter 0\nleave 0\nleave 1"
            },
            {
              "line": 7,
              "what": "Resume with n=2.",
              "why": "The n=1 invocation has returned.",
              "values": [
                "2",
                "1"
              ],
              "output": "enter 2\nenter 1\nenter 0\nleave 0\nleave 1\nleave 2"
            },
            {
              "line": 12,
              "what": "Return to main.",
              "why": "All visit invocations have returned.",
              "values": [
                "",
                "0"
              ],
              "output": "enter 2\nenter 1\nenter 0\nleave 0\nleave 1\nleave 2"
            }
          ]
        }
      },
      "3": {
        "intro": "A loop can sometimes replace recursion with a compact accumulator. Compare two factorial implementations on a small bounded domain.",
        "explanation": "The recursive version returns 1 for n less than two and otherwise multiplies n by factorial(n − 1). The loop starts result at 1 and multiplies by i from 2 through n. On the domain 0 through 8, all mathematical results fit in every ISO C unsigned int. The loop has constant modeled auxiliary storage and the direct recursive version has linear logical active call depth. The multiplication takes place after the recursive call returns. C does not guarantee that compilers remove recursive call frames, and actual compiled machine stack usage can differ from source-level nesting.",
        "code": "#include <stdio.h>\n\nunsigned factorial(unsigned n) {\n  if (n < 2) return 1;\n  return n * factorial(n - 1);\n}\nunsigned factorial_loop(unsigned n) {\n  unsigned result = 1;\n  for (unsigned i = 2; i <= n; ++i)\n    result *= i;\n  return result;\n}\n\nint main(void) {\n  printf(\"recursive=%u iterative=%u\\n\", factorial(6), factorial_loop(6));\n  return 0;\n}\n",
        "expected": "recursive=720 iterative=720",
        "walkthrough": "The two functions display 720 for n=6. This checks one input. Compare each function with an independently calculated table for all nine inputs to check the full supported domain.",
        "pitfall": "Changing control flow does not change the arithmetic bounds. An unsigned wrap can yield an incorrect factorial.",
        "question": "Does C require tail-call elimination?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "An implementation may preserve a call frame for each recursive call.",
        "tryit": "Change both input arguments from 6 to 8. Predict the result and compare the output. Then use the provided table in the extension to check the entire small domain.",
        "input": "",
        "runtime": "browser",
        "prediction": "What value must both functions return for input 0?",
        "extension": "Before return 0; in main, add unsigned expected[] = {1, 1, 2, 6, 24, 120, 720, 5040, 40320}; then for (unsigned i = 0; i <= 8; ++i) printf(\"%u %d %d\\n\", i, factorial(i) == expected[i], factorial_loop(i) == expected[i]);. Run and check both flags in every row."
      },
      "4": {
        "intro": "Draw each recursive call as a node in a tree. A recurrence describes its work using the children’s work and the work performed by the call itself.",
        "explanation": "For positive input n, count_tree splits n into n / 2 and n − n / 2 until each child has size 1. There are n leaves and n − 1 internal nodes, for 2n − 1 total nodes. The statement ++*nodes increments the pointed-to counter, so each call counts once. That is constant work per node and Θ(n) work in total. Merge sort instead performs linear combine work at each internal node. For powers of two, its recurrence is T(n)=2T(n/2)+Θ(n), with constant base cost. At each full internal level, the sizes sum to n, and there are Θ(log n) levels. The resulting work is Θ(n log n). Uneven splits differ by at most one and have the same asymptotic bound.",
        "code": "#include <stdio.h>\n\nvoid count_tree(unsigned n, unsigned *nodes, unsigned *leaves) {\n  ++*nodes;\n  if (n < 2) {\n    ++*leaves;\n    return;\n  }\n  count_tree(n / 2, nodes, leaves);\n  count_tree(n - n / 2, nodes, leaves);\n}\n\nint main(void) {\n  unsigned nodes = 0, leaves = 0;\n  count_tree(8, &nodes, &leaves);\n  printf(\"nodes=%u leaves=%u\\n\", nodes, leaves);\n  return 0;\n}\n",
        "expected": "nodes=15 leaves=8",
        "walkthrough": "At n=8, there is one size-8 node, two size-4 nodes, four size-2 nodes and eight size-1 leaves. The program reports 15 nodes and 8 leaves. A model in which each internal node performs work proportional to its size would add eight units at each of the three internal levels.",
        "pitfall": "Two recursive calls do not by themselves imply exponential work; their argument sizes matter.",
        "question": "Why does splitting into two roughly half-sized problems differ from two calls on n − 1?",
        "choices": [
          "The child problems shrink much faster",
          "Both have two calls so their growth must be the same"
        ],
        "answer": 0,
        "why": "A recurrence must describe sizes and nonrecursive work, not just call count.",
        "tryit": "Change count_tree(8, &nodes, &leaves) to use 7. Predict both counts and draw the first split into 3 and 4. Run and explain why the size-1 leaf count remains equal to n.",
        "input": "",
        "runtime": "browser",
        "prediction": "For n=7, what are the sizes of the first two child problems?",
        "extension": "Run separately with the positive inputs 1, 4, 8 and 16. Compare the node count with the sum of subproblem sizes at internal levels. An input of 0 would also stop immediately, yielding one node and one leaf; the formulas apply to n at least 1.",
        "exampleTable": {
          "caption": "Separate node count and modeled merge work for n=8",
          "headings": [
            "Depth",
            "Nodes",
            "Size per node",
            "Modeled combine units"
          ],
          "rows": [
            [
              "0",
              "1",
              "8",
              "8"
            ],
            [
              "1",
              "2",
              "4",
              "8"
            ],
            [
              "2",
              "4",
              "2",
              "8"
            ],
            [
              "3",
              "8",
              "1",
              "0"
            ]
          ]
        }
      },
      "5": {
        "intro": "A rooted tree connects each node to its children without cycles. A leaf has no children. The example models directory names in memory. The depth counts edges from the root.",
        "explanation": "Each Node has a name, a pointer to an array of child Nodes and a child count. The traversal borrows names and arrays, so they must remain valid. walk prints the current node and then visits each child in array order: preorder. A leaf has count zero, so its child pointer is never dereferenced. For V nodes and height h measured in edges, there are Θ(V) visits and O(h + 1) logical active call depth. Indentation adds work according to each node’s depth, and name printing depends on its length. General graphs can contain cycles or shared nodes and need a visited policy.",
        "code": "#include <stdio.h>\n\ntypedef struct Node {\n  const char *name;\n  const struct Node *children;\n  size_t count;\n} Node;\nvoid walk(const Node *node, unsigned depth) {\n  for (unsigned i = 0; i < depth; ++i)\n    printf(\"  \");\n  puts(node->name);\n  for (size_t i = 0; i < node->count; ++i)\n    walk(&node->children[i], depth + 1);\n}\n\nint main(void) {\n  Node files[] = {{\"main.c\", NULL, 0}, {\"db.c\", NULL, 0}};\n  Node root = {\"src\", files, 2};\n  walk(&root, 0);\n  return 0;\n}\n",
        "expected": "src\n  main.c\n  db.c",
        "walkthrough": "The tree has root src and children main.c and db.c. walk(&root, 0) prints src without indentation. Each child has depth 1 and prints two spaces followed by its name, then returns. The program opens no filesystem directory.",
        "pitfall": "Use a valid finite tree with live borrowed arrays and names. External structures require validation and resource limits.",
        "question": "What controls the active recursion depth?",
        "choices": [
          "The tree’s height",
          "Only the number of siblings"
        ],
        "answer": 0,
        "why": "Calls remain active along the current root-to-node path.",
        "tryit": "Append {\"util.c\", NULL, 0} in the files array and change root’s count from 2 to 3. Predict the output and run. Explain why the three files use identical indentation.",
        "input": "",
        "runtime": "browser",
        "prediction": "How many spaces will precede a file two edges below the root?",
        "extension": "Restore the starter. Above Node files[], add Node nested[] = {{\"util.c\", NULL, 0}};. Append {\"include\", nested, 1} to files and set root’s child count to 3. Predict and run. Check the indentation of include and util.c."
      }
    },
    "practicePlan": {
      "goal": "Compare recursive and explicit-stack preorder traversal.",
      "tasks": [
        "Use the sample tree in the editor. The recursive walk requires a non-null node. Add a wrapper that skips traversal when its root is NULL. Then add the nested directory from the lesson.",
        "Write an explicit stack using an array of 16 entries, each holding a node pointer and its depth. Start with zero entries for an empty tree, or push the root at depth 0. Check capacity before each push and report a failed traversal if it would overflow.",
        "Pop the last entry, print its node and push its children in reverse array order so the first child is popped next. Track peak pending entries. In the recursive version track the greatest number of active invocations, counting the root as one.",
        "Use an empty tree, one leaf, and a root with three children, one of which has its own child. Do not traverse structures that contain cycles."
      ],
      "checks": [
        "The empty tree has no visits and both peak counts equal zero. A leaf has one visit and both peaks equal one.",
        "Both traversal methods must print the same preorder including indentation. Pending stack entries can exceed the recursive call depth on a wide tree; the counts measure different kinds of logical state.",
        "Choose a tree that exceeds the pending-entry capacity and verify that the explicit implementation rejects the push without writing outside the array."
      ],
      "example": "recursion-5"
    }
  },
  "strategies": {
    "intro": "Compare three approaches: enumerate choices, make a greedy choice, or reuse solutions to smaller subproblems. A feasible solution satisfies the problem’s restrictions. An optimal solution also achieves the best possible objective, such as the fewest coins or greatest value.",
    "outcomes": [
      "Prune backtracking without discarding valid solutions.",
      "Disprove a greedy rule with a concrete input.",
      "Define dynamic-programming states, their dependencies and an evaluation order.",
      "Use independent bounded enumeration to verify an optimization result."
    ],
    "topics": {
      "1": {
        "intro": "Brute force considers possible solutions directly. Backtracking builds choices incrementally and stops exploring a branch if it cannot contain a solution.",
        "explanation": "Subset sum asks whether some subset adds to a target. Each array element can be included once or excluded. In subset, i is the next index and remaining is the amount still needed. Zero remaining succeeds immediately. At i == n with nonzero remaining, no choices remain. With the stated nonnegative int values and target, a negative remaining also cannot succeed. Otherwise include a[i] or exclude it, advancing i in both calls. The subtraction is representable because both operands at that point are nonnegative int values. The || operator skips the exclude call if the include call succeeds. For a valid array, 0 ≤ i ≤ n; worst-case work grows as O(2ⁿ) and logical call depth as O(n).",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\nbool subset(const int *a, size_t n, size_t i, int remaining, size_t *calls) {\n  ++*calls;\n  if (remaining == 0)\n    return true;\n  if (i == n || remaining < 0)\n    return false;\n  return subset(a, n, i + 1, remaining - a[i], calls) ||\n         subset(a, n, i + 1, remaining, calls);\n}\n\nint main(void) {\n  int a[] = {2, 4, 7};\n  size_t calls6 = 0, calls5 = 0;\n  bool found6 = subset(a, 3, 0, 6, &calls6);\n  bool found5 = subset(a, 3, 0, 5, &calls5);\n  printf(\"target6=%d calls=%zu\\n\", found6, calls6);\n  printf(\"target5=%d calls=%zu\\n\", found5, calls5);\n  return 0;\n}\n",
        "expected": "target6=1 calls=3\ntarget5=0 calls=13",
        "walkthrough": "For [2, 4, 7] and target 6, include 2 and then 4. Three invocations suffice because the remainder reaches zero. Neither alternative after a successful include is evaluated. Target 5 has no solution and this traversal visits thirteen invocations. The results report success and the entered-call count; the chosen subset is inferred from the trace.",
        "pitfall": "Pruning a negative remainder depends on nonnegative values. With [7, −2] and target 5, the negative remainder after including 7 could be recovered by including −2. Use the supplied nonnegative input contract.",
        "question": "Why may subset reject a branch when remaining < 0 for the supplied nonnegative values?",
        "choices": [
          "All input values are nonnegative",
          "Recursion always permits pruning"
        ],
        "answer": 0,
        "why": "The remaining sum cannot be increased by including another nonnegative value.",
        "tryit": "Replace the first target 6 in the subset call with 11 and rename target6= to target11=. Predict the two success flags, then run and find a witness. Repeat with target 1 and the matching label.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which two values reach target 6 before any exclude branch is taken?",
        "extension": "Remove remaining < 0 from the rejection condition for these small bounded values. Compare the flags and calls for targets 5 and 6. Explain how pruning and short-circuit success can affect the count differently.",
        "sourceTrace": {
          "title": "Follow a successful choice path",
          "scope": "The first subset call follows only the visited include choices. The exclude branch is skipped on successful return.",
          "stateLabels": [
            "Index i",
            "Remaining",
            "Included values"
          ],
          "steps": [
            {
              "line": 5,
              "what": "Start at the first element.",
              "why": "The target is 6.",
              "values": [
                "0",
                "6",
                ""
              ],
              "output": ""
            },
            {
              "line": 10,
              "what": "Include 2 and enter the next invocation.",
              "why": "The remaining amount is now 4.",
              "values": [
                "1",
                "4",
                "2"
              ],
              "output": ""
            },
            {
              "line": 10,
              "what": "Include 4 and enter the next invocation.",
              "why": "The remaining amount is now 0.",
              "values": [
                "2",
                "0",
                "2, 4"
              ],
              "output": ""
            },
            {
              "line": 7,
              "what": "Return success from the base case.",
              "why": "The preceding || expressions skip their exclude alternatives.",
              "values": [
                "2",
                "0",
                "2, 4"
              ],
              "output": ""
            },
            {
              "line": 19,
              "what": "Report the successful result.",
              "why": "Three invocations were entered.",
              "values": [
                "",
                "",
                "2, 4"
              ],
              "output": "target6=1 calls=3"
            }
          ]
        }
      },
      "2": {
        "intro": "A greedy algorithm makes a locally attractive choice without reconsidering it. Its optimality depends on the problem.",
        "explanation": "Suppose unlimited copies of coins worth 1, 3 and 4 are available. The objective is to make an exact nonnegative amount with as few coins as possible. Greedy takes the largest denomination that fits. For amount 6 it takes 4, 1 and 1. Two coins of denomination 3 provide a strictly better feasible solution. One counterexample refutes optimality of this rule for these denominations. Because all coins are positive and one has value 1, every nonnegative target is reachable in the fixture.",
        "code": "#include <stdio.h>\n\nint main(void) {\n  int coins[] = {4, 3, 1}, remaining = 6, count = 0;\n  int witness_count = 2;\n  for (size_t i = 0; i < 3; ++i)\n    while (remaining >= coins[i]) {\n      printf(\"take %d\\n\", coins[i]);\n      remaining -= coins[i];\n      ++count;\n    }\n  printf(\"greedy=%d remaining=%d witness_count=%d\\n\", count, remaining, witness_count);\n  return 0;\n}\n",
        "expected": "take 4\ntake 1\ntake 1\ngreedy=3 remaining=0 witness_count=2",
        "walkthrough": "The outer loop visits the descending denominations, and the inner loop subtracts each while it fits. The starter prints 4, 1, 1, count 3 and remaining 0. The witness_count is the supplied length of the alternative 3 + 3. It is specific to this target and is independent of the greedy algorithm.",
        "pitfall": "A feasible result can have a higher cost than another feasible result. With a denomination set lacking coin 1, remaining must also be checked.",
        "question": "What does one valid counterexample establish?",
        "choices": [
          "No greedy algorithm can ever work",
          "The greedy rule is not always optimal"
        ],
        "answer": 1,
        "why": "It refutes this rule under the stated domain, not all greedy methods.",
        "tryit": "Set remaining to 7. Predict the sequence and count before running. The alternative witness 4 + 3 also costs two coins, so witness_count stays 2. No denomination equals 7, which independently establishes that two is optimal for this specific target.",
        "input": "",
        "runtime": "browser",
        "prediction": "For target 7, which two coins will greedy take?",
        "extension": "Change the smallest coin from 1 to 2 and use amount 5. Greedy takes 4 and leaves remainder 1; 3 + 2 is a feasible two-coin witness. Read the remaining field before comparing counts."
      },
      "3": {
        "intro": "Dynamic programming reuses results for overlapping smaller problems. This example fills a table from small amounts to large ones: bottom-up evaluation. Memoization instead computes a state on demand and caches its result.",
        "explanation": "best[x] is the fewest coins needed to make exactly x with unlimited copies of the positive denominations. Zero coins make amount zero. Every nonzero feasible solution has a last coin c; removing it leaves a solution for x − c. Consider each fitting coin with a reachable predecessor, and minimize best[x − c] + 1. Since c is positive, that predecessor has already been computed. For the fixed amounts 0 through 6, at most six coins are needed in any feasible minimum. The marker 99 represents an unreachable amount. For a positive maximum A and C denominations, the table takes O(AC) work and O(A+1) storage.",
        "code": "#include <stdio.h>\n\nenum { UNREACHABLE = 99 };\n\nint main(void) {\n  int coins[] = {1, 3, 4}, best[7];\n  int target = 6;\n  best[0] = 0;\n  for (int x = 1; x <= 6; ++x) {\n    best[x] = UNREACHABLE;\n    for (size_t j = 0; j < 3; ++j) {\n      int coin = coins[j];\n      if (coin <= x && best[x - coin] != UNREACHABLE) {\n        int candidate = best[x - coin] + 1;\n        if (candidate < best[x]) best[x] = candidate;\n      }\n    }\n  }\n  for (int x = 0; x <= 6; ++x) {\n    if (best[x] == UNREACHABLE) printf(\"%d unreachable\\n\", x);\n    else printf(\"%d %d\\n\", x, best[x]);\n  }\n  if (best[target] == UNREACHABLE) puts(\"optimal=unreachable\");\n  else printf(\"optimal=%d\\n\", best[target]);\n  return 0;\n}\n",
        "expected": "0 0\n1 1\n2 2\n3 1\n4 1\n5 2\n6 2\noptimal=2",
        "walkthrough": "For coins 1, 3 and 4 the table has entries 0, 1, 2, 1, 1, 2, 2. At amount 6, the candidates for coins 1, 3 and 4 are 3, 2 and 3. The minimum is 2, using two coins of denomination 3. The output lists every state and the selected target’s minimum count.",
        "pitfall": "The marker 99 represents an unreachable predecessor, so the program skips it before arithmetic. A larger general table needs an appropriate sentinel, checked arithmetic and bounds.",
        "question": "Why may best[x] use best[x-c]?",
        "choices": [
          "x-c is an already solved smaller state",
          "All table cells initially contain valid answers"
        ],
        "answer": 0,
        "why": "Positive coin values and increasing x establish the dependency order.",
        "tryit": "Replace denomination 1 with 2 and change target to 5. Predict the table and the target result. Run and inspect the unreachable state for amount 1. Then set target to 1 and confirm the explicit unreachable result.",
        "input": "",
        "runtime": "browser",
        "prediction": "What is the candidate count for amount 6 using coin 3?",
        "extension": "Set target to 0 and check that selecting no coins costs zero. For additional practice, write a recursive solution that stores each computed result in a table using a separate uncomputed marker, and compare it with this table."
      },
      "4": {
        "intro": "A dynamic-programming state describes the information needed for a subproblem. One amount index suffices for coin change; grid paths need both a row and a column.",
        "explanation": "Count paths from (0,0) to (r,c) with only right or down moves. The start has one empty path. In an unobstructed grid every other top-row or left-column cell has one path. An interior cell adds its two predecessors, directly above and directly left. The loops visit rows top to bottom and columns left to right, so both counts are ready. The conditional expression selects the boundary value before evaluating an out-of-range predecessor index. For R rows and C columns, the full table uses O(RC) updates and storage. A one-row implementation can use O(C) storage: before updating column c, row[c] still holds the previous row and row[c−1] already holds this row. Bound the dimensions or check addition so counts remain representable.",
        "code": "#include <stdio.h>\n\nint main(void) {\n  unsigned ways[3][3];\n  for (size_t r = 0; r < 3; ++r)\n    for (size_t col = 0; col < 3; ++col) {\n      ways[r][col] = (r == 0 || col == 0) ? 1 :\n        ways[r - 1][col] + ways[r][col - 1];\n    }\n  for (size_t r = 0; r < 3; ++r)\n    printf(\"%u %u %u\\n\", ways[r][0], ways[r][1], ways[r][2]);\n  return 0;\n}\n",
        "expected": "1 1 1\n1 2 3\n1 3 6",
        "walkthrough": "For the 3×3 grid the top and left boundaries have value 1. The center has 1 + 1 = 2. The cells to its right and below each have 3; the final cell sums 3 + 3 = 6. The output lists path counts for every cell.",
        "pitfall": "Reducing space without preserving dependency order can accidentally reuse the current row instead of the previous row.",
        "question": "For obstacle-free paths that move only right or down, which earlier cells determine an interior ways cell?",
        "choices": [
          "Every cell in the grid",
          "The cell above and the cell to the left"
        ],
        "answer": 1,
        "why": "Every valid final move enters from one of those two predecessors.",
        "tryit": "Inside the inner loop, insert if (r == 1 && col == 1) { ways[r][col] = 0; continue; } before the assignment. Predict every row and run. This edit handles an interior obstacle; boundary obstacles need a recurrence that checks the start and each available predecessor.",
        "input": "",
        "runtime": "browser",
        "prediction": "What will the bottom-right count become if the center is blocked?",
        "extension": "For the unobstructed grid use unsigned row[3] = {1, 1, 1};. Print that row, then for each of the remaining two rows update column 1 and column 2 from left to right with row[col] += row[col - 1]. Print both updated rows and compare with the complete table."
      },
      "5": {
        "intro": "The 0/1 knapsack problem maximizes total value subject to a weight capacity. Each item may be chosen at most once. The update order matters.",
        "explanation": "The weights are 2, 3 and 4 and the values are 3, 4 and 5. For a capacity w, best[w] stores the greatest attainable value using processed items with combined weight at most w. Initially all entries are zero because choosing no items is allowed. For an item of positive weight k and bounded nonnegative value v, choose the larger of keeping best[w] or adding v to the old best[w−k]. Visit w from capacity down to k so the smaller index has yet to be updated for this item. Ascending updates can repeatedly use the current item. For N items and positive numeric capacity W, work is O(NW) and storage O(W+1). The work bound is pseudo-polynomial because W may grow exponentially with its encoded binary length.",
        "code": "#include <stdio.h>\n\nint main(void) {\n  int weight[] = {2, 3, 4}, value[] = {3, 4, 5}, best[6] = {0};\n  for (size_t i = 0; i < 3; ++i)\n    for (int w = 5; w >= weight[i]; --w)\n      if (best[w - weight[i]] + value[i] > best[w])\n        best[w] = best[w - weight[i]] + value[i];\n  printf(\"capacity5=%d\\n\", best[5]);\n  return 0;\n}\n",
        "expected": "capacity5=7",
        "walkthrough": "Before processing the first item, the table is 0, 0, 0, 0, 0, 0. After weight 2 it is 0, 0, 3, 3, 3, 3. After weight 3 it is 0, 0, 3, 4, 4, 7. After weight 4 it is 0, 0, 3, 4, 5, 7. Capacity 5 has value 7 from the first two items. The program reports value only.",
        "pitfall": "A single item of weight 2 and value 3 at capacity 4 gives value 3 in 0/1 knapsack. With ascending updates it can give 6 because the same item is counted twice.",
        "question": "Why does the 0/1 knapsack update visit capacities downward for each item?",
        "choices": [
          "To avoid reusing the current item",
          "To make every knapsack instance greedy"
        ],
        "answer": 0,
        "why": "The source state must exclude the current item for 0/1 semantics.",
        "tryit": "Change the third value from 5 to 9. Predict the best value and a feasible choice. Run. Explain how the weight-4 item can win at capacity 5.",
        "input": "",
        "runtime": "browser",
        "prediction": "Before updating capacity 5 for the first item, which earlier table index is read?",
        "extension": "Restore the values. Set the outer loop bound from 3 to 1, the initial capacity from 5 to 4, and the printed best[5] and label to capacity4. Run, then change the inner loop to for (int w = weight[i]; w <= 4; ++w). Compare value 3 with value 6.",
        "exampleTable": {
          "caption": "Best values at each capacity after processing each item",
          "headings": [
            "Processed",
            "0",
            "1",
            "2",
            "3",
            "4",
            "5"
          ],
          "rows": [
            [
              "None",
              "0",
              "0",
              "0",
              "0",
              "0",
              "0"
            ],
            [
              "Weight 2",
              "0",
              "0",
              "3",
              "3",
              "3",
              "3"
            ],
            [
              "Weight 3",
              "0",
              "0",
              "3",
              "4",
              "4",
              "7"
            ],
            [
              "Weight 4",
              "0",
              "0",
              "3",
              "4",
              "5",
              "7"
            ]
          ]
        }
      }
    },
    "practicePlan": {
      "goal": "Reconstruct and verify a feasible optimal item set.",
      "tasks": [
        "Use the knapsack editor and the original three items. Add an int table[4][6] = {{0}} and fill rows i = 1 through 3, capacities w = 0 through 5, from the previous row. Copy table[i - 1][w] first, then for a fitting item replace it if table[i - 1][w - weight[i - 1]] + value[i - 1] is greater.",
        "Start at row 3 and capacity 5. Work backwards through rows; if table[i][w] exceeds table[i - 1][w], record item index i - 1 and subtract its weight from w. Otherwise skip that item. Decrease i on every iteration. Keep the full history so earlier states are still available.",
        "Print the distinct chosen indexes, sum of weights and sum of values. Independently enumerate the eight subsets with masks 0 through 7, using the same weights and values. For each subset compute weight and value and retain the greatest feasible value.",
        "Compare reconstruction and the enumeration maximum for the starter, capacity zero, and a case with two identical-valued items that remain distinct by index."
      ],
      "checks": [
        "The original fixture has indexes 1 and 0 when read backwards, total weight 5 and value 7. Each index appears at most once, total weight is at most capacity, and total value equals the independently enumerated maximum.",
        "Capacity zero selects nothing. Changing the third value to 9 selects index 2 alone at capacity 5. Equal optimal sets may differ in chosen indexes while satisfying the same value and weight conditions."
      ],
      "example": "strategies-5"
    }
  }
};
