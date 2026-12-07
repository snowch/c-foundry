window.COURSE = {
  "parts": [
    "Learn the language",
    "Understand memory and practical C",
    "Learn to reason about algorithms",
    "Build data structures in C",
    "Build TinyDB",
    "Make the database faster and more reliable",
    "Writing portable C",
    "Concurrency in C",
    "SIMD programming in C",
    "Performance engineering",
    "Advanced TinyDB"
  ],
  "chapters": [
    {
      "id": "first-program",
      "title": "Your first C program",
      "part": 0,
      "number": 1,
      "topics": [
        {
          "id": "1",
          "title": "Run your first C program",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "main, statements, comments, and return values",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Printing with printf",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Reading compiler errors",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "How the browser runs C",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Finding and reading C documentation",
          "status": "ready"
        }
      ],
      "project": "Print a greeting and explain how it reaches Console.",
      "labs": [
        "hello"
      ],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/first-program",
      "command": "make chapter CHAPTER=first-program",
      "status": "ready"
    },
    {
      "id": "values",
      "title": "Values, types, and expressions",
      "part": 0,
      "number": 2,
      "topics": [
        {
          "id": "1",
          "title": "Integers, floating-point numbers, characters, and Boolean values",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Variables, initialization, and constants",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Operators and precedence",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Conversions and casts",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Integer ranges, signed overflow, and unsigned arithmetic",
          "status": "ready"
        }
      ],
      "project": "Inspect numeric expressions and handle values at the limits of their types.",
      "labs": [
        "numbers"
      ],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/values",
      "command": "make chapter CHAPTER=values",
      "status": "ready"
    },
    {
      "id": "control-flow",
      "title": "Decisions and repetition",
      "part": 0,
      "number": 3,
      "topics": [
        {
          "id": "1",
          "title": "if, else, and switch",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Logical expressions and short-circuit evaluation",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "for and while loops",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "break and continue",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Number guessing and input validation",
          "status": "ready"
        }
      ],
      "project": "Build a number-guessing program with validated input.",
      "labs": [
        "guess"
      ],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/control-flow",
      "command": "make chapter CHAPTER=control-flow",
      "status": "ready"
    },
    {
      "id": "functions",
      "title": "Functions and program structure",
      "part": 0,
      "number": 4,
      "topics": [
        {
          "id": "1",
          "title": "Parameters, return values, and prototypes",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Passing arguments by value",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Scope, lifetime, and storage duration",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Decomposing a problem into functions",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Testing functions independently",
          "status": "ready"
        }
      ],
      "project": "Split a small program into functions with clear inputs and outputs.",
      "labs": [
        "functions",
        "loops"
      ],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/functions",
      "command": "make chapter CHAPTER=functions",
      "status": "ready"
    },
    {
      "id": "arrays-strings",
      "title": "Arrays and strings",
      "part": 0,
      "number": 5,
      "topics": [
        {
          "id": "1",
          "title": "Array indexing and bounds",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Character arrays and zero termination",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Reading lines with fgets",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "String comparison, copying, and parsing",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Text statistics and word counting",
          "status": "ready"
        }
      ],
      "project": "Count words and characters without reading past array boundaries.",
      "labs": [
        "textstats"
      ],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/arrays-strings",
      "command": "make chapter CHAPTER=arrays-strings",
      "status": "ready"
    },
    {
      "id": "pointers",
      "title": "Pointers",
      "part": 1,
      "number": 6,
      "topics": [
        {
          "id": "1",
          "title": "Addresses, dereferencing, and null pointers",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Pointers as function arguments",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Arrays, pointers, and pointer arithmetic",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "const and pointer declarations",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Swapping values through pointers",
          "status": "ready"
        }
      ],
      "project": "Exchange two caller-owned values through pointers.",
      "labs": [
        "pointers"
      ],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/pointers",
      "command": "make chapter CHAPTER=pointers",
      "status": "ready"
    },
    {
      "id": "allocation",
      "title": "Dynamic memory and ownership",
      "part": 1,
      "number": 7,
      "topics": [
        {
          "id": "1",
          "title": "Stack storage and heap allocation",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "malloc, calloc, realloc, and free",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Allocation failure and size calculations",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Leaks, dangling pointers, and double frees",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "A growing array and string builder",
          "status": "ready"
        }
      ],
      "project": "Build a growable collection with an explicit owner for each allocation.",
      "labs": [
        "heap",
        "grow"
      ],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/allocation",
      "command": "make chapter CHAPTER=allocation",
      "status": "ready"
    },
    {
      "id": "structured-data",
      "title": "Structured data",
      "part": 1,
      "number": 8,
      "topics": [
        {
          "id": "1",
          "title": "Structs, initialization, and member access",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "typedef, enums, and tagged unions",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Padding, alignment, and sizeof",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Pointers to structs and linked objects",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "An in-memory record collection",
          "status": "ready"
        }
      ],
      "project": "Represent and inspect a collection of records.",
      "labs": [
        "rows",
        "records"
      ],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/structured-data",
      "command": "make chapter CHAPTER=structured-data",
      "status": "ready"
    },
    {
      "id": "larger-programs",
      "title": "Building larger programs",
      "part": 1,
      "number": 9,
      "topics": [
        {
          "id": "1",
          "title": "Header files and separate compilation",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Declarations, definitions, linkage, and static",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Include guards and the preprocessor",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Function pointers and callbacks",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Interfaces, ownership contracts, and error reporting",
          "status": "ready"
        }
      ],
      "project": "Divide a collection library into a public interface and an implementation.",
      "labs": [],
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/larger-programs",
      "command": "make chapter CHAPTER=larger-programs",
      "nativeDemo": "hello",
      "status": "ready",
      "nativeProject": "record-store"
    },
    {
      "id": "files-bytes",
      "title": "Files, bytes, and reliable C",
      "part": 1,
      "number": 10,
      "topics": [
        {
          "id": "1",
          "title": "Text and binary file I/O",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Fixed-width integers, bitwise operations, and masks",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Endianness and explicit serialization",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Undefined behavior, assertions, and debugging",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Testing, sanitizers, portability, and browser runtime limits",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "A portable binary record format",
          "status": "ready"
        },
        {
          "id": "7",
          "title": "Optional lab: Debugging C with GDB",
          "status": "ready",
          "optional": true
        }
      ],
      "project": "Write and read a documented binary format without dumping raw structs.",
      "labs": [],
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/files-bytes",
      "command": "make chapter CHAPTER=files-bytes",
      "nativeDemo": "standards",
      "status": "ready",
      "nativeProject": "binary-record"
    },
    {
      "id": "big-o",
      "title": "Correctness and Big O",
      "part": 2,
      "number": 11,
      "topics": [
        {
          "id": "1",
          "title": "Input size and counting work",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "O, Θ, and Ω notation",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Constant, logarithmic, linear, linearithmic, and quadratic growth",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Best, average, and worst cases",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Time, auxiliary space, and amortized analysis",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Loop invariants and correctness arguments",
          "status": "ready"
        },
        {
          "id": "7",
          "title": "Predict growth before measuring it",
          "status": "ready"
        }
      ],
      "project": "Compare counted search operations, then explain how doubling the input changes the work.",
      "labs": [],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/big-o",
      "command": "make chapter CHAPTER=big-o",
      "status": "ready"
    },
    {
      "id": "searching",
      "title": "Searching",
      "part": 2,
      "number": 12,
      "topics": [
        {
          "id": "1",
          "title": "Linear search",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Binary search and its sorted-input requirement",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Inclusive versus half-open search intervals",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Lower bounds, upper bounds, and duplicate values",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Searching a sorted record collection",
          "status": "ready"
        }
      ],
      "project": "Find records while maintaining a shrinking search interval.",
      "labs": [
        "search"
      ],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/searching",
      "command": "make chapter CHAPTER=searching",
      "status": "ready"
    },
    {
      "id": "sorting",
      "title": "Sorting",
      "part": 2,
      "number": 13,
      "topics": [
        {
          "id": "1",
          "title": "Selection sort and insertion sort",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Merge sort",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Quicksort and pivot selection",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Stability, in-place algorithms, and memory costs",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Using qsort safely",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Comparisons, moves, and input order",
          "status": "ready"
        }
      ],
      "project": "Implement and compare sorting algorithms on different input orders.",
      "labs": [
        "sort",
        "merge-runs",
        "partition-values"
      ],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/sorting",
      "command": "make chapter CHAPTER=sorting",
      "status": "ready"
    },
    {
      "id": "recursion",
      "title": "Recursion and divide and conquer",
      "part": 2,
      "number": 14,
      "topics": [
        {
          "id": "1",
          "title": "Base cases and recursive progress",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Drawing the call stack",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Recursive versus iterative implementations",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Recursion trees and simple recurrences",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Recursive directory-like tree traversal",
          "status": "ready"
        }
      ],
      "project": "Traverse a tree and account for the recursive call stack.",
      "labs": [],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/recursion",
      "command": "make chapter CHAPTER=recursion",
      "status": "ready"
    },
    {
      "id": "strategies",
      "title": "Problem-solving strategies",
      "part": 2,
      "number": 15,
      "topics": [
        {
          "id": "1",
          "title": "Brute force and backtracking",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Greedy choices and counterexamples",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Bottom-up dynamic programming",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "One-dimensional and two-dimensional state",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "0/1 knapsack and update order",
          "status": "ready"
        }
      ],
      "project": "Choose and justify a strategy for a small optimization problem.",
      "labs": [],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/strategies",
      "command": "make chapter CHAPTER=strategies",
      "status": "ready"
    },
    {
      "id": "lists",
      "title": "Dynamic arrays and linked lists",
      "part": 3,
      "number": 16,
      "topics": [
        {
          "id": "1",
          "title": "Capacity growth and amortized append",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Singly and doubly linked lists",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Insertion, removal, and traversal",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Ownership and iterator invalidation",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Locality, memory overhead, and operation costs",
          "status": "ready"
        }
      ],
      "project": "Implement list operations and compare them with a dynamic array.",
      "labs": [],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/lists",
      "command": "make chapter CHAPTER=lists",
      "status": "ready"
    },
    {
      "id": "queues",
      "title": "Stacks and queues",
      "part": 3,
      "number": 17,
      "topics": [
        {
          "id": "1",
          "title": "Array-backed stack operations",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Circular buffers",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Bounded queue rejection",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Bracket matching",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Expression evaluation",
          "status": "ready"
        }
      ],
      "project": "Build a circular queue and use a stack to evaluate expressions.",
      "labs": [],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/queues",
      "command": "make chapter CHAPTER=queues",
      "status": "ready"
    },
    {
      "id": "hash-tables",
      "title": "Hash tables",
      "part": 3,
      "number": 18,
      "topics": [
        {
          "id": "1",
          "title": "Hash functions for integers and strings",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Separate chaining and open addressing",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Collisions, load factor, and resizing",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Deletion and tombstones",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Average versus worst-case complexity",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "A word-frequency index",
          "status": "ready"
        }
      ],
      "project": "Build a hash table that remains correct through collisions and resizing.",
      "labs": [],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/hash-tables",
      "command": "make chapter CHAPTER=hash-tables",
      "status": "ready"
    },
    {
      "id": "trees-heaps",
      "title": "Trees, heaps, and ordered data",
      "part": 3,
      "number": 19,
      "topics": [
        {
          "id": "1",
          "title": "Binary trees and traversals",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Binary search trees",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Why balancing matters",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Rotations and a balanced-tree implementation",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Binary heaps and priority queues",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "A task scheduler",
          "status": "ready"
        }
      ],
      "project": "Schedule tasks with a priority queue and investigate tree balance.",
      "labs": [],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/trees-heaps",
      "command": "make chapter CHAPTER=trees-heaps",
      "status": "ready"
    },
    {
      "id": "graphs",
      "title": "Graphs",
      "part": 3,
      "number": 20,
      "topics": [
        {
          "id": "1",
          "title": "Adjacency matrices and adjacency lists",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Breadth-first and depth-first search",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Connected components and cycle detection",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Topological sorting",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Dijkstra’s shortest-path algorithm",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Route finding with a priority queue",
          "status": "ready"
        }
      ],
      "project": "Find routes in a graph and explain the cost of its representation.",
      "labs": [],
      "execution": {
        "mode": "browser",
        "reason": "Edit, compile, and run the worked examples directly in this browser."
      },
      "workspace": "native/chapters/graphs",
      "command": "make chapter CHAPTER=graphs",
      "status": "ready"
    },
    {
      "id": "database-foundations",
      "title": "A database from first principles",
      "part": 4,
      "number": 21,
      "topics": [
        {
          "id": "1",
          "title": "Records, tables, schemas, and keys",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Storage, indexes, and query execution",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Designing a deliberately small database",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Building a command loop",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Defining behavior and writing acceptance tests",
          "status": "ready"
        }
      ],
      "project": "Define TinyDB’s first commands and test their observable behavior.",
      "labs": [],
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/database-foundations",
      "command": "make chapter CHAPTER=database-foundations",
      "nativeDemo": "tinydb",
      "status": "ready"
    },
    {
      "id": "tables",
      "title": "Rows and in-memory tables",
      "part": 4,
      "number": 22,
      "topics": [
        {
          "id": "1",
          "title": "Representing rows with structs",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Inserting and selecting records",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Duplicate IDs and capacity limits",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Updating and deleting rows",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "A working in-memory database",
          "status": "ready"
        }
      ],
      "project": "Insert records, reject duplicates, and find rows by ID.",
      "labs": [
        "query"
      ],
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/tables",
      "command": "make chapter CHAPTER=tables",
      "nativeDemo": "tinydb",
      "status": "ready"
    },
    {
      "id": "parsing",
      "title": "Tokenizing and parsing commands",
      "part": 4,
      "number": 23,
      "topics": [
        {
          "id": "1",
          "title": "Tokens, keywords, identifiers, and literals",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Whitespace, quoted strings, and malformed input",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "A small SQL grammar",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Building a statement representation",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Clear syntax and validation errors",
          "status": "ready"
        }
      ],
      "project": "Parse a small SQL subset and explain malformed statements.",
      "labs": [],
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/parsing",
      "command": "make chapter CHAPTER=parsing",
      "nativeDemo": "tinydb",
      "status": "ready"
    },
    {
      "id": "execution",
      "title": "Query execution",
      "part": 4,
      "number": 24,
      "topics": [
        {
          "id": "1",
          "title": "Table scans",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Filtering with WHERE",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Selecting columns",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Ordering and limiting results",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Simple aggregation",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Separating parsing, validation, and execution",
          "status": "ready"
        }
      ],
      "project": "Execute validated statements over an in-memory table.",
      "labs": [],
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/execution",
      "command": "make chapter CHAPTER=execution",
      "nativeDemo": "tinydb",
      "status": "ready"
    },
    {
      "id": "persistence",
      "title": "Persistent storage",
      "part": 4,
      "number": 25,
      "topics": [
        {
          "id": "1",
          "title": "Encoding a file header and schema",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Serializing rows without dumping raw structs",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Reading and writing fixed-size pages",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Building a pager abstraction",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Browser-backed files, import, and export",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Testing truncated and corrupt input",
          "status": "ready"
        }
      ],
      "project": "Persist rows through a pager and reject corrupt database input.",
      "labs": [],
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/persistence",
      "command": "make chapter CHAPTER=persistence",
      "nativeDemo": "tinydb",
      "status": "ready"
    },
    {
      "id": "pages",
      "title": "Organizing pages",
      "part": 5,
      "number": 26,
      "topics": [
        {
          "id": "1",
          "title": "Page IDs, headers, and record offsets",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Fixed-length and variable-length records",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Slotted pages",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Free space and deleted records",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "A bounded page cache",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Inspecting a validated in-memory page",
          "status": "ready"
        }
      ],
      "project": "Locate and manage records inside slotted storage pages.",
      "labs": [],
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/pages",
      "command": "make chapter CHAPTER=pages",
      "nativeDemo": "tinydb",
      "status": "ready"
    },
    {
      "id": "bplus-trees",
      "title": "B+ tree indexes",
      "part": 5,
      "number": 27,
      "topics": [
        {
          "id": "1",
          "title": "Why databases use page-oriented trees",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Leaf pages and internal pages",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Searching and ordered traversal",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Inserting keys and splitting pages",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Range queries and linked leaves",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Deletion, redistribution, and merging",
          "status": "ready"
        }
      ],
      "project": "Implement an ordered index that remains valid when pages split.",
      "labs": [],
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/bplus-trees",
      "command": "make chapter CHAPTER=bplus-trees",
      "nativeDemo": "tinydb",
      "status": "ready"
    },
    {
      "id": "planning",
      "title": "Choosing an execution plan",
      "part": 5,
      "number": 28,
      "topics": [
        {
          "id": "1",
          "title": "Table scans versus index lookups",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Simple cost estimates and selectivity",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Index-assisted filtering and ordering",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Implementing EXPLAIN",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Measuring page reads and comparisons",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Optional: nested-loop joins",
          "status": "ready"
        }
      ],
      "project": "Compare query plans using page reads and a simple cost model.",
      "labs": [],
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/planning",
      "command": "make chapter CHAPTER=planning",
      "nativeDemo": "tinydb",
      "status": "ready"
    },
    {
      "id": "recovery",
      "title": "Transactions and recovery",
      "part": 5,
      "number": 29,
      "topics": [
        {
          "id": "1",
          "title": "Atomicity, consistency, isolation, and durability",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "A single-writer transaction model",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "BEGIN, COMMIT, and ROLLBACK",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Write-ahead logging",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Recovery after an interrupted write",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Browser storage guarantees and their limits",
          "status": "ready"
        }
      ],
      "project": "Recover committed changes after simulated interruptions.",
      "labs": [],
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/recovery",
      "command": "make chapter CHAPTER=recovery",
      "nativeDemo": "tinydb",
      "status": "ready"
    },
    {
      "id": "ship",
      "title": "Final project: ship your database",
      "part": 5,
      "number": 30,
      "topics": [
        {
          "id": "1",
          "title": "End-to-end SQL tests",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Property tests and fuzzing the parser",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Fault injection and recovery tests",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Counting scan work before benchmarking",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Memory and resource audits",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "File-format documentation and compatibility",
          "status": "ready"
        },
        {
          "id": "7",
          "title": "Exportable database files and a browser demonstration",
          "status": "ready"
        },
        {
          "id": "8",
          "title": "Optional workshop: Repair a broken TinyDB with GDB",
          "status": "ready",
          "optional": true
        }
      ],
      "project": "Package and verify the bounded flat-file release checkpoint; list unsupported integration features.",
      "labs": [],
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/ship",
      "command": "make chapter CHAPTER=ship",
      "nativeDemo": "tinydb",
      "status": "ready"
    },
    {
      "id": "standards-evolution",
      "title": "How C has evolved",
      "part": 6,
      "number": 31,
      "topics": [
        {
          "id": "1",
          "title": "C89/C90, C99, C11, C17, and C23",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Language standards versus compiler extensions",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Choosing a baseline and checking feature support",
          "status": "ready"
        }
      ],
      "project": "Compile a feature probe under different language standards.",
      "labs": [],
      "nativeDemo": "standards",
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/standards-evolution",
      "command": "make chapter CHAPTER=standards-evolution",
      "status": "ready"
    },
    {
      "id": "c-guarantees",
      "title": "What C guarantees",
      "part": 6,
      "number": 32,
      "topics": [
        {
          "id": "1",
          "title": "Defined, implementation-defined, unspecified, and undefined behavior",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Integer representation, alignment, object lifetime, and aliasing",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Why code can behave differently under optimization",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Signed/unsigned comparisons and integer promotions",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Narrowing conversions and range-checked casts",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Checked addition, subtraction, and multiplication",
          "status": "ready"
        },
        {
          "id": "7",
          "title": "Division, remainder, and negating INT_MIN",
          "status": "ready"
        },
        {
          "id": "8",
          "title": "Floating-point rounding, cancellation, and tolerances",
          "status": "ready"
        },
        {
          "id": "9",
          "title": "NaN, infinity, and finite numeric input",
          "status": "ready"
        },
        {
          "id": "10",
          "title": "Floating-point underflow, subnormals, and range errors",
          "status": "ready"
        }
      ],
      "project": "Audit numeric assumptions and implement a checked arithmetic interface with boundary and rejection tests.",
      "labs": [
        "arithmetic"
      ],
      "nativeDemo": "standards",
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/c-guarantees",
      "command": "make chapter CHAPTER=c-guarantees",
      "status": "ready"
    },
    {
      "id": "portable-c",
      "title": "Portable files, text, and platform interfaces",
      "part": 6,
      "number": 33,
      "topics": [
        {
          "id": "1",
          "title": "Standard library versus operating-system APIs",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Fixed-width types, endianness, and binary compatibility",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Feature detection and conditional compilation",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "A portable core and explicit host adapters",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Text and binary streams, LF and CRLF",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Paths, filenames, case, and bounded construction",
          "status": "ready"
        },
        {
          "id": "7",
          "title": "Encodings, locale, and safe byte classification",
          "status": "ready"
        },
        {
          "id": "8",
          "title": "Bounded records and reliable numeric parsing",
          "status": "ready"
        },
        {
          "id": "9",
          "title": "Stream errors, EOF, and saved positions",
          "status": "ready"
        }
      ],
      "project": "Build portable file and text interfaces in Browser Linux and interpret cross-platform test evidence.",
      "labs": [],
      "nativeDemo": "standards",
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/portable-c",
      "command": "make chapter CHAPTER=portable-c",
      "status": "ready"
    },
    {
      "id": "hardening-tinydb",
      "title": "TinyDB portability audit",
      "part": 6,
      "number": 34,
      "topics": [
        {
          "id": "1",
          "title": "Auditing assumptions about types and memory",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Versioning the database format",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Multiple compilers and warning settings",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Sanitizers and portability checks",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Audit and exchange TinyDB files across platforms",
          "status": "ready"
        }
      ],
      "project": "Audit TinyDB assumptions, separate its codec from file access, and compare browser-lab results with automated cross-platform file checks.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/hardening-tinydb",
      "command": "make chapter CHAPTER=hardening-tinydb",
      "status": "ready"
    },
    {
      "id": "advanced-declarations",
      "title": "Advanced declarations and qualifiers",
      "part": 6,
      "number": 35,
      "topics": [
        {
          "id": "1",
          "title": "Pointers to rows and arrays of pointers",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Read-only access and pointer qualifiers",
          "status": "ready"
        }
      ],
      "project": "Trace array shape and qualifiers.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run defined C17 examples inline; use Browser Linux or a native compiler for separate translation units and diagnostic probes."
      },
      "workspace": "native/chapters/advanced-declarations",
      "command": "make chapter CHAPTER=advanced-declarations",
      "status": "ready"
    },
    {
      "id": "advanced-objects",
      "title": "Owned flexible objects and explicit representations",
      "part": 6,
      "number": 36,
      "topics": [
        {
          "id": "1",
          "title": "Flexible array ownership and overlap",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Bit-fields, initialization and byte encoding",
          "status": "ready"
        }
      ],
      "project": "Preserve ownership and encode fields.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run defined C17 examples inline; use Browser Linux or a native compiler for separate translation units and diagnostic probes."
      },
      "workspace": "native/chapters/advanced-objects",
      "command": "make chapter CHAPTER=advanced-objects",
      "status": "ready"
    },
    {
      "id": "advanced-interfaces",
      "title": "Typed interfaces and composition",
      "part": 6,
      "number": 37,
      "topics": [
        {
          "id": "1",
          "title": "Generic selection and macro tokens",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Variadic promotions and typed contracts",
          "status": "ready"
        }
      ],
      "project": "Compose a checked interface.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run defined C17 examples inline; use Browser Linux or a native compiler for separate translation units and diagnostic probes."
      },
      "workspace": "native/chapters/advanced-interfaces",
      "command": "make chapter CHAPTER=advanced-interfaces",
      "status": "ready"
    },
    {
      "id": "building-libraries",
      "title": "Building and distributing C libraries",
      "part": 6,
      "number": 38,
      "topics": [
        {
          "id": "1",
          "title": "Public headers, private objects, and separate compilation",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Static archives, symbols, and link order",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Shared objects, position-independent code, and exports",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "API, ABI, and compatible private changes",
          "status": "ready"
        },
        {
          "id": "5",
          "title": "Loading a known local library and refusing errors",
          "status": "ready"
        },
        {
          "id": "6",
          "title": "Incremental Make builds and staged pkg-config consumption",
          "status": "ready"
        },
        {
          "id": "7",
          "title": "Versioned distribution and installed consumers",
          "status": "ready"
        },
        {
          "id": "8",
          "title": "Package your TinyDB table and query modules",
          "status": "ready"
        }
      ],
      "project": "Build and distribute a reusable TinyDB table/query library with an independent caller.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "linux",
        "reason": "Use the actual Linux ELF/POSIX compiler, linker, archiver, dynamic loader and package tools in Browser Linux or a supported native Linux host. These examples do not run in the inline ISO C runner."
      },
      "workspace": "native/chapters/building-libraries",
      "command": "make chapter CHAPTER=building-libraries",
      "status": "ready"
    },
    {
      "id": "os-processes",
      "title": "Processes, pipes, and child status",
      "part": 7,
      "number": 39,
      "topics": [
        {
          "id": "1",
          "title": "Separate process state and pipe bytes",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Replacing a child program and collecting status",
          "status": "ready"
        }
      ],
      "project": "Observe bytes and child status separately in a bounded POSIX program.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "linux",
        "reason": "These examples use actual POSIX process APIs in Browser Linux or a supported native POSIX host. The inline ISO C runner does not provide fork, exec or wait."
      },
      "workspace": "native/chapters/os-processes",
      "command": "make chapter CHAPTER=os-processes",
      "status": "ready"
    },
    {
      "id": "os-fd-io",
      "title": "File descriptors and partial I/O",
      "part": 7,
      "number": 40,
      "topics": [
        {
          "id": "1",
          "title": "Descriptor ownership, short reads and EOF",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Recoverable interruption and partial writes",
          "status": "ready"
        }
      ],
      "project": "Transfer bounded bytes and preserve exact progress when I/O cannot finish.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "linux",
        "reason": "Run actual POSIX descriptor operations and a controlled write adapter in Browser Linux or a supported native POSIX host. The inline ISO C runner is not a POSIX descriptor environment."
      },
      "workspace": "native/chapters/os-fd-io",
      "command": "make chapter CHAPTER=os-fd-io",
      "status": "ready"
    },
    {
      "id": "os-mapping",
      "title": "Mapped files, visibility and synchronization",
      "part": 7,
      "number": 41,
      "topics": [
        {
          "id": "1",
          "title": "Mapping bounded file bytes",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Private mappings and the durability boundary",
          "status": "ready"
        }
      ],
      "project": "Compare shared and private file mappings with independently read bytes and explicit bounds.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "linux",
        "reason": "These examples use POSIX mmap, munmap and file operations in Browser Linux or a supported native POSIX host. The inline ISO C runner does not provide file-backed mappings."
      },
      "workspace": "native/chapters/os-mapping",
      "command": "make chapter CHAPTER=os-mapping",
      "status": "ready"
    },
    {
      "id": "os-readiness",
      "title": "Readiness, nonblocking I/O and signals",
      "part": 7,
      "number": 42,
      "topics": [
        {
          "id": "1",
          "title": "Poll and buffered EOF",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Nonblocking flags and bounded retries",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Signal dispositions and interruption policy",
          "status": "ready"
        }
      ],
      "project": "Verify readiness, nonblocking progress and signal notification independently.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "linux",
        "reason": "Run actual POSIX local operations in Browser Linux or on a supported native POSIX host. The inline ISO C runner is not a POSIX readiness or signal environment."
      },
      "workspace": "native/chapters/os-readiness",
      "command": "make chapter CHAPTER=os-readiness",
      "status": "ready"
    },
    {
      "id": "os-ipc",
      "title": "Local streams, framing and bounded exchanges",
      "part": 7,
      "number": 43,
      "topics": [
        {
          "id": "1",
          "title": "Bounded byte frame decoding",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Local socketpair and directional shutdown",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "A bounded exchange and cleanup",
          "status": "ready"
        }
      ],
      "project": "Carry framed bytes from ISO C state to a local socketpair and a bounded exchange.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run actual POSIX local operations in Browser Linux or on a supported native POSIX host. The ISO C decoder can also run inline; the local socketpair examples cannot."
      },
      "workspace": "native/chapters/os-ipc",
      "command": "make chapter CHAPTER=os-ipc",
      "status": "ready"
    },
    {
      "id": "os-loopback",
      "title": "IPv4 loopback TCP connections and framing",
      "part": 7,
      "number": 44,
      "topics": [
        {
          "id": "1",
          "title": "A loopback listener and connected sockets",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Framed bytes over loopback TCP",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Incomplete EOF and bounded connection teardown",
          "status": "ready"
        }
      ],
      "project": "Carry the same bounded frame contract over an actual local loopback TCP connection.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "linux",
        "reason": "These fixed IPv4 loopback-only POSIX examples use actual socket, bind, listen, connect and accept operations. Browser Linux or a supported native POSIX host with loopback permitted is required; the inline ISO C runner cannot open TCP sockets."
      },
      "workspace": "native/chapters/os-loopback",
      "command": "make chapter CHAPTER=os-loopback",
      "status": "ready"
    },
    {
      "id": "threads",
      "title": "Threads, lifetimes, and shared state",
      "part": 7,
      "number": 45,
      "topics": [
        {
          "id": "1",
          "title": "Concurrency versus parallelism",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Thread lifetimes and shared memory",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Data races and reproducible interleavings",
          "status": "ready"
        }
      ],
      "project": "Run joined threads and distinguish safe shared state from a data race.",
      "labs": [],
      "nativeDemo": "counter",
      "execution": {
        "mode": "linux",
        "reason": "Run this chapter in the on-demand Browser Linux terminal with GCC, GDB, and Linux threads. No local installation or account is required."
      },
      "workspace": "native/chapters/threads",
      "command": "make chapter CHAPTER=threads",
      "status": "ready"
    },
    {
      "id": "coordination",
      "title": "Locks and coordination",
      "part": 7,
      "number": 46,
      "topics": [
        {
          "id": "1",
          "title": "Mutexes and condition variables",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Producer–consumer queues",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Lock ordering, deadlocks, and starvation",
          "status": "ready"
        }
      ],
      "project": "Check the lock order used by a bounded work queue and its callers.",
      "labs": [],
      "nativeDemo": "queue",
      "execution": {
        "mode": "linux",
        "reason": "Run this chapter in the on-demand Browser Linux terminal with GCC, GDB, and Linux threads. No local installation or account is required."
      },
      "workspace": "native/chapters/coordination",
      "command": "make chapter CHAPTER=coordination",
      "status": "ready"
    },
    {
      "id": "atomics",
      "title": "Atomics and the C memory model",
      "part": 7,
      "number": 47,
      "topics": [
        {
          "id": "1",
          "title": "Atomic operations and happens-before relationships",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Sequential consistency first",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Acquire/release through concrete examples",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Why volatile does not provide thread synchronization",
          "status": "ready"
        }
      ],
      "project": "Explain atomic counter updates and one-shot payload publication.",
      "labs": [],
      "nativeDemo": "counter",
      "execution": {
        "mode": "linux",
        "reason": "Run this chapter in the on-demand Browser Linux terminal with GCC, GDB, and Linux threads. No local installation or account is required."
      },
      "workspace": "native/chapters/atomics",
      "command": "make chapter CHAPTER=atomics",
      "status": "ready"
    },
    {
      "id": "concurrent-storage",
      "title": "Build a concurrent storage service",
      "part": 7,
      "number": 48,
      "topics": [
        {
          "id": "1",
          "title": "C11 threading facilities versus POSIX threads",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "A bounded work queue",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "A single writer processing requests",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Shutdown, cancellation, and concurrency testing",
          "status": "ready"
        }
      ],
      "project": "Use the queue as a foundation for a single-writer storage service.",
      "labs": [],
      "nativeDemo": "queue",
      "execution": {
        "mode": "linux",
        "reason": "Run this chapter in the on-demand Browser Linux terminal with GCC, GDB, and Linux threads. No local installation or account is required."
      },
      "workspace": "native/chapters/concurrent-storage",
      "command": "make chapter CHAPTER=concurrent-storage",
      "status": "ready"
    },
    {
      "id": "simd-lanes",
      "title": "SIMD lanes and arithmetic",
      "part": 8,
      "number": 49,
      "topics": [
        {
          "id": "1",
          "title": "Independent lanes and unsigned wrap",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Batch widths and leftover elements",
          "status": "ready"
        }
      ],
      "project": "Implement a portable lane-width experiment.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable examples inline; use Browser Linux for actual compiler reports and native target observations."
      },
      "workspace": "native/chapters/simd-lanes",
      "command": "make chapter CHAPTER=simd-lanes",
      "status": "ready"
    },
    {
      "id": "simd-compiler",
      "title": "Compiler vectorization evidence",
      "part": 8,
      "number": 50,
      "topics": [
        {
          "id": "1",
          "title": "From a scalar loop to target code",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Restricted pointers and valid overlap",
          "status": "ready"
        }
      ],
      "project": "Compare compiler decisions for two valid array loops.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable examples inline; use Browser Linux for actual compiler reports and native target observations."
      },
      "workspace": "native/chapters/simd-compiler",
      "command": "make chapter CHAPTER=simd-compiler",
      "status": "ready"
    },
    {
      "id": "simd-memory",
      "title": "Memory bounds, alignment and masks",
      "part": 8,
      "number": 51,
      "topics": [
        {
          "id": "1",
          "title": "Contiguous elements and safe bounds",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Predicate masks and stable selection",
          "status": "ready"
        }
      ],
      "project": "Implement a stable bounded selection oracle.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable examples inline; use Browser Linux for actual compiler reports and native target observations."
      },
      "workspace": "native/chapters/simd-memory",
      "command": "make chapter CHAPTER=simd-memory",
      "status": "ready"
    },
    {
      "id": "simd-reductions",
      "title": "Reductions and numeric order",
      "part": 8,
      "number": 52,
      "topics": [
        {
          "id": "1",
          "title": "Wide integer sum, minimum and maximum",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Floating-point grouping and rounded results",
          "status": "ready"
        }
      ],
      "project": "Compare two grouping contracts with independent expected results.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable examples inline; use Browser Linux for actual compiler reports and native target observations."
      },
      "workspace": "native/chapters/simd-reductions",
      "command": "make chapter CHAPTER=simd-reductions",
      "status": "ready"
    },
    {
      "id": "simd-layout",
      "title": "Data layout and blocks",
      "part": 8,
      "number": 53,
      "topics": [
        {
          "id": "1",
          "title": "Rows and contiguous columns",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Blocking without padding reads",
          "status": "ready"
        }
      ],
      "project": "Transform row storage into columns and compare both results.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable examples inline; use Browser Linux to observe actual compiler target and supported native path."
      },
      "workspace": "native/chapters/simd-layout",
      "command": "make chapter CHAPTER=simd-layout",
      "status": "ready"
    },
    {
      "id": "simd-selection",
      "title": "Selection, gather and reduction",
      "part": 8,
      "number": 54,
      "topics": [
        {
          "id": "1",
          "title": "Masks to stable row positions",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Gather selected IDs and aggregate",
          "status": "ready"
        }
      ],
      "project": "Build and check a stable selection over a column.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable examples inline; use Browser Linux to observe actual compiler target and supported native path."
      },
      "workspace": "native/chapters/simd-selection",
      "command": "make chapter CHAPTER=simd-selection",
      "status": "ready"
    },
    {
      "id": "simd-dispatch",
      "title": "Target-specific SIMD and dispatch",
      "part": 8,
      "number": 55,
      "topics": [
        {
          "id": "1",
          "title": "A guarded x86-64 SSE2 predicate",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "NEON, Wasm SIMD and scalable vectors",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Optional AVX2 runtime dispatch",
          "status": "ready"
        }
      ],
      "project": "Compare scalar and supported target paths with a complete output oracle.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable examples inline; use Browser Linux to observe actual compiler target and supported native path."
      },
      "workspace": "native/chapters/simd-dispatch",
      "command": "make chapter CHAPTER=simd-dispatch",
      "status": "ready"
    },
    {
      "id": "perf-method",
      "title": "Performance experiments and correctness",
      "part": 9,
      "number": 56,
      "topics": [
        {
          "id": "1",
          "title": "Equivalent work before timing",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Verify repeated trials",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Sizes and clock boundaries",
          "status": "ready"
        }
      ],
      "project": "Design a reproducible scan comparison.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable C inline; use a supported native host for actual compiler listings and optional elapsed samples."
      },
      "workspace": "native/chapters/perf-method",
      "command": "make chapter CHAPTER=perf-method",
      "status": "ready"
    },
    {
      "id": "perf-compiler",
      "title": "Compiler effects and measurement",
      "part": 9,
      "number": 57,
      "topics": [
        {
          "id": "1",
          "title": "Compare equivalent C reductions",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Keep measured work observable",
          "status": "ready"
        }
      ],
      "project": "Compare actual compiler choices without changing the result contract.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable C inline; use a supported native host for actual compiler listings and optional elapsed samples."
      },
      "workspace": "native/chapters/perf-compiler",
      "command": "make chapter CHAPTER=perf-compiler",
      "status": "ready"
    },
    {
      "id": "perf-locality",
      "title": "Locality and bounded traversals",
      "part": 9,
      "number": 58,
      "topics": [
        {
          "id": "1",
          "title": "Row, column and tiled order",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Verify partial tiles and coverage",
          "status": "ready"
        }
      ],
      "project": "Build an independently checked traversal experiment.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable C inline; use a supported native host for actual compiler listings and optional elapsed samples."
      },
      "workspace": "native/chapters/perf-locality",
      "command": "make chapter CHAPTER=perf-locality",
      "status": "ready"
    },
    {
      "id": "perf-counters",
      "title": "Counters and profiling evidence",
      "part": 9,
      "number": 59,
      "topics": [
        {
          "id": "1",
          "title": "Event totals, rates and IPC",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Sample attribution and call stacks",
          "status": "ready"
        }
      ],
      "project": "Explain event ratios and sampling.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable C examples inline; optional supported native Linux/POSIX probes provide actual capability and thread evidence."
      },
      "workspace": "native/chapters/perf-counters",
      "command": "make chapter CHAPTER=perf-counters",
      "status": "ready"
    },
    {
      "id": "perf-scaling",
      "title": "Parallel scaling and work partitioning",
      "part": 9,
      "number": 60,
      "topics": [
        {
          "id": "1",
          "title": "Amdahl and fixed work",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Partition workers and verify ownership",
          "status": "ready"
        }
      ],
      "project": "Compare verified equal-work worker results.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable C examples inline; optional supported native Linux/POSIX probes provide actual capability and thread evidence."
      },
      "workspace": "native/chapters/perf-scaling",
      "command": "make chapter CHAPTER=perf-scaling",
      "status": "ready"
    },
    {
      "id": "perf-intensity",
      "title": "Arithmetic intensity and resource bounds",
      "part": 9,
      "number": 61,
      "topics": [
        {
          "id": "1",
          "title": "A synthetic Roofline bound",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Logical operations and payload bytes",
          "status": "ready"
        }
      ],
      "project": "Interpret logical work and resource bounds.",
      "labs": [],
      "nativeDemo": null,
      "execution": {
        "mode": "both",
        "reason": "Run portable C examples inline; optional supported native Linux/POSIX probes provide actual capability and thread evidence."
      },
      "workspace": "native/chapters/perf-intensity",
      "command": "make chapter CHAPTER=perf-intensity",
      "status": "ready"
    },
    {
      "id": "columnar-pipeline",
      "title": "Composing columnar operators",
      "part": 10,
      "number": 62,
      "topics": [
        {
          "id": "1",
          "title": "Intersect inclusive range masks",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Gather stable row identities",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Check with an independent row oracle",
          "status": "ready"
        }
      ],
      "project": "Extend your existing TinyDB at checkpoint 10.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run the isolated operator illustration inline; use Browser Linux for the actual learner-owned project."
      },
      "workspace": "native/chapters/columnar-pipeline",
      "command": "make chapter CHAPTER=columnar-pipeline",
      "status": "ready"
    },
    {
      "id": "columnar-aggregates",
      "title": "Filtered column aggregates",
      "part": 10,
      "number": 63,
      "topics": [
        {
          "id": "1",
          "title": "Reduce selected scores",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Retain a snapshot, refresh an app action",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Count work without claiming hardware speed",
          "status": "ready"
        }
      ],
      "project": "Extend your existing TinyDB at checkpoint 10.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run the isolated operator illustration inline; use Browser Linux for the actual learner-owned project."
      },
      "workspace": "native/chapters/columnar-aggregates",
      "command": "make chapter CHAPTER=columnar-aggregates",
      "status": "ready"
    },
    {
      "id": "richer-queries",
      "title": "Richer queries",
      "part": 10,
      "number": 64,
      "topics": [
        {
          "id": "1",
          "title": "Joins, composite indexes, and prepared statements",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Better statistics and query planning",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Explaining and measuring execution choices",
          "status": "ready"
        }
      ],
      "project": "Compare richer query plans using correctness tests and measured work.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/richer-queries",
      "command": "make chapter CHAPTER=richer-queries",
      "status": "ready"
    },
    {
      "id": "typed-selection",
      "title": "Typed selection and access order",
      "part": 10,
      "number": 65,
      "topics": [
        {
          "id": "1",
          "title": "Bind inclusive ID and score predicates",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Compose ID-first and score-first access",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Estimate and choose the first predicate",
          "status": "ready"
        }
      ],
      "project": "Extend your existing TinyDB at checkpoint 11.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run the bounded illustration inline; use Browser Linux for the actual learner-owned operator module."
      },
      "workspace": "native/chapters/typed-selection",
      "command": "make chapter CHAPTER=typed-selection",
      "status": "ready"
    },
    {
      "id": "typed-joins",
      "title": "Typed joins and bounded work",
      "part": 10,
      "number": 66,
      "topics": [
        {
          "id": "1",
          "title": "Enumerate repeated-score pairs",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Merge complete equal-score runs",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Resolve hash collisions and repeated matches",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Compare controlled bounded operator work",
          "status": "ready"
        }
      ],
      "project": "Extend your existing TinyDB at checkpoint 11.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run the bounded illustration inline; use Browser Linux for the actual learner-owned operator module."
      },
      "workspace": "native/chapters/typed-joins",
      "command": "make chapter CHAPTER=typed-joins",
      "status": "ready"
    },
    {
      "id": "multi-client",
      "title": "Multiple clients, one safe writer",
      "part": 10,
      "number": 67,
      "topics": [
        {
          "id": "1",
          "title": "Request scheduling",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Transaction boundaries",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Contention and backpressure",
          "status": "ready"
        }
      ],
      "project": "Extend your TinyDB project with a serialized request path in Browser Linux.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/multi-client",
      "command": "make chapter CHAPTER=multi-client",
      "status": "ready"
    },
    {
      "id": "isolation",
      "title": "Concurrent readers and isolation",
      "part": 10,
      "number": 68,
      "topics": [
        {
          "id": "1",
          "title": "Reader/writer locking",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Lost updates and inconsistent reads",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Defining and testing an isolation contract",
          "status": "ready"
        }
      ],
      "project": "Specify the behavior of concurrent reads before changing the locking strategy.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/isolation",
      "command": "make chapter CHAPTER=isolation",
      "status": "ready"
    },
    {
      "id": "typed-transactions",
      "title": "Typed staged transactions",
      "part": 10,
      "number": 69,
      "topics": [
        {
          "id": "1",
          "title": "Stage ordered typed operations",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Discard the entire failed candidate",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Query retained and fresh owned snapshots",
          "status": "ready"
        }
      ],
      "project": "Extend your actual TinyDB at checkpoint 12.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "linux",
        "reason": "Run the explicitly reference-linked comparison in Browser Linux; edit and test your own cumulative project separately."
      },
      "workspace": "native/chapters/typed-transactions",
      "command": "make chapter CHAPTER=typed-transactions",
      "status": "ready"
    },
    {
      "id": "bounded-coordinator",
      "title": "Bounded copied request coordinator",
      "part": 10,
      "number": 70,
      "topics": [
        {
          "id": "1",
          "title": "Publish with one POSIX writer",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Reserve request and response slots",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Collect unique tickets and close safely",
          "status": "ready"
        }
      ],
      "project": "Build your actual POSIX owner at checkpoint 13.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "linux",
        "reason": "Run the explicitly reference-linked comparison in Browser Linux; edit and test your own cumulative project separately."
      },
      "workspace": "native/chapters/bounded-coordinator",
      "command": "make chapter CHAPTER=bounded-coordinator",
      "status": "ready"
    },
    {
      "id": "snapshot-workers",
      "title": "Joined analytics on immutable snapshots",
      "part": 10,
      "number": 71,
      "topics": [
        {
          "id": "1",
          "title": "Split aligned column slices and reassemble",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Verify ordinary fallback and joined results",
          "status": "ready"
        }
      ],
      "project": "Finish actual joined analytics at checkpoint 13.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "linux",
        "reason": "Run the explicitly reference-linked comparison in Browser Linux; edit and test your own cumulative project separately."
      },
      "workspace": "native/chapters/snapshot-workers",
      "command": "make chapter CHAPTER=snapshot-workers",
      "status": "ready"
    },
    {
      "id": "snapshots",
      "title": "Snapshots and versioned records",
      "part": 10,
      "number": 72,
      "topics": [
        {
          "id": "1",
          "title": "Snapshot reads",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "An introduction to MVCC",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Visibility rules and reclaiming old versions",
          "status": "ready"
        }
      ],
      "project": "Design version visibility tests before implementing snapshot reads.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/snapshots",
      "command": "make chapter CHAPTER=snapshots",
      "status": "ready"
    },
    {
      "id": "maintenance",
      "title": "Recovery and maintenance",
      "part": 10,
      "number": 73,
      "topics": [
        {
          "id": "1",
          "title": "Extending the write-ahead log",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Checkpoints and log truncation",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Free-page reuse, compaction, and integrity checking",
          "status": "ready"
        }
      ],
      "project": "Extend the earlier pager and log with a tested checkpoint protocol.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/maintenance",
      "command": "make chapter CHAPTER=maintenance",
      "status": "ready"
    },
    {
      "id": "retained-versions",
      "title": "Retained versions and pin ownership",
      "part": 10,
      "number": 74,
      "topics": [
        {
          "id": "1",
          "title": "Retain complete generation copies",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Compute conservative reclamation horizon",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Publish whole owner state only on success",
          "status": "ready"
        }
      ],
      "project": "Extend your existing TinyDB at checkpoints 14 and 15.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run the bounded illustration inline; use Browser Linux for the actual learner-owned retained versions and journal."
      },
      "workspace": "native/chapters/retained-versions",
      "command": "make chapter CHAPTER=retained-versions",
      "status": "ready"
    },
    {
      "id": "journal-replay",
      "title": "Journal bytes and independent recovery",
      "part": 10,
      "number": 75,
      "topics": [
        {
          "id": "1",
          "title": "Encode complete typed log records",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Predict complete and incomplete replay",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Validate full visible state before checkpoint",
          "status": "ready"
        }
      ],
      "project": "Extend your existing TinyDB at checkpoints 14 and 15.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run the bounded illustration inline; use Browser Linux for the actual learner-owned retained versions and journal."
      },
      "workspace": "native/chapters/journal-replay",
      "command": "make chapter CHAPTER=journal-replay",
      "status": "ready"
    },
    {
      "id": "verified-checkpoint",
      "title": "Verified checkpoint and continued replay",
      "part": 10,
      "number": 76,
      "topics": [
        {
          "id": "1",
          "title": "Validate fresh candidate before selection",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Reset only in-memory log and continue generation",
          "status": "ready"
        }
      ],
      "project": "Extend your existing TinyDB at checkpoints 14 and 15.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run the bounded illustration inline; use Browser Linux for the actual learner-owned retained versions and journal."
      },
      "workspace": "native/chapters/verified-checkpoint",
      "command": "make chapter CHAPTER=verified-checkpoint",
      "status": "ready"
    },
    {
      "id": "reliability",
      "title": "Performance and reliability",
      "part": 10,
      "number": 77,
      "topics": [
        {
          "id": "1",
          "title": "Concurrent workloads and contention measurements",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Cache behavior and allocation costs",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Fault injection, fuzzing, and recovery testing",
          "status": "ready"
        }
      ],
      "project": "Evaluate an advanced TinyDB implementation against concurrent and fault-injected workloads.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "both",
        "reason": "Run compatible examples inline. Use the Browser Linux terminal for the chapter project, full compiler tools, or Linux APIs."
      },
      "workspace": "native/chapters/reliability",
      "command": "make chapter CHAPTER=reliability",
      "status": "ready"
    },
    {
      "id": "service-frames",
      "title": "Bounded TinyDB wire frames",
      "part": 10,
      "number": 78,
      "topics": [
        {
          "id": "1",
          "title": "Split a validated request frame",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Consume coalesced frames and reject invalid length",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Encode exact copied response fields",
          "status": "ready"
        }
      ],
      "project": "Implement the portable codec for actual checkpoint 16.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "linux",
        "reason": "Run the explicitly reference-linked portable codec or actual POSIX local service comparison in Browser Linux; edit your own project separately."
      },
      "workspace": "native/chapters/service-frames",
      "command": "make chapter CHAPTER=service-frames",
      "status": "ready"
    },
    {
      "id": "local-db-service",
      "title": "Bounded local TinyDB service",
      "part": 10,
      "number": 79,
      "topics": [
        {
          "id": "1",
          "title": "Dispatch SQL through the same journal owner",
          "status": "ready"
        },
        {
          "id": "2",
          "title": "Serve one real local stream",
          "status": "ready"
        },
        {
          "id": "3",
          "title": "Serve two local clients with explicit ownership",
          "status": "ready"
        },
        {
          "id": "4",
          "title": "Commit versus reply delivery",
          "status": "ready"
        }
      ],
      "project": "Complete actual local checkpoint 16.",
      "labs": [],
      "nativeDemo": "tinydb",
      "execution": {
        "mode": "linux",
        "reason": "Run the explicitly reference-linked portable codec or actual POSIX local service comparison in Browser Linux; edit your own project separately."
      },
      "workspace": "native/chapters/local-db-service",
      "command": "make chapter CHAPTER=local-db-service",
      "status": "ready"
    }
  ]
};
