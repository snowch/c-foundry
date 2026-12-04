window.LESSONS = [
  {
    "id": "hello",
    "section": 0,
    "title": "Your first C program",
    "time": "8 min",
    "tag": "The starting line",
    "concept": "Print the exact greeting the practice case expects.",
    "body": "Use <code>printf</code> to write a greeting to standard output, which appears in Console.",
    "detail": "<code>#include &lt;stdio.h&gt;</code> brings in the header that declares <code>printf</code>. The <code>\\n</code> escape starts a new line. Returning <code>0</code> from main signals success.",
    "task": "Run the starter and find Hello, world! in Console. In main.c, replace Hello, world! inside the quotes with Hello, C! Keep the quotes, the newline escape and the semicolon. Choose Run code and find Hello, C! in Console. Then choose Check output to submit the greeting for the practice check.",
    "hint": "Keep the quotation marks and the semicolon: printf(\"Hello, C!\\n\");",
    "code": "#include <stdio.h>\n\nint main(void) {\n    // Make your first change here.\n    printf(\"Hello, world!\\n\");\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n\nint main(void) {\n    printf(\"Hello, C!\\n\");\n    return 0;\n}\n",
    "input": "",
    "tests": [
      {
        "name": "Print the greeting",
        "input": "",
        "expected": "Hello, C!"
      }
    ]
  },
  {
    "id": "loops",
    "section": 0,
    "title": "Variables & loops",
    "time": "12 min",
    "tag": "Make it repeat",
    "concept": "Calculate the sum of integers from 1 through the input.",
    "body": "Variables hold values. A <code>for</code> loop repeats a block while its condition is true. Here, read a nonnegative integer and add every integer from 1 through that number.",
    "detail": "Initialize an accumulator to zero. Read the loop’s initialization, condition and update. On this course runner, int can hold the sum for every input through 1,000. <code>scanf(\"%d\", &n)</code> writes the input into n; the ampersand supplies its address.",
    "task": "In main.c, fill in the TODO loop inside sum_to. Keep reading and printing in main. Run with Input 5 and look for 15 in Console. Predict and run with Input 0 and 1 before choosing Check output. Inputs range from 0 through 1,000.",
    "hint": "Start total at 0. Loop with i = 1; i <= n; i++ and add i to total.",
    "code": "#include <stdio.h>\n\nint sum_to(int n) {\n    int total = 0;\n    // TODO: add the integers from 1 to n.\n    return total;\n}\n\nint main(void) {\n    int n;\n    if (scanf(\"%d\", &n) != 1) return 1;\n    printf(\"%d\\n\", sum_to(n));\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n\nint sum_to(int n) {\n    int total = 0;\n    for (int i = 1; i <= n; i++) {\n        total += i;\n    }\n    return total;\n}\n\nint main(void) {\n    int n;\n    if (scanf(\"%d\", &n) != 1) return 1;\n    printf(\"%d\\n\", sum_to(n));\n    return 0;\n}\n",
    "input": "5",
    "tests": [
      {
        "name": "Five integers",
        "input": "5",
        "expected": "15"
      },
      {
        "name": "Empty sum",
        "input": "0",
        "expected": "0"
      },
      {
        "name": "One hundred integers",
        "input": "100",
        "expected": "5050"
      }
    ]
  },
  {
    "id": "pointers",
    "section": 0,
    "title": "Pointers & memory",
    "time": "15 min",
    "tag": "Follow the address",
    "concept": "Change a value through its address.",
    "body": "A pointer can hold the address of an object. <code>&amp;x</code> gets the address of x, and <code>*p</code> accesses the object at the address held in p.",
    "detail": "C passes pointer arguments by value. Both copied addresses may designate the same integer. Save one value in a temporary integer before either write.",
    "task": "In main.c, replace the TODO in swap. Pass two integers in Input to swap two objects, or one integer to pass the same object twice. Use numbers representable as int. Run with 10 42 and compare Console with 42 10. Then run with only 8 and predict the result. Choose Check output to test both kinds of calls.",
    "hint": "Save *a in a temporary integer, assign *b to *a, then assign the saved value to *b.",
    "code": "#include <stdio.h>\n\nvoid swap(int *a, int *b) {\n    // TODO: exchange the values at these addresses.\n}\n\nint main(void) {\n    int a, b;\n    int count = scanf(\"%d %d\", &a, &b);\n    if (count == 1 && feof(stdin)) {\n        swap(&a, &a);\n        printf(\"%d\\n\", a);\n    } else if (count == 2) {\n        swap(&a, &b);\n        printf(\"%d %d\\n\", a, b);\n    } else {\n        return 1;\n    }\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n\nvoid swap(int *a, int *b) {\n    int temp = *a;\n    *a = *b;\n    *b = temp;\n}\n\nint main(void) {\n    int a, b;\n    int count = scanf(\"%d %d\", &a, &b);\n    if (count == 1 && feof(stdin)) {\n        swap(&a, &a);\n        printf(\"%d\\n\", a);\n    } else if (count == 2) {\n        swap(&a, &b);\n        printf(\"%d %d\\n\", a, b);\n    } else {\n        return 1;\n    }\n    return 0;\n}\n",
    "input": "10 42",
    "tests": [
      {
        "name": "Two different values",
        "input": "10 42",
        "expected": "42 10"
      },
      {
        "name": "Negative values",
        "input": "-7 3",
        "expected": "3 -7"
      },
      {
        "name": "Equal values",
        "input": "8 8",
        "expected": "8 8"
      },
      {
        "name": "Same object passed twice",
        "input": "8",
        "expected": "8"
      }
    ]
  },
  {
    "id": "heap",
    "section": 0,
    "title": "Allocate & release",
    "time": "18 min",
    "tag": "Own your memory",
    "concept": "Make room for data at runtime.",
    "body": "In this exercise, the array length comes from input. Use <code>malloc</code> to allocate its storage, check for failure, and call <code>free</code> after the last use.",
    "detail": "Allocate <code>n * sizeof *values</code> bytes. The allocated contents are initially uninitialized, so fill each element before reading it. Never access the array after calling free.",
    "task": "In main.c, replace the NULL allocation TODO, fill values[i] with (i + 1) * (i + 1), and add free after the last use. With the supplied Input 5, choose Run code and compare the five squares with Expected output. Choose Check output for the other supplied counts. Inputs range from 1 through 100.",
    "hint": "Use int *values = malloc(n * sizeof *values); check !values, fill values[i] = (i+1)*(i+1), then free(values).",
    "code": "#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n    int n;\n    if (scanf(\"%d\", &n) != 1 || n < 1 || n > 100) return 1;\n    int *values = NULL; // TODO: allocate n integers.\n    if (!values) return 1;\n    for (int i = 0; i < n; i++) {\n        values[i] = 0; // TODO: calculate the square.\n        printf(\"%s%d\", i ? \" \" : \"\", values[i]);\n    }\n    printf(\"\\n\");\n    // TODO: release the allocation.\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n    int n;\n    if (scanf(\"%d\", &n) != 1 || n < 1 || n > 100) return 1;\n    int *values = malloc(n * sizeof *values);\n    if (!values) return 1;\n    for (int i = 0; i < n; i++) {\n        values[i] = (i + 1) * (i + 1);\n        printf(\"%s%d\", i ? \" \" : \"\", values[i]);\n    }\n    printf(\"\\n\");\n    free(values);\n    return 0;\n}\n",
    "input": "5",
    "tests": [
      {
        "name": "Five squares",
        "input": "5",
        "expected": "1 4 9 16 25"
      },
      {
        "name": "One square",
        "input": "1",
        "expected": "1"
      },
      {
        "name": "Three squares",
        "input": "3",
        "expected": "1 4 9"
      }
    ]
  },
  {
    "id": "search",
    "section": 1,
    "title": "Binary search",
    "time": "20 min",
    "tag": "Divide the problem",
    "concept": "Halve a sorted search interval until the target is found or the interval is empty.",
    "body": "Binary search repeatedly halves a sorted search interval. Compare the middle value with your target, then discard the half that cannot contain it. Its time complexity is <code>O(log n)</code>.",
    "detail": "Track inclusive bounds lo and hi. Calculate <code>mid = lo + (hi - lo) / 2</code>. Always shrink the interval, and return -1 if it becomes empty. An unsorted array breaks this algorithm’s assumptions. Halving n repeatedly takes about log₂(n) steps, giving O(log n) worst-case time. The iterative version uses O(1) extra space.",
    "task": "In main.c, complete search for the fixed sorted array. Return the target’s zero-based index or -1 when absent. With Input 23, choose Run code and find index 5 in Console. Choose Check output for first, last, and missing targets.",
    "hint": "While lo <= hi, compare a[mid] to target. Move lo to mid+1 or hi to mid-1, or return mid.",
    "code": "#include <stdio.h>\n\nint search(const int *a, int n, int target) {\n    // TODO: implement binary search.\n    return -1;\n}\n\nint main(void) {\n    int a[] = {2, 5, 8, 12, 16, 23, 38, 56};\n    int target;\n    if (scanf(\"%d\", &target) != 1) return 1;\n    printf(\"%d\\n\", search(a, 8, target));\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n\nint search(const int *a, int n, int target) {\n    int lo = 0, hi = n - 1;\n    while (lo <= hi) {\n        int mid = lo + (hi - lo) / 2;\n        if (a[mid] == target) return mid;\n        if (a[mid] < target) lo = mid + 1;\n        else hi = mid - 1;\n    }\n    return -1;\n}\n\nint main(void) {\n    int a[] = {2, 5, 8, 12, 16, 23, 38, 56};\n    int target;\n    if (scanf(\"%d\", &target) != 1) return 1;\n    printf(\"%d\\n\", search(a, 8, target));\n    return 0;\n}\n",
    "input": "23",
    "tests": [
      {
        "name": "Middle value",
        "input": "23",
        "expected": "5"
      },
      {
        "name": "First element",
        "input": "2",
        "expected": "0"
      },
      {
        "name": "Last element",
        "input": "56",
        "expected": "7"
      },
      {
        "name": "Missing value",
        "input": "13",
        "expected": "-1"
      }
    ]
  },
  {
    "id": "sort",
    "section": 1,
    "title": "Insertion sort",
    "time": "20 min",
    "tag": "Put things in order",
    "concept": "Grow a sorted prefix, one item at a time.",
    "body": "Insertion sort takes the next element and moves it left until it belongs in the sorted prefix. It is a useful starting point for reasoning about invariants and algorithm complexity.",
    "detail": "Before iteration i, elements 0 through i-1 are sorted. Save a[i] as the key, shift larger elements right, and insert the key. In reverse order, the shifts add up to 1 + 2 + … + (n−1), giving <code>O(n²)</code> worst-case time. Already sorted input needs <code>O(n)</code> time. Extra space is <code>O(1)</code>.",
    "task": "In main.c, complete sort to reorder a in ascending order without allocating another array. Choose Run code with the supplied input and compare the output values and duplicates with Expected output. Choose Check output for sorted, reversed, and duplicate cases. Input contains a count from 1 through 32, followed by that many integers.",
    "hint": "For each i from 1, save the key; while j >= 0 and a[j] > key, shift a[j] right and decrement j. Put key at a[j+1].",
    "code": "#include <stdio.h>\n\nvoid sort(int *a, int n) {\n    // TODO: sort a in ascending order.\n}\n\nint main(void) {\n    int n, a[32];\n    if (scanf(\"%d\", &n) != 1 || n < 1 || n > 32) return 1;\n    for (int i = 0; i < n; i++)\n        if (scanf(\"%d\", &a[i]) != 1) return 1;\n    sort(a, n);\n    for (int i = 0; i < n; i++)\n        printf(\"%s%d\", i ? \" \" : \"\", a[i]);\n    printf(\"\\n\");\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n\nvoid sort(int *a, int n) {\n    for (int i = 1; i < n; i++) {\n        int key = a[i];\n        int j = i - 1;\n        while (j >= 0 && a[j] > key) {\n            a[j + 1] = a[j];\n            j--;\n        }\n        a[j + 1] = key;\n    }\n}\n\nint main(void) {\n    int n, a[32];\n    if (scanf(\"%d\", &n) != 1 || n < 1 || n > 32) return 1;\n    for (int i = 0; i < n; i++)\n        if (scanf(\"%d\", &a[i]) != 1) return 1;\n    sort(a, n);\n    for (int i = 0; i < n; i++)\n        printf(\"%s%d\", i ? \" \" : \"\", a[i]);\n    printf(\"\\n\");\n    return 0;\n}\n",
    "input": "5\n9 2 7 1 5",
    "tests": [
      {
        "name": "Unsorted input",
        "input": "5 9 2 7 1 5",
        "expected": "1 2 5 7 9"
      },
      {
        "name": "Duplicates and negatives",
        "input": "5 3 -1 3 0 -1",
        "expected": "-1 -1 0 3 3"
      },
      {
        "name": "One element",
        "input": "1 8",
        "expected": "8"
      },
      {
        "name": "Already sorted",
        "input": "4 1 2 3 4",
        "expected": "1 2 3 4"
      },
      {
        "name": "Reverse order",
        "input": "4 4 3 2 1",
        "expected": "1 2 3 4"
      }
    ]
  },
  {
    "id": "merge-runs",
    "section": 1,
    "title": "Merge two sorted runs",
    "time": "15 min",
    "tag": "Combine two runs",
    "concept": "Merge the next smallest unread record, preserving every record and the order of equal keys.",
    "body": "Two sorted input arrays can be merged by keeping one index per input and one output index. The scaffold assigns each record its original position as an identity tag.",
    "detail": "The input supplies two lengths from 0 through 8 followed by their sorted integer keys. The scaffold stores them in Item records with origin tags numbered across the left run and then the right run. The caller provides a separate output array. Compare only key members, choose the left record first on equality, and copy each complete Item.",
    "task": "Complete merge in main.c. Run the supplied input. Each output shows key[origin]; the original position distinguishes records with equal keys. Choose Check output for stable duplicate order, empty and unequal runs.",
    "hint": "Guard both indexes before comparing key members. On equality copy the left record first. Copy the complete Item and then the remaining run.",
    "code": "#include <stdio.h>\n\ntypedef struct { int key, origin; } Item;\n\nvoid merge(const Item *a, int m, const Item *b, int n, Item *out) {\n    (void)a; (void)m; (void)b; (void)n; (void)out;\n    // TODO: merge the two sorted runs into out.\n}\n\nint main(void) {\n    int m, n;\n    Item a[8], b[8], out[16] = {{0, 0}};\n    if (scanf(\"%d %d\", &m, &n) != 2 || m < 0 || m > 8 || n < 0 || n > 8) return 1;\n    for (int i = 0; i < m; ++i) {\n        if (scanf(\"%d\", &a[i].key) != 1) return 1;\n        a[i].origin = i;\n    }\n    for (int j = 0; j < n; ++j) {\n        if (scanf(\"%d\", &b[j].key) != 1) return 1;\n        b[j].origin = m + j;\n    }\n    merge(a, m, b, n, out);\n    printf(\"merged:\");\n    for (int k = 0; k < m + n; ++k) printf(\" %d[%d]\", out[k].key, out[k].origin);\n    puts(\"\");\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n\ntypedef struct { int key, origin; } Item;\n\nvoid merge(const Item *a, int m, const Item *b, int n, Item *out) {\n    int i = 0, j = 0, k = 0;\n    while (i < m && j < n)\n        out[k++] = a[i].key <= b[j].key ? a[i++] : b[j++];\n    while (i < m) out[k++] = a[i++];\n    while (j < n) out[k++] = b[j++];\n}\n\nint main(void) {\n    int m, n;\n    Item a[8], b[8], out[16] = {{0, 0}};\n    if (scanf(\"%d %d\", &m, &n) != 2 || m < 0 || m > 8 || n < 0 || n > 8) return 1;\n    for (int i = 0; i < m; ++i) {\n        if (scanf(\"%d\", &a[i].key) != 1) return 1;\n        a[i].origin = i;\n    }\n    for (int j = 0; j < n; ++j) {\n        if (scanf(\"%d\", &b[j].key) != 1) return 1;\n        b[j].origin = m + j;\n    }\n    merge(a, m, b, n, out);\n    printf(\"merged:\");\n    for (int k = 0; k < m + n; ++k) printf(\" %d[%d]\", out[k].key, out[k].origin);\n    puts(\"\");\n    return 0;\n}\n",
    "input": "2 3\n1 5\n1 3 4",
    "tests": [
      {
        "name": "Unequal lengths and duplicates",
        "input": "2 3 1 5 1 3 4",
        "expected": "merged: 1[0] 1[2] 3[3] 4[4] 5[1]"
      },
      {
        "name": "Empty left run",
        "input": "0 3 -2 -2 4",
        "expected": "merged: -2[0] -2[1] 4[2]"
      },
      {
        "name": "Empty right run",
        "input": "1 0 7",
        "expected": "merged: 7[0]"
      },
      {
        "name": "Both empty",
        "input": "0 0",
        "expected": "merged:"
      },
      {
        "name": "All equal",
        "input": "2 2 3 3 3 3",
        "expected": "merged: 3[0] 3[1] 3[2] 3[3]"
      }
    ],
    "example": {
      "code": "// Left: 1[0], 5[1]. Right: 1[2], 3[3], 4[4].\n// Compare keys; copy the complete left record on equality.",
      "html": "<pre>Left: 1[0] 5[1]\nRight: 1[2] 3[3] 4[4]\nOutput: 1[0] 1[2] 3[3] 4[4] 5[1]</pre>",
      "question": "When one run is exhausted, what should happen to the other run?",
      "choices": [
        "Discard it",
        "Copy its remaining values",
        "Read beyond the exhausted run"
      ],
      "answer": 1,
      "why": "Its remaining values are already sorted and must all be preserved."
    }
  },
  {
    "id": "partition-values",
    "section": 1,
    "title": "Partition around the last value",
    "time": "20 min",
    "tag": "Separate by a pivot",
    "concept": "Place the original last value after all smaller values and before values at least as large.",
    "body": "Partition separates a nonempty array into two regions around the original last value.",
    "detail": "The input supplies a length from 1 through 8 followed by that many values. Return the zero-based index of the chosen pivot. Values before that index must be smaller, values after it must be at least the pivot, and each value’s multiplicity must be preserved. The supplied main checks those conditions; it accepts different orders within the regions.",
    "task": "Complete partition in main.c. Run the supplied input and check that position=2 and valid=1. Choose Check output for extreme pivots, duplicate values and a single element.",
    "hint": "Save the last value. Scan the preceding values, moving smaller values into the prefix and advancing a boundary. Place the saved pivot at the boundary.",
    "code": "#include <stdio.h>\n\nint partition(int *a, int n) {\n    (void)a; (void)n;\n    // TODO: partition around the original last value and return its index.\n    return -1;\n}\n\nint main(void) {\n    int n, a[8], original[8], matched[8] = {0};\n    if (scanf(\"%d\", &n) != 1 || n < 1 || n > 8) return 1;\n    for (int i = 0; i < n; ++i) {\n        if (scanf(\"%d\", &a[i]) != 1) return 1;\n        original[i] = a[i];\n    }\n    int pivot = a[n - 1];\n    int position = partition(a, n);\n    int valid = position >= 0 && position < n;\n    if (valid) valid = a[position] == pivot;\n    for (int i = 0; i < n; ++i) {\n        if (i < position && a[i] >= pivot) valid = 0;\n        if (i > position && a[i] < pivot) valid = 0;\n        int j = 0;\n        while (j < n && (matched[j] || original[j] != a[i])) ++j;\n        if (j == n) valid = 0;\n        else matched[j] = 1;\n    }\n    printf(\"position=%d valid=%d\\n\", position, valid);\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n\nint partition(int *a, int n) {\n    int pivot = a[n - 1], boundary = 0;\n    for (int j = 0; j < n - 1; ++j) {\n        if (a[j] < pivot) {\n            int value = a[j];\n            a[j] = a[boundary];\n            a[boundary++] = value;\n        }\n    }\n    a[n - 1] = a[boundary];\n    a[boundary] = pivot;\n    return boundary;\n}\n\nint main(void) {\n    int n, a[8], original[8], matched[8] = {0};\n    if (scanf(\"%d\", &n) != 1 || n < 1 || n > 8) return 1;\n    for (int i = 0; i < n; ++i) {\n        if (scanf(\"%d\", &a[i]) != 1) return 1;\n        original[i] = a[i];\n    }\n    int pivot = a[n - 1];\n    int position = partition(a, n);\n    int valid = position >= 0 && position < n;\n    if (valid) valid = a[position] == pivot;\n    for (int i = 0; i < n; ++i) {\n        if (i < position && a[i] >= pivot) valid = 0;\n        if (i > position && a[i] < pivot) valid = 0;\n        int j = 0;\n        while (j < n && (matched[j] || original[j] != a[i])) ++j;\n        if (j == n) valid = 0;\n        else matched[j] = 1;\n    }\n    printf(\"position=%d valid=%d\\n\", position, valid);\n    return 0;\n}\n",
    "input": "5\n5 2 4 1 3",
    "tests": [
      {
        "name": "Mixed values",
        "input": "5 5 2 4 1 3",
        "expected": "position=2 valid=1"
      },
      {
        "name": "Minimum pivot and duplicates",
        "input": "5 5 5 5 1 1",
        "expected": "position=0 valid=1"
      },
      {
        "name": "Maximum pivot",
        "input": "4 1 2 3 4",
        "expected": "position=3 valid=1"
      },
      {
        "name": "All equal",
        "input": "4 -1 -1 -1 -1",
        "expected": "position=0 valid=1"
      },
      {
        "name": "One element",
        "input": "1 8",
        "expected": "position=0 valid=1"
      }
    ],
    "example": {
      "code": "// Values: 5, 2, 4, 1, 3.\n// Pivot: 3. Exactly two values are smaller.",
      "html": "<pre>2 1 | 3 | 5 4</pre>",
      "question": "Which index must contain the pivot for this input?",
      "choices": [
        "0",
        "2",
        "4"
      ],
      "answer": 1,
      "why": "Two values are strictly smaller than 3, so the pivot must follow them at index 2."
    }
  },
  {
    "id": "rows",
    "section": 2,
    "title": "Your first database row",
    "time": "15 min",
    "tag": "Start building TinyDB",
    "concept": "Store a name and ID in one record.",
    "body": "A database starts with a representation for its data. In C, a <code>struct</code> groups related fields. Our first row has an integer ID and space for a short name.",
    "detail": "The array <code>char name[32]</code> has room for 31 bytes of name text plus the terminating zero. The <code>%31s</code> width prevents scanf from overflowing it. This exercise accepts one-word names.",
    "task": "In main.c, read the ID and name into the supplied Row. Print its fields in the format 1 | Ada for the supplied input. Choose Run code to inspect the row, then Check output to compare the practice cases.",
    "hint": "Use scanf(\"%d %31s\", &row.id, row.name), then printf(\"%d | %s\\n\", row.id, row.name).",
    "code": "#include <stdio.h>\n\ntypedef struct {\n    int id;\n    char name[32];\n} Row;\n\nint main(void) {\n    Row row = {0, \"\"};\n    // TODO: read the two fields from stdin.\n    printf(\"%d | %s\\n\", row.id, row.name);\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n\ntypedef struct {\n    int id;\n    char name[32];\n} Row;\n\nint main(void) {\n    Row row = {0, \"\"};\n    if (scanf(\"%d %31s\", &row.id, row.name) != 2) return 1;\n    printf(\"%d | %s\\n\", row.id, row.name);\n    return 0;\n}\n",
    "input": "1 Ada",
    "tests": [
      {
        "name": "First row",
        "input": "1 Ada",
        "expected": "1 | Ada"
      },
      {
        "name": "Another row",
        "input": "42 Grace",
        "expected": "42 | Grace"
      }
    ]
  },
  {
    "id": "query",
    "section": 2,
    "title": "Insert & query rows",
    "time": "30 min",
    "tag": "A database that answers",
    "concept": "Turn a collection of rows into a tiny database.",
    "body": "This practice uses a two-field table with space for 32 rows. Its commands are insert ID NAME and select ID. Implement only the linear ID lookup.",
    "detail": "IDs are representable int values in this practice, and each NAME is one nonempty whitespace-delimited token of at most 31 bytes. The supplied token-based input loop expects correctly formed commands. Duplicate IDs are checked before capacity. Each run starts with an empty in-memory table.",
    "task": "In main.c, complete find_row so it returns the matching zero-based index or -1. Use the supplied input and compare selected rows and missing keys. Choose Check output for duplicate, later-row, full and missing cases.",
    "hint": "Loop from 0 to count-1. If rows[i].id equals id, return i. After the loop, return -1.",
    "code": "#include <stdio.h>\n#include <string.h>\n\ntypedef struct { int id; char name[32]; } Row;\nRow rows[32];\nint count = 0;\n\nint find_row(int id) {\n    (void)id;\n    // TODO: find the row index for this ID.\n    return -1;\n}\n\nint main(void) {\n    char command[16];\n    int id;\n    while (scanf(\"%15s %d\", command, &id) == 2) {\n        if (strcmp(command, \"insert\") == 0) {\n            char name[32];\n            if (scanf(\"%31s\", name) != 1) return 1;\n            if (find_row(id) >= 0) { puts(\"duplicate id\"); continue; }\n            if (count == 32) { puts(\"table full\"); continue; }\n            rows[count].id = id;\n            strcpy(rows[count++].name, name);\n            puts(\"inserted\");\n        } else if (strcmp(command, \"select\") == 0) {\n            int i = find_row(id);\n            if (i < 0) puts(\"not found\");\n            else printf(\"%d | %s\\n\", rows[i].id, rows[i].name);\n        } else puts(\"unknown command\");\n    }\n    return 0;\n}\n",
    "input": "insert 1 Ada\ninsert 2 Grace\nselect 2\nselect 99",
    "tests": [
      {
        "name": "Insert and select",
        "input": "insert 1 Ada\nselect 1",
        "expected": "inserted\n1 | Ada"
      },
      {
        "name": "Missing row",
        "input": "select 99",
        "expected": "not found"
      },
      {
        "name": "Reject duplicate IDs",
        "input": "insert 1 Ada\ninsert 1 Grace\nselect 1",
        "expected": "inserted\nduplicate id\n1 | Ada"
      },
      {
        "name": "Find a later row",
        "input": "insert 1 Ada\ninsert 2 Grace\nselect 2",
        "expected": "inserted\ninserted\n2 | Grace"
      },
      {
        "name": "Full table preserves rows and duplicate priority",
        "input": "insert 1 Name1\ninsert 2 Name2\ninsert 3 Name3\ninsert 4 Name4\ninsert 5 Name5\ninsert 6 Name6\ninsert 7 Name7\ninsert 8 Name8\ninsert 9 Name9\ninsert 10 Name10\ninsert 11 Name11\ninsert 12 Name12\ninsert 13 Name13\ninsert 14 Name14\ninsert 15 Name15\ninsert 16 Name16\ninsert 17 Name17\ninsert 18 Name18\ninsert 19 Name19\ninsert 20 Name20\ninsert 21 Name21\ninsert 22 Name22\ninsert 23 Name23\ninsert 24 Name24\ninsert 25 Name25\ninsert 26 Name26\ninsert 27 Name27\ninsert 28 Name28\ninsert 29 Name29\ninsert 30 Name30\ninsert 31 Name31\ninsert 32 Name32\ninsert 33 Extra\ninsert 1 Different\nselect 1\nselect 32\nselect 33",
        "expected": "inserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ninserted\ntable full\nduplicate id\n1 | Name1\n32 | Name32\nnot found"
      },
      {
        "name": "Signed integer key",
        "input": "insert -3 Ada\nselect -3\nselect 3",
        "expected": "inserted\n-3 | Ada\nnot found"
      }
    ],
    "solution": "#include <stdio.h>\n#include <string.h>\n\ntypedef struct { int id; char name[32]; } Row;\nRow rows[32];\nint count = 0;\n\nint find_row(int id) {\n    for (int i = 0; i < count; i++) {\n        if (rows[i].id == id) return i;\n    }\n    return -1;\n}\n\nint main(void) {\n    char command[16];\n    int id;\n    while (scanf(\"%15s %d\", command, &id) == 2) {\n        if (strcmp(command, \"insert\") == 0) {\n            char name[32];\n            if (scanf(\"%31s\", name) != 1) return 1;\n            if (find_row(id) >= 0) { puts(\"duplicate id\"); continue; }\n            if (count == 32) { puts(\"table full\"); continue; }\n            rows[count].id = id;\n            strcpy(rows[count++].name, name);\n            puts(\"inserted\");\n        } else if (strcmp(command, \"select\") == 0) {\n            int i = find_row(id);\n            if (i < 0) puts(\"not found\");\n            else printf(\"%d | %s\\n\", rows[i].id, rows[i].name);\n        } else puts(\"unknown command\");\n    }\n    return 0;\n}\n"
  },
  {
    "id": "numbers",
    "section": 0,
    "title": "Calculate a total and a share",
    "chapterId": "values",
    "time": "15–25 min",
    "tag": "Part 1 practice",
    "concept": "In this program, unit_price and quantity are integers, so multiplying them gives an integer total. Use floating-point division to keep a fractional share.",
    "body": "For this exercise, unit_price is a whole number of units and quantity is an item count. Calculate their product in total, then divide that total between 8 people in share. Other programs may need fractional prices or quantities.",
    "detail": "The operand types determine how C calculates a result. Here, total / 8 performs integer division even if assigned to double. Convert an operand to double before dividing to retain the fractional part.",
    "task": "In main.c, replace the two TODO initializers. Calculate 4 items at 7 units each in total, then divide total evenly among 8 people in share. Keep the supplied printf. Predict both fields, choose Run code, then use Check output for the original quantities.",
    "hint": "Use multiplication for total. For share, convert total to double before division.",
    "code": "#include <stdio.h>\n\nint main(void) {\n    const int unit_price = 7;\n    int quantity = 4;\n    int total = 0;     // TODO: calculate the total.\n    double share = 0;  // TODO: split total equally between 8 people.\n    printf(\"%d %.1f\\n\", total, share);\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n\nint main(void) {\n    const int unit_price = 7;\n    int quantity = 4;\n    int total = unit_price * quantity;\n    double share = (double)total / 8;\n    printf(\"%d %.1f\\n\", total, share);\n    return 0;\n}\n",
    "input": "",
    "tests": [
      {
        "name": "Integer total and fractional share",
        "input": "",
        "expected": "28 3.5"
      }
    ],
    "assessment": "Explain why total / 8 loses the fraction before assignment to a double. After passing the original check, try quantity = 5 and predict the two Console fields before running.",
    "example": {
      "code": "int total = 3 * 7;\ndouble share = (double)total / 2;",
      "html": "<p>Example with three items and two people:</p><pre>total = 21\nshare = 10.5</pre>",
      "question": "What is the value of 7 / 2 when both operands are ints?",
      "choices": [
        "3",
        "3.5"
      ],
      "answer": 0,
      "why": "Integer division truncates the fractional part before any later assignment."
    }
  },
  {
    "id": "guess",
    "section": 0,
    "title": "Build a guessing game",
    "chapterId": "control-flow",
    "time": "15–25 min",
    "tag": "Part 1 practice",
    "concept": "Use a loop to test guesses until the player matches the target.",
    "body": "Combine branches and a loop. The target is 7; guesses from 1 through 10 are valid. The input scaffold handles conversion, range rejection, and end-of-input.",
    "detail": "For this exercise integer tokens are restricted to −1000 through 1000. The numeric scanf scaffold is not a parser for arbitrary-size untrusted numbers. Input is supplied before running, not typed interactively.",
    "task": "In main.c, replace the TODO, puts(\"not implemented\"); and the following break. For a valid guess below 7 print higher, for one above 7 print lower, and for 7 print correct and leave the loop. Keep the supplied range, invalid-input and EOF handling. Run with 2 9 7 in Input and then choose Check output.",
    "hint": "Use if / else if / else. Only the correct branch should break out of the loop.",
    "code": "#include <stdio.h>\n\nint main(void) {\n    int guess;\n    for (;;) {\n        int result = scanf(\"%d\", &guess);\n        if (result == EOF) { puts(\"no more guesses\"); break; }\n        if (result != 1) { puts(\"invalid input\"); break; }\n        if (guess < 1 || guess > 10) { puts(\"out of range\"); continue; }\n        // TODO: compare guess with 7 and keep reading until correct.\n        puts(\"not implemented\");\n        break;\n    }\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n\nint main(void) {\n    int guess;\n    for (;;) {\n        int result = scanf(\"%d\", &guess);\n        if (result == EOF) { puts(\"no more guesses\"); break; }\n        if (result != 1) { puts(\"invalid input\"); break; }\n        if (guess < 1 || guess > 10) { puts(\"out of range\"); continue; }\n        if (guess < 7) {\n            puts(\"higher\");\n        } else if (guess > 7) {\n            puts(\"lower\");\n        } else {\n            puts(\"correct\");\n            break;\n        }\n    }\n    return 0;\n}\n",
    "input": "2 9 7",
    "tests": [
      {
        "name": "Higher, lower, correct",
        "input": "2 9 7",
        "expected": "higher\nlower\ncorrect"
      },
      {
        "name": "Correct first guess",
        "input": "7 1",
        "expected": "correct"
      },
      {
        "name": "Range checks then correct",
        "input": "0 11 7",
        "expected": "out of range\nout of range\ncorrect"
      },
      {
        "name": "End of input",
        "input": "2",
        "expected": "higher\nno more guesses"
      },
      {
        "name": "No guesses",
        "input": "",
        "expected": "no more guesses"
      },
      {
        "name": "Invalid token",
        "input": "x",
        "expected": "invalid input"
      },
      {
        "name": "Range boundaries",
        "input": "1 10 7",
        "expected": "higher\nlower\ncorrect"
      }
    ],
    "assessment": "After passing Check output, try 2 11 with no more tokens. Predict how the range rejection changes the next action and how the loop ends when Input is exhausted.",
    "example": {
      "code": "int guess = 9;\nif (guess > 7) puts(\"lower\");",
      "html": "<p>For guess 9, the target is lower:</p><pre>lower</pre>",
      "question": "Which statement ends the loop after the correct guess?",
      "choices": [
        "continue",
        "break"
      ],
      "answer": 1,
      "why": "break leaves the loop. continue starts another iteration."
    }
  },
  {
    "id": "functions",
    "section": 0,
    "title": "Build a rectangle calculator",
    "chapterId": "functions",
    "time": "15–25 min",
    "tag": "Part 1 practice",
    "concept": "Put each calculation in its own function.",
    "body": "Write two computations that take dimensions as arguments and return results. main owns input validation and output; the helpers should not read or print.",
    "detail": "Valid dimensions are between 1 and 100. For the input scaffold, integer tokens are bounded to −1000 through 1000. Invalid or missing dimensions produce invalid.",
    "task": "In main.c, replace the TODO returns in area and perimeter. Keep main in charge of reading and printing. Predict the two values for Input 3 4 and choose Run code. Then try 1 1 and 100 100. Use Check output to run the supplied tests.",
    "hint": "Area is width * height. Perimeter is twice the sum of the two dimensions.",
    "code": "#include <stdio.h>\n\nint area(int width, int height) {\n    // TODO: return the rectangle area.\n    return 0;\n}\n\nint perimeter(int width, int height) {\n    // TODO: return the rectangle perimeter.\n    return 0;\n}\n\nint main(void) {\n    int width, height;\n    if (scanf(\"%d %d\", &width, &height) != 2 ||\n        width < 1 || width > 100 || height < 1 || height > 100) {\n        puts(\"invalid\");\n        return 0;\n    }\n    printf(\"%d %d\\n\", area(width, height), perimeter(width, height));\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n\nint area(int width, int height) {\n    return width * height;\n}\n\nint perimeter(int width, int height) {\n    return 2 * (width + height);\n}\n\nint main(void) {\n    int width, height;\n    if (scanf(\"%d %d\", &width, &height) != 2 ||\n        width < 1 || width > 100 || height < 1 || height > 100) {\n        puts(\"invalid\");\n        return 0;\n    }\n    printf(\"%d %d\\n\", area(width, height), perimeter(width, height));\n    return 0;\n}\n",
    "input": "3 4",
    "tests": [
      {
        "name": "Rectangle",
        "input": "3 4",
        "expected": "12 14"
      },
      {
        "name": "Smallest dimensions",
        "input": "1 1",
        "expected": "1 4"
      },
      {
        "name": "Largest dimensions",
        "input": "100 100",
        "expected": "10000 400"
      },
      {
        "name": "Unequal sides",
        "input": "2 9",
        "expected": "18 22"
      },
      {
        "name": "Invalid dimension",
        "input": "0 4",
        "expected": "invalid"
      },
      {
        "name": "Missing input",
        "input": "",
        "expected": "invalid"
      }
    ],
    "assessment": "Explain why these functions do not need access to stdin or stdout. Give one test for each boundary of the input contract.",
    "example": {
      "code": "int area(int width, int height) {\n    return width * height;\n}",
      "html": "<p>For width 2 and height 5:</p><pre>area(2, 5) → 10</pre>",
      "question": "What does changing a parameter inside a helper change?",
      "choices": [
        "That parameter copy",
        "The caller’s variable automatically"
      ],
      "answer": 0,
      "why": "Arguments are passed by value. The parameter has a value of its own."
    }
  },
  {
    "id": "textstats",
    "section": 0,
    "title": "Count characters and words",
    "chapterId": "arrays-strings",
    "time": "15–25 min",
    "tag": "Part 1 practice",
    "concept": "Use the same pass over the line to count characters and words.",
    "body": "Process the first ASCII input line, with no embedded zero byte and at most 127 bytes before its newline. Count characters including spaces and tabs, but exclude the newline. Count each maximal non-whitespace run as one word.",
    "detail": "An empty input has zero bytes and zero words. This exercise counts bytes, not Unicode characters, and does not assemble lines longer than the buffer. Cast each character to unsigned char before passing it to isspace.",
    "task": "Implement the two counters inside the loop. Print characters first and words second, using the supplied printf.",
    "hint": "Increment characters for every loop iteration. Whitespace clears in_word; a non-whitespace character starts a word only when in_word was false.",
    "code": "#include <stdio.h>\n#include <stdbool.h>\n#include <ctype.h>\n\nint main(void) {\n    char line[128];\n    int characters = 0, words = 0;\n    bool in_word = false;\n    if (fgets(line, sizeof line, stdin) != NULL) {\n        for (size_t i = 0; line[i] != '\\0' && line[i] != '\\n'; i++) {\n            // TODO: count this character and detect the start of a word.\n        }\n    }\n    printf(\"%d %d\\n\", characters, words);\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n#include <stdbool.h>\n#include <ctype.h>\n\nint main(void) {\n    char line[128];\n    int characters = 0, words = 0;\n    bool in_word = false;\n    if (fgets(line, sizeof line, stdin) != NULL) {\n        for (size_t i = 0; line[i] != '\\0' && line[i] != '\\n'; i++) {\n            characters++;\n            if (isspace((unsigned char)line[i])) {\n                in_word = false;\n            } else if (!in_word) {\n                words++;\n                in_word = true;\n            }\n        }\n    }\n    printf(\"%d %d\\n\", characters, words);\n    return 0;\n}\n",
    "input": "C is fun\n",
    "tests": [
      {
        "name": "Three words",
        "input": "C is fun\n",
        "expected": "8 3"
      },
      {
        "name": "Repeated and edge spaces",
        "input": "  hi  C  \n",
        "expected": "9 2"
      },
      {
        "name": "Tab separators",
        "input": "\tC\tlab\n",
        "expected": "6 2"
      },
      {
        "name": "Whitespace only",
        "input": " \t \n",
        "expected": "3 0"
      },
      {
        "name": "Empty input",
        "input": "",
        "expected": "0 0"
      },
      {
        "name": "Line without final newline",
        "input": "abc",
        "expected": "3 1"
      }
    ],
    "assessment": "Explain why repeated whitespace does not add words and why the cast before isspace matters. Describe the buffer-length and ASCII limits.",
    "example": {
      "code": "// C is fun\n// Characters: C, space, i, s, space, f, u, n\n// Word starts: C, i, f",
      "html": "<p>For the ASCII line <code>C is fun</code>, excluding its newline:</p><pre>characters = 8\nwords = 3</pre>",
      "question": "Does every space increase the word count?",
      "choices": [
        "Yes",
        "No"
      ],
      "answer": 1,
      "why": "Words begin when a non-whitespace character follows the start of input or a whitespace run."
    }
  },
  {
    "id": "grow",
    "section": 0,
    "chapterId": "allocation",
    "title": "Build a growable int array",
    "time": "25 min",
    "tag": "Part 2 practice",
    "concept": "Keep length, capacity, and ownership separate.",
    "body": "Implement push for an int buffer. Grow when the initialized length reaches capacity, and preserve the original owner if allocation fails.",
    "detail": "The supplied parser accepts one integer from 0 through 16. The array starts empty. The caller supplies valid pointer arguments and releases its allocation on success or failure.",
    "task": "Complete push so the program builds the values 1 through the requested count. Use checked capacity arithmetic and a temporary realloc result. Do not change length on a failed push.",
    "hint": "When full, grow capacity from zero to 4, then double it with overflow checks. After successful growth, replace the owner. Finally store through (*values)[*length] and increment length.",
    "code": "#include <stdio.h>\n#include <stdlib.h>\n#include <stdbool.h>\n#include <stdint.h>\n#include <errno.h>\n#include <string.h>\n\nbool push(int **values, size_t *length, size_t *capacity, int value) {\n    (void)values; (void)length; (void)capacity; (void)value;\n    // TODO: grow safely if full, then store value and increase length.\n    return false;\n}\n\nint main(void) {\n    char line[64], *end;\n    if (!fgets(line, sizeof line, stdin)) { puts(\"invalid\"); return 0; }\n    line[strcspn(line, \"\\r\\n\")] = '\\0';\n    errno = 0;\n    long count = strtol(line, &end, 10);\n    if (errno == ERANGE || end == line || *end != '\\0' || count < 0 || count > 16) {\n        puts(\"invalid\"); return 0;\n    }\n    int *values = NULL;\n    size_t length = 0, capacity = 0;\n    for (long i = 0; i < count; i++) {\n        if (!push(&values, &length, &capacity, (int)i + 1)) {\n            free(values); puts(\"allocation failed\"); return 0;\n        }\n    }\n    printf(\"%zu |\", length);\n    for (size_t i = 0; i < length; i++) printf(\" %d\", values[i]);\n    puts(\"\");\n    free(values);\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n#include <stdlib.h>\n#include <stdbool.h>\n#include <stdint.h>\n#include <errno.h>\n#include <string.h>\n\nbool push(int **values, size_t *length, size_t *capacity, int value) {\n    if (*length == *capacity) {\n        if (*capacity > SIZE_MAX / 2) return false;\n        size_t next = *capacity ? *capacity * 2 : 4;\n        if (next > SIZE_MAX / sizeof **values) return false;\n        int *grown = realloc(*values, next * sizeof **values);\n        if (!grown) return false;\n        *values = grown;\n        *capacity = next;\n    }\n    (*values)[(*length)++] = value;\n    return true;\n}\n\nint main(void) {\n    char line[64], *end;\n    if (!fgets(line, sizeof line, stdin)) { puts(\"invalid\"); return 0; }\n    line[strcspn(line, \"\\r\\n\")] = '\\0';\n    errno = 0;\n    long count = strtol(line, &end, 10);\n    if (errno == ERANGE || end == line || *end != '\\0' || count < 0 || count > 16) {\n        puts(\"invalid\"); return 0;\n    }\n    int *values = NULL;\n    size_t length = 0, capacity = 0;\n    for (long i = 0; i < count; i++) {\n        if (!push(&values, &length, &capacity, (int)i + 1)) {\n            free(values); puts(\"allocation failed\"); return 0;\n        }\n    }\n    printf(\"%zu |\", length);\n    for (size_t i = 0; i < length; i++) printf(\" %d\", values[i]);\n    puts(\"\");\n    free(values);\n    return 0;\n}\n",
    "input": "5",
    "tests": [
      {
        "name": "Empty",
        "input": "0",
        "expected": "0 |"
      },
      {
        "name": "One value",
        "input": "1",
        "expected": "1 | 1"
      },
      {
        "name": "Grow past initial capacity",
        "input": "5",
        "expected": "5 | 1 2 3 4 5"
      },
      {
        "name": "Two growth boundaries",
        "input": "12",
        "expected": "12 | 1 2 3 4 5 6 7 8 9 10 11 12"
      },
      {
        "name": "Upper bound",
        "input": "16",
        "expected": "16 | 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16"
      },
      {
        "name": "Outside range",
        "input": "17",
        "expected": "invalid"
      },
      {
        "name": "Malformed count",
        "input": "abc",
        "expected": "invalid"
      },
      {
        "name": "Trailing junk",
        "input": "5x",
        "expected": "invalid"
      }
    ],
    "assessment": "Output checks do not prove ownership or exercise allocator failure. Review the temporary realloc owner, overflow checks, cleanup paths, and length/capacity invariant.",
    "example": {
      "code": "// Push into an empty buffer.\n// Grow capacity to 4, store 1, then set length to 1.",
      "html": "<p>After one successful push of 1 into an empty array:</p><pre>length=1\ncapacity=4\nvalues[0]=1</pre>",
      "question": "Does unused capacity contain initialized logical elements?",
      "choices": [
        "Yes",
        "No"
      ],
      "answer": 1,
      "why": "Length counts initialized elements; capacity is only reserved storage."
    }
  },
  {
    "id": "records",
    "section": 0,
    "chapterId": "structured-data",
    "title": "Update a record collection",
    "time": "25 min",
    "tag": "Part 2 practice",
    "concept": "Use an explicit status and a bounded embedded string.",
    "body": "Find a row by ID and replace its name without overflowing the embedded 32-char array. Return distinct results for success, a missing ID, and an invalid name.",
    "detail": "The input scaffold reads a positive int ID on the first line and a name on the second. Input lines are at most 63 bytes. A valid name contains 1–31 bytes; it can contain spaces. The supplied collection contains IDs 1, 2, and 3.",
    "task": "Implement update_name. Reject an empty or overlong name before modifying any row, then find the ID and copy the name including its terminator. The supplied checks verify that every row stays intact on failure and that only the selected name can change on success.",
    "hint": "Compare strlen(name) with sizeof rows[0].name. After finding the matching index, memcpy the checked length plus one and return UPDATED.",
    "code": "#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include <errno.h>\n#include <limits.h>\n\ntypedef struct { int id; char name[32]; } Row;\ntypedef enum { UPDATED, NOT_FOUND, BAD_NAME } Result;\n\nResult update_name(Row *rows, size_t count, int id, const char *name) {\n    (void)rows; (void)count; (void)id; (void)name;\n    // TODO: validate the name, find the ID, and copy the complete string.\n    return NOT_FOUND;\n}\n\nint main(void) {\n    Row rows[] = {{1, \"Ada\"}, {2, \"Grace\"}, {3, \"Linus\"}};\n    char id_line[64], name[64], *end;\n    if (!fgets(id_line, sizeof id_line, stdin)) { puts(\"invalid id\"); return 0; }\n    id_line[strcspn(id_line, \"\\r\\n\")] = '\\0';\n    errno = 0;\n    long id = strtol(id_line, &end, 10);\n    if (errno == ERANGE || end == id_line || *end != '\\0' || id < 1 || id > INT_MAX) {\n        puts(\"invalid id\"); return 0;\n    }\n    if (!fgets(name, sizeof name, stdin)) { puts(\"invalid name\"); return 0; }\n    name[strcspn(name, \"\\r\\n\")] = '\\0';\n    const size_t count = sizeof rows / sizeof rows[0];\n    Row before[sizeof rows / sizeof rows[0]];\n    memcpy(before, rows, sizeof rows);\n    Result result = update_name(rows, count, (int)id, name);\n    if (result != BAD_NAME && result != NOT_FOUND && result != UPDATED) {\n        puts(\"invalid update status\");\n        return 0;\n    }\n    for (size_t i = 0; i < count; i++) {\n        const int target = result == UPDATED && before[i].id == id;\n        if (rows[i].id != before[i].id ||\n            (!target && memcmp(rows[i].name, before[i].name, sizeof rows[i].name) != 0)) {\n            puts(\"unexpected row change\");\n            return 0;\n        }\n        if (target && !memchr(rows[i].name, '\\0', sizeof rows[i].name)) {\n            puts(\"name is missing its terminator\");\n            return 0;\n        }\n    }\n    if (result == BAD_NAME) puts(\"invalid name\");\n    else if (result == NOT_FOUND) puts(\"not found\");\n    else {\n        for (size_t i = 0; i < count; i++) {\n            if (rows[i].id == id) printf(\"%d | %s\\n\", rows[i].id, rows[i].name);\n        }\n    }\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include <errno.h>\n#include <limits.h>\n\ntypedef struct { int id; char name[32]; } Row;\ntypedef enum { UPDATED, NOT_FOUND, BAD_NAME } Result;\n\nResult update_name(Row *rows, size_t count, int id, const char *name) {\n    if (!name || strlen(name) == 0 || strlen(name) >= sizeof rows[0].name) return BAD_NAME;\n    for (size_t i = 0; i < count; i++) {\n        if (rows[i].id == id) {\n            memcpy(rows[i].name, name, strlen(name) + 1);\n            return UPDATED;\n        }\n    }\n    return NOT_FOUND;\n}\n\nint main(void) {\n    Row rows[] = {{1, \"Ada\"}, {2, \"Grace\"}, {3, \"Linus\"}};\n    char id_line[64], name[64], *end;\n    if (!fgets(id_line, sizeof id_line, stdin)) { puts(\"invalid id\"); return 0; }\n    id_line[strcspn(id_line, \"\\r\\n\")] = '\\0';\n    errno = 0;\n    long id = strtol(id_line, &end, 10);\n    if (errno == ERANGE || end == id_line || *end != '\\0' || id < 1 || id > INT_MAX) {\n        puts(\"invalid id\"); return 0;\n    }\n    if (!fgets(name, sizeof name, stdin)) { puts(\"invalid name\"); return 0; }\n    name[strcspn(name, \"\\r\\n\")] = '\\0';\n    const size_t count = sizeof rows / sizeof rows[0];\n    Row before[sizeof rows / sizeof rows[0]];\n    memcpy(before, rows, sizeof rows);\n    Result result = update_name(rows, count, (int)id, name);\n    if (result != BAD_NAME && result != NOT_FOUND && result != UPDATED) {\n        puts(\"invalid update status\");\n        return 0;\n    }\n    for (size_t i = 0; i < count; i++) {\n        const int target = result == UPDATED && before[i].id == id;\n        if (rows[i].id != before[i].id ||\n            (!target && memcmp(rows[i].name, before[i].name, sizeof rows[i].name) != 0)) {\n            puts(\"unexpected row change\");\n            return 0;\n        }\n        if (target && !memchr(rows[i].name, '\\0', sizeof rows[i].name)) {\n            puts(\"name is missing its terminator\");\n            return 0;\n        }\n    }\n    if (result == BAD_NAME) puts(\"invalid name\");\n    else if (result == NOT_FOUND) puts(\"not found\");\n    else {\n        for (size_t i = 0; i < count; i++) {\n            if (rows[i].id == id) printf(\"%d | %s\\n\", rows[i].id, rows[i].name);\n        }\n    }\n    return 0;\n}\n",
    "input": "2\nGrace Hopper\n",
    "tests": [
      {
        "name": "Matching row",
        "input": "2\nGrace Hopper\n",
        "expected": "2 | Grace Hopper"
      },
      {
        "name": "First row",
        "input": "1\nAda Lovelace\n",
        "expected": "1 | Ada Lovelace"
      },
      {
        "name": "Absent ID",
        "input": "99\nSomeone\n",
        "expected": "not found"
      },
      {
        "name": "Empty name",
        "input": "2\n\n",
        "expected": "invalid name"
      },
      {
        "name": "Maximum name",
        "input": "3\nxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\n",
        "expected": "3 | xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
      },
      {
        "name": "Name too long",
        "input": "3\nxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\n",
        "expected": "invalid name"
      },
      {
        "name": "Bad ID",
        "input": "bad\nName\n",
        "expected": "invalid id"
      }
    ],
    "assessment": "Explain the embedded string’s capacity and why the terminator is included in the copy. Output checks alone do not establish that every failure leaves the collection unchanged.",
    "example": {
      "code": "// Row 2 before: {2, \"Grace\"}\n// After a validated copy: {2, \"Grace Hopper\"}",
      "html": "<pre>2 | Grace Hopper</pre>",
      "question": "Does a 32-byte name fit in char name[32] when it also needs a zero terminator?",
      "choices": [
        "Yes",
        "No"
      ],
      "answer": 1,
      "why": "The terminator needs one additional char element. At most 31 name bytes fit; a multibyte character can occupy more than one byte."
    }
  },
  {
    "id": "arithmetic",
    "section": 0,
    "chapterId": "c-guarantees",
    "title": "Build a checked integer calculator",
    "time": "35 min",
    "tag": "Numeric boundaries",
    "concept": "Reject unrepresentable results before evaluating them.",
    "body": "Implement calculate for +, -, *, /, and %. It accepts int operands and a valid output pointer. Return false for zero divisors, an unrepresentable quotient or result, and unknown operations. Leave the output unchanged on every rejection.",
    "detail": "The scaffold reads an operator and two integer lines using checked strtol parsing. Fixtures use the 32-bit int range of the supported native and Wasm targets. Your implementation should derive guards from INT_MIN and INT_MAX rather than hardcoded bounds. A successful guard must itself avoid invalid arithmetic.",
    "task": "Implement the five operations. Guard addition, subtraction, and all product-sign combinations before evaluating them. Reject the exceptional INT_MIN/-1 quotient and remainder when the positive result cannot fit. Use return values to distinguish rejection from a legitimate zero.",
    "hint": "For addition, compare a against INT_MAX-b or INT_MIN-b only in the corresponding safe sign branch. Split multiplication by operand signs. For / and %, test zero and an unrepresentable quotient first; % shares the exceptional quotient rule.",
    "code": "#include <stdio.h>\n#include <stdlib.h>\n#include <stdbool.h>\n#include <string.h>\n#include <errno.h>\n#include <limits.h>\n\nbool calculate(char operation,int a,int b,int *out){\n    (void)operation;(void)a;(void)b;(void)out;\n    // TODO: reject an invalid result before evaluating the arithmetic.\n    return false;\n}\n\nbool read_integer(int *out){\n    char line[64],*end;\n    if(!fgets(line,sizeof line,stdin)||(!strchr(line,'\\n')&&!feof(stdin)))return false;\n    line[strcspn(line,\"\\r\\n\")]=0;errno=0;long value=strtol(line,&end,10);\n    if(errno==ERANGE||end==line||*end||value<INT_MIN||value>INT_MAX)return false;\n    *out=(int)value;return true;\n}\nint main(void){\n    char operation[16];int a,b,result=0;\n    if(!fgets(operation,sizeof operation,stdin)){puts(\"invalid\");return 0;}\n    operation[strcspn(operation,\"\\r\\n\")]=0;\n    if(strlen(operation)!=1||!strchr(\"+-*/%\",operation[0])||!read_integer(&a)||!read_integer(&b)){\n        puts(\"invalid\");return 0;\n    }\n    if(calculate(operation[0],a,b,&result))printf(\"result=%d\\n\",result);\n    else puts(\"rejected\");\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n#include <stdlib.h>\n#include <stdbool.h>\n#include <string.h>\n#include <errno.h>\n#include <limits.h>\n\nbool checked_add(int a,int b,int *out){\n    if((b>0&&a>INT_MAX-b)||(b<0&&a<INT_MIN-b))return false;\n    *out=a+b;return true;\n}\nbool checked_subtract(int a,int b,int *out){\n    if((b>0&&a<INT_MIN+b)||(b<0&&a>INT_MAX+b))return false;\n    *out=a-b;return true;\n}\nbool checked_multiply(int a,int b,int *out){\n    if(a>0){if((b>0&&a>INT_MAX/b)||(b<0&&b<INT_MIN/a))return false;}\n    else if(a<0){if((b>0&&a<INT_MIN/b)||(b<0&&a<INT_MAX/b))return false;}\n    *out=a*b;return true;\n}\nbool checked_negate(int value,int *out){\n    if(value < -INT_MAX)return false;\n    *out=-value;return true;\n}\nbool checked_divrem(int a,int b,int *quotient,int *remainder){\n    if(b==0||(b==-1&&a < -INT_MAX))return false;\n    int q=a/b,r=a%b;\n    *quotient=q;*remainder=r;return true;\n}\nbool calculate(char operation,int a,int b,int *out){\n    switch(operation){\n        case '+':return checked_add(a,b,out);\n        case '-':return checked_subtract(a,b,out);\n        case '*':return checked_multiply(a,b,out);\n        case '/':case '%':{\n            int quotient,remainder;\n            if(!checked_divrem(a,b,&quotient,&remainder))return false;\n            *out=operation=='/'?quotient:remainder;return true;\n        }\n        default:return false;\n    }\n}\n\nbool read_integer(int *out){\n    char line[64],*end;\n    if(!fgets(line,sizeof line,stdin)||(!strchr(line,'\\n')&&!feof(stdin)))return false;\n    line[strcspn(line,\"\\r\\n\")]=0;errno=0;long value=strtol(line,&end,10);\n    if(errno==ERANGE||end==line||*end||value<INT_MIN||value>INT_MAX)return false;\n    *out=(int)value;return true;\n}\nint main(void){\n    char operation[16];int a,b,result=0;\n    if(!fgets(operation,sizeof operation,stdin)){puts(\"invalid\");return 0;}\n    operation[strcspn(operation,\"\\r\\n\")]=0;\n    if(strlen(operation)!=1||!strchr(\"+-*/%\",operation[0])||!read_integer(&a)||!read_integer(&b)){\n        puts(\"invalid\");return 0;\n    }\n    if(calculate(operation[0],a,b,&result))printf(\"result=%d\\n\",result);\n    else puts(\"rejected\");\n    return 0;\n}\n",
    "input": "*\n-7\n6",
    "tests": [
      {
        "name": "Addition endpoint",
        "input": "+\n2147483647\n0",
        "expected": "result=2147483647"
      },
      {
        "name": "Positive addition overflow",
        "input": "+\n2147483647\n1",
        "expected": "rejected"
      },
      {
        "name": "Negative addition overflow",
        "input": "+\n-2147483648\n-1",
        "expected": "rejected"
      },
      {
        "name": "Mixed-sign sum",
        "input": "+\n-2147483648\n2147483647",
        "expected": "result=-1"
      },
      {
        "name": "Subtraction below minimum",
        "input": "-\n-2147483648\n1",
        "expected": "rejected"
      },
      {
        "name": "Subtraction above maximum",
        "input": "-\n2147483647\n-1",
        "expected": "rejected"
      },
      {
        "name": "Subtract minimum from itself",
        "input": "-\n-2147483648\n-2147483648",
        "expected": "result=0"
      },
      {
        "name": "Product at maximum",
        "input": "*\n2147483647\n1",
        "expected": "result=2147483647"
      },
      {
        "name": "Positive product fits",
        "input": "*\n46340\n46340",
        "expected": "result=2147395600"
      },
      {
        "name": "Positive product overflows",
        "input": "*\n46341\n46341",
        "expected": "rejected"
      },
      {
        "name": "Negative product fits",
        "input": "*\n-46340\n46340",
        "expected": "result=-2147395600"
      },
      {
        "name": "Negative product overflows",
        "input": "*\n-46341\n46341",
        "expected": "rejected"
      },
      {
        "name": "Both-negative product overflows",
        "input": "*\n-2147483648\n-1",
        "expected": "rejected"
      },
      {
        "name": "Zero product",
        "input": "*\n-2147483648\n0",
        "expected": "result=0"
      },
      {
        "name": "Truncating quotient",
        "input": "/\n7\n-3",
        "expected": "result=-2"
      },
      {
        "name": "Minimum divided by one",
        "input": "/\n-2147483648\n1",
        "expected": "result=-2147483648"
      },
      {
        "name": "Exceptional quotient",
        "input": "/\n-2147483648\n-1",
        "expected": "rejected"
      },
      {
        "name": "Zero divisor",
        "input": "/\n7\n0",
        "expected": "rejected"
      },
      {
        "name": "Dividend-signed remainder",
        "input": "%\n-7\n3",
        "expected": "result=-1"
      },
      {
        "name": "Exceptional remainder",
        "input": "%\n-2147483648\n-1",
        "expected": "rejected"
      },
      {
        "name": "Remainder by zero",
        "input": "%\n7\n0",
        "expected": "rejected"
      },
      {
        "name": "Malformed number",
        "input": "+\n1x\n2",
        "expected": "invalid"
      },
      {
        "name": "Number out of range",
        "input": "+\n2147483648\n0",
        "expected": "invalid"
      },
      {
        "name": "Unknown operator",
        "input": "?\n1\n2",
        "expected": "invalid"
      }
    ],
    "assessment": "Output checks exercise supported-target boundaries but do not prove the absence of undefined behavior. Review each guard’s own arithmetic and output preservation. Native oracle checks additionally compare cross-products with arbitrary-precision results under sanitizers.",
    "example": {
      "code": "// Safe subtraction keeps the check before the operation.\n// For b > 0: reject if a < INT_MIN + b.\n// Only then evaluate a - b.",
      "html": "<pre>INT_MIN - 1 → rejected\n7 - 3 → result=4</pre>",
      "question": "May a rejected calculation overwrite its output?",
      "choices": [
        "No; keep the earlier value",
        "Yes; the Boolean result makes any overwrite harmless"
      ],
      "answer": 0,
      "why": "The documented interface preserves its caller’s output on rejection."
    }
  },
  {
    "id": "list-extract",
    "section": 3,
    "title": "Detach one matching list node",
    "time": "20 min",
    "tag": "Independent collection transfer",
    "concept": "Detach the first matching borrowed node without replacing its identity or freeing it.",
    "body": "Review <a href=\"#/chapter/lists/2\">linked node structure</a>, <a href=\"#/chapter/lists/3\">pointer-slot removal</a> and <a href=\"#/chapter/lists/4\">ownership and lifetime</a>. These nodes belong to the caller, not the detach function.",
    "detail": "The caller supplies a valid acyclic chain of zero to six live local nodes. Input integers must be representable as int; the fixture is not an arbitrary-number parser. The head slot and every predecessor next slot are possible links to redirect. Return the actual first matching Node pointer and clear only its next link; do not allocate, free, copy or change node values or labels. On missing value, return NULL and leave the list unchanged.",
    "task": "Predict the labelled sequence in the box before checking the answer. Complete only detach_first. Input is n, target, then n integer values; labels 1…n identify the actual caller-owned nodes. Run the sample, then try a missing value and a singleton. Choose Check output; the compiled starter intentionally fails matching cases. Review the optional reference after attempting the TODO.",
    "hint": "Track a pointer to the slot that points at the current node, starting with head. If it matches, save that node, replace the slot with its successor, then clear the detached next.",
    "assessment": "The fixture compares the returned and traversed pointers with known live nodes, bounds traversal and checks unchanged labels/values. Finite output cases and the maintainer native caller audit of pristine/reference/sample edits (not your arbitrary draft) do not prove all memory safety or algorithm properties; never free the local fixture nodes.",
    "example": {
      "title": "Prediction fixture",
      "note": "Unfamiliar input, different from the graded sample below. Predict before checking the answer.",
      "code": "// Before: caller owns all four nodes.\n// target = 8; values may repeat.",
      "html": "<pre>head → [1:5] → [2:8] → [3:8] → [4:0] → NULL</pre>",
      "question": "Which detached label and remaining labels should target 8 produce?",
      "choices": [
        "Return label 3; keep 1,2,4",
        "Return label 2; keep 1,3,4",
        "Return a copied node and keep 1,2,3,4"
      ],
      "answer": 1,
      "why": "The contract selects the first matching object, not all equal values or a copy. Redirect the predecessor slot and clear label 2’s next; every caller-owned node stays alive."
    },
    "code": "#include <stdio.h>\n#include <stddef.h>\n\nenum { MAX_NODES = 6 };\ntypedef struct Node {\n    int value;\n    unsigned label;\n    struct Node *next;\n} Node;\n\nNode *detach_first(Node **head, int target) {\n    (void)head; (void)target;\n    // TODO: reconnect the slot that points to the first matching node.\n    return NULL;\n}\n\n// Identify a returned/traversed pointer by its actual live object, not\n// by a copied label. Never dereference a pointer outside this fixture.\nstatic int identity(Node nodes[], int n, const Node *p) {\n    if (p == NULL) return 0;\n    for (int i = 0; i < n; ++i)\n        if (p == &nodes[i]) return i + 1;\n    return -1;\n}\n\nint main(void) {\n    int n, target, original[MAX_NODES];\n    Node nodes[MAX_NODES] = {0};\n    if (scanf(\"%d %d\", &n, &target) != 2 || n < 0 || n > MAX_NODES) return 1;\n    for (int i = 0; i < n; ++i) {\n        if (scanf(\"%d\", &original[i]) != 1) return 1;\n        nodes[i].value = original[i];\n        nodes[i].label = (unsigned)i + 1;\n        nodes[i].next = i + 1 < n ? &nodes[i + 1] : NULL;\n    }\n    Node *head = n ? &nodes[0] : NULL;\n    Node *detached = detach_first(&head, target);\n    int id = identity(nodes, n, detached);\n    int valid = id >= 0, unchanged = 1, seen[MAX_NODES] = {0};\n    int next_null = id == 0 || (id > 0 && nodes[id - 1].next == NULL);\n    printf(\"detached=%d remaining=\", id);\n    int count = 0;\n    for (Node *p = head; p != NULL;) {\n        int at = identity(nodes, n, p);\n        if (at <= 0 || seen[at - 1] || at == id || count >= n) {\n            valid = 0;\n            break;\n        }\n        seen[at - 1] = 1;\n        printf(\"%s%d\", count ? \",\" : \"\", at);\n        ++count;\n        p = nodes[at - 1].next;\n    }\n    if (!count) printf(\"-\");\n    for (int i = 0; i < n; ++i) {\n        if (nodes[i].value != original[i] || nodes[i].label != (unsigned)i + 1)\n            unchanged = 0;\n        if (!seen[i] && i + 1 != id) valid = 0;\n    }\n    printf(\" next_null=%d unchanged=%d valid=%d\\n\", next_null, unchanged, valid);\n    return 0;\n}\n",
    "solution": "#include <stdio.h>\n#include <stddef.h>\n\nenum { MAX_NODES = 6 };\ntypedef struct Node {\n    int value;\n    unsigned label;\n    struct Node *next;\n} Node;\n\nNode *detach_first(Node **head, int target) {\n    Node **link = head;\n    while (*link != NULL && (*link)->value != target)\n        link = &(*link)->next;\n    Node *detached = *link;\n    if (detached != NULL) {\n        *link = detached->next;\n        detached->next = NULL;\n    }\n    return detached;\n}\n\n// Identify a returned/traversed pointer by its actual live object, not\n// by a copied label. Never dereference a pointer outside this fixture.\nstatic int identity(Node nodes[], int n, const Node *p) {\n    if (p == NULL) return 0;\n    for (int i = 0; i < n; ++i)\n        if (p == &nodes[i]) return i + 1;\n    return -1;\n}\n\nint main(void) {\n    int n, target, original[MAX_NODES];\n    Node nodes[MAX_NODES] = {0};\n    if (scanf(\"%d %d\", &n, &target) != 2 || n < 0 || n > MAX_NODES) return 1;\n    for (int i = 0; i < n; ++i) {\n        if (scanf(\"%d\", &original[i]) != 1) return 1;\n        nodes[i].value = original[i];\n        nodes[i].label = (unsigned)i + 1;\n        nodes[i].next = i + 1 < n ? &nodes[i + 1] : NULL;\n    }\n    Node *head = n ? &nodes[0] : NULL;\n    Node *detached = detach_first(&head, target);\n    int id = identity(nodes, n, detached);\n    int valid = id >= 0, unchanged = 1, seen[MAX_NODES] = {0};\n    int next_null = id == 0 || (id > 0 && nodes[id - 1].next == NULL);\n    printf(\"detached=%d remaining=\", id);\n    int count = 0;\n    for (Node *p = head; p != NULL;) {\n        int at = identity(nodes, n, p);\n        if (at <= 0 || seen[at - 1] || at == id || count >= n) {\n            valid = 0;\n            break;\n        }\n        seen[at - 1] = 1;\n        printf(\"%s%d\", count ? \",\" : \"\", at);\n        ++count;\n        p = nodes[at - 1].next;\n    }\n    if (!count) printf(\"-\");\n    for (int i = 0; i < n; ++i) {\n        if (nodes[i].value != original[i] || nodes[i].label != (unsigned)i + 1)\n            unchanged = 0;\n        if (!seen[i] && i + 1 != id) valid = 0;\n    }\n    printf(\" next_null=%d unchanged=%d valid=%d\\n\", next_null, unchanged, valid);\n    return 0;\n}\n",
    "input": "5 9 7 9 9 2 9",
    "tests": [
      {
        "name": "Duplicate first match",
        "input": "5 9 7 9 9 2 9",
        "expected": "detached=2 remaining=1,3,4,5 next_null=1 unchanged=1 valid=1"
      },
      {
        "name": "Head removal",
        "input": "5 7 7 9 9 2 9",
        "expected": "detached=1 remaining=2,3,4,5 next_null=1 unchanged=1 valid=1"
      },
      {
        "name": "Tail removal",
        "input": "3 2 7 9 2",
        "expected": "detached=3 remaining=1,2 next_null=1 unchanged=1 valid=1"
      },
      {
        "name": "Singleton",
        "input": "1 -4 -4",
        "expected": "detached=1 remaining=- next_null=1 unchanged=1 valid=1"
      },
      {
        "name": "Missing value",
        "input": "3 9 1 2 3",
        "expected": "detached=0 remaining=1,2,3 next_null=1 unchanged=1 valid=1"
      },
      {
        "name": "Empty list",
        "input": "0 9",
        "expected": "detached=0 remaining=- next_null=1 unchanged=1 valid=1"
      },
      {
        "name": "Six nodes, zero and negative values",
        "input": "6 0 0 -1 0 2 0 -1",
        "expected": "detached=1 remaining=2,3,4,5,6 next_null=1 unchanged=1 valid=1"
      }
    ]
  },
  {
    "id": "queue-move",
    "section": 3,
    "title": "Move one item between bounded rings",
    "time": "20 min",
    "tag": "Independent collection transfer",
    "concept": "Move the source front to the destination tail in one all-or-none sequential operation.",
    "body": "Review <a href=\"#/chapter/queues/2\">circular buffers</a> and <a href=\"#/chapter/queues/3\">bounded rejection</a>. Two separate caller-owned rings have initialized slots, head and count.",
    "detail": "Each ring has capacity four. The moved output designates a separate caller-owned int, disjoint from both rings; all input integers fit int. Count controls logical membership; the next destination slot is (head + count) modulo capacity. Move only when the source is nonempty and the destination has room. On success copy the moved int to the output, advance source head/count and increment destination count. On rejection leave both complete rings and the output sentinel unchanged. This is a single-threaded contract, not synchronization or hardware atomicity.",
    "task": "Predict the unfamiliar state below. Fill only move_front. Input is source head/count, destination head/count, then each ring’s logical values in FIFO order. Run the sample and inspect both full sequences, then try full destination or empty source. Check output on all cases; the starter intentionally fails moves but correctly rejects some cases. Read the optional reference after attempting.",
    "hint": "Reject before removing anything. Read the source front and compute the destination tail while both counts are valid, then publish the two updates and output.",
    "assessment": "The harness compares full logical sequences, head/count and all named fields/slots on rejection, not struct padding. The maintainer native caller audits pristine/reference/sample-edit variants, not your arbitrary draft; no concurrency or memory-safety proof follows from the finite checks.",
    "example": {
      "title": "Prediction fixture",
      "note": "Unfamiliar input, different from the graded sample below. Predict before checking the answer.",
      "code": "// capacity = 4; move_front(&source, &destination, &out);",
      "html": "<pre>source: head=2 count=2 [8, 9]\ndestination: head=1 count=4 [1, 2, 3, 4]\nout = -999</pre>",
      "question": "What should happen in this unfamiliar full-destination case?",
      "choices": [
        "Remove 8, return false, keep output",
        "Replace destination’s front with 8",
        "Return false; leave both rings and out unchanged"
      ],
      "answer": 2,
      "why": "The destination is full. Both preconditions must be checked before popping source; a rejected move cannot lose a caller-owned value or overwrite its sentinel."
    },
    "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { CAPACITY = 4 };\ntypedef struct {\n    int values[CAPACITY];\n    unsigned head, count;\n} Ring;\n\nbool move_front(Ring *source, Ring *destination, int *moved) {\n    (void)source; (void)destination; (void)moved;\n    // TODO: check both preconditions before changing either ring or output.\n    return false;\n}\n\nstatic bool read_ring(Ring *ring, int head, int count) {\n    if (head < 0 || head >= CAPACITY || count < 0 || count > CAPACITY) return false;\n    ring->head = (unsigned)head;\n    ring->count = (unsigned)count;\n    for (unsigned i = 0; i < ring->count; ++i)\n        if (scanf(\"%d\", &ring->values[(ring->head + i) % CAPACITY]) != 1) return false;\n    return true;\n}\n\nstatic bool same(const Ring *a, const Ring *b) {\n    if (a->head != b->head || a->count != b->count) return false;\n    for (unsigned i = 0; i < CAPACITY; ++i)\n        if (a->values[i] != b->values[i]) return false;\n    return true;\n}\n\nstatic bool valid(const Ring *ring) {\n    return ring->head < CAPACITY && ring->count <= CAPACITY;\n}\n\nstatic void print_ring(const char *name, const Ring *ring) {\n    printf(\" %s_head=%u %s_count=%u %s=\", name, ring->head, name, ring->count, name);\n    if (!valid(ring)) { printf(\"invalid\"); return; }\n    if (!ring->count) printf(\"-\");\n    for (unsigned i = 0; i < ring->count; ++i)\n        printf(\"%s%d\", i ? \",\" : \"\", ring->values[(ring->head + i) % CAPACITY]);\n}\n\nint main(void) {\n    int sh, sc, dh, dc, moved = -999;\n    Ring source = {0}, destination = {0};\n    if (scanf(\"%d %d %d %d\", &sh, &sc, &dh, &dc) != 4 ||\n        !read_ring(&source, sh, sc) || !read_ring(&destination, dh, dc)) return 1;\n    Ring saved_source = source, saved_destination = destination;\n    bool ok = move_front(&source, &destination, &moved);\n    bool preserved = ok || (moved == -999 && same(&source, &saved_source) &&\n                            same(&destination, &saved_destination));\n    printf(\"ok=%d moved=%d\", ok, moved);\n    print_ring(\"src\", &source);\n    print_ring(\"dst\", &destination);\n    printf(\" rejected_unchanged=%d valid=%d\\n\", preserved,\n           valid(&source) && valid(&destination));\n    return 0;\n}\n",
    "solution": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { CAPACITY = 4 };\ntypedef struct {\n    int values[CAPACITY];\n    unsigned head, count;\n} Ring;\n\nbool move_front(Ring *source, Ring *destination, int *moved) {\n    if (source->count == 0 || destination->count == CAPACITY) return false;\n    int value = source->values[source->head];\n    unsigned tail = (destination->head + destination->count) % CAPACITY;\n    destination->values[tail] = value;\n    ++destination->count;\n    source->head = (source->head + 1) % CAPACITY;\n    --source->count;\n    *moved = value;\n    return true;\n}\n\nstatic bool read_ring(Ring *ring, int head, int count) {\n    if (head < 0 || head >= CAPACITY || count < 0 || count > CAPACITY) return false;\n    ring->head = (unsigned)head;\n    ring->count = (unsigned)count;\n    for (unsigned i = 0; i < ring->count; ++i)\n        if (scanf(\"%d\", &ring->values[(ring->head + i) % CAPACITY]) != 1) return false;\n    return true;\n}\n\nstatic bool same(const Ring *a, const Ring *b) {\n    if (a->head != b->head || a->count != b->count) return false;\n    for (unsigned i = 0; i < CAPACITY; ++i)\n        if (a->values[i] != b->values[i]) return false;\n    return true;\n}\n\nstatic bool valid(const Ring *ring) {\n    return ring->head < CAPACITY && ring->count <= CAPACITY;\n}\n\nstatic void print_ring(const char *name, const Ring *ring) {\n    printf(\" %s_head=%u %s_count=%u %s=\", name, ring->head, name, ring->count, name);\n    if (!valid(ring)) { printf(\"invalid\"); return; }\n    if (!ring->count) printf(\"-\");\n    for (unsigned i = 0; i < ring->count; ++i)\n        printf(\"%s%d\", i ? \",\" : \"\", ring->values[(ring->head + i) % CAPACITY]);\n}\n\nint main(void) {\n    int sh, sc, dh, dc, moved = -999;\n    Ring source = {0}, destination = {0};\n    if (scanf(\"%d %d %d %d\", &sh, &sc, &dh, &dc) != 4 ||\n        !read_ring(&source, sh, sc) || !read_ring(&destination, dh, dc)) return 1;\n    Ring saved_source = source, saved_destination = destination;\n    bool ok = move_front(&source, &destination, &moved);\n    bool preserved = ok || (moved == -999 && same(&source, &saved_source) &&\n                            same(&destination, &saved_destination));\n    printf(\"ok=%d moved=%d\", ok, moved);\n    print_ring(\"src\", &source);\n    print_ring(\"dst\", &destination);\n    printf(\" rejected_unchanged=%d valid=%d\\n\", preserved,\n           valid(&source) && valid(&destination));\n    return 0;\n}\n",
    "input": "3 3 2 2 10 20 30 4 5",
    "tests": [
      {
        "name": "Wrapped source and destination",
        "input": "3 3 2 2 10 20 30 4 5",
        "expected": "ok=1 moved=10 src_head=0 src_count=2 src=20,30 dst_head=2 dst_count=3 dst=4,5,10 rejected_unchanged=1 valid=1"
      },
      {
        "name": "Destination full",
        "input": "1 2 3 4 -8 0 1 2 3 4",
        "expected": "ok=0 moved=-999 src_head=1 src_count=2 src=-8,0 dst_head=3 dst_count=4 dst=1,2,3,4 rejected_unchanged=1 valid=1"
      },
      {
        "name": "Source empty",
        "input": "2 0 0 2 5 6",
        "expected": "ok=0 moved=-999 src_head=2 src_count=0 src=- dst_head=0 dst_count=2 dst=5,6 rejected_unchanged=1 valid=1"
      },
      {
        "name": "Both empty",
        "input": "3 0 1 0",
        "expected": "ok=0 moved=-999 src_head=3 src_count=0 src=- dst_head=1 dst_count=0 dst=- rejected_unchanged=1 valid=1"
      },
      {
        "name": "Singleton into last free slot",
        "input": "3 1 1 3 -7 2 2 0",
        "expected": "ok=1 moved=-7 src_head=0 src_count=0 src=- dst_head=1 dst_count=4 dst=2,2,0,-7 rejected_unchanged=1 valid=1"
      },
      {
        "name": "Repeated zeros",
        "input": "0 2 3 1 0 0 -1",
        "expected": "ok=1 moved=0 src_head=1 src_count=1 src=0 dst_head=3 dst_count=2 dst=-1,0 rejected_unchanged=1 valid=1"
      }
    ]
  },
  {
    "id": "probe-lookup",
    "section": 3,
    "title": "Find a key past a tombstone",
    "time": "20 min",
    "tag": "Independent collection transfer",
    "concept": "Look up a positive integer in a fixed eight-slot open-addressed table.",
    "body": "Review <a href=\"#/chapter/hash-tables/2\">open addressing</a>, <a href=\"#/chapter/hash-tables/4\">tombstones</a> and <a href=\"#/chapter/hash-tables/5\">bounded worst-case work</a>. No new insertion, allocation or resize is needed.",
    "detail": "The input table is caller-owned and unchanged. The index and probes outputs designate separate unsigned objects, disjoint from the table and each other. Input target and slot keys fit int; the fixture does not parse arbitrary-sized numbers. The home index is key modulo eight. Inspect at most eight slots in wraparound order. EMPTY terminates a missing search; DELETED is a tombstone with possibly stale key bytes, not a live match and not a stopping condition. Set probes to the number of actual examined slots on both outcomes. Copy the matching live slot index only on success; preserve it on failure.",
    "task": "Predict the unfamiliar lookup below before checking. Fill only probe_lookup. Input is a positive target then eight state/key pairs in physical order: E empty, L live, D deleted. Run the sample and try a stale deleted key and a full-table miss. Choose Check output; the starter deliberately fails probe counts/matches. Inspect the optional reference after attempting.",
    "hint": "For step 0 through seven, derive the index from home plus step modulo capacity. Count the probe before deciding whether to stop or match; only LIVE keys match.",
    "assessment": "Probe counts are logical slot examinations, not hardware memory/cache events or measured complexity. The fixture compares literal results and unchanged table fields; a maintainer native caller audits full missing/wrapped cases on pristine/reference/sample-edit variants, not your arbitrary draft. Output checks are not proof of a specific algorithm or memory safety.",
    "example": {
      "title": "Prediction fixture",
      "note": "Unfamiliar input, different from the graded sample below. Predict before checking the answer.",
      "code": "// Find key 17; home = 17 % 8 = 1.",
      "html": "<pre>Physical slot 0  1  2  3  4  5  6  7\nState         E  D  L  E  E  E  E  E\nKey           0 17 17  0  0  0  0  0</pre>",
      "question": "What does the lookup report when slot 1 is deleted and slot 2 is live?",
      "choices": [
        "Found slot 2 after two probes",
        "Missing after one probe",
        "Found slot 1 after one probe"
      ],
      "answer": 0,
      "why": "The stale key in the tombstone is not a live entry. Continue to slot 2, count both examinations and publish only the live matching index."
    },
    "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { CAPACITY = 8 };\ntypedef enum { EMPTY, LIVE, DELETED } State;\ntypedef struct { State state; unsigned key; } Slot;\n\nbool probe_lookup(const Slot table[CAPACITY], unsigned key,\n                  unsigned *index, unsigned *probes) {\n    (void)table; (void)key; (void)index;\n    // TODO: inspect at most CAPACITY slots, wrapping after the last slot.\n    *probes = 0;\n    return false;\n}\n\nint main(void) {\n    int target;\n    Slot table[CAPACITY], saved[CAPACITY];\n    if (scanf(\"%d\", &target) != 1 || target <= 0) return 1;\n    for (unsigned i = 0; i < CAPACITY; ++i) {\n        char state;\n        int key;\n        if (scanf(\" %c %d\", &state, &key) != 2 || key < 0 ||\n            (state != 'E' && state != 'L' && state != 'D') ||\n            (state != 'E' && key == 0)) return 1;\n        table[i].state = state == 'E' ? EMPTY : state == 'L' ? LIVE : DELETED;\n        table[i].key = (unsigned)key;\n        saved[i] = table[i];\n    }\n    unsigned index = 99, probes = 99;\n    bool found = probe_lookup(table, (unsigned)target, &index, &probes);\n    bool unchanged = true;\n    for (unsigned i = 0; i < CAPACITY; ++i)\n        if (table[i].state != saved[i].state || table[i].key != saved[i].key) unchanged = false;\n    printf(\"found=%d index=%u probes=%u table_unchanged=%d\\n\",\n           found, index, probes, unchanged);\n    return 0;\n}\n",
    "solution": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { CAPACITY = 8 };\ntypedef enum { EMPTY, LIVE, DELETED } State;\ntypedef struct { State state; unsigned key; } Slot;\n\nbool probe_lookup(const Slot table[CAPACITY], unsigned key,\n                  unsigned *index, unsigned *probes) {\n    *probes = 0;\n    unsigned home = key % CAPACITY;\n    for (unsigned step = 0; step < CAPACITY; ++step) {\n        unsigned at = (home + step) % CAPACITY;\n        ++*probes;\n        if (table[at].state == EMPTY) return false;\n        if (table[at].state == LIVE && table[at].key == key) {\n            *index = at;\n            return true;\n        }\n    }\n    return false;\n}\n\nint main(void) {\n    int target;\n    Slot table[CAPACITY], saved[CAPACITY];\n    if (scanf(\"%d\", &target) != 1 || target <= 0) return 1;\n    for (unsigned i = 0; i < CAPACITY; ++i) {\n        char state;\n        int key;\n        if (scanf(\" %c %d\", &state, &key) != 2 || key < 0 ||\n            (state != 'E' && state != 'L' && state != 'D') ||\n            (state != 'E' && key == 0)) return 1;\n        table[i].state = state == 'E' ? EMPTY : state == 'L' ? LIVE : DELETED;\n        table[i].key = (unsigned)key;\n        saved[i] = table[i];\n    }\n    unsigned index = 99, probes = 99;\n    bool found = probe_lookup(table, (unsigned)target, &index, &probes);\n    bool unchanged = true;\n    for (unsigned i = 0; i < CAPACITY; ++i)\n        if (table[i].state != saved[i].state || table[i].key != saved[i].key) unchanged = false;\n    printf(\"found=%d index=%u probes=%u table_unchanged=%d\\n\",\n           found, index, probes, unchanged);\n    return 0;\n}\n",
    "input": "22 L 22 E 0 E 0 E 0 E 0 E 0 L 6 D 14",
    "tests": [
      {
        "name": "Wrapped match beyond tombstone",
        "input": "22 L 22 E 0 E 0 E 0 E 0 E 0 L 6 D 14",
        "expected": "found=1 index=0 probes=3 table_unchanged=1"
      },
      {
        "name": "Missing collision stops on empty",
        "input": "30 L 22 E 0 E 0 E 0 E 0 E 0 L 6 D 14",
        "expected": "found=0 index=99 probes=4 table_unchanged=1"
      },
      {
        "name": "Home match",
        "input": "6 L 22 E 0 E 0 E 0 E 0 E 0 L 6 D 14",
        "expected": "found=1 index=6 probes=1 table_unchanged=1"
      },
      {
        "name": "Stale deleted key not a hit",
        "input": "14 L 22 E 0 E 0 E 0 E 0 E 0 L 6 D 14",
        "expected": "found=0 index=99 probes=4 table_unchanged=1"
      },
      {
        "name": "All deleted slots",
        "input": "5 D 8 D 9 D 10 D 11 D 12 D 13 D 14 D 15",
        "expected": "found=0 index=99 probes=8 table_unchanged=1"
      },
      {
        "name": "Full occupied miss",
        "input": "24 L 8 L 9 L 10 L 11 L 12 L 13 L 14 L 15",
        "expected": "found=0 index=99 probes=8 table_unchanged=1"
      },
      {
        "name": "Wrap from last physical slot",
        "input": "23 L 23 E 0 E 0 E 0 E 0 E 0 E 0 L 15",
        "expected": "found=1 index=0 probes=2 table_unchanged=1"
      },
      {
        "name": "Empty home immediately",
        "input": "3 E 0 E 0 E 0 E 0 E 0 E 0 E 0 E 0",
        "expected": "found=0 index=99 probes=1 table_unchanged=1"
      }
    ]
  },
  {
    "id": "task-choice",
    "section": 3,
    "title": "Choose the next active task",
    "time": "20 min",
    "tag": "Independent tree/graph transfer",
    "concept": "Select one pending task with a stable priority rule from a copied bounded record set.",
    "body": "Review <a href=\"#/chapter/trees-heaps\">trees and heaps</a> and <a href=\"#/chapter/trees-heaps/5\">priority selection with admission order</a> and the <a href=\"#/chapter/trees-heaps/6\">task scheduler</a>. This independent scalar task can help check a priority queue; it does not require implementing another heap.",
    "detail": "The caller supplies zero to six immutable Task records with distinct positive IDs and unique admission sequences from 0 through 100. Input numbers fit int; active is 0 or 1. Smaller numeric priority comes first, then smaller (older) sequence, never physical array order. Output is a separate caller-owned Task disjoint from the input. Copy the entire selected active record only on success; if none are active, return false and preserve the output sentinel. Do not remove or change input records. Compare priorities relationally, not by subtraction.",
    "task": "Predict the unfamiliar fixture above before checking the answer. Complete only choose_task. Input is count, then count rows of id priority sequence active. Run the sample, try cancelling the selected task and an all-cancelled set, then choose Check output. The starter compiles but deliberately fails successful selections. Compare the optional reference after attempting the TODO.",
    "hint": "Keep the index of the best active candidate seen so far, with a separate no-candidate state. A smaller priority wins; for equal priority compare the unique sequence. Copy once, after the scan.",
    "assessment": "Literal checks compare the full copied record, unchanged input and rejected output. Maintainer separate native caller audits pristine/reference/sample-edit variants, not your arbitrary draft. This scalar selection checks the declared ordering, not use of a heap, thread synchronization, fairness or memory safety.",
    "example": {
      "title": "Prediction fixture",
      "note": "Unfamiliar input, different from the graded sample below. Predict before checking the answer.",
      "code": "// Smaller priority, then oldest sequence.\n// Choose only an active record.",
      "html": "<pre>ID  priority  sequence  active\n71      1         8       yes\n22      0         1       no\n43      1         2       yes\n94      2         0       yes</pre>",
      "question": "Which record should be copied and why?",
      "choices": [
        "ID 22, because priority 0 is smallest",
        "ID 71, because it appears before ID 43",
        "ID 43, because active priority 1 ties and sequence 2 is older"
      ],
      "answer": 2,
      "why": "Ignore cancelled ID 22. IDs 71 and 43 tie on the smallest active priority; sequence 2 precedes sequence 8 even though ID 43 appears later. Copy the entire winning record without changing the set."
    },
    "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { MAX_TASKS = 6 };\ntypedef struct {\n    int id, priority;\n    unsigned sequence;\n    bool active;\n} Task;\n\nbool choose_task(const Task tasks[], unsigned count, Task *out) {\n    (void)tasks; (void)count; (void)out;\n    // TODO: select among active tasks; copy only the winning record.\n    return false;\n}\n\nstatic bool same(Task a, Task b) {\n    return a.id == b.id && a.priority == b.priority &&\n           a.sequence == b.sequence && a.active == b.active;\n}\n\nint main(void) {\n    int n;\n    Task tasks[MAX_TASKS] = {0}, saved[MAX_TASKS] = {0};\n    if (scanf(\"%d\", &n) != 1 || n < 0 || n > MAX_TASKS) return 1;\n    for (int i = 0; i < n; ++i) {\n        int id, priority, sequence, active;\n        if (scanf(\"%d %d %d %d\", &id, &priority, &sequence, &active) != 4 ||\n            id <= 0 || sequence < 0 || sequence > 100 ||\n            (active != 0 && active != 1)) return 1;\n        for (int j = 0; j < i; ++j)\n            if (tasks[j].id == id || tasks[j].sequence == (unsigned)sequence) return 1;\n        tasks[i] = (Task){id, priority, (unsigned)sequence, active != 0};\n        saved[i] = tasks[i];\n    }\n    Task out = {-999, 999, 101, false}, sentinel = out;\n    bool found = choose_task(tasks, (unsigned)n, &out);\n    bool unchanged = true;\n    for (int i = 0; i < n; ++i)\n        if (!same(tasks[i], saved[i])) unchanged = false;\n    printf(\"found=%d id=%d priority=%d sequence=%u active=%d input_unchanged=%d rejected_unchanged=%d\\n\",\n           found, out.id, out.priority, out.sequence, out.active, unchanged,\n           found || same(out, sentinel));\n    return 0;\n}\n",
    "solution": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { MAX_TASKS = 6 };\ntypedef struct {\n    int id, priority;\n    unsigned sequence;\n    bool active;\n} Task;\n\nbool choose_task(const Task tasks[], unsigned count, Task *out) {\n    unsigned best = count;\n    for (unsigned i = 0; i < count; ++i) {\n        if (!tasks[i].active) continue;\n        if (best == count || tasks[i].priority < tasks[best].priority ||\n            (tasks[i].priority == tasks[best].priority &&\n             tasks[i].sequence < tasks[best].sequence)) best = i;\n    }\n    if (best == count) return false;\n    *out = tasks[best];\n    return true;\n}\n\nstatic bool same(Task a, Task b) {\n    return a.id == b.id && a.priority == b.priority &&\n           a.sequence == b.sequence && a.active == b.active;\n}\n\nint main(void) {\n    int n;\n    Task tasks[MAX_TASKS] = {0}, saved[MAX_TASKS] = {0};\n    if (scanf(\"%d\", &n) != 1 || n < 0 || n > MAX_TASKS) return 1;\n    for (int i = 0; i < n; ++i) {\n        int id, priority, sequence, active;\n        if (scanf(\"%d %d %d %d\", &id, &priority, &sequence, &active) != 4 ||\n            id <= 0 || sequence < 0 || sequence > 100 ||\n            (active != 0 && active != 1)) return 1;\n        for (int j = 0; j < i; ++j)\n            if (tasks[j].id == id || tasks[j].sequence == (unsigned)sequence) return 1;\n        tasks[i] = (Task){id, priority, (unsigned)sequence, active != 0};\n        saved[i] = tasks[i];\n    }\n    Task out = {-999, 999, 101, false}, sentinel = out;\n    bool found = choose_task(tasks, (unsigned)n, &out);\n    bool unchanged = true;\n    for (int i = 0; i < n; ++i)\n        if (!same(tasks[i], saved[i])) unchanged = false;\n    printf(\"found=%d id=%d priority=%d sequence=%u active=%d input_unchanged=%d rejected_unchanged=%d\\n\",\n           found, out.id, out.priority, out.sequence, out.active, unchanged,\n           found || same(out, sentinel));\n    return 0;\n}\n",
    "input": "4 10 2 0 1 20 1 1 0 30 2 2 1 40 1 3 1",
    "tests": [
      {
        "name": "Cancelled higher-priority record",
        "input": "4 10 2 0 1 20 1 1 0 30 2 2 1 40 1 3 1",
        "expected": "found=1 id=40 priority=1 sequence=3 active=1 input_unchanged=1 rejected_unchanged=1"
      },
      {
        "name": "After cancelling the selected task",
        "input": "4 10 2 0 1 20 1 1 0 30 2 2 1 40 1 3 0",
        "expected": "found=1 id=10 priority=2 sequence=0 active=1 input_unchanged=1 rejected_unchanged=1"
      },
      {
        "name": "Equal priority, reversed physical order",
        "input": "3 61 3 9 1 42 3 2 1 17 3 6 1",
        "expected": "found=1 id=42 priority=3 sequence=2 active=1 input_unchanged=1 rejected_unchanged=1"
      },
      {
        "name": "Negative and positive priorities",
        "input": "4 5 30000 2 1 6 -30000 3 1 7 -30000 1 0 8 0 0 1",
        "expected": "found=1 id=6 priority=-30000 sequence=3 active=1 input_unchanged=1 rejected_unchanged=1"
      },
      {
        "name": "Singleton active",
        "input": "1 77 -5 100 1",
        "expected": "found=1 id=77 priority=-5 sequence=100 active=1 input_unchanged=1 rejected_unchanged=1"
      },
      {
        "name": "All cancelled",
        "input": "3 11 -2 0 0 12 0 1 0 13 3 2 0",
        "expected": "found=0 id=-999 priority=999 sequence=101 active=0 input_unchanged=1 rejected_unchanged=1"
      },
      {
        "name": "Empty copied set",
        "input": "0",
        "expected": "found=0 id=-999 priority=999 sequence=101 active=0 input_unchanged=1 rejected_unchanged=1"
      },
      {
        "name": "Six rows with sequence tie-break",
        "input": "6 51 0 9 1 52 -1 8 1 53 -1 4 1 54 -2 0 0 55 -1 1 1 56 1 3 1",
        "expected": "found=1 id=55 priority=-1 sequence=1 active=1 input_unchanged=1 rejected_unchanged=1"
      }
    ]
  },
  {
    "id": "ready-order",
    "section": 3,
    "title": "Publish a canonical prerequisite order",
    "time": "25 min",
    "tag": "Independent tree/graph transfer",
    "concept": "Produce the smallest-ready-first topological order for a bounded directed graph, or reject a cycle without partial publication.",
    "body": "Review <a href=\"#/chapter/graphs/1\">graph representations</a>, <a href=\"#/chapter/graphs/4\">topological ordering</a> and the distinction between a directed cycle and a traversed component. This task checks prerequisite readiness, not another shortest-path example.",
    "detail": "The caller provides a validated adjacency matrix for zero to six vertices numbered 0 through n−1, with unique directed edges u→v (self-edges are allowed and are cycles). Input integers fit int. The output array of six unsigned slots is disjoint from the graph. Emit the smallest numbered not-yet-emitted vertex with indegree zero; removing an emitted vertex removes its outgoing edges from the remaining indegrees. If all vertices emit, copy the whole order into the first n output slots; preserve unused slots. The empty graph is valid and changes no slots. If no vertex is ready before n emissions, reject and leave every output slot unchanged. Do not alter the input graph.",
    "task": "Predict the unfamiliar ready set above. Complete only ready_order. Input is vertex count, edge count, then directed u v pairs in physical input order. Run the sample, try a reversed chain, a disconnected graph and a cycle with some initially ready vertices. Choose Check output; the compiled starter deliberately fails acyclic cases. Compare the optional reference after an attempt.",
    "hint": "Count incoming edges, keep an emitted flag and a local temporary order. At each step scan vertices from zero for the first not-yet-emitted zero indegree. If none exists, return false before publishing any output. Otherwise emit and decrement outgoing neighbors, then copy only the complete order.",
    "assessment": "The fixture compares literal canonical orders, independently verifies a permutation and every directed edge, and checks untouched output guards/input. Maintainer separate native caller audits pristine/reference/sample-edit variants, not your arbitrary draft. Finite bounded cases are not a proof of every graph algorithm or memory safety.",
    "example": {
      "title": "Prediction fixture",
      "note": "Unfamiliar input, different from the graded sample below. Predict before checking the answer.",
      "code": "// Initially ready: vertices with no incoming edges.\n// Choose the smallest ready vertex each time.",
      "html": "<pre>Vertices: 0, 1, 2, 3\nEdges: 2 → 0, 1 → 0\nVertex 3 has no edges.</pre>",
      "question": "Which complete canonical order should be published?",
      "choices": [
        "1,2,0,3",
        "1,2,3,0",
        "0,1,2,3"
      ],
      "answer": 0,
      "why": "Initially ready are 1, 2 and 3. Emit 1 then 2; both prerequisites of 0 are now emitted. Vertex 0 becomes ready and is smaller than 3, so choose 0 before 3. An isolated vertex still belongs to the order."
    },
    "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { MAX_VERTICES = 6 };\ntypedef struct {\n    bool edge[MAX_VERTICES][MAX_VERTICES];\n} Graph;\n\nbool ready_order(unsigned n, const Graph *graph, unsigned out[MAX_VERTICES]) {\n    (void)n; (void)graph; (void)out;\n    // TODO: compute indegrees, choose the smallest ready vertex, and\n    // publish the temporary complete order only when all vertices emit.\n    return false;\n}\n\n// Check the full permutation and edge order, independent of ready selection.\nstatic bool valid_order(unsigned n, const Graph *graph, const unsigned out[]) {\n    bool seen[MAX_VERTICES] = {false};\n    unsigned position[MAX_VERTICES] = {0};\n    for (unsigned i = 0; i < n; ++i) {\n        if (out[i] >= n || seen[out[i]]) return false;\n        seen[out[i]] = true;\n        position[out[i]] = i;\n    }\n    for (unsigned u = 0; u < n; ++u)\n        for (unsigned v = 0; v < n; ++v)\n            if (graph->edge[u][v] && position[u] >= position[v]) return false;\n    return true;\n}\n\nint main(void) {\n    int vertices, edges;\n    Graph graph = {.edge = {{false}}};\n    unsigned out[MAX_VERTICES] = {90,91,92,93,94,95};\n    if (scanf(\"%d %d\", &vertices, &edges) != 2 ||\n        vertices < 0 || vertices > MAX_VERTICES ||\n        edges < 0 || edges > vertices * vertices) return 1;\n    for (int i = 0; i < edges; ++i) {\n        int u, v;\n        if (scanf(\"%d %d\", &u, &v) != 2 || u < 0 || u >= vertices ||\n            v < 0 || v >= vertices || graph.edge[u][v]) return 1;\n        graph.edge[u][v] = true;\n    }\n    Graph saved = graph;\n    unsigned n = (unsigned)vertices;\n    bool ok = ready_order(n, &graph, out);\n    bool guard = true, unchanged = true;\n    // The unused output suffix on success, or every slot on failure,\n    // must retain the sentinel.\n    for (unsigned i = ok ? n : 0; i < MAX_VERTICES; ++i)\n        if (out[i] != 90 + i) guard = false;\n    for (unsigned u = 0; u < MAX_VERTICES; ++u)\n        for (unsigned v = 0; v < MAX_VERTICES; ++v)\n            if (graph.edge[u][v] != saved.edge[u][v]) unchanged = false;\n    printf(\"ok=%d order=\", ok);\n    if (!ok || n == 0) printf(\"-\");\n    else for (unsigned i = 0; i < n; ++i)\n        printf(\"%s%u\", i ? \",\" : \"\", out[i]);\n    printf(\" order_valid=%d guard_unchanged=%d graph_unchanged=%d\\n\",\n           ok && valid_order(n, &saved, out), guard, unchanged);\n    return 0;\n}\n",
    "solution": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { MAX_VERTICES = 6 };\ntypedef struct {\n    bool edge[MAX_VERTICES][MAX_VERTICES];\n} Graph;\n\nbool ready_order(unsigned n, const Graph *graph, unsigned out[MAX_VERTICES]) {\n    unsigned indegree[MAX_VERTICES] = {0}, order[MAX_VERTICES];\n    bool emitted[MAX_VERTICES] = {false};\n    for (unsigned u = 0; u < n; ++u)\n        for (unsigned v = 0; v < n; ++v)\n            if (graph->edge[u][v]) ++indegree[v];\n    for (unsigned pos = 0; pos < n; ++pos) {\n        unsigned next = n;\n        for (unsigned v = 0; v < n; ++v) {\n            if (!emitted[v] && indegree[v] == 0) { next = v; break; }\n        }\n        if (next == n) return false;\n        order[pos] = next;\n        emitted[next] = true;\n        for (unsigned v = 0; v < n; ++v)\n            if (graph->edge[next][v]) --indegree[v];\n    }\n    for (unsigned i = 0; i < n; ++i) out[i] = order[i];\n    return true;\n}\n\n// Check the full permutation and edge order, independent of ready selection.\nstatic bool valid_order(unsigned n, const Graph *graph, const unsigned out[]) {\n    bool seen[MAX_VERTICES] = {false};\n    unsigned position[MAX_VERTICES] = {0};\n    for (unsigned i = 0; i < n; ++i) {\n        if (out[i] >= n || seen[out[i]]) return false;\n        seen[out[i]] = true;\n        position[out[i]] = i;\n    }\n    for (unsigned u = 0; u < n; ++u)\n        for (unsigned v = 0; v < n; ++v)\n            if (graph->edge[u][v] && position[u] >= position[v]) return false;\n    return true;\n}\n\nint main(void) {\n    int vertices, edges;\n    Graph graph = {.edge = {{false}}};\n    unsigned out[MAX_VERTICES] = {90,91,92,93,94,95};\n    if (scanf(\"%d %d\", &vertices, &edges) != 2 ||\n        vertices < 0 || vertices > MAX_VERTICES ||\n        edges < 0 || edges > vertices * vertices) return 1;\n    for (int i = 0; i < edges; ++i) {\n        int u, v;\n        if (scanf(\"%d %d\", &u, &v) != 2 || u < 0 || u >= vertices ||\n            v < 0 || v >= vertices || graph.edge[u][v]) return 1;\n        graph.edge[u][v] = true;\n    }\n    Graph saved = graph;\n    unsigned n = (unsigned)vertices;\n    bool ok = ready_order(n, &graph, out);\n    bool guard = true, unchanged = true;\n    // The unused output suffix on success, or every slot on failure,\n    // must retain the sentinel.\n    for (unsigned i = ok ? n : 0; i < MAX_VERTICES; ++i)\n        if (out[i] != 90 + i) guard = false;\n    for (unsigned u = 0; u < MAX_VERTICES; ++u)\n        for (unsigned v = 0; v < MAX_VERTICES; ++v)\n            if (graph.edge[u][v] != saved.edge[u][v]) unchanged = false;\n    printf(\"ok=%d order=\", ok);\n    if (!ok || n == 0) printf(\"-\");\n    else for (unsigned i = 0; i < n; ++i)\n        printf(\"%s%u\", i ? \",\" : \"\", out[i]);\n    printf(\" order_valid=%d guard_unchanged=%d graph_unchanged=%d\\n\",\n           ok && valid_order(n, &saved, out), guard, unchanged);\n    return 0;\n}\n",
    "input": "5 3 0 2 1 2 1 3",
    "tests": [
      {
        "name": "Canonical ready tie and isolated vertex",
        "input": "5 3 0 2 1 2 1 3",
        "expected": "ok=1 order=0,1,2,3,4 order_valid=1 guard_unchanged=1 graph_unchanged=1"
      },
      {
        "name": "Reverse prerequisite chain",
        "input": "3 2 2 1 1 0",
        "expected": "ok=1 order=2,1,0 order_valid=1 guard_unchanged=1 graph_unchanged=1"
      },
      {
        "name": "Disconnected graph with new smaller ready vertex",
        "input": "6 3 4 1 2 3 0 5",
        "expected": "ok=1 order=0,2,3,4,1,5 order_valid=1 guard_unchanged=1 graph_unchanged=1"
      },
      {
        "name": "All vertices initially ready",
        "input": "4 0",
        "expected": "ok=1 order=0,1,2,3 order_valid=1 guard_unchanged=1 graph_unchanged=1"
      },
      {
        "name": "Empty DAG",
        "input": "0 0",
        "expected": "ok=1 order=- order_valid=1 guard_unchanged=1 graph_unchanged=1"
      },
      {
        "name": "Self-cycle",
        "input": "1 1 0 0",
        "expected": "ok=0 order=- order_valid=0 guard_unchanged=1 graph_unchanged=1"
      },
      {
        "name": "Cycle after partial ready prefix",
        "input": "4 3 0 1 1 2 2 1",
        "expected": "ok=0 order=- order_valid=0 guard_unchanged=1 graph_unchanged=1"
      },
      {
        "name": "Six vertices, multiple incoming edges",
        "input": "6 5 5 0 4 0 2 3 0 3 1 3",
        "expected": "ok=1 order=1,2,4,5,0,3 order_valid=1 guard_unchanged=1 graph_unchanged=1"
      }
    ]
  }
];

window.SECTIONS = [
  {
    "title": "The language",
    "subtitle": "Think in C",
    "icon": "01",
    "description": "From your first printf to pointers and memory ownership.",
    "topics": "Types · operators · control flow · functions · arrays · strings · pointers · allocation"
  },
  {
    "title": "The algorithms",
    "subtitle": "Make it efficient",
    "icon": "02",
    "description": "Learn to reason about correctness, complexity, and data.",
    "topics": "Big O · time & space · searching · sorting · recursion · lists · stacks · queues · hashes · trees · graphs"
  },
  {
    "title": "The database",
    "subtitle": "Build something real",
    "icon": "03",
    "description": "Bring it all together, one database feature at a time.",
    "topics": "Structs · parsing · tables · binary files · pages · indexes · query execution · transactions"
  }
];
