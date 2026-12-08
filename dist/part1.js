window.PART_ONE = {
  "first-program": {
    "intro": "Write and run your first C program. Learn how to change its output, fix a compiler error and look up a function in the documentation.",
    "outcomes": [
      "Describe how Run code turns C source into a running program.",
      "Write a valid main and format a short output message.",
      "Use the first compiler error to repair a missing semicolon and optionally export your source file.",
      "Find a function reference, read its declaration, library and behavior, and verify a documented result with a small program."
    ],
    "practice": "hello",
    "topics": {
      "1": {
        "intro": "The editor contains a complete C program in a file named main.c. What will appear in Console when you run it?",
        "orientation": "<strong>Run code</strong> builds and runs the program for you. If a first-run prompt appears, choose <strong>Continue run</strong>.",
        "explanation": "Code is what you write in the editor. Output is what the program writes when it runs. Find the greeting in <strong>Console</strong> after the first run.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    printf(\"Hello, C!\\n\");\n    return 0;\n}\n",
        "expected": "Hello, C!",
        "walkthrough": "<code>stdio.h</code> is a header that declares <code>printf</code>. A declaration tells the compiler how a function can be called. The call to <code>printf</code> writes the greeting and then a newline. The final statement, <code>return 0;</code>, reports successful completion to the runner.",
        "pitfall": "If the build fails, the new program never starts. A runtime error occurs after a successful build. Read the diagnostic in Console to see which happened.",
        "question": "Which stage connects your program to the library code for printf?",
        "choices": [
          "Editing",
          "Linking",
          "Running"
        ],
        "answer": 1,
        "why": "The linker connects the translated program with the library code it needs.",
        "tryit": "In main.c, change Hello, C! inside the quotes to Hello, Ada! Leave the quotes and the \\n that starts a new line. Predict the new greeting. Choose Run code and find Hello, Ada! in Console. Which part of the source controls the greeting?",
        "input": "",
        "prediction": "What greeting will appear in Console?",
        "afterRun": "Your source is text. Preprocessing handles instructions such as <code>#include</code>. Compilation translates the prepared C for a target. Linking connects that translation to library routines, which are reusable pieces of code. The browser runner builds a WebAssembly program that it can run on your device. <a href=\"#/chapter/larger-programs\">Chapter 9 covers these build steps in more detail</a>. The header declares printf, and the library supplies its implementation. In the usual Linux C compiler-driver workflow, libc is linked by default. <a href=\"#/chapter/first-program/6\">Lesson 6 shows where the manual lists both pieces</a>."
      },
      "2": {
        "intro": "Your code starts in main in the programs you run here. How does changing the order of two calls change the output?",
        "explanation": "<code>int main(void)</code> defines a function, a named group of instructions. Here <code>main</code> takes no arguments and returns an integer status. The braces surround its body. A call such as <code>printf(...);</code> is a statement, an instruction that ends with a semicolon in this case. A <code>//</code> comment extends to the end of the line. A <code>/* ... */</code> comment can span several lines and ends at <code>*/</code>. Comments explain the code to a reader. <a href=\"#/chapter/functions\">Chapter 4 explains functions and return values in more depth</a>.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    // Print two messages, in order.\n    printf(\"First\\n\");\n    printf(\"Second\\n\");\n    return 0;\n}\n",
        "expected": "First\nSecond",
        "walkthrough": "The first printf completes before the second call is reached. Each string contains a newline, so the two calls produce two lines. Returning 0 tells the environment that the program completed successfully. It is a status, not a request to print the number zero. A function can also return a value to its caller. The program’s exit status from main and the result returned by printf are two separate contracts. <a href=\"#/chapter/first-program/6\">Read printf’s result in Lesson 6</a>.",
        "pitfall": "Braces group statements. Many statements end in a semicolon. A missing semicolon can cause an error on the following line. <a href=\"#/chapter/first-program/4\">Lesson 4 shows how to find and fix that error</a>.",
        "question": "Does return 0 print a zero in the console?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Returning a status and writing output are separate operations.",
        "tryit": "In main.c, move the line that prints Second above the line that prints First. Move the entire line, including its semicolon. Predict the two lines before choosing Run code. Compare Console with your prediction. Did return 0 add a third output line?",
        "input": "",
        "prediction": "Which two lines will Console show, and will returning zero add a line?",
        "sourceTrace": {
          "title": "Follow the original main.c",
          "scope": "This model shows the original file. To test your edits, choose Run code in the editor above.",
          "steps": [
            {
              "line": 5,
              "what": "The first printf writes First and a newline.",
              "why": "The next message starts on a new line.",
              "output": "First"
            },
            {
              "line": 6,
              "what": "The second printf writes Second and a newline.",
              "why": "The order of these calls determines the order of the two messages.",
              "output": "First\nSecond"
            },
            {
              "line": 7,
              "what": "main returns the success status 0.",
              "why": "The runner receives that status, and the printed lines stay the same.",
              "output": "First\nSecond"
            }
          ]
        }
      },
      "3": {
        "intro": "How can one printf call print a number and another print a percent sign? Both write to standard output, the program’s normal output stream shown in Console.",
        "explanation": "A string literal is text enclosed in double quotes. Inside those quotes, escapes such as <code>\\n</code> (newline), <code>\\t</code> (tab), <code>\\\\</code> (backslash) and <code>\\\"</code> (double quote) represent individual characters.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    printf(\"Count: %d\\n\", 3);\n    printf(\"Progress: 100%%\\n\");\n    return 0;\n}\n",
        "expected": "Count: 3\nProgress: 100%",
        "walkthrough": "The first argument to <code>printf</code> is the format string. Its ordinary text is copied to the output. In the first call, <code>%d</code> uses the <code>int</code> argument <code>3</code> and prints its decimal digits. In the second call, <code>%%</code> writes one percent sign without using an additional argument. Both calls specify a newline with <code>\\n</code>. <a href=\"#/chapter/values/1\">Chapter 2 introduces more types and formats</a>. In the printf(3) SYNOPSIS, the ellipsis means further arguments may follow the format argument. The format determines which additional arguments are needed and their types. Compare the single-argument declaration and behavior of <a href=\"#/manual/puts.3\">puts(3)</a> in the transfer exercise.",
        "pitfall": "Write <code>\\n</code> with a backslash. Keep the type of each argument consistent with the format. The C standard does not define what happens when a conversion argument has the wrong type. Later, when printing text from a user, use a fixed format such as <code>printf(\"%s\", text)</code> so percent signs in that text are printed as data.",
        "question": "What does printf(\"%d%%\", 25) print?",
        "choices": [
          "25%",
          "25%%",
          "%d%"
        ],
        "answer": 0,
        "why": "The %d consumes 25; %% contributes one literal percent sign.",
        "tryit": "In main.c, change 3 to 7 in the first call and 100%% to 75%% in the second format string. Predict both lines before choosing Run code. Compare Count: 7 and Progress: 75% in Console with your prediction. How many arguments after the format string does each call use?",
        "input": "",
        "extension": "Add a third line by writing one more printf call before return 0. Use an integer argument for 2 and print exactly Ready: 2%. Choose Run code and check the third line in Console. Restore the starter, then open puts(3) from the explanation and read SYNOPSIS and DESCRIPTION. Replace the entire second call with puts(\"Progress: 100%%\");. Predict both lines, including the number of percent signs and the newline that puts adds. Run code. Then change only 100%% to 75% in puts, predict the new second line and run again. Read RETURN VALUE: puts reports a nonnegative result on success; it does not promise the count returned by printf."
      },
      "4": {
        "intro": "A diagnostic is a message from the build tools about your code. When a build fails, read the first error, find the source location it reports and make one small correction.",
        "explanation": "The starter is valid. Removing the semicolon after <code>printf(\"Hello\\n\")</code> makes the statement incomplete. A compiler might point at the missing semicolon or at the next line, where it discovers the statement is unfinished. A warning draws attention to suspicious code that may still build. A missing function definition can cause an error during linking. For a new library call, read SYNOPSIS to find its header and declaration, and LIBRARY to find the library named by the reference. <a href=\"#/chapter/first-program/6\">Lesson 6 shows these sections</a>. A missing declaration and a missing definition require different fixes.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    printf(\"Hello\\n\");\n    return 0;\n}\n",
        "expected": "Hello",
        "walkthrough": "The original program prints <code>Hello</code>. After removing the semicolon, open <strong>Compiler and execution messages</strong> in Console if it is collapsed. Find the file, line and column near the first error. The exact wording and location can vary with the compiler. After this failure, Console keeps any previous successful output and labels it as earlier output.",
        "pitfall": "Do not change a large number of lines to silence a list of errors. A small edit-and-recompile cycle makes it easier to connect a cause with its effect.",
        "question": "The compiler points at return, but the preceding printf has no semicolon. What should you inspect first?",
        "choices": [
          "The preceding printf statement",
          "The value returned from main",
          "The closing brace of main"
        ],
        "answer": 0,
        "why": "Start at the preceding statement. The compiler can discover that a statement is incomplete after the place where the semicolon belongs.",
        "tryit": "Choose Run code with the unchanged main.c and find Hello in Console. Remove only the semicolon after printf(\"Hello\\n\"); and run again. Find the first error in Compiler and execution messages and note where it points. Restore the semicolon, run again and confirm that the successful output is Hello.",
        "input": "",
        "extension": "Remove the semicolon after return 0, then choose Run code. Locate the first error in Compiler and execution messages and repair it. Run again to confirm that Hello appears and the diagnostic clears."
      },
      "5": {
        "intro": "This page builds your C program into WebAssembly and runs it on your device. Which programs use the text you put in Input?",
        "explanation": "Open <strong>Input</strong> next to Console to supply text before a run. A program can read that text with a function such as <code>scanf</code> or <code>fgets</code>. <strong>Console</strong> shows program output and messages from the build and runner.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    printf(\"This program runs in the browser.\\n\");\n    return 0;\n}\n",
        "expected": "This program runs in the browser.",
        "walkthrough": "This program writes a message with <code>printf</code>. It has no call that reads Input, so it prints the same message whether Input is empty or contains text. You can choose <strong>Stop</strong> while a run is active. <a href=\"#/chapter/control-flow/5\">Try a program that reads input in Chapter 3</a>.",
        "pitfall": "The inline runner supports a small set of services. For lessons using Linux processes, sockets or threads, choose <strong>Open Browser Linux</strong>. See the <a href=\"#/setup\">execution and setup guide</a> for the two environments. A Linux manual describes the named interfaces on its documented system. Check STANDARDS for C17, and check the actual course runtime before using an extension. <a href=\"#/chapter/first-program/6\">Lesson 6 introduces the reading map</a>.",
        "question": "When should you supply input for the current browser runner?",
        "choices": [
          "Before pressing Run code",
          "Only after the program asks in Console"
        ],
        "answer": 0,
        "why": "The runner passes the Input text at the start. It does not offer an interactive stdin prompt.",
        "tryit": "Keep main.c unchanged. Open Input and clear any text. Choose Run code and look for the program’s message in Console. Open Input again, type sample and choose Run code. Compare the two outputs. Then replace only the message in the printf string with I changed this message. Run again and check the new line in Console. To save the edited main.c outside your browser, open Editor tools and choose Export.",
        "input": ""
      },
      "6": {
        "intro": "Find an answer in C documentation, turn it into a prediction, and check it with a small program.",
        "explanation": "A function reference explains its contract. It tells you which header to include, which arguments to pass, what result to expect and how failure is reported. Start with one question. What does <code>printf</code> return? C17 is this course’s language baseline. Check the manual’s STANDARDS section before relying on a feature from POSIX or Linux. Use LIBRARY for linkage, SYNOPSIS for the declaration, DESCRIPTION for the behavior and RETURN VALUE for the result. The reading map below gives the remaining sections a purpose.",
        "guide": [
          {
            "title": "Look up the return value",
            "body": "In the lesson, choose Open printf(3) and select RETURN VALUE in Manual section. In Browser Linux, open the same entry with man 3 printf and search for RETURN VALUE. Look up what a successful call returns and how the function reports failure.",
            "command": "man 3 printf"
          },
          {
            "title": "Predict and check",
            "body": "Predict the return value for Hi! followed by a newline, then run the unchanged example and look for count= in the output. Change Hi! to C%%, keeping the newline, and predict the count before running again."
          },
          {
            "title": "Read documented failure reasons",
            "body": "In printf(3), use NAME and SYNOPSIS to identify the interface, then RETURN VALUE, ERRORS and STANDARDS. ISO C17 printf returns a negative value on output or encoding error. errno (from &lt;errno.h&gt;) is an error indicator whose meaning depends on the documented call; do not assume every ISO C failure sets it. INT_MAX (from &lt;limits.h&gt;) is the largest representable int. POSIX dprintf uses a file descriptor, and -1 is invalid: a negative result and the invalid-descriptor error symbol EBADF. POSIX EOVERFLOW applies when the mathematical return count exceeds INT_MAX. Follow write(2) for related I/O failure contracts; do not generate enormous output or evaluate an overflowing int expression."
          },
          {
            "title": "Check the return value before errno",
            "body": "A successful call may leave or change a previous nonzero errno; its origin cannot be inferred from success. Ignore errno on success and treat the documented failure indicator as decisive; on a POSIX failure whose contract sets errno, save errno before diagnostics or cleanup. Predict the result for dprintf(-1, ...), a mathematically unrepresentable return count, and a successful output of four characters with nonzero errno. Compare EBADF, EOVERFLOW and success respectively."
          },
          {
            "title": "Try the separate POSIX program",
            "body": "Read native/demos/manual-errors.c and run the checker in native Linux or Browser Linux. dprintf is not an ISO C17 function or a guaranteed Wasm inline-runner facility. The real success case writes Hi! and a newline (count 4); the demo clears errno only to distinguish a new error from its prior preset value, not as a dprintf requirement, then the invalid descriptor fails with EBADF. The checker makes an isolated edit to the first format C%% followed by a newline (count 3), verifies the same failure symbol and never overwrites your source. Diagnostic wording may vary. Continue with Interfaces and error reporting and Stream errors and EOF later.",
            "command": "python3 tools/check_manual_errors.py --compiler gcc"
          },
          {
            "title": "Look up ATTRIBUTES",
            "body": "In printf(3), find ATTRIBUTES and the row containing printf. Read the Attribute (Thread safety) and Value (MT-Safe locale). A thread is a flow of execution inside a program; the table describes documented Linux/glibc library interface conditions, not universal ISO C17 guarantees. Read the included authored explanation in docs/manual-attributes.md (original attributes(7) is not bundled). Do not change the shared global locale during concurrent locale-dependent calls, or assume that a safe call protects a shared formatting buffer or makes a sequence of calls indivisible. Return to this when you study Threads, Mutexes and Atomic operations in Part 8.",
            "command": "cat docs/manual-attributes.md"
          },
          {
            "title": "Read the rest of the manual",
            "body": "Use NAME to confirm the interface and section number. LIBRARY identifies the C library for printf (libc, -lc); an ordinary Linux C compiler-driver invocation links libc by default. SYNOPSIS names &lt;stdio.h&gt;, the return type and the format argument; the ellipsis allows extra arguments determined by the format. Chapter 4 explains function declarations, and later pointer lessons explain restrict and the other pointer annotations. Do not treat annotations for a newer language or implementation as paste-ready C17."
          },
          {
            "title": "Read behavior, boundaries and versions",
            "body": "Use DESCRIPTION and RETURN VALUE for the actual contract, ERRORS and ATTRIBUTES for documented failures and safety conditions, STANDARDS and HISTORY to separate the supported standard from older or extension behavior, and CAVEATS and BUGS to identify limits. The overlapping-buffer example in printf(3) describes undefined behavior; read the warning rather than execute it. EXAMPLES illustrate an interface, while SEE ALSO names related manual entries."
          },
          {
            "title": "Transfer the reading method",
            "body": "Select SEE ALSO in the lesson’s printf(3) reader and open its included puts(3) link. Read LIBRARY, SYNOPSIS, DESCRIPTION and RETURN VALUE. Return to Lesson 3; restore the starter and change the second printf call to puts(\"Progress: 100%%\");. Predict the complete lines, then run. Edit the string to 75% and run again. puts adds a newline and treats percent signs as ordinary characters. A successful nonnegative puts result is not a character-count guarantee. Run the independent native checker for the unchanged and both edited outputs.",
            "command": "python3 tools/check_manual_literacy.py --compiler gcc"
          }
        ],
        "code": "#include <stdio.h>\n\nint main(void) {\n    int written = printf(\"Hi!\\n\");\n    printf(\"count=%d\\n\", written);\n    return 0;\n}\n",
        "expected": "Hi!\ncount=4",
        "walkthrough": "The original first call writes H, i, ! and a newline. That makes four characters. The string’s terminating zero byte stays in memory. The variable <code>written</code> stores the value returned by that call. The second call uses <code>%d</code> to display it. Other functions can use different rules for their return values. Look up the contract when you use a new function.",
        "pitfall": "Do not confuse printf(1), the command-line utility, with printf(3), the C library function. Match format specifiers to argument types, and check whether a documented facility belongs to ISO C, POSIX, or a particular implementation. A reference describing a feature does not establish support in every compiler or runtime.",
        "question": "Which command opens the manual for the C library function printf?",
        "choices": [
          "man 3 printf: C library function",
          "man 1 printf: shell command",
          "man -k printf: directly opens the C library manual"
        ],
        "answer": 0,
        "why": "Section 3 describes C library functions. Section 1 describes commands. man -k searches available names and descriptions; it does not open the function’s manual.",
        "tryit": "In main.c, replace Hi! in the first printf format string with C%%. Leave \\n and the quotation marks unchanged. Enter your predicted return value below, then choose Run code. Compare your prediction with count= in Console. If you are unsure, open printf(3) and select DESCRIPTION to check what %% writes.",
        "input": ""
      }
    }
  },
  "values": {
    "intro": "Choose types for the values your program uses. Learn how assignments store results, how C calculates expressions, and what happens at the limits of an integer type.",
    "outcomes": [
      "Choose and initialize basic C17 types with matching printf formats.",
      "Predict which variables change after an assignment.",
      "Predict integer division, precedence, and casts before executing.",
      "Distinguish defined unsigned wrap from undefined signed overflow."
    ],
    "practice": "numbers",
    "topics": {
      "1": {
        "intro": "A type tells C what kind of value an object can hold and which operations are available. Choose a type that fits what the value means and the range you need.",
        "explanation": "<code>int</code> holds whole numbers. <code>double</code> holds floating-point numbers, which can represent or approximate fractions. <code>char</code> is an integer type used for character-sized storage. Use single quotes for a character constant such as <code>'A'</code>. In C17, <code>&lt;stdbool.h&gt;</code> provides <code>bool</code>, <code>true</code> and <code>false</code>.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\n\nint main(void) {\n    int count = 7;\n    double distance = 2.5;\n    char letter = 'A';\n    bool ready = true;\n    printf(\"%d %.1f %c %d\\n\", count, distance, letter, ready);\n    double tenth = 0.1;\n    printf(\"rounded: %.1f\\n\", tenth);\n    printf(\"more digits: %.17f\\n\", tenth);\n    return 0;\n}\n",
        "expected": "7 2.5 A 1\nrounded: 0.1\nmore digits: 0.10000000000000001",
        "walkthrough": "The first line displays count, distance, letter and ready in that order. The bool argument converts to int for printf, so true appears as 1 and false appears as 0. The next two calls print the same stored tenth with different numbers of decimal places. On this target, double stores binary fractions. It represents 2.5 exactly and approximates 0.1. Printing more digits exposes the approximation without changing the stored value. <a href=\"#/chapter/c-guarantees/8\">Part 7 explores floating-point rounding</a>.",
        "pitfall": "The format string does not convert an incorrectly typed argument into the expected type. For example, passing a double to %d is not a safe shortcut.",
        "question": "Which format is appropriate for printing a double with one decimal place?",
        "choices": [
          "%d",
          "%.1f",
          "%c"
        ],
        "answer": 1,
        "why": "The f conversion expects a double; .1 requests one digit after the decimal point.",
        "tryit": "In main.c, start with the original program and choose Run code. Change ready from true to false. Predict which of the four first-line fields will change, then run and inspect that field in Console. Next change tenth from 0.1 to 0.5. Predict the rounded: and more digits: lines, then run. Use those lines to explain why extra printed digits can expose an approximation.",
        "input": "",
        "keyPoint": {
          "title": "Read a type’s range as its smallest and largest possible values",
          "body": "C17 requires <code>int</code> to represent at least −32767 through 32767. A C byte is the size of <code>char</code> and contains at least 8 bits. <a href=\"#/chapter/files-bytes/2\">Chapter 10 shows exact-width types and their formats</a>. <a href=\"#/chapter/portable-c/2\">Part 7 distinguishes integer width from storage size</a>."
        },
        "exampleTable": {
          "caption": "How the first printf displays each field",
          "headings": [
            "Declaration",
            "Format",
            "Console"
          ],
          "rows": [
            [
              "int count = 7",
              "%d",
              "7"
            ],
            [
              "double distance = 2.5",
              "%.1f",
              "2.5"
            ],
            [
              "char letter = 'A'",
              "%c",
              "A"
            ],
            [
              "bool ready = true",
              "%d",
              "1"
            ]
          ]
        },
        "prediction": "Which value will each format display on the first line?",
        "extension": "Keep ready false. Set count to 9, distance to 4.0 and letter to B in single quotes. Predict the four first-line fields. Choose Run code and check the order, letter and decimal precision."
      },
      "2": {
        "intro": "A variable is a name you use to access a stored value. Initialization gives an object its starting value at its declaration. Assignment changes the value of an object that can be modified.",
        "explanation": "Give local variables starting values when possible. <code>int quantity = 3;</code> initializes quantity to 3. With <code>int quantity;</code> inside main, assign a value before reading quantity. <code>const int unit_price = 7;</code> gives the price a fixed value. The compiler can diagnose a later assignment to that const object.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    const int unit_price = 7;\n    int quantity = 3;\n    int total = unit_price * quantity;\n    quantity = 4;\n    printf(\"%d %d\\n\", total, quantity);\n    return 0;\n}\n",
        "expected": "21 4",
        "walkthrough": "total is calculated when its initializer runs. It stores 21; it is not a formula that automatically tracks quantity. Assigning 4 to quantity changes that object only. The later printf therefore prints the old calculated total and the new quantity. To update total, evaluate the multiplication and assign again.",
        "pitfall": "Use = to assign and == to compare. The statement total = quantity; copies the current value of quantity into total. A later assignment to quantity leaves total unchanged.",
        "question": "If total was initialized using quantity = 3, does assigning quantity = 4 alone recompute total?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "An initializer is evaluated once at that point in execution. C does not maintain spreadsheet-like dependencies.",
        "tryit": "In main.c, add total = unit_price * quantity; immediately after quantity = 4;. Predict both numbers before choosing Run code. Compare the two numbers in Console with your prediction. Which statement recalculates total?",
        "input": "",
        "prediction": "What will the original program print for total and quantity?",
        "extension": "After restoring the starter, add unit_price = 8; immediately before printf. Choose Run code and find the const assignment error in Compiler and execution messages. Remove that line, run again and check for the original output.",
        "sourceTrace": {
          "title": "Follow the stored values",
          "scope": "This model follows the original main.c. Use Run code to test a new assignment.",
          "stateLabels": [
            "unit_price",
            "quantity",
            "total"
          ],
          "steps": [
            {
              "line": 6,
              "what": "Multiply 7 by 3 and initialize total to 21.",
              "why": "The initializer stores the result of the calculation at this point.",
              "output": "",
              "values": [
                "7",
                "3",
                "21"
              ]
            },
            {
              "line": 7,
              "what": "Assign 4 to quantity.",
              "why": "The assignment writes to quantity only. The earlier result stays in total.",
              "output": "",
              "values": [
                "7",
                "4",
                "21"
              ]
            },
            {
              "line": 8,
              "what": "Print the two current values.",
              "why": "The two arguments are read from the objects as they are when printf runs.",
              "output": "21 4",
              "values": [
                "7",
                "4",
                "21"
              ]
            }
          ]
        }
      },
      "3": {
        "intro": "An expression combines values and operators to compute a result. Parentheses make grouping explicit; they are often clearer than expecting a reader to remember every precedence rule.",
        "explanation": "Multiplication, division and remainder group more tightly than addition and subtraction. Parentheses let you choose a different grouping. With two integer operands, division discards the fractional part toward zero. For example, 7 / 2 gives 3, and 7 % 2 gives the remainder 1 because 7 = 3 × 2 + 1. An integer divisor must be nonzero.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    printf(\"%d %d\\n\", 7 / 2, 7 % 2);\n    printf(\"%d %d\\n\", 2 + 3 * 4, (2 + 3) * 4);\n    return 0;\n}\n",
        "expected": "3 1\n14 20",
        "walkthrough": "The first line gives the quotient and remainder when 7 is divided by 2. On the second line, 2 + 3 * 4 groups as 2 + (3 * 4), giving 14. In (2 + 3) * 4, the grouped sum is 5, giving 20. The next lesson shows how to keep the fractional part of a quotient.",
        "pitfall": "Precedence determines grouping. C can leave the evaluation order of separate expressions unspecified. Use separate statements for separate updates to a variable. <a href=\"#/chapter/c-guarantees/3\">Part 7 explains what happens when C leaves behavior undefined</a>.",
        "question": "What is the value of (2 + 3) * 4?",
        "choices": [
          "14",
          "20",
          "24"
        ],
        "answer": 1,
        "why": "Parentheses group the addition, producing 5 before the multiplication produces 20.",
        "tryit": "In main.c, change 7 / 2 to 9 / 4 and 7 % 2 to 9 % 4. Predict the quotient and remainder before choosing Run code. Read the first Console line. Multiply the quotient by 4 and add the remainder to check whether you recover 9.",
        "input": "",
        "prediction": "What quotient and remainder do 7 / 2 and 7 % 2 give? What does each grouping on the second line give?",
        "extension": "In the first printf, change the two 9 operands to -9. Predict the quotient and remainder, then run. Check that quotient × 4 + remainder reconstructs -9 even when the quotient is truncated toward zero."
      },
      "4": {
        "intro": "C converts values when types differ, but the point at which a conversion happens matters. Converting a completed integer result cannot recover a fraction that integer division already discarded.",
        "explanation": "When arithmetic mixes an int and a double, C converts the int to double before the calculation. A cast explicitly requests a conversion. In (double)7 / 2, the conversion applies to the first operand. In (double)(7 / 2), it applies to the result of the integer division. <a href=\"#/chapter/c-guarantees/4\">Part 7 covers integer promotions and mixed signedness</a>.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    double fractional = (double)7 / 2;\n    double truncated = 7 / 2;\n    printf(\"%.1f %.1f\\n\", fractional, truncated);\n    return 0;\n}\n",
        "expected": "3.5 3.0",
        "walkthrough": "fractional receives 3.5 because conversion happens before division. truncated receives the double value 3.0 because the integer expression has already produced 3. Changing the receiving variable’s type does not change how the right-hand expression was evaluated. Cast at a specific, justified boundary rather than scattering casts to suppress warnings.",
        "pitfall": "A cast requests a conversion. Before converting a floating-point value to an integer type, check that the value is finite and that its integer part fits in the destination type.",
        "question": "Which expression preserves the fractional part of seven divided by two?",
        "choices": [
          "(double)(7 / 2)",
          "(double)7 / 2"
        ],
        "answer": 1,
        "why": "The second expression converts an operand before division; the first converts an already truncated quotient.",
        "tryit": "In main.c, replace the initializer of fractional with (double)(7 / 2). Predict both numbers, then choose Run code and check Console. Open Editor tools and choose Restore starter. Try 7.0 / 2 as the initializer of fractional and run again. For each version, identify the type of the operands before division.",
        "input": "",
        "exampleTable": {
          "caption": "When the quotient acquires its type",
          "headings": [
            "Expression",
            "Division result",
            "Stored double"
          ],
          "rows": [
            [
              "(double)7 / 2",
              "double 3.5",
              "3.5"
            ],
            [
              "(double)(7 / 2)",
              "int 3",
              "3.0"
            ],
            [
              "7 / 2",
              "int 3",
              "3.0"
            ]
          ]
        },
        "prediction": "What does each division produce before assignment to double?",
        "extension": "In main.c, add int a = 3; and int b = 4; before printf. Set fractional = ((double)a + b) / 2; immediately before printf. Predict the first field and run. Explain how changing an operand before division preserves the fraction."
      },
      "5": {
        "intro": "C integer types represent finite ranges. Unsigned addition, subtraction, and multiplication can never overflow. A result outside the range 0 through UINT_MAX is reduced modulo UINT_MAX + 1, the number of values the type can hold. So counting up past UINT_MAX restarts at 0, and counting down below 0 restarts at UINT_MAX. If an ordinary int calculation produces a value outside its range, C leaves the behavior undefined.",
        "orientation": "The C standard expresses this as reduction modulo “the number that is one greater than the largest value that can be represented”. Modulo means remainder: the stored value is the true result with whole multiples of UINT_MAX + 1 removed, so it lands back in the range 0 through UINT_MAX.",
        "explanation": "<code>&lt;limits.h&gt;</code> supplies <code>INT_MIN</code>, <code>INT_MAX</code> and <code>UINT_MAX</code>. Those limits describe values. Check signed arithmetic before evaluating an expression whose result might overflow. Defined unsigned wrap can still give an unintended array index or allocation size. <a href=\"#/chapter/c-guarantees/6\">Part 7 develops checked integer arithmetic</a>.",
        "code": "#include <stdio.h>\n#include <limits.h>\n\nint main(void) {\n    unsigned int value = 0;\n    value -= 1;\n    printf(\"%d\\n\", value == UINT_MAX);\n    return 0;\n}\n",
        "expected": "1",
        "walkthrough": "value starts at unsigned zero. Subtracting one produces UINT_MAX. The comparison is true, so printf displays 1. C guarantees that result for unsigned int arithmetic. Undefined signed overflow provides no guaranteed result to check.",
        "pitfall": "Do not use an observed wraparound result from signed overflow as evidence of a language rule. Optimizers can assume undefined signed overflow does not occur. Later portability chapters revisit these guarantees in depth.",
        "question": "Is overflowing a signed int guaranteed to wrap?",
        "choices": [
          "Yes, on every C implementation",
          "No; signed overflow has undefined behavior"
        ],
        "answer": 1,
        "why": "Unsigned arithmetic has defined modular behavior. Ordinary signed overflow does not.",
        "tryit": "In main.c, change value -= 1; to value -= 2;. Predict whether value == UINT_MAX is true, then choose Run code. Change the comparison to value == UINT_MAX - 1. Predict and run again. Explain both results in Console.",
        "input": "",
        "extension": "Add printf(\"%u %u\\n\", value, UINT_MAX); before return 0; to compare the actual unsigned values. Then add printf(\"int bytes=%zu bits per byte=%d max=%d\\n\", sizeof(int), CHAR_BIT, INT_MAX);. Run and identify the storage size in C bytes, the bits per C byte and the largest int on this target.",
        "exampleTable": {
          "caption": "Illustrative 4-bit unsigned range, 0 through 15. The actual unsigned int uses its own range.",
          "headings": [
            "Start",
            "Subtract",
            "Wrapped value"
          ],
          "rows": [
            [
              "0",
              "1",
              "15"
            ],
            [
              "0",
              "2",
              "14"
            ]
          ]
        },
        "prediction": "Will subtracting one from unsigned zero make the comparison true?"
      }
    },
    "practiceIntro": "Calculate an integer total and a fractional share from the same amount."
  },
  "control-flow": {
    "intro": "Choose which statements run and repeat work with loops. Combine decisions and repetition in the practice by writing a guessing game with a bounded input contract. Compare actual control flow with a deliberately simplified model of prediction.",
    "outcomes": [
      "Trace branch conditions and short-circuit guards.",
      "Explain loop initialization, condition, update, break, and continue.",
      "Handle successful conversion, invalid input, and EOF in the supplied scaffold."
    ],
    "practice": "guess",
    "topics": {
      "1": {
        "intro": "A decision chooses which statements run. In a numeric condition, zero is false and a nonzero value is true. A comparison can make the rule explicit. A repeated condition has a sequence of true and false results; compare branch prediction after running this example.",
        "explanation": "<code>if</code> runs its body when the condition is true. <code>else</code> runs the alternative when it is false. Put braces around both bodies. <code>switch</code> chooses a starting case by matching an integer value. <code>break</code> exits the switch. <code>default</code> handles values that match no case. <a href=\"#/architecture/predictor\">Compare a model of branch prediction</a> after running the original C example.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    int score = 72;\n    if (score >= 50) {\n        puts(\"pass\");\n    } else {\n        puts(\"retry\");\n    }\n    int command = 2;\n    switch (command) {\n        case 1: puts(\"start\"); break;\n        case 2: puts(\"stop\"); break;\n        default: puts(\"unknown\"); break;\n    }\n    return 0;\n}\n",
        "expected": "pass\nstop",
        "walkthrough": "72 >= 50 is true, so the first branch calls puts, which writes pass followed by a newline. The switch selects case 2 and prints stop. Its break leaves the switch. A single switch can enter one case and continue to the next when execution reaches its label without a break.",
        "pitfall": "A single = assigns. Use == to compare for equality. Without break, execution can continue into the next switch case even when that label does not match. That is called fallthrough.",
        "question": "For if (score >= 50), which branch runs when score is exactly 50?",
        "choices": [
          "pass",
          "retry"
        ],
        "answer": 0,
        "why": "The >= comparison includes equality. Boundary values belong in your tests.",
        "tryit": "In main.c, change score from 72 to 49. Predict the first line, then choose Run code. Leave score at 49 and change command from 2 to 9. Predict the second line and run again. Name the branch and case label that produced each line.",
        "input": "",
        "prediction": "Which branch prints the first line, and which case prints the second?",
        "extension": "Keep command at 2 and run the example with score set to 49, then 50, then 51. Predict the first line for each score before running. Identify the boundary where the result changes.",
        "sourceTrace": {
          "title": "Follow the if and the switch",
          "scope": "These steps follow the original score and command in main.c. Run code to see the result of different values.",
          "stateLabels": [],
          "steps": [
            {
              "line": 5,
              "what": "The test 72 >= 50 is true.",
              "why": "The condition selects the if body.",
              "output": "",
              "values": []
            },
            {
              "line": 6,
              "what": "puts writes pass and a newline.",
              "why": "Only the selected if body runs.",
              "output": "pass",
              "values": []
            },
            {
              "line": 11,
              "what": "Read command, which holds 2.",
              "why": "The switch matches that value to case 2.",
              "output": "pass",
              "values": []
            },
            {
              "line": 13,
              "what": "Case 2 prints stop and reaches break.",
              "why": "break leaves this switch before default.",
              "output": "pass\nstop",
              "values": []
            }
          ]
        }
      },
      "2": {
        "intro": "Combine two conditions with && when both must be true, or || when either can be true. Use ! to reverse a truth value. These operators can skip a later expression when the first result is enough. Short-circuit evaluation is an actual C rule, not a prediction that changes which expression is required.",
        "explanation": "C evaluates the left operand of && first. Only a true left operand leads to the right operand. For ||, only a false left operand leads to the right operand. Write <code>x > 0 && x < 10</code> for an open range. C groups <code>0 &lt; x &lt; 10</code> as <code>(0 &lt; x) &lt; 10</code>, comparing the first comparison’s result, 0 or 1, with 10.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    int divisor = 0;\n    int numerator = 10;\n    if (divisor != 0 && numerator / divisor > 2) {\n        puts(\"large quotient\");\n    } else {\n        puts(\"not evaluated or too small\");\n    }\n    return 0;\n}\n",
        "expected": "not evaluated or too small",
        "walkthrough": "In the starter, the left comparison is false and && skips the division. With divisor 5, the left comparison is true and the quotient is 2, so the else body still runs. The same Console message can come from different evaluation paths. Keep the nonzero check on the left. Reversing these operands would let division by zero happen.",
        "pitfall": "The bitwise operators & and | do not provide the same short-circuit rule. They have useful roles in bit manipulation, but should not replace && and || in these guards.",
        "question": "In divisor != 0 && numerator / divisor > 2, is the division evaluated when divisor is zero?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "The false left operand of && skips its right operand.",
        "tryit": "Run the unchanged main.c with divisor = 0. Change divisor to 2, predict whether division runs and whether its result exceeds 2, then run. Repeat with divisor 5. For each attempt record the left comparison, whether division ran, any quotient, and the Console line.",
        "input": "",
        "exampleTable": {
          "caption": "Modeled paths for numerator = 10",
          "headings": [
            "divisor",
            "Division",
            "Console"
          ],
          "rows": [
            [
              "0",
              "Skipped",
              "not evaluated or too small"
            ],
            [
              "2",
              "Evaluated, quotient 5",
              "large quotient"
            ],
            [
              "5",
              "Evaluated, quotient 2",
              "not evaluated or too small"
            ]
          ]
        },
        "prediction": "Does division run when divisor is zero? Which message will Console show?",
        "extension": "Restore the starter. Replace the condition with divisor == 0 || numerator / divisor > 2. Predict whether division runs with divisor 0, then choose Run code. Explain why the branch now prints large quotient even though the division was skipped."
      },
      "3": {
        "intro": "A loop repeats work while a condition permits it. Identify the initial state, continuation condition, update, and body before reasoning about its output. A repeated decision produces a sequence of outcomes. Compare one-bit versus two-bit prediction; the C loop and compiler listing remain distinct from that model.",
        "explanation": "A <code>for</code> loop initializes once, tests its condition, then runs the body and update when the condition is true. It tests again after each update. A <code>while</code> loop also tests before its body. Its update is usually in the body. A <code>do</code>–<code>while</code> loop tests after its body, so it runs at least once. Trace the condition and updates to see why a loop stops. <a href=\"#/architecture/predictor\">Compare one-bit and two-bit prediction</a> after running the original C example.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    for (int i = 0; i < 3; i++) {\n        printf(\"%d\\n\", i);\n    }\n    int remaining = 2;\n    while (remaining > 0) {\n        remaining--;\n    }\n    printf(\"remaining=%d\\n\", remaining);\n    return 0;\n}\n",
        "expected": "0\n1\n2\nremaining=0",
        "walkthrough": "The for body sees i equal to 0, 1, and 2. After the update makes it 3, the condition is false. The while loop subtracts one twice and stops at zero. Neither loop executes its body after its condition has become false. This is why < n and <= n often differ by one iteration.",
        "pitfall": "An empty body caused by a stray semicolon, or an update that never approaches the stopping condition, can create an unintended loop. The Stop button is available if an experiment fails to terminate.",
        "question": "In the original printing loop, for (int i = 0; i < 3; i++), how many times does the body run?",
        "choices": [
          "2",
          "3",
          "4"
        ],
        "answer": 1,
        "why": "The printing loop runs for i = 0, 1 and 2. It stops when i becomes 3 and i < 3 is false.",
        "tryit": "In main.c, replace the entire while (remaining > 0) block with for (; remaining > 0; remaining--) { }. The first clause is empty because remaining already holds 2. The last clause subtracts one after each empty body. Predict the final remaining= line, then choose Run code and compare with the starter.",
        "input": "",
        "prediction": "Which values reach printf, and what is remaining at the end?",
        "extension": "Restore the starter. Set remaining to 0 and replace its while block with do { remaining--; } while (remaining > 0);. Predict remaining= and run. Explain why the body can run with an initially false condition.",
        "sourceTrace": {
          "title": "Follow each loop to its stopping test",
          "scope": "This model follows the starter. Run code to compare your own loop or stopping condition.",
          "stateLabels": [
            "i in the for loop",
            "remaining"
          ],
          "steps": [
            {
              "line": 5,
              "what": "Print 0 on the first iteration.",
              "why": "The test i < 3 is true with i equal to 0.",
              "output": "0",
              "values": [
                "0",
                ""
              ]
            },
            {
              "line": 5,
              "what": "Print 1 on the second iteration.",
              "why": "The update increased i by one and the test is still true.",
              "output": "0\n1",
              "values": [
                "1",
                ""
              ]
            },
            {
              "line": 5,
              "what": "Print 2 on the third iteration.",
              "why": "The update and test allow one more trip through the body.",
              "output": "0\n1\n2",
              "values": [
                "2",
                ""
              ]
            },
            {
              "line": 4,
              "what": "The test fails with i equal to 3.",
              "why": "A false condition ends the for loop before its body runs again.",
              "output": "0\n1\n2",
              "values": [
                "3",
                ""
              ]
            },
            {
              "line": 9,
              "what": "Subtract one from remaining, leaving 1.",
              "why": "The while test accepted its initial value of 2.",
              "output": "0\n1\n2",
              "values": [
                "",
                "1"
              ]
            },
            {
              "line": 9,
              "what": "Subtract one again, leaving 0.",
              "why": "remaining was still positive at the second test.",
              "output": "0\n1\n2",
              "values": [
                "",
                "0"
              ]
            },
            {
              "line": 11,
              "what": "Print remaining=0 after the while loop.",
              "why": "The next while test fails when remaining holds 0.",
              "output": "0\n1\n2\nremaining=0",
              "values": [
                "",
                "0"
              ]
            }
          ]
        }
      },
      "4": {
        "intro": "break ends a loop early. continue skips the rest of the current iteration. Follow the loop to see which numbers print and where it stops. An early exit or skipped iteration changes the sequence of work. The linked predictor model treats a single repeated decision without early exits, not all control flow in this example.",
        "explanation": "break leaves the nearest enclosing loop or switch. continue skips the rest of the current loop iteration. In a for loop, continue proceeds to the update expression and then tests the condition again. In a while loop, it returns directly to the condition, so a necessary update below continue would be skipped. Trace these paths separately when debugging.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    for (int i = 0; i < 7; i++) {\n        if (i == 2) continue;\n        if (i == 5) break;\n        printf(\"%d\\n\", i);\n    }\n    return 0;\n}\n",
        "expected": "0\n1\n3\n4",
        "walkthrough": "The loop prints 0 and 1. When i is 2, continue skips printf and goes to the for update. The loop prints 3 and 4. With i equal to 5, break leaves the loop before printing or updating. The loop never reaches 6. If a switch is nested in a loop, a break in that switch leaves the switch.",
        "pitfall": "Always ask which construct is nearest. Also, a continue can bypass cleanup or other work later in a loop body; resource handling becomes important when allocations and files are introduced.",
        "question": "In the original loop, which i value triggers break and ends the loop early?",
        "choices": [
          "2",
          "5",
          "7"
        ],
        "answer": 1,
        "why": "2 skips one iteration; 5 triggers break and ends the loop.",
        "tryit": "In main.c, change if (i == 5) break; to if (i == 4) break;. Predict every output line before choosing Run code. Compare the new Console lines with the starter. Why do both versions skip 2, and why does the changed version also leave out 4?",
        "input": "",
        "prediction": "Which visited i values print? Which value skips a print, and which stops the loop?"
      },
      "5": {
        "intro": "This starter classifies one guess. It checks that the input is an integer from 1 through 10, then reports success or asks for another try. In the practice, a loop reads more guesses and tells the player to guess higher or lower. Validate each guess and follow the actual chosen path; a machine prediction never changes the required C result.",
        "explanation": "The Input panel supplies text before Run code starts. <code>scanf(\"%d\", &amp;guess)</code> returns 1 when it stores an integer, 0 for a nonmatching token, or EOF if reading fails before the first conversion. The ampersand gives scanf the address where it should write. Part 2 explains addresses. Supply numeric tokens between −1000 and 1000. The game accepts guesses between 1 and 10. Later lessons show how to parse numbers of unknown size safely.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    int guess;\n    int result = scanf(\"%d\", &guess);\n    if (result != 1) {\n        puts(\"invalid input\");\n    } else if (guess < 1 || guess > 10) {\n        puts(\"out of range\");\n    } else if (guess == 7) {\n        puts(\"correct\");\n    } else {\n        puts(\"try again\");\n    }\n    return 0;\n}\n",
        "expected": "correct",
        "walkthrough": "With the sample input 7, scanf returns 1, the range check passes, and the equality branch prints correct. This starter prints invalid input for both a nonmatching token and empty Input. The chapter practice handles EOF separately. Check the conversion result before reading guess.",
        "pitfall": "A successful scanf conversion can leave trailing characters unread. For example, it can read 7 from 7x and leave the x. Use only the stated input bounds here. <a href=\"#/chapter/portable-c/8\">Part 7 shows checked text parsing</a>.",
        "question": "If scanf returns 0, is it valid to use guess as though a number was read?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "No assignment was made by that failed conversion. Handle the failure before using the destination.",
        "tryit": "Open Input. Replace 7 with 11 and predict the result before choosing Run code. Repeat with abc, empty Input and 5. For each attempt record whether scanf assigned guess, whether the range check was reached and passed, and the Console message. Then open the chapter practice to add repetition and higher or lower feedback.",
        "input": "7",
        "prediction": "What will happen with 7 in Input? What if the Input box is empty?"
      }
    },
    "practiceIntro": "The final example classifies one guess. The graded practice reads more guesses and handles EOF separately from an invalid token."
  },
  "functions": {
    "intro": "Give computations names so you can call them from other parts of a program. Follow arguments and return values, compare how long local objects exist, and test results independently of input and output. Return to the manual reading map to distinguish fixed parameters from a variable number of arguments.",
    "outcomes": [
      "Write a prototype, definition, and call with a clear return value.",
      "Explain parameter copies, local scope, and persistent static storage.",
      "Decompose and test small computations using representative boundaries.",
      "Read an ellipsis in a prototype, identify promoted argument types and test a bounded variadic contract."
    ],
    "practice": "functions",
    "topics": {
      "1": {
        "intro": "A function is a named piece of code that can receive values and return a result. A call supplies arguments, runs the function body and returns control to the caller.",
        "explanation": "A function definition includes its body. A declaration tells the compiler the function’s name and type. A prototype is a declaration that specifies parameter types. In <code>int twice(int value)</code>, value is the parameter, and int is both its type and the return type. The call <code>twice(21)</code> supplies the argument 21. In C17, use <code>void</code> in the parameter list to declare a function that takes no arguments. Return to <a href=\"#/chapter/first-program/6\">the manual reading map</a> and open <a href=\"#/manual/printf.3/SYNOPSIS\">printf(3), SYNOPSIS</a>. Its ellipsis (...) follows the fixed format parameter and allows additional arguments. The header <code>&lt;stdio.h&gt;</code> supplies the declaration. The <a href=\"#/manual/printf.3/LIBRARY\">LIBRARY</a> section names the standard C library (libc); the usual C compiler driver links it for this kind of program. Read the documented declaration rather than pasting Linux-specific annotations into a C17 program.",
        "code": "#include <stdio.h>\n\nint twice(int value) {\n    return value * 2;\n}\n\nint main(void) {\n    printf(\"%d\\n\", twice(21));\n    return 0;\n}\n",
        "expected": "42",
        "walkthrough": "The argument 21 initializes the parameter value. The body computes 42 and returns it. That return value becomes the argument passed to printf. Defining twice above main also declares it before the call; in a larger file, a prototype can appear first and the definition later.",
        "pitfall": "A function returning int needs a result on paths where the caller uses it. If twice reaches its closing brace without returning, using that result has undefined behavior. Read warnings about missing returns. The doubling examples use small arguments whose products fit in int.",
        "question": "What is the value of twice(4)?",
        "choices": [
          "4",
          "8",
          "It prints 4 itself"
        ],
        "answer": 1,
        "why": "The function returns 4 * 2. It does not print; printf in the caller handles output.",
        "tryit": "In main.c, cut the whole twice definition, including both braces. Put int twice(int value); in the old location above main. Paste the definition after main’s closing brace. Predict the result and choose Run code. Explain what the declaration tells the compiler before the call.",
        "input": "",
        "exampleTable": {
          "caption": "Read the interface of twice",
          "headings": [
            "Role",
            "Example"
          ],
          "rows": [
            [
              "Return type",
              "int"
            ],
            [
              "Function name",
              "twice"
            ],
            [
              "Parameter",
              "int value"
            ],
            [
              "Argument at the call",
              "21"
            ]
          ]
        },
        "prediction": "Which function computes 42 and which function prints it?",
        "extension": "Define int triple(int value) above main using twice as a pattern. Change the call inside printf to triple(21). Predict the output and run. Keep the argument small enough that multiplying by three fits in int.",
        "sourceTrace": {
          "title": "Follow the call and the return",
          "scope": "Follow the original main.c from the caller into twice and back. The model describes C values. Run code for the program’s actual output.",
          "stateLabels": [
            "Argument at the call",
            "Returned value"
          ],
          "steps": [
            {
              "line": 8,
              "what": "Evaluate twice(21) before printf can start.",
              "why": "printf needs the value returned from twice.",
              "output": "",
              "values": [
                "21",
                ""
              ]
            },
            {
              "line": 3,
              "what": "The call initializes the parameter value to 21.",
              "why": "A parameter is a local object the function body can use.",
              "output": "",
              "values": [
                "21",
                ""
              ]
            },
            {
              "line": 4,
              "what": "Evaluate value * 2 and return 42 to main.",
              "why": "The return statement supplies the result of the call expression.",
              "output": "",
              "values": [
                "21",
                "42"
              ]
            },
            {
              "line": 8,
              "what": "printf receives 42 and writes it to Console.",
              "why": "twice returns a value. The caller decides what to do with it.",
              "output": "42",
              "values": [
                "21",
                "42"
              ]
            }
          ]
        }
      },
      "2": {
        "intro": "C passes arguments by value: a parameter receives a value of its own. Assigning to that parameter does not replace the caller’s variable.",
        "explanation": "A function parameter is a separate object initialized from the argument value. Changing the parameter leaves the caller’s object unchanged. Return a result and assign it in the caller when the caller needs an update. Part 2 passes addresses so a function can access existing objects. Those addresses are also passed by value. For arguments corresponding to the ellipsis, C applies default argument promotions. A signed char or signed short becomes int; a float becomes double. Other small integer types follow the integer promotion rules, which can yield unsigned int if int cannot represent all their values. The receiving function needs a contract specifying which promoted types to retrieve. These rules describe C values; the machine-call model below illustrates a particular calling convention.",
        "code": "#include <stdio.h>\n\nint add_one(int value) {\n    value++;\n    return value;\n}\n\nint main(void) {\n    int original = 10;\n    int result = add_one(original);\n    printf(\"%d %d\\n\", original, result);\n    return 0;\n}\n",
        "expected": "10 11",
        "walkthrough": "value begins at 10 inside add_one, then becomes 11. original in main remains 10. result receives the returned 11. If you instead want original to hold 11, write original = add_one(original). This makes the data flow visible at the call site.",
        "pitfall": "Matching variable names do not create shared storage. A local variable or parameter named original in another function would still be a separate object.",
        "question": "Inside add_one, does value++ directly change main’s variable original?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "The increment changes the parameter copy. Only the returned result is given back.",
        "tryit": "Run the unchanged main.c. Insert original = result; immediately before printf. Predict and run, then name the statement that changed original. Open Editor tools and choose Restore starter. Replace the result initializer with add_one(20). Predict both numbers and check Console again.",
        "input": "",
        "prediction": "What will original and result hold after add_one returns?",
        "extension": "Restore the starter. Define add_two above main by adapting add_one. Change the call to add_two(original), predict both numbers, then run. Explain how main could store the returned result back into original."
      },
      "3": {
        "intro": "Where can you use the name count? When does its object exist? Scope answers the first question. Lifetime answers the second.",
        "explanation": "Scope is the region of source where a name is visible. Storage duration describes how long an object has storage. An ordinary local int has automatic storage duration. Each call creates a new instance for its block. A local static int has static storage duration and exists for the whole program run. Its name is still visible only within its scope. <a href=\"#/chapter/larger-programs/2\">Chapter 9 covers names and linkage across files</a>. A variadic function uses a local <code>va_list</code> from <code>&lt;stdarg.h&gt;</code> to track additional arguments. Start it with <code>va_start</code> and finish with <code>va_end</code> before the function returns. Each independent copy initialized with <code>va_copy</code> also needs its own <code>va_end</code>. The representation of a va_list is implementation-defined; use these operations rather than trying to inspect or assign its internals.",
        "code": "#include <stdio.h>\n\nint next_count(void) {\n    static int count = 0;\n    count++;\n    return count;\n}\n\nint main(void) {\n    printf(\"%d\\n\", next_count());\n    printf(\"%d\\n\", next_count());\n    return 0;\n}\n",
        "expected": "1\n2",
        "walkthrough": "The static count is initialized to zero before program startup. The first call increments it and returns 1. The second call uses that same object and returns 2. An ordinary local initialized to zero on each call would return 1 both times. A fresh run starts with a fresh static count.",
        "pitfall": "An ordinary local object’s lifetime ends when its block exits. <a href=\"#/chapter/allocation/1\">Part 2 explains why saving its address does not keep it alive</a>.",
        "question": "If next_count declares int count = 0 instead of static int count = 0, what does its second call return?",
        "choices": [
          "1",
          "2",
          "3"
        ],
        "answer": 0,
        "why": "The automatic local is initialized to zero again on each call.",
        "tryit": "In next_count in main.c, change static int count = 0; to int count = 0;. Keep both calls in main. Predict the two Console lines and choose Run code. Explain when a new count object is initialized. Choose Restore starter from Editor tools and run again.",
        "input": "",
        "prediction": "What does each call to next_count return, and what happens when you run the whole program again?",
        "exampleTable": {
          "caption": "Compare count in one program run",
          "headings": [
            "Declaration",
            "When initialized",
            "Call 1",
            "Call 2"
          ],
          "rows": [
            [
              "static int count = 0",
              "Before program startup",
              "1",
              "2"
            ],
            [
              "int count = 0",
              "Each call",
              "1",
              "1"
            ]
          ]
        },
        "extension": "With the static declaration restored, add a third identical printf call in main. Predict all three lines and run. Run the same version again to check when the sequence resets.",
        "sourceTrace": {
          "title": "Follow the shared count across calls",
          "scope": "The model follows the original static example in main.c. count is a C object here. Its storage location is left unspecified.",
          "stateLabels": [
            "Call",
            "Stored count"
          ],
          "steps": [
            {
              "line": 4,
              "what": "Before startup, initialize the static count to zero.",
              "why": "Static storage lasts throughout the program run.",
              "output": "",
              "values": [
                "Before main",
                "0"
              ]
            },
            {
              "line": 5,
              "what": "The first call increments count to 1.",
              "why": "The object exists before the call and will still exist after it returns.",
              "output": "",
              "values": [
                "First",
                "1"
              ]
            },
            {
              "line": 10,
              "what": "The first printf writes the returned 1.",
              "why": "The caller receives the integer result. count stays in the function’s scope.",
              "output": "1",
              "values": [
                "First",
                "1"
              ]
            },
            {
              "line": 5,
              "what": "The second call increments the same count to 2.",
              "why": "It starts from the value left by the first call.",
              "output": "1",
              "values": [
                "Second",
                "2"
              ]
            },
            {
              "line": 11,
              "what": "The second printf writes the returned 2.",
              "why": "The two calls shared one static count for this run.",
              "output": "1\n2",
              "values": [
                "Second",
                "2"
              ]
            }
          ]
        }
      },
      "4": {
        "intro": "Split a program into functions when each can do a clear job. Start with a calculation that accepts values and returns a result. Let the caller handle reading and printing.",
        "explanation": "A rectangle calculator needs two results. Give area and perimeter separate functions that receive width and height. The example supplies fixed dimensions. In the practice, main reads and validates dimensions between 1 and 100, then calls both helpers and formats their results. The format argument to printf tells it which additional arguments to retrieve. Here the two %d conversions require two int values; the callee has no general way to infer arbitrary argument types or their count. Read <a href=\"#/manual/printf.3/DESCRIPTION\">DESCRIPTION in printf(3)</a> to confirm the contract. Keep the fixed-signature calculation helpers and leave formatting in main. Later, the strings and pointers lessons explain format strings and the vprintf family in more detail.",
        "code": "#include <stdio.h>\n\nint area(int width, int height) {\n    return width * height;\n}\n\nint perimeter(int width, int height) {\n    return 2 * (width + height);\n}\n\nint main(void) {\n    int width = 3, height = 4;\n    printf(\"area=%d perimeter=%d\\n\",\n           area(width, height), perimeter(width, height));\n    return 0;\n}\n",
        "expected": "area=12 perimeter=14",
        "walkthrough": "With width 3 and height 4, area returns 12 and perimeter returns 14. Neither helper reads input or prints. Their results are ready before printf displays them. The C language leaves the order of the two argument evaluations unspecified. These helpers do not depend on each other, so either order gives the same result.",
        "pitfall": "A function name should reveal its result or effect. Document the valid input range too. Arithmetic inside a helper can still overflow when its inputs fall outside that range.",
        "question": "Which job belongs in main in this design?",
        "choices": [
          "Formatting the returned area and perimeter",
          "Calculating width * height",
          "Calculating 2 * (width + height)"
        ],
        "answer": 0,
        "why": "Keeping I/O at the boundary leaves the computation easy to call and test independently.",
        "tryit": "In main.c, change width from 3 to 5 and keep height at 4. Predict area= and perimeter= before choosing Run code. In Console, identify which result came from each helper. Implement both helpers in the chapter’s rectangle practice to test them at the supported bounds.",
        "input": "",
        "prediction": "What will each helper return for a 3 by 4 rectangle?"
      },
      "5": {
        "intro": "A function’s contract describes the result it should return for valid inputs. Test ordinary inputs and values near boundaries where its behavior changes.",
        "explanation": "For maximum(a, b), test a larger first argument, a larger second argument and equal arguments. Include negative values and zero. The <code>assert</code> macro from <code>&lt;assert.h&gt;</code> checks a condition when assertions are enabled. When the condition is false, the program reports a failure and terminates. Defining <code>NDEBUG</code> before including the header disables the checks. Keep input validation and required operations outside assertions. The next helper accepts a count followed by that many int arguments, each between 0 and 100. Counts from 0 through 4 are allowed. It returns -1 for an out-of-range count or value; callers must still supply the stated number and promoted type of arguments. The helper uses a copied va_list to validate all values, then reads the original list to compute the total. A bounded count alone cannot detect missing arguments.",
        "code": "#include <stdio.h>\n#include <assert.h>\n#include <stdarg.h>\n\nint maximum(int a, int b) {\n    if (a > b) return a;\n    return b;\n}\n\nint bounded_total(int count, ...) {\n    if (count < 0 || count > 4) return -1;\n    va_list values, check;\n    va_start(values, count);\n    va_copy(check, values);\n\n    int valid = 1;\n    for (int i = 0; i < count; i++) {\n        int value = va_arg(check, int);\n        if (value < 0 || value > 100) valid = 0;\n    }\n    va_end(check);\n\n    int total = 0;\n    if (valid) {\n        for (int i = 0; i < count; i++) {\n            total += va_arg(values, int);\n        }\n    }\n    va_end(values);\n    return valid ? total : -1;\n}\n\nint main(void) {\n    assert(maximum(5, 2) == 5);\n    assert(maximum(-3, 0) == 0);\n    assert(maximum(4, 4) == 4);\n    puts(\"checks passed\");\n    signed char small = 3;\n    short medium = 7;\n    printf(\"total=%d\\n\", bounded_total(2, small, medium));\n    printf(\"zero=%d\\n\", bounded_total(0));\n    printf(\"limit=%d\\n\", bounded_total(4, 100, 100, 100, 100));\n    printf(\"rejected=%d\\n\", bounded_total(5, 1, 2, 3, 4, 5));\n    printf(\"bad value=%d\\n\", bounded_total(2, 3, 101));\n    return 0;\n}\n",
        "expected": "checks passed\ntotal=10\nzero=0\nlimit=400\nrejected=-1\nbad value=-1",
        "walkthrough": "The assertions check (5, 2), (-3, 0) and (4, 4). With assertions enabled, the puts call runs only after all three pass. These cases give evidence for specific inputs. Inspect both return paths to explain why they work. In bounded_total, va_start initializes values after the fixed count parameter. va_copy initializes check at that same position. Each va_arg retrieves the next argument as the specified promoted type and advances only its own list. The check traversal accepts 3 and 7, and the second traversal retrieves them again. The signed char and short arguments have been promoted to int. The sum cannot exceed 400. The zero case reads no arguments, the invalid count returns before reading any, and the invalid value prevents the sum traversal. Both initialized lists are ended on every path. The two traversals are a teaching example; one pass would suffice for this sum.",
        "pitfall": "An output check can pass even if a program uses the wrong method. Explain the control flow and input constraints along with the tests you run. Never request a variadic argument of the wrong promoted type or read beyond supplied arguments. The count is a caller contract. Do not try mismatched calls to see what happens; their behavior can be undefined. The vprintf signature accepts a va_list instead of an ellipsis; forwarding format strings and their required types is revisited with pointers and strings.",
        "question": "Why should a required increment not be written inside assert?",
        "choices": [
          "An assertion can be disabled, so the required increment would be skipped",
          "assert evaluates the increment and then checks the result even when assertions are disabled",
          "assert guarantees that the increment cannot overflow"
        ],
        "answer": 0,
        "why": "Removing assertions must not remove behavior the program needs.",
        "tryit": "In main.c, add assert(maximum(-5, -2) == -2); immediately before puts. Predict whether the check passes, then choose Run code. Confirm checks passed in Console. Change the expected result to -5 and run again. Find the failed assertion in Compiler and execution messages. Console may keep the earlier successful output and label it as previous. Restore the expected result to -2 and run again. Then change small from 3 to 8 and medium from 7 to 4. Predict all five numeric output lines before running. For a different transfer, change the first bounded_total call to bounded_total(4, small, 0, medium, 9). Predict the total and run. Restore the starter to recover the original.",
        "input": "",
        "prediction": "Which of the original assertions exercises each return path? Predict the total, zero, limit, rejected and bad value lines before running. Which traversal reads each argument and which calls return an error?",
        "extension": "Restore the starter. Reverse a > b in maximum to a < b, run, and identify the first failed assertion. Repair the comparison. Include limits.h and add assert(maximum(INT_MIN, INT_MAX) == INT_MAX); before puts. Run it. Then add a test with the arguments reversed. For each test, name the return path it covers."
      }
    },
    "practiceIntro": "The rectangle practice separates calculation from input and output. The loops practice applies the same idea to a running sum. Keep their fixed parameter types: neither task needs an ellipsis. Use the boundary cases to check each helper independently."
  },
  "arrays-strings": {
    "intro": "Store values in arrays and represent text as a sequence of bytes ending in zero. Stay within the array bounds while you read and count bytes in one bounded ASCII line. Use the actual C manual to choose a formatted-output interface and check whether the result fits.",
    "outcomes": [
      "Traverse an array using its element count without stepping outside it.",
      "Distinguish string length, terminator, and destination capacity.",
      "Read a bounded ASCII line and count bytes and whitespace-delimited words.",
      "Read width, precision, length modifiers, return counts and buffer caveats in the formatted-output manual."
    ],
    "practice": "textstats",
    "topics": {
      "1": {
        "intro": "An array stores a fixed number of elements of one type in contiguous storage. Its valid indexes begin at zero and stop one before its element count.",
        "explanation": "The five ints in values occupy indexes 0 through 4. Index 5 is outside the array. <code>sizeof values</code> gives the size of the array in C bytes, and <code>sizeof values[0]</code> gives the size of one element. Divide the two sizes to get the number of elements. <a href=\"#/chapter/pointers/3\">Part 2 explains why functions often receive the length separately</a>. When printing count, use %zu because sizeof and count have type size_t. Open <a href=\"#/manual/printf.3/DESCRIPTION\">printf(3), DESCRIPTION</a> and find Length modifier: z matches size_t with an unsigned conversion such as u. Choose a conversion by the argument type, not by the number of digits you expect.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    int values[] = {1, 2, 3, 4, 5};\n    size_t count = sizeof values / sizeof values[0];\n    int total = 0;\n    for (size_t i = 0; i < count; i++) {\n        total += values[i];\n    }\n    printf(\"%d\\n\", total);\n    return 0;\n}\n",
        "expected": "15",
        "walkthrough": "The initializer determines a five-element array. sizeof gives a size in C bytes and returns size_t, an unsigned type for sizes. The loop uses i < count, so it visits each element once and stops when i reaches count. The values in this example sum to 15, which fits in int.",
        "pitfall": "Reading outside the array has undefined behavior. C gives no guaranteed result for that access. When debugging, inspect the index and the element count without reading past the array.",
        "question": "What is the last valid index of an array with five elements?",
        "choices": [
          "4",
          "5",
          "6"
        ],
        "answer": 0,
        "why": "The first element is at zero, so the last valid index is count - 1.",
        "tryit": "In main.c, replace {1, 2, 3, 4, 5} with {2, 4, 6}. Predict count, the visited indexes and total. Add printf(\"count=%zu\\n\", count); immediately before the existing printf. Choose Run code and compare the count and sum in Console. Explain why the loop condition needs no edit.",
        "input": "",
        "prediction": "Which indexes will the starter visit and what sum will it print?",
        "extension": "Restore the starter. Before the loop, assign count = 0; and predict the printed total. Run it. Explain how a program can represent an empty collection while the backing array still has space.",
        "sourceTrace": {
          "title": "Follow the indexes and running total",
          "scope": "The model follows the five-element starter. Use Run code to test a different initializer.",
          "stateLabels": [
            "Index",
            "Value read",
            "Total after the step"
          ],
          "steps": [
            {
              "line": 8,
              "what": "Read values[0] and add 1.",
              "why": "Index 0 is inside the array because count is 5.",
              "output": "",
              "values": [
                "0",
                "1",
                "1"
              ]
            },
            {
              "line": 8,
              "what": "Read values[1] and add 2.",
              "why": "The update advanced to the next element.",
              "output": "",
              "values": [
                "1",
                "2",
                "3"
              ]
            },
            {
              "line": 8,
              "what": "Read values[2] and add 3.",
              "why": "The sum now includes three elements.",
              "output": "",
              "values": [
                "2",
                "3",
                "6"
              ]
            },
            {
              "line": 8,
              "what": "Read values[3] and add 4.",
              "why": "The test still accepts this index.",
              "output": "",
              "values": [
                "3",
                "4",
                "10"
              ]
            },
            {
              "line": 8,
              "what": "Read values[4] and add 5.",
              "why": "Index 4 is the last element.",
              "output": "",
              "values": [
                "4",
                "5",
                "15"
              ]
            },
            {
              "line": 7,
              "what": "Stop when i reaches 5.",
              "why": "The condition is false, so the body makes no access at index 5.",
              "output": "",
              "values": [
                "5",
                "",
                "15"
              ]
            },
            {
              "line": 10,
              "what": "Print the total.",
              "why": "All five original values contributed once.",
              "output": "15",
              "values": [
                "",
                "",
                "15"
              ]
            }
          ]
        }
      },
      "2": {
        "intro": "A C string is a sequence of bytes ending with a zero byte called the null terminator. To use an array as a string, make sure it contains that terminator within its valid storage.",
        "explanation": "<code>char word[] = \"cat\";</code> creates four char elements. The first three store c, a and t. The fourth stores zero. <code>strlen(word)</code> counts bytes before the first zero. <code>sizeof word</code> gives the size of the declared array in C bytes. Calling strlen requires a terminated string within valid storage. Read <a href=\"#/manual/strlen.3/RETURN_VALUE\">strlen(3), RETURN VALUE</a>. It reports length without the terminating zero. The %s conversion also normally expects a terminated string. Precision such as %.2s limits the bytes printed from a valid ASCII string to two, while field width such as %5s sets a minimum display width. Neither changes the array capacity.",
        "code": "#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    char word[] = \"cat\";\n    printf(\"length=%zu capacity=%zu\\n\", strlen(word), sizeof word);\n    return 0;\n}\n",
        "expected": "length=3 capacity=4",
        "walkthrough": "strlen returns 3 because its count ends before the terminator. sizeof returns 4 because it measures the entire array. %zu prints a size_t result. Replacing one of the existing letters with a zero can shorten the string while the array still has the same capacity.",
        "pitfall": "The literal '\\0' is the zero character used as a terminator; '0' is the printable digit character. Confusing them changes the contents and can leave a buffer unterminated.",
        "question": "How much room is required to store the string \"cat\" including its terminator?",
        "choices": [
          "3 chars",
          "4 chars"
        ],
        "answer": 1,
        "why": "The three ASCII letters occupy three char elements. The zero terminator needs a fourth.",
        "tryit": "In main.c, insert word[1] = '\\0'; before printf. Predict the length= and capacity= fields, then choose Run code. Which quantity describes bytes before the terminator, and which includes all array storage?",
        "input": "",
        "prediction": "After adapting the starter, which can change first, the string length or the array capacity?",
        "exampleTable": {
          "caption": "Four bytes before and after word[1] becomes NUL",
          "headings": [
            "Index",
            "Original byte",
            "After the write"
          ],
          "rows": [
            [
              "0",
              "c",
              "c"
            ],
            [
              "1",
              "a",
              "NUL"
            ],
            [
              "2",
              "t",
              "t"
            ],
            [
              "3",
              "NUL",
              "NUL"
            ]
          ]
        },
        "extension": "Restore the starter and insert word[0] = '\\0'; just before printf. Predict length= and capacity=, then run. Explain where the first zero occurs and why the array still has four elements."
      },
      "3": {
        "intro": "Read text into an array without writing past its end. One fgets call reads a bounded portion of a line. A long line can require another call.",
        "explanation": "With line’s 32-byte capacity, <code>fgets</code> reads at most 31 input bytes. It keeps the newline if it reaches it before the limit and adds a zero terminator after the bytes read on success. It returns <code>NULL</code> when input ends before any bytes arrive, or if a read error occurs. Check that result before using the buffer. Part 2 explains the pointer result. Compare <a href=\"#/manual/fgets.3/RETURN_VALUE\">fgets(3), RETURN VALUE</a> with <a href=\"#/manual/printf.3/RETURN_VALUE\">printf(3), RETURN VALUE</a>. fgets returns a pointer or NULL. snprintf instead returns a count or a negative error. Both use a capacity including space for a zero terminator, but the return contracts differ; follow the actual function’s rule.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    char line[32];\n    if (fgets(line, sizeof line, stdin) == NULL) {\n        puts(\"no line\");\n        return 0;\n    }\n    printf(\"Read: %s\", line);\n    return 0;\n}\n",
        "expected": "Read: Ada Lovelace",
        "walkthrough": "Ada Lovelace and its newline occupy 13 input bytes. fgets copies them and appends a zero terminator at index 13. printf displays the string after Read: and relies on that input newline. If fgets returns NULL, the starter prints no line as a message and returns without using the buffer.",
        "pitfall": "The absence of a newline does not settle whether more text remains. A 31-byte chunk can end just before a newline or at the end of the input. Decide whether to read more, process a chunk, or reject a long line.",
        "question": "Can a successful fgets call return only part of a long line?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 0,
        "why": "The capacity bounds each read. A long logical line can need more than one read.",
        "tryit": "Clear Input and choose Run code. Find the no line message in Console. Paste 012345678901234567890123456789012345 into Input. Predict the number of digits the 32-byte buffer can store, then run. Count the digits after Read:. In the model, find the zero terminator’s index and the digits left unread.",
        "input": "Ada Lovelace\n",
        "prediction": "Where does the terminator go when the first read fills the available space?",
        "extension": "Compare three Input values using the buffer model after each run. Enter 012345678901234567890123456789 followed by Enter, then add a 0 before the newline, then remove the newline. Check whether the newline was copied, left unread, or absent from Input. The text printed in Console can hide that distinction."
      },
      "4": {
        "intro": "String functions have different contracts. Compare two terminated strings, write into a bounded destination, or convert numeric text. Read the result of each call before using it.",
        "explanation": "<code>strcmp</code> compares terminated strings by their unsigned byte values. It returns zero for equal contents, a negative value if the first differs with a smaller byte, and a positive value if it differs with a larger byte. The example uses <code>snprintf</code> to write into copy and checks its result before reading the buffer. The next call uses <code>strtol</code> to convert text to a long. Follow its checks now, then revisit the pointer notation in Part 2. Open <a href=\"#/manual/printf.3/SYNOPSIS\">printf(3), SYNOPSIS</a> to identify snprintf in stdio.h, then <a href=\"#/manual/printf.3/DESCRIPTION\">DESCRIPTION</a> for Field width, Precision and Length modifier. For a narrow ASCII string, %5.3s prints at most three source bytes and pads to at least five output bytes. A width smaller than the converted field does not truncate it. The l length modifier in %ld matches long, the type returned by strtol. This starter instead prints the checked int conversion with %d. The return value counts the bytes that would have been written without the capacity limit, excluding the zero terminator. For nonzero capacity, a nonnegative result at least as large as capacity means the whole formatted result does not fit. Read <a href=\"#/manual/printf.3/RETURN_VALUE\">RETURN VALUE</a> and <a href=\"#/manual/printf.3/CAVEATS\">CAVEATS</a>.",
        "code": "#include <stdio.h>\n#include <string.h>\n#include <stdlib.h>\n#include <errno.h>\n#include <limits.h>\n\nint main(void) {\n    char copy[8];\n    int written = snprintf(copy, sizeof copy, \"%s\", \"Ada\");\n    if (written < 0 || (size_t)written >= sizeof copy) {\n        puts(\"copy did not fit\");\n        return 0;\n    }\n    printf(\"same=%d copy=%s\\n\", strcmp(copy, \"Ada\") == 0, copy);\n\n    char text[] = \"42\";\n    char *end;\n    errno = 0;\n    long parsed = strtol(text, &end, 10);\n    if (errno == ERANGE || end == text || *end != '\\0' ||\n        parsed < INT_MIN || parsed > INT_MAX) {\n        puts(\"invalid integer\");\n    } else {\n        printf(\"number=%d\\n\", (int)parsed);\n    }\n    return 0;\n}\n",
        "expected": "same=1 copy=Ada\nnumber=42",
        "walkthrough": "Ada uses four bytes including its terminator and fits in copy[8]. The first line reports same=1 and copy=Ada. The numeric conversion resets errno and calls strtol with base 10. ERANGE signals a long-range error. If end equals text, no conversion occurred. If the byte at end is nonzero, text remains. The last comparisons reject a value outside int’s range. This policy accepts leading whitespace and a sign, and rejects trailing text.",
        "pitfall": "A numeric prefix is only part of the input. The parser rejects 42x because x remains. A bounded copy can still truncate the intended text. Check for a negative snprintf result before treating its return value as a byte count. Do not append by using the destination array as a source argument to snprintf: overlapping source and destination objects make that call undefined. Keep the buffers separate. <a href=\"#/manual/printf.3/BUGS\">BUGS</a> explains why unbounded sprintf is a poor choice when output can exceed storage. Use an authored format and pass variable text as a matching %s argument. The later pointer lessons revisit restrict and forwarding a va_list to vsnprintf.",
        "question": "What does strcmp(a, b) == 0 mean for two valid strings?",
        "choices": [
          "They have equal contents",
          "They use the same storage address"
        ],
        "answer": 0,
        "why": "strcmp compares the bytes in the strings. The two arrays can have equal contents at different addresses.",
        "tryit": "In main.c, replace the text initializer \"42\" with \"42x\". Predict the line after same= and choose Run code. Find invalid integer. Repeat with \"\". Identify the guard that rejects each input.",
        "input": "",
        "exampleTable": {
          "caption": "Read the result before using the output",
          "headings": [
            "Call",
            "Result to check"
          ],
          "rows": [
            [
              "strcmp",
              "Zero means equal contents."
            ],
            [
              "snprintf",
              "A negative result reports a failure. Otherwise the result counts bytes the call would write, excluding NUL. A count at least as large as capacity signals truncation."
            ],
            [
              "strtol",
              "The long result comes with an end position. Check conversion, range and trailing text before casting."
            ]
          ]
        },
        "prediction": "Should this parser accept a number with a trailing letter? Before the extension, predict what a five-byte field containing at most three bytes of Ada Lovelace needs including the terminator.",
        "extension": "Restore the starter. In the snprintf call only, change \"Ada\" to \"1234567\". Predict whether the copy fits and run. Change the same string to \"12345678\" and run again. Explain which count reaches the buffer capacity and why the second version prints copy did not fit. Restore the starter again. Replace the line int written = snprintf(copy, sizeof copy, \"%s\", \"Ada\"); with two lines: char format[] = \"%5.3s\"; and int written = snprintf(copy, sizeof copy, format, \"Ada Lovelace\");. This format is fixed in the source code, not read from Input. Before the if (written < 0 ... guard, add printf(\"written=%d capacity=%zu\\n\", written, sizeof copy);. Predict the count, padding and fit, then run. Change only the format to \"%2.3s\" and predict whether the smaller width cuts off text. Finally change it to \"%8.3s\" and predict whether the count reaches capacity. Compare Console after each run and restore the starter. With the starter restored, change printf(\"number=%d\\n\", (int)parsed); to printf(\"number=%ld\\n\", parsed);. Predict and run, then restore again. The guard still rejects values outside the int range."
      },
      "5": {
        "intro": "The starter counts words in the first input line. The chapter practice also counts bytes. Decide which bytes count and when a new word begins before changing either counter.",
        "explanation": "The exercise accepts ASCII text without embedded zero bytes, with up to 127 bytes before the first newline. Count every byte before that newline, including spaces and tabs. A word is a consecutive run of non-whitespace bytes. The in_word flag starts false. Whitespace clears it. A non-whitespace byte starts a new word only when the flag is false. Cast each char to unsigned char before calling isspace so negative char values are not passed as arguments. The words counter is int, so its output uses %d. A byte count obtained with sizeof or strlen is size_t and uses %zu. The format is part of the program; text read from Input stays data. See the format argument and conversion descriptions in <a href=\"#/manual/printf.3/DESCRIPTION\">printf(3)</a>.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\n#include <ctype.h>\n\nint main(void) {\n    char line[128];\n    int words = 0;\n    bool in_word = false;\n    if (fgets(line, sizeof line, stdin) != NULL) {\n        for (size_t i = 0; line[i] != '\\0' && line[i] != '\\n'; i++) {\n            if (isspace((unsigned char)line[i])) {\n                in_word = false;\n            } else if (!in_word) {\n                words++;\n                in_word = true;\n            }\n        }\n    }\n    printf(\"words=%d\\n\", words);\n    return 0;\n}\n",
        "expected": "words=3",
        "walkthrough": "For C is fun, C begins a word and the following space clears in_word. The i begins another word. The s stays in that word. The next space clears the flag and f begins the third word. Repeated spaces while the flag is false leave the count unchanged. The starter prints words=3. The chapter practice also counts the bytes before the newline.",
        "pitfall": "The counting rule applies to ASCII bytes. At exactly 127 bytes before a newline, the buffer can hold all 127 bytes plus the zero terminator while leaving the newline unread. Longer lines need a separate reading policy. <a href=\"#/chapter/portable-c/7\">Part 7 covers encodings and byte classification</a>.",
        "question": "Counting each run of non-whitespace characters as one word, how many words are in \"  C   lab  \"?",
        "choices": [
          "2",
          "3",
          "Every space creates a word"
        ],
        "answer": 0,
        "why": "A non-whitespace character starts a word only when in_word is false, including at the beginning of input.",
        "tryit": "Replace Input with one   two, using three spaces. Predict words= and choose Run code. Try three spaces by themselves, then empty Input. Explain why both give zero words. In the practice, add a byte counter and check that one   two contains nine bytes and two words.",
        "input": "C is fun\n",
        "prediction": "What changes when spaces repeat between two words?",
        "sourceTrace": {
          "title": "Follow each byte in C is fun",
          "scope": "The model shows the original ASCII input. Use Run code to check different input.",
          "stateLabels": [
            "Index",
            "Byte",
            "in_word after the step",
            "words"
          ],
          "steps": [
            {
              "line": 14,
              "what": "C starts the first word.",
              "why": "in_word was false before the C.",
              "output": "",
              "values": [
                "0",
                "C",
                "true",
                "1"
              ]
            },
            {
              "line": 12,
              "what": "The space clears in_word.",
              "why": "Whitespace ends the current word.",
              "output": "",
              "values": [
                "1",
                "Space",
                "false",
                "1"
              ]
            },
            {
              "line": 14,
              "what": "i starts the second word.",
              "why": "The preceding space cleared in_word.",
              "output": "",
              "values": [
                "2",
                "i",
                "true",
                "2"
              ]
            },
            {
              "line": 13,
              "what": "s continues the second word.",
              "why": "in_word is already true, so the new-word branch does not run.",
              "output": "",
              "values": [
                "3",
                "s",
                "true",
                "2"
              ]
            },
            {
              "line": 12,
              "what": "The second space clears in_word.",
              "why": "The following non-whitespace byte can begin a word.",
              "output": "",
              "values": [
                "4",
                "Space",
                "false",
                "2"
              ]
            },
            {
              "line": 14,
              "what": "f starts the third word.",
              "why": "The flag was false at the start of the step.",
              "output": "",
              "values": [
                "5",
                "f",
                "true",
                "3"
              ]
            },
            {
              "line": 13,
              "what": "u continues the third word.",
              "why": "in_word is already true.",
              "output": "",
              "values": [
                "6",
                "u",
                "true",
                "3"
              ]
            },
            {
              "line": 13,
              "what": "n continues the third word.",
              "why": "The count stays the same until a new word starts.",
              "output": "",
              "values": [
                "7",
                "n",
                "true",
                "3"
              ]
            },
            {
              "line": 10,
              "what": "The loop stops at the newline.",
              "why": "Neither the newline nor the later zero is a word byte.",
              "output": "",
              "values": [
                "8",
                "Newline",
                "true",
                "3"
              ]
            },
            {
              "line": 19,
              "what": "The program prints the total.",
              "why": "Three transitions began a word.",
              "output": "words=3",
              "values": [
                "",
                "",
                "true",
                "3"
              ]
            }
          ]
        }
      }
    },
    "practiceIntro": "Count all bytes before the first newline, including spaces and tabs. Each consecutive run of non-whitespace bytes counts as one word. Preserve the required output format when implementing the counters. Choose the conversion for each variable’s type and check the documentation if unsure."
  }
};
