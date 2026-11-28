window.PART_ONE = {
  "first-program": {
    "intro": "Write and run your first C program. Learn how to change its output, fix a compiler error and look up a function in the documentation.",
    "outcomes": [
      "Describe how Run code turns C source into a running program.",
      "Write a valid main and format a short output message.",
      "Use the first compiler error to repair a missing semicolon and optionally export your source file.",
      "Find a function reference, identify its contract, and verify a documented result."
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
        "afterRun": "Your source is text. Preprocessing handles instructions such as <code>#include</code>. Compilation translates the prepared C for a target. Linking connects that translation to library routines, which are reusable pieces of code. The browser runner builds a WebAssembly program that it can run on your device. <a href=\"#/chapter/larger-programs\">Chapter 9 covers these build steps in more detail</a>."
      },
      "2": {
        "intro": "Your code starts in main in the programs you run here. How does changing the order of two calls change the output?",
        "explanation": "<code>int main(void)</code> defines a function, a named group of instructions. Here <code>main</code> takes no arguments and returns an integer status. The braces surround its body. A call such as <code>printf(...);</code> is a statement, an instruction that ends with a semicolon in this case. A <code>//</code> comment extends to the end of the line. A <code>/* ... */</code> comment can span several lines and ends at <code>*/</code>. Comments explain the code to a reader. <a href=\"#/chapter/functions\">Chapter 4 explains functions and return values in more depth</a>.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    // Print two messages, in order.\n    printf(\"First\\n\");\n    printf(\"Second\\n\");\n    return 0;\n}\n",
        "expected": "First\nSecond",
        "walkthrough": "The first printf completes before the second call is reached. Each string contains a newline, so the two calls produce two lines. Returning 0 tells the environment that the program completed successfully. It is a status, not a request to print the number zero.",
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
        "walkthrough": "The first argument to <code>printf</code> is the format string. Its ordinary text is copied to the output. In the first call, <code>%d</code> uses the <code>int</code> argument <code>3</code> and prints its decimal digits. In the second call, <code>%%</code> writes one percent sign without using an additional argument. Both calls specify a newline with <code>\\n</code>. <a href=\"#/chapter/values/1\">Chapter 2 introduces more types and formats</a>.",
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
        "extension": "Add a third line by writing one more printf call before return 0. Use an integer argument for 2 and print exactly Ready: 2%. Choose Run code and check the third line in Console."
      },
      "4": {
        "intro": "A diagnostic is a message from the build tools about your code. When a build fails, read the first error, find the source location it reports and make one small correction.",
        "explanation": "The starter is valid. Removing the semicolon after <code>printf(\"Hello\\n\")</code> makes the statement incomplete. A compiler might point at the missing semicolon or at the next line, where it discovers the statement is unfinished. A warning draws attention to suspicious code that may still build. A missing function definition can cause an error during linking.",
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
        "pitfall": "The inline runner supports a small set of services. For lessons using Linux processes, sockets or threads, choose <strong>Open Browser Linux</strong>. See the <a href=\"#/setup\">execution and setup guide</a> for the two environments.",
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
        "explanation": "A function reference explains its contract. It tells you which header to include, which arguments to pass, what result to expect and how failure is reported. Start with one question. What does <code>printf</code> return? C17 is this course’s language baseline. Check the manual’s STANDARDS section before relying on a feature from POSIX or Linux.",
        "guide": [
          {
            "title": "Look up the return value",
            "body": "In the lesson, choose Open printf(3) and select RETURN VALUE in Manual section. In Browser Linux, open the same entry with man 3 printf and search for RETURN VALUE. Look up what a successful call returns and how the function reports failure.",
            "command": "man 3 printf"
          },
          {
            "title": "Predict and check",
            "body": "Predict the return value for Hi! followed by a newline, then run the unchanged example and look for count= in the output. Change Hi! to C%%, keeping the newline, and predict the count before running again."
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
        "intro": "C integer types represent finite ranges. Arithmetic on unsigned int wraps modulo one more than UINT_MAX. If an ordinary int calculation produces a value outside its range, C leaves the behavior undefined.",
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
          "headings": ["Start", "Subtract", "Wrapped value"],
          "rows": [["0", "1", "15"], ["0", "2", "14"]]
        },
        "prediction": "Will subtracting one from unsigned zero make the comparison true?"
      }
    },
    "practiceIntro": "Calculate an integer total and a fractional share from the same amount."
  },
  "control-flow": {
    "intro": "Choose which statements run and repeat work with loops. Combine decisions and repetition in the practice by writing a guessing game with a bounded input contract.",
    "outcomes": [
      "Trace branch conditions and short-circuit guards.",
      "Explain loop initialization, condition, update, break, and continue.",
      "Handle successful conversion, invalid input, and EOF in the supplied scaffold."
    ],
    "practice": "guess",
    "topics": {
      "1": {
        "intro": "A decision chooses which statements run. In a numeric condition, zero is false and a nonzero value is true. A comparison can make the rule explicit.",
        "explanation": "<code>if</code> runs its body when the condition is true. <code>else</code> runs the alternative when it is false. Put braces around both bodies. <code>switch</code> chooses a starting case by matching an integer value. <code>break</code> exits the switch. <code>default</code> handles values that match no case.",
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
        "intro": "Combine two conditions with && when both must be true, or || when either can be true. Use ! to reverse a truth value. These operators can skip a later expression when the first result is enough.",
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
        "intro": "A loop repeats work while a condition permits it. Identify the initial state, continuation condition, update, and body before reasoning about its output.",
        "explanation": "A <code>for</code> loop initializes once, tests its condition, then runs the body and update when the condition is true. It tests again after each update. A <code>while</code> loop also tests before its body. Its update is usually in the body. A <code>do</code>–<code>while</code> loop tests after its body, so it runs at least once. Trace the condition and updates to see why a loop stops.",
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
        "intro": "break ends a loop early. continue skips the rest of the current iteration. Follow the loop to see which numbers print and where it stops.",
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
        "intro": "This starter classifies one guess. It checks that the input is an integer from 1 through 10, then reports success or asks for another try. In the practice, a loop reads more guesses and tells the player to guess higher or lower.",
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
    "intro": "Give computations names and interfaces. Learn how calls pass values, how local state behaves, and how to test a function separately from input and output.",
    "outcomes": [
      "Write a prototype, definition, and call with a clear return value.",
      "Explain parameter copies, local scope, and persistent static storage.",
      "Decompose and test small computations using representative boundaries."
    ],
    "practice": "functions",
    "topics": {
      "1": {
        "intro": "A function packages a computation behind a name, parameter list, and return type. Calling it supplies argument values; execution enters its body and later returns to the caller.",
        "explanation": "A definition includes the body. A declaration or prototype describes the interface so a caller can be checked before the definition is encountered. In <code>int twice(int value)</code>, value is a parameter local to the function and the result type is int. The call <code>twice(21)</code> supplies 21 as an argument. A return expression computes the value delivered to the caller. Write void in the parameter list of a C17 function that accepts no arguments.",
        "code": "#include <stdio.h>\n\nint twice(int value) {\n    return value * 2;\n}\n\nint main(void) {\n    printf(\"%d\\n\", twice(21));\n    return 0;\n}\n",
        "expected": "42",
        "walkthrough": "The argument 21 initializes the parameter value. The body computes 42 and returns it. That return value becomes the argument passed to printf. Defining twice above main also declares it before the call; in a larger file, a prototype can appear first and the definition later.",
        "pitfall": "A return type is a contract. A function that promises an int must provide an appropriate result on every normal path where its caller uses that result. Compiler warnings help detect missing returns.",
        "question": "What is the value of twice(4)?",
        "choices": [
          "4",
          "8",
          "It prints 4 itself"
        ],
        "answer": 1,
        "why": "The function returns 4 * 2. It does not print; printf in the caller handles output.",
        "tryit": "In main.c, replace the definition of twice above main with int twice(int value); and place the original definition below main. Choose Run code. Does Console still print 42? What information does main get from the prototype?",
        "input": ""
      },
      "2": {
        "intro": "C passes arguments by value: a parameter receives a value of its own. Assigning to that parameter does not replace the caller’s variable.",
        "explanation": "Think of the call as initializing a new local parameter from the argument. The parameter and the caller’s object then have separate identities. If a caller needs a computed result, return it and assign it explicitly. Later, pointers let functions access objects through addresses, but those pointer arguments are also passed by value. That is an extension of this rule, not an exception to it.",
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
        "tryit": "In main.c, insert original = result; above printf. Choose Run code. Compare both Console numbers with 10 11. Which assignment changes the caller’s variable?",
        "input": ""
      },
      "3": {
        "intro": "Scope determines where a name can be used. Lifetime determines when its object exists. These ideas are related, but they answer different questions.",
        "explanation": "An automatic local object normally exists for the execution of its block. A static local object keeps its stored value for the entire program while its name remains local to that scope. A name declared in an inner block can hide a name from an outer block, which is called shadowing. Use distinct names when hiding would confuse a reader. File-scope objects and linkage receive a fuller treatment in the multi-file chapter.",
        "code": "#include <stdio.h>\n\nint next_count(void) {\n    static int count = 0;\n    count++;\n    return count;\n}\n\nint main(void) {\n    printf(\"%d\\n\", next_count());\n    printf(\"%d\\n\", next_count());\n    return 0;\n}\n",
        "expected": "1\n2",
        "walkthrough": "The static object count is initialized once and survives the first return. The second call therefore increments 1 to 2. If count were an ordinary local initialized to zero on each call, both calls would return 1. Persistent state can be useful, but it makes calls depend on history and can later require synchronization.",
        "pitfall": "Do not return the address of an ordinary local variable for later use: its lifetime ends when the relevant block exits. Part 2 makes that memory rule concrete with pointer examples.",
        "question": "If next_count declares int count = 0 instead of static int count = 0, what does its second call return?",
        "choices": [
          "1",
          "2",
          "3"
        ],
        "answer": 0,
        "why": "The automatic local is initialized to zero again on each call.",
        "tryit": "In next_count in main.c, replace static int count = 0; with int count = 0;. Choose Run code again without editing the two calls. Why does Console print 1 twice instead of 1 then 2?",
        "input": ""
      },
      "4": {
        "intro": "Decomposition separates a program into pieces with clear responsibilities. Begin with a computation that accepts values and returns a result, keeping input and printing outside it.",
        "explanation": "A rectangle calculator can separate area from perimeter. Each function then has a small contract: nonnegative, suitably bounded dimensions enter, and a numeric result comes back. main can validate input, call the functions, and format the result. This is easier to reason about than a helper that reads input, changes unrelated state, calculates, and prints all at once. Splitting into functions is useful when it clarifies an interface, not merely to make every function tiny.",
        "code": "#include <stdio.h>\n\nint area(int width, int height) {\n    return width * height;\n}\n\nint perimeter(int width, int height) {\n    return 2 * (width + height);\n}\n\nint main(void) {\n    int width = 3, height = 4;\n    printf(\"area=%d perimeter=%d\\n\",\n           area(width, height), perimeter(width, height));\n    return 0;\n}\n",
        "expected": "area=12 perimeter=14",
        "walkthrough": "The two helper calls depend only on their parameters and do not change shared state, so their unspecified argument evaluation order is harmless here. Both results are ready when printf formats them. In the chapter exercise, dimensions are restricted to 1 through 100 so the integer operations stay comfortably within the required range.",
        "pitfall": "A function name should reveal its result or effect. Also document input constraints: moving a multiplication into a helper does not remove its overflow risks.",
        "question": "In the rectangle calculator, which responsibility belongs in main rather than the area helper?",
        "choices": [
          "Formatting the final output",
          "Making area read from stdin"
        ],
        "answer": 0,
        "why": "Keeping I/O at the boundary leaves the computation easy to call and test independently.",
        "tryit": "In main.c, change width from 3 to 5, leaving height at 4. Choose Run code. Compare area= and perimeter= in Console. Which function multiplies the dimensions and which adds them?",
        "input": ""
      },
      "5": {
        "intro": "Testing a function means checking its result against its contract for representative inputs. Include ordinary cases and the boundaries where a condition changes behavior.",
        "explanation": "For a maximum-of-two function, try a first argument that is larger, a second argument that is larger, and equal arguments. Negative values and zero exercise cases that positive-only checks miss. <code>assert</code> from <code>&lt;assert.h&gt;</code> checks a programmer expectation while assertions are enabled. It is not a replacement for validating external input, and compiling with NDEBUG removes assertions. Never put required side effects into an assertion.",
        "code": "#include <stdio.h>\n#include <assert.h>\n\nint maximum(int a, int b) {\n    if (a > b) return a;\n    return b;\n}\n\nint main(void) {\n    assert(maximum(5, 2) == 5);\n    assert(maximum(-3, 0) == 0);\n    assert(maximum(4, 4) == 4);\n    puts(\"checks passed\");\n    return 0;\n}\n",
        "expected": "checks passed",
        "walkthrough": "All calls are pure computations. An incorrect result would stop the assertion-enabled program at the failed expectation. The final line is reached only after the checks pass. These three tests are useful evidence, not a proof for every possible pair of ints. The function’s two return paths also need to be understood.",
        "pitfall": "An output check can pass even when the intended technique was not used. Combine tests with an explanation of the control flow and constraints, rather than treating a green result as the whole learning goal.",
        "question": "Why should a required increment not be written inside assert?",
        "choices": [
          "Assertions can be removed by NDEBUG",
          "assert always runs twice"
        ],
        "answer": 0,
        "why": "Removing assertions must not remove behavior the program needs.",
        "tryit": "In main.c, add assert(maximum(-5, -2) == -2); before puts. Choose Run code and check for checks passed. Then use -5 as the expected value and run again. What evidence tells you the compiler succeeded but an assertion stopped the program?",
        "input": ""
      }
    }
  },
  "arrays-strings": {
    "intro": "Represent collections and text without losing track of bounds. Finish Part 1 by processing one line of input with an explicit buffer size and a clear definition of a word.",
    "outcomes": [
      "Traverse an array using its element count without stepping outside it.",
      "Distinguish string length, terminator, and destination capacity.",
      "Read a bounded line and count ASCII characters and whitespace-delimited words."
    ],
    "practice": "textstats",
    "topics": {
      "1": {
        "intro": "An array stores a fixed number of elements of one type in contiguous storage. Its valid indexes begin at zero and stop one before its element count.",
        "explanation": "An array of five ints has valid indexes 0 through 4. Accessing element 5 is outside the array, even if the program appears to continue. C does not automatically check these bounds. When the actual array declaration is in scope, sizeof array divided by sizeof array[0] gives its element count. That technique does not recover a count from a function parameter that has adjusted to a pointer; pass lengths explicitly when Part 2 introduces those interfaces.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    int values[] = {1, 2, 3, 4, 5};\n    size_t count = sizeof values / sizeof values[0];\n    int total = 0;\n    for (size_t i = 0; i < count; i++) {\n        total += values[i];\n    }\n    printf(\"%d\\n\", total);\n    return 0;\n}\n",
        "expected": "15",
        "walkthrough": "The initializer determines a five-element array. sizeof reports sizes in bytes and produces size_t, a standard unsigned size type. The loop uses i < count, so it visits each element once without reaching the invalid index count. The total fits in int for these particular data values.",
        "pitfall": "An out-of-bounds read is not a legitimate way to inspect what happens to be nearby. It has undefined behavior. When debugging, inspect both the index and the length that is supposed to constrain it.",
        "question": "What is the last valid index of an array with five elements?",
        "choices": [
          "4",
          "5",
          "6"
        ],
        "answer": 0,
        "why": "The first element is at zero, so the last valid index is count - 1.",
        "tryit": "In main.c, replace {1, 2, 3, 4, 5} with {2, 4, 6}. Choose Run code and read the new sum in Console. Why does the loop visit just three indices without changing its bound?",
        "input": ""
      },
      "2": {
        "intro": "A C string is a sequence of characters terminated by a zero byte. A character array can hold a string, but an arbitrary character array is not automatically terminated.",
        "explanation": "The initializer <code>char word[] = \"cat\";</code> reserves four elements: c, a, t, and the terminating zero. <code>strlen</code> counts characters before the first zero; sizeof word reports the storage size of this declared array. strlen requires a valid terminated string and may otherwise read outside the object. String length and available buffer capacity are different quantities that must be tracked deliberately.",
        "code": "#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    char word[] = \"cat\";\n    printf(\"length=%zu capacity=%zu\\n\", strlen(word), sizeof word);\n    return 0;\n}\n",
        "expected": "length=3 capacity=4",
        "walkthrough": "strlen returns 3 because the terminator is not part of the text. sizeof reports 4 bytes because the char array includes it. %zu is the printf conversion for size_t. Replacing the first character with a zero would make the string empty while leaving the array’s capacity unchanged.",
        "pitfall": "The literal '\\0' is the zero character used as a terminator; '0' is the printable digit character. Confusing them changes the contents and can leave a buffer unterminated.",
        "question": "How much room is required to store the string \"cat\" including its terminator?",
        "choices": [
          "3 chars",
          "4 chars"
        ],
        "answer": 1,
        "why": "Three text characters plus one zero terminator require four char elements.",
        "tryit": "In main.c, insert word[1] = '\\0'; before printf. Predict the length= and capacity= fields, then choose Run code. Which quantity describes bytes before the terminator, and which includes all array storage?",
        "input": ""
      },
      "3": {
        "intro": "Reading a complete line is often more useful than reading a whitespace-delimited word. fgets accepts a destination buffer and its capacity, limiting how much it writes.",
        "explanation": "With a positive capacity of at least two, fgets reads at most capacity minus one characters, keeps a newline if it fits, and appends a zero terminator on success. It returns NULL when it cannot return a string, such as end-of-input before any characters. It can also return a partial line when the buffer fills first. Check its result before using the buffer, and do not assume every successful call consumed a whole logical line.",
        "code": "#include <stdio.h>\n\nint main(void) {\n    char line[32];\n    if (fgets(line, sizeof line, stdin) == NULL) {\n        puts(\"no line\");\n        return 0;\n    }\n    printf(\"Read: %s\", line);\n    return 0;\n}\n",
        "expected": "Read: Ada Lovelace",
        "walkthrough": "The sample input contains a space, which fgets retains. Because it also retains the trailing newline, printf does not add a second one. The result check avoids reading uninitialized line contents when no input exists. The capacity here is a small fixed array size, which fits the int parameter expected by fgets.",
        "pitfall": "Truncation needs an explicit policy: reject a long line, collect its remaining pieces, or intentionally work on chunks. This example reads one chunk; it is not a complete line-reading library.",
        "question": "Can a successful fgets call return only part of a long line?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 0,
        "why": "The capacity bounds each read. A long logical line can need more than one read.",
        "tryit": "Open Input and clear the supplied text. Choose Run code and look for no line in Console. Then put 012345678901234567890123456789012345 in Input and run again. Count the digits after Read: and explain where the remaining byte of the 32-byte array goes.",
        "input": "Ada Lovelace\n"
      },
      "4": {
        "intro": "String operations need both a valid terminator and an understanding of destination capacity. Use library functions according to their contracts rather than assuming the names imply safety.",
        "explanation": "<code>strcmp</code> compares string contents and promises a negative, zero, or positive result. The == operator does not compare string contents. A copy also needs enough destination capacity, including the terminator. snprintf reports how many characters it would have written, so a result at least as large as the capacity signals truncation. For numeric text, strtol supplies both a long result and the location where conversion stopped. That location is stored in a pointer named end; Part 2 explains the address mechanics. Here, follow the library contract to detect empty conversions, unwanted suffixes, and range failures.",
        "code": "#include <stdio.h>\n#include <string.h>\n#include <stdlib.h>\n#include <errno.h>\n#include <limits.h>\n\nint main(void) {\n    char copy[8];\n    int written = snprintf(copy, sizeof copy, \"%s\", \"Ada\");\n    if (written < 0 || (size_t)written >= sizeof copy) {\n        puts(\"copy did not fit\");\n        return 0;\n    }\n    printf(\"same=%d copy=%s\\n\", strcmp(copy, \"Ada\") == 0, copy);\n\n    char text[] = \"42\";\n    char *end;\n    errno = 0;\n    long parsed = strtol(text, &end, 10);\n    if (errno == ERANGE || end == text || *end != '\\0' ||\n        parsed < INT_MIN || parsed > INT_MAX) {\n        puts(\"invalid integer\");\n    } else {\n        printf(\"number=%d\\n\", (int)parsed);\n    }\n    return 0;\n}\n",
        "expected": "same=1 copy=Ada\nnumber=42",
        "walkthrough": "Ada fits in eight chars including its terminator, so the copy and comparison succeed. For the numeric text, reset errno before calling strtol with base 10. ERANGE signals a long-range failure. end == text means no conversion occurred, while *end != '\\0' rejects an unconsumed suffix. Finally, check the int range before casting. Leading whitespace is accepted by strtol; this example deliberately rejects trailing whitespace or any other suffix. The address notation is introduced here as library scaffolding and developed fully in Part 2.",
        "pitfall": "A successful prefix conversion is not necessarily a valid whole input: \"42x\" begins with a number but fails this parser’s policy. Do not replace these checks with atoi, which does not provide the same error information. Likewise, a bounded copy can still truncate meaningful text, and strcmp need not return exactly -1 or 1.",
        "question": "What does strcmp(a, b) == 0 mean for two valid strings?",
        "choices": [
          "They have equal contents",
          "They use the same storage address"
        ],
        "answer": 0,
        "why": "strcmp compares the characters, not whether both expressions designate the same array.",
        "tryit": "In main.c, change char text[] = \"42\"; to char text[] = \"42x\";. Choose Run code and find invalid integer after same= and copy=. What does the end pointer show about the conversion? Try an empty string next.",
        "input": ""
      },
      "5": {
        "intro": "The chapter project counts characters and words in the first line of input. Define those words precisely before writing the loop: otherwise output disagreements may come from an unclear specification rather than a faulty implementation.",
        "explanation": "For this exercise, input is ASCII and the first line contains at most 127 bytes. Count every byte before a newline as a character, including spaces and tabs. A word is a maximal run of non-whitespace characters. Keep a Boolean in_word flag: when a non-whitespace character arrives while the flag is false, a new word begins. A whitespace character clears the flag. Passing an unsigned-char value to isspace avoids invalid negative char arguments.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\n#include <ctype.h>\n\nint main(void) {\n    char line[128];\n    int words = 0;\n    bool in_word = false;\n    if (fgets(line, sizeof line, stdin) != NULL) {\n        for (size_t i = 0; line[i] != '\\0' && line[i] != '\\n'; i++) {\n            if (isspace((unsigned char)line[i])) {\n                in_word = false;\n            } else if (!in_word) {\n                words++;\n                in_word = true;\n            }\n        }\n    }\n    printf(\"words=%d\\n\", words);\n    return 0;\n}\n",
        "expected": "words=3",
        "walkthrough": "For C is fun, each first letter after a boundary increases the word count; letters later in the same word do not. Multiple adjacent spaces therefore do not create extra words. The example counts words only. Your exercise adds a character counter while keeping the newline excluded. Test an empty input, whitespace-only input, and repeated spaces.",
        "pitfall": "This is byte-oriented ASCII processing, not a Unicode word segmenter. A long line is read only up to the buffer limit; the exercise’s contract avoids that truncation case, while a later robust input library must handle it.",
        "question": "Counting each run of non-whitespace characters as one word, how many words are in \"  C   lab  \"?",
        "choices": [
          "2",
          "3",
          "Every space creates a word"
        ],
        "answer": 0,
        "why": "A non-whitespace character starts a word only when in_word is false, including at the beginning of input.",
        "tryit": "In Input, replace the supplied line with one   two and choose Run code. Compare words= with the starter. Why do adjacent spaces leave in_word false without adding a second word boundary?",
        "input": "C is fun\n"
      }
    }
  }
};
