window.PART_FIVE = {
  "database-foundations": {
    "intro": "Start with one in-memory table. Decide which rows it can hold, what identifies each row, and how a command succeeds or rejects before adding a query language or persistent storage.",
    "outcomes": [
      "Separate logical rows, storage, indexes, and execution.",
      "Specify commands and observable failures.",
      "Use acceptance tests as a development boundary."
    ],
    "topics": {
      "1": {
        "intro": "A row groups values for one record. A table contains rows with a common schema of named fields and value rules. A key identifies a row uniquely within that table.",
        "explanation": "Row contains id, name and score. The ID is uint32_t and the table requires it to be nonzero and unique. name is a 32-byte char array containing a nonempty terminated byte string, with at most 31 bytes before the first zero. score is uint32_t and may be zero through UINT32_MAX. Table holds at most eight rows; only rows below count are live. insert_row validates the row, rejects duplicates and full capacity, then copies it. This in-memory struct does not specify an on-disk encoding.",
        "code": "#include <inttypes.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nvoid display(const Table *t) {\n  for (size_t i = 0; i < t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id, t->rows[i].name, t->rows[i].score);\n}\n\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK)\n    return 1;\n  display(&t);\n  return 0;\n}\n",
        "expected": "1 | Ada | 90",
        "walkthrough": "The table starts with count zero. The successful insertion copies ID 1, Ada and score 90 into rows[0], then increments count to one. display prints the row. The embedded name array is copied along with the other fields.",
        "pitfall": "A struct declaration alone cannot enforce unique keys or guarantee portable serialized bytes.",
        "question": "Where is ID uniqueness enforced?",
        "choices": [
          "The table insertion operation",
          "The uint32_t type"
        ],
        "answer": 0,
        "why": "The type limits numeric representation, not relationships between rows.",
        "tryit": "Change the inserted score from 90 to 95. Predict and run. Identify the unchanged logical key.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which fields stay the same if Ada’s score changes?",
        "extension": "Restore the starter and add Status duplicate = insert_row(&t, (Row){1, \"Other\", 10}); followed by printf(\"duplicate=%d\\n\", duplicate == DUPLICATE); before display. Predict the retained row.",
        "exampleTable": {
          "caption": "Rules for one Row",
          "headings": [
            "Field",
            "Representation",
            "Table rule"
          ],
          "rows": [
            [
              "id",
              "uint32_t",
              "Nonzero and unique"
            ],
            [
              "name",
              "char[32]",
              "Nonempty terminated sequence, at most 31 bytes before zero"
            ],
            [
              "score",
              "uint32_t",
              "0 through UINT32_MAX"
            ]
          ]
        }
      },
      "2": {
        "intro": "Storage holds the rows. An index can locate candidates, and execution determines which rows meet the requested conditions. These roles have different contracts.",
        "explanation": "The starter searches rows directly with find_row. A predicate is a test deciding whether a row qualifies; this lookup tests equality of its ID. A future index can map a key to a row position or stable identifier, but the same predicate must still be honored. Insertion order, deletion and relocation can change a row’s position. Its logical ID remains the same while that logical row exists. The caller checks insertion results and the returned position before accessing storage.",
        "code": "#include <inttypes.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  int i = find_row(&t, 2);\n  if (i < 0) puts(\"missing\");\n  else printf(\"position=%d id=%\" PRIu32 \"\\n\", i, t.rows[i].id);\n  return 0;\n}\n",
        "expected": "position=1 id=2",
        "walkthrough": "Ada is stored at position 0 and Grace at position 1. find_row searches ID 2 and returns position 1. The position is the zero-based storage index; ID 2 is the logical key.",
        "pitfall": "Treating array positions as permanent row IDs breaks references when rows move.",
        "question": "Which identifier should survive physical relocation?",
        "choices": [
          "The current array position",
          "The logical row ID"
        ],
        "answer": 1,
        "why": "Identity belongs to the schema contract rather than the current layout.",
        "tryit": "Swap the two checked insertion statements, keeping their arguments unchanged. Predict position and id, then run.",
        "input": "",
        "runtime": "browser",
        "prediction": "Where will Grace be stored if she is inserted first?",
        "extension": "Restore and change find_row(&t, 2) to find_row(&t, 9). Verify missing is printed without indexing the array.",
        "sourceTrace": {
          "title": "Follow the ID lookup",
          "scope": "The array position is shown separately from the requested key. The model follows the original two successful insertions.",
          "stateLabels": [
            "Live rows by index",
            "Requested ID",
            "Scan position"
          ],
          "steps": [
            {
              "line": 35,
              "what": "Append Ada at position 0.",
              "why": "The logical ID is 1.",
              "values": [
                "0: 1 | Ada | 90",
                "",
                ""
              ],
              "output": ""
            },
            {
              "line": 36,
              "what": "Append Grace at position 1.",
              "why": "The logical ID is 2.",
              "values": [
                "0: 1 | Ada | 90; 1: 2 | Grace | 80",
                "",
                ""
              ],
              "output": ""
            },
            {
              "line": 19,
              "what": "Start lookup of ID 2 at index 0.",
              "why": "Stored ID 1 does not match.",
              "values": [
                "0: 1 | Ada | 90; 1: 2 | Grace | 80",
                "2",
                "0"
              ],
              "output": ""
            },
            {
              "line": 19,
              "what": "Compare position 1.",
              "why": "The stored ID matches the requested key.",
              "values": [
                "0: 1 | Ada | 90; 1: 2 | Grace | 80",
                "2",
                "1"
              ],
              "output": ""
            },
            {
              "line": 39,
              "what": "Print the checked result.",
              "why": "The returned position is valid and the ID remains distinct.",
              "values": [
                "0: 1 | Ada | 90; 1: 2 | Grace | 80",
                "2",
                "1"
              ],
              "output": "position=1 id=2"
            }
          ]
        }
      },
      "3": {
        "intro": "Limit the first database to an observable contract that can be tested. The implementation is the mechanism used to satisfy that contract.",
        "explanation": "The initial table has room for eight records with nonzero unique IDs and nonempty terminated names. A successful insert appends a copy, and a rejected insert preserves the existing logical records. Selection follows the order of the currently stored rows. Persistence, transactions, simultaneous clients, Unicode-aware comparison and general SQL need separate later components and contracts.",
        "code": "#include <inttypes.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nvoid display(const Table *t) {\n  for (size_t i = 0; i < t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id, t->rows[i].name, t->rows[i].score);\n}\n\nint main(void) {\n  Table t = {.count = 0};\n  Status first = insert_row(&t, (Row){1, \"Ada\", 90});\n  Status again = insert_row(&t, (Row){1, \"Other\", 0});\n  printf(\"inserted=%d duplicate=%d second_ok=%d rows=%zu\\n\",\n         first == OK, again == DUPLICATE, again == OK, t.count);\n  display(&t);\n  return 0;\n}\n",
        "expected": "inserted=1 duplicate=1 second_ok=0 rows=1\n1 | Ada | 90",
        "walkthrough": "The first call succeeds. The second attempts ID 1 again and returns DUPLICATE. The second_ok field is false. The count remains one, and the displayed ID, name and score confirm the complete surviving row for this fixture.",
        "pitfall": "Implementing a feature’s happy path without its error contract does not complete the feature.",
        "question": "Under the original duplicate-rejection contract, what happens to the existing row when insertion repeats its ID?",
        "choices": [
          "It remains unchanged",
          "It is silently replaced"
        ],
        "answer": 0,
        "why": "The initial insertion contract rejects duplicate IDs.",
        "tryit": "Change only the second row’s ID from 1 to 2. Predict inserted, duplicate, second_ok and rows and both displayed records. Run and check the second acceptance status.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which status field shows that the second call actually inserted a row?",
        "extension": "Restore and keep the second ID 1 while changing its name to an empty string. Add printf(\"invalid=%d\\n\", again == INVALID); before display. Predict invalid and duplicate. Validation is checked before duplicate detection.",
        "sourceTrace": {
          "title": "Observe accepted and rejected insertion",
          "scope": "The model follows the two original calls. Only the live records are shown.",
          "stateLabels": [
            "Table count",
            "Current records",
            "Result"
          ],
          "steps": [
            {
              "line": 40,
              "what": "Start with an empty table.",
              "why": "All slots are spare.",
              "values": [
                "0",
                "",
                ""
              ],
              "output": ""
            },
            {
              "line": 30,
              "what": "Commit the valid first row.",
              "why": "The ID and name checks passed and capacity remains.",
              "values": [
                "1",
                "1 | Ada | 90",
                "OK"
              ],
              "output": ""
            },
            {
              "line": 26,
              "what": "Reject the second row’s repeated ID.",
              "why": "The original table is unchanged.",
              "values": [
                "1",
                "1 | Ada | 90",
                "DUPLICATE"
              ],
              "output": ""
            },
            {
              "line": 45,
              "what": "Display the retained row after reporting both statuses.",
              "why": "Each logical field is observable.",
              "values": [
                "1",
                "1 | Ada | 90",
                "second_ok=0"
              ],
              "output": "inserted=1 duplicate=1 second_ok=0 rows=1\n1 | Ada | 90"
            }
          ]
        }
      },
      "4": {
        "intro": "Read one complete command line, determine its operation and execute it. After rejecting a line, maintain the boundary with the following line.",
        "explanation": "The grammar accepts only insert-demo and select as entire command strings. read_line consumes bytes up to LF or EOF even if a line exceeds the limit. The 65-byte buffer can hold 63 payload bytes, an optional CR immediately before LF, and the terminating zero. An EOF-terminated line with up to 63 payload bytes is also accepted. Longer lines are drained and rejected once; embedded CR and NUL bytes are invalid. Normal EOF ends the loop, while ferror reports a read failure. The dispatcher runs only on a complete validated terminated string.",
        "code": "#include <stdbool.h>\n#include <inttypes.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nvoid display(const Table *t) {\n  for (size_t i = 0; i < t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id, t->rows[i].name, t->rows[i].score);\n}\n\ntypedef enum { END, LINE, TOO_LONG, INVALID_LINE, IO_ERROR } ReadStatus;\n\nReadStatus read_line(char line[65]) {\n  size_t n = 0;\n  bool long_line = false, invalid = false;\n  int ch;\n  while ((ch = getchar()) != EOF && ch != '\\n') {\n    if (n < 64) line[n++] = (char)ch;\n    else long_line = true;\n    if (ch == 0) invalid = true;\n  }\n  if (ch == EOF && ferror(stdin)) return IO_ERROR;\n  if (ch == EOF && n == 0 && !long_line) return END;\n  if (ch == '\\n' && n && line[n - 1] == '\\r') --n;\n  if (long_line || n > 63) return TOO_LONG;\n  for (size_t i = 0; i < n; ++i)\n    if (line[i] == '\\r') invalid = true;\n  if (invalid) return INVALID_LINE;\n  line[n] = 0;\n  return LINE;\n}\n\nvoid command(Table *t, const char *line) {\n  if (strcmp(line, \"insert-demo\") == 0)\n    puts(insert_row(t, (Row){1, \"Ada\", 90}) == OK ? \"inserted\" : \"rejected\");\n  else if (strcmp(line, \"select\") == 0)\n    display(t);\n  else\n    puts(\"unknown command\");\n}\n\nint main(void) {\n  Table t = {.count = 0};\n  char line[65];\n  for (;;) {\n    ReadStatus status = read_line(line);\n    if (status == END) break;\n    if (status == IO_ERROR) return 1;\n    if (status == TOO_LONG) puts(\"line too long\");\n    else if (status == INVALID_LINE) puts(\"invalid line\");\n    else command(&t, line);\n  }\n  return 0;\n}\n",
        "expected": "inserted\n1 | Ada | 90\nunknown command",
        "walkthrough": "The supplied Input contains insert-demo, select and wat on separate lines. The first inserts Ada, the second displays her stored fields, and the third reports unknown command. The same table lives throughout this run. A new run starts empty.",
        "pitfall": "The browser uses batch Input supplied before execution. Its text area can normalize line endings; the native command-line checks use raw bytes for CRLF and embedded-byte cases.",
        "question": "Why drain a line that exceeds the buffer?",
        "choices": [
          "To make the table persistent",
          "To prevent its tail being treated as a new command"
        ],
        "answer": 1,
        "why": "Input framing must remain aligned after rejecting a long command.",
        "tryit": "Append select on a new line after wat in Input. Predict the full output and run. Verify that the final row matches the earlier display.",
        "input": "insert-demo\nselect\nwat\n",
        "runtime": "browser",
        "prediction": "Will an unknown command prevent the following select from running?",
        "extension": "Enter insert-demo, then a line containing 64 repeated x characters, then select. Expect one too-long report and the retained row. Repeat with 63 x characters to get unknown command instead. Test a final select without a newline.",
        "exampleTable": {
          "caption": "Accepted command strings and effects",
          "headings": [
            "Command",
            "Effect"
          ],
          "rows": [
            [
              "insert-demo",
              "Insert the fixed record or report rejection"
            ],
            [
              "select",
              "Display the current stored rows"
            ],
            [
              "Other line",
              "Report unknown command if the complete line is valid"
            ]
          ]
        }
      },
      "5": {
        "intro": "An acceptance test checks behavior promised to the caller. It should remain useful when the implementation changes under the same contract.",
        "explanation": "The fixture checks the first successful insertion, duplicate rejection, a count of one and a lookup by logical ID. It then checks every logical field of the retrieved row. Failure names the violated check and returns nonzero even with assertions disabled. Required operations happen outside assert. The test still uses the table’s public representation for count and row access, so a future representation change needs an equivalent inspection access method.",
        "code": "#include <inttypes.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) {\n    puts(\"FAIL first insert\");\n    return 1;\n  }\n  if (insert_row(&t, (Row){1, \"Other\", 0}) != DUPLICATE) {\n    puts(\"FAIL duplicate status\");\n    return 1;\n  }\n  int i = find_row(&t, 1);\n  if (t.count != 1 || i < 0 || (size_t)i >= t.count || t.rows[i].id != 1 ||\n      strcmp(t.rows[i].name, \"Ada\") != 0 || t.rows[i].score != 90) {\n    puts(\"FAIL retained row\");\n    return 1;\n  }\n  puts(\"acceptance: insert duplicate preserve passed\");\n  return 0;\n}\n",
        "expected": "acceptance: insert duplicate preserve passed",
        "walkthrough": "The first call returns OK and the duplicate returns DUPLICATE. Lookup retrieves ID 1 and the predicate checks ID, name and score against expected values. Only then does the acceptance message appear.",
        "pitfall": "Putting insertion itself inside assert can remove required behavior when NDEBUG is defined.",
        "question": "Should a representation refactor change the acceptance contract?",
        "choices": [
          "No, unless the public behavior is intentionally revised",
          "Yes, tests should mirror every implementation detail"
        ],
        "answer": 0,
        "why": "Contracts allow implementation changes while retaining observable guarantees.",
        "tryit": "Change the rejected row’s name Other to Grace, retaining ID 1. Predict and run. Then change the retained-score expectation 90 to 95 in the conditional and observe the named failing check. Restore it.",
        "input": "",
        "runtime": "browser",
        "prediction": "Should changing the name of an already rejected duplicate alter the test result?",
        "extension": "Extend the tests to an empty table, zero ID, empty name, a bounded array with no terminator, full capacity and a repeated ID in a full table. Check each returned status and all logical fields of the surviving rows without comparing struct padding."
      }
    },
    "practicePlan": {
      "goal": "Define TinyDB’s initial commands and verify their contract.",
      "tasks": [
        "Use the supplied acceptance editor. Test empty lookup, zero ID, empty name and a 32-byte name array filled with nonzero bytes. Do not print an invalid string.",
        "Insert eight distinct records, attempt a ninth, and then attempt an existing ID while full. Check the exact FULL and DUPLICATE statuses. Before each rejected operation copy the logical table and compare count, IDs, names and scores afterwards.",
        "Run the command-loop lesson with valid commands, exact-fit and overlong lines, and a missing final LF. The native checks in make check-examples PART=5 also exercise raw CRLF, embedded CR and NUL bytes. Verify that rejection preserves the next command boundary."
      ],
      "checks": [
        "A successful insert preserves the key and copies the embedded name. Rejected operations preserve all live records. Capacity is eight and the status order is validity, duplicate, then capacity.",
        "Each valid line is processed once, and a rejected long or malformed line leaves the following command boundary intact."
      ],
      "example": "database-foundations-5"
    }
  },
  "tables": {
    "intro": "Implement insert, find, update and delete. Track the live part of a bounded array, enforce unique IDs, and verify that rejected operations preserve existing rows. find_row returns a position or −1; mutating operations return a Status.",
    "outcomes": [
      "Insert, find, update, and delete through an explicit status API.",
      "Preserve state after rejected operations.",
      "Check a table’s invariants after operation sequences."
    ],
    "topics": {
      "1": {
        "intro": "Capacity is how many slots the table reserves. count is how many slots currently belong to its logical sequence.",
        "explanation": "Table t = {.count = 0}; initializes the count and zero-initializes the other members. The fixed array reserves eight Row objects. Only indices below count belong to the table. A Row assignment copies every member, including the embedded 32-byte name array. Copying a pointer member would copy an address and require a separate ownership rule. A valid stored name is nonempty and terminated within its array. Fixed storage needs no dynamic allocation for these edits but sets a capacity limit.",
        "code": "#include <inttypes.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nint main(void) {\n  Table t = {.count = 0};\n  Row source = {7, \"Ada\", 95};\n  if (insert_row(&t, source) != OK) return 1;\n  source.name[0] = 'X';\n  printf(\"count=%zu stored=%s source=%s\\n\", t.count, t.rows[0].name,\n         source.name);\n  return 0;\n}\n",
        "expected": "count=1 stored=Ada source=Xda",
        "walkthrough": "The original source row holds 7, Ada and score 95. The checked insertion copies it into position zero. Changing source.name[0] to X affects only the source object. The stored name remains Ada.",
        "pitfall": "Replacing the array with char * would make the same assignment share a target rather than clone it.",
        "question": "Does assigning a Row struct copy its embedded char name[32] array?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 0,
        "why": "A compatible struct assignment copies its array members as part of the struct value.",
        "tryit": "Change source.name[0] from X to E. Predict count, stored and source, then run. Explain why only the source field changes.",
        "input": "",
        "runtime": "browser",
        "prediction": "Will the copied row change when source.score changes?",
        "extension": "After the name edit, add source.id = 9; source.score = 0; and print the stored ID and score with printf(\"stored_id=%\" PRIu32 \" stored_score=%\" PRIu32 \"\\n\", t.rows[0].id, t.rows[0].score); immediately before return 0. Expect the previous source=Eda output and stored_id=7 stored_score=95."
      },
      "2": {
        "intro": "Insertion adds a valid row when its ID is new and capacity remains. Selection reads the live rows.",
        "explanation": "find_row scans positions from zero up to count exclusive, returning the matching position or −1 for absence. Check the returned position before using it as an array subscript. With eight possible stored rows, a successful index fits int. insert_row appends and display follows the stored order. A linear lookup takes O(n) worst-case key comparisons for n live rows; full selection visits n rows and also formats their fields.",
        "code": "#include <inttypes.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nvoid display(const Table *t) {\n  for (size_t i = 0; i < t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id, t->rows[i].name, t->rows[i].score);\n}\n\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  display(&t);\n  int i = find_row(&t, 99);\n  printf(\"missing=%d\\n\", i < 0);\n  if (i >= 0) printf(\"position=%d id=%\" PRIu32 \" name=%s\\n\",\n                     i, t.rows[i].id, t.rows[i].name);\n  return 0;\n}\n",
        "expected": "2 | Grace | 80\n1 | Ada | 90\nmissing=1",
        "walkthrough": "Grace, ID 2, is stored first; Ada, ID 1, follows at position 1. The displayed order reflects insertion order. ID 99 is missing, so the caller reports missing=1 without accessing a row.",
        "pitfall": "Do not cast −1 to size_t and use it as an index.",
        "question": "Does the original insert_row implementation maintain ascending ID order?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "The insertion operation appends rather than maintaining sorted order.",
        "tryit": "Change find_row(&t, 99) to find_row(&t, 1). Predict missing and the checked matching row, then run.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which storage index identifies Ada?",
        "extension": "Search for ID 2 and verify position zero. For a separate empty-table test, remove both successful insert statements and confirm the lookup reports missing."
      },
      "3": {
        "intro": "Rejected insertion must preserve the table. The order of checks specifies the status when several rejection conditions apply.",
        "explanation": "insert_row checks validity first, then searches for an equal ID, then checks remaining space. INVALID takes precedence over DUPLICATE, and DUPLICATE takes precedence over FULL. A valid new key in a full table returns FULL. Only after every check succeeds does insertion copy the row and increment count. same_rows compares logical count and field values, assuming both inputs satisfy the valid table contract.",
        "code": "#include <inttypes.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nint same_rows(const Table *a, const Table *b) {\n  if (a->count != b->count || a->count > TABLE_CAP) return 0;\n  for (size_t i = 0; i < a->count; ++i) {\n    const Row *x = &a->rows[i], *y = &b->rows[i];\n    if (x->id != y->id || x->score != y->score ||\n        !memchr(x->name, 0, sizeof x->name) || !memchr(y->name, 0, sizeof y->name) ||\n        strcmp(x->name, y->name) != 0)\n      return 0;\n  }\n  return 1;\n}\n\nint main(void) {\n  Table t = {.count = 0};\n  for (uint32_t i = 1; i <= TABLE_CAP; ++i)\n    if (insert_row(&t, (Row){i, \"row\", i}) != OK) return 1;\n  Table before = t;\n  Status duplicate = insert_row(&t, (Row){1, \"other\", 0});\n  int kept = same_rows(&t, &before);\n  before = t;\n  Status extra = insert_row(&t, (Row){99, \"extra\", 0});\n  if (extra != OK) kept &= same_rows(&t, &before);\n  printf(\"duplicate=%d full=%d extra_ok=%d count=%zu extra_present=%d reject_preserved=%d\\n\",\n         duplicate == DUPLICATE, extra == FULL, extra == OK, t.count, find_row(&t, 99) >= 0, kept);\n  return 0;\n}\n",
        "expected": "duplicate=1 full=1 extra_ok=0 count=8 extra_present=0 reject_preserved=1",
        "walkthrough": "The loop inserts IDs 1 through 8. Repeating ID 1 returns DUPLICATE, while the valid new ID 99 returns FULL. Both rejected operations compare every live row with its previous state. The printed status flags, count and reject_preserved flag reflect those checks.",
        "pitfall": "An API can be inconsistent even if it never crashes: error priority and state preservation need tests too.",
        "question": "When insert_row checks duplicates before capacity, what does a duplicate ID return in a full table?",
        "choices": [
          "DUPLICATE under this documented policy",
          "An insertion that overwrites the first row"
        ],
        "answer": 0,
        "why": "Duplicate checking precedes the capacity check.",
        "tryit": "Change the initial loop bound to TABLE_CAP - 1 without changing either attempted insert. Predict all output fields and run. The extra_present field confirms whether ID 99 is in the table.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which status applies to a repeated valid ID when the table is full?",
        "extension": "After filling the table, attempt insert_row(&t, (Row){1, \"\", 0}) and report whether it returns INVALID. Check that rejection leaves the complete table unchanged.",
        "exampleTable": {
          "caption": "Insertion decision order",
          "headings": [
            "Condition encountered first",
            "Status",
            "Effect"
          ],
          "rows": [
            [
              "Invalid row",
              "INVALID",
              "No change"
            ],
            [
              "Valid existing ID",
              "DUPLICATE",
              "No change"
            ],
            [
              "Valid new ID, full table",
              "FULL",
              "No change"
            ],
            [
              "Valid new ID, spare capacity",
              "OK",
              "Append one row"
            ]
          ]
        }
      },
      "4": {
        "intro": "An update changes selected fields of an existing row while preserving its key. Deletion removes a logical row and shifts later rows to preserve their relative order.",
        "explanation": "update_score finds a matching ID and changes only its score. delete_row finds the matching position and copies each later row one slot left, then decrements count. Both return MISSING before changing anything if lookup fails. A deletion can take O(n) modeled work. A saved position at or after the removed row may now refer to a different logical record or a spare slot, even though the fixed array’s physical storage remains alive. Removed bytes are not guaranteed erased.",
        "code": "#include <inttypes.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nStatus update_score(Table *t, uint32_t id, uint32_t score) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  t->rows[i].score = score;\n  return OK;\n}\nStatus delete_row(Table *t, uint32_t id) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  for (size_t j = (size_t)i + 1; j < t->count; ++j)\n    t->rows[j - 1] = t->rows[j];\n  --t->count;\n  return OK;\n}\nvoid display(const Table *t) {\n  for (size_t i = 0; i < t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id, t->rows[i].name, t->rows[i].score);\n}\n\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  if (update_score(&t, 2, 99) != OK) return 1;\n  if (delete_row(&t, 1) != OK) return 1;\n  display(&t);\n  Status again = delete_row(&t, 1);\n  printf(\"missing=%d count=%zu\\n\", again == MISSING, t.count);\n  return 0;\n}\n",
        "expected": "2 | Grace | 99\nmissing=1 count=1",
        "walkthrough": "Ada is at position 0 and Grace at 1. Updating Grace sets her score to 99. Deleting Ada copies Grace to position 0 and reduces count to one. The displayed row is Grace. A second attempt to delete Ada reports missing and leaves count one.",
        "pitfall": "Swap-with-last deletion can be faster but changes row order; it needs a different public ordering contract.",
        "question": "Does a saved array position remain a stable row identity after deletion?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Shifting changes the position-to-row mapping.",
        "tryit": "Change only the first checked delete_row(&t, 1) to delete_row(&t, 2). Predict the displayed record, missing and final count. Explain why the second deletion now succeeds.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which key will remain if Grace is deleted first?",
        "extension": "Restore the starter. Immediately before the checked update of ID 2, add Status missing=update_score(&t,9,0); then printf(\"missing_update=%d\\n\",missing==MISSING); and display(&t);. Compare the printed rows with the initial logical table: ID 1 Ada score 90, ID 2 Grace score 80, count 2. Expect missing_update=1 and both original rows, followed by the usual updated Grace and missing=1 count=1. Restore again. After the final printf, add Status last=delete_row(&t,2); and printf(\"last_ok=%d count=%zu\\n\",last==OK,t.count);. Expect last_ok=1 count=0.",
        "sourceTrace": {
          "title": "Follow logical rows through update and removal",
          "scope": "The model follows the original checked calls. Spare storage beyond count is outside the logical table.",
          "stateLabels": [
            "Position 0",
            "Position 1",
            "Count"
          ],
          "steps": [
            {
              "line": 57,
              "what": "Insert Ada.",
              "why": "The first live slot holds ID 1.",
              "values": [
                "1 | Ada | 90",
                "spare",
                "1"
              ],
              "output": ""
            },
            {
              "line": 58,
              "what": "Insert Grace.",
              "why": "The insertion appends rather than sorting.",
              "values": [
                "1 | Ada | 90",
                "2 | Grace | 80",
                "2"
              ],
              "output": ""
            },
            {
              "line": 37,
              "what": "Update only Grace’s score.",
              "why": "Both IDs and names remain unchanged.",
              "values": [
                "1 | Ada | 90",
                "2 | Grace | 99",
                "2"
              ],
              "output": ""
            },
            {
              "line": 45,
              "what": "Shift Grace into Ada’s slot.",
              "why": "The later record is copied before count decreases.",
              "values": [
                "2 | Grace | 99",
                "2 | Grace | 99 (temporary)",
                "2"
              ],
              "output": ""
            },
            {
              "line": 46,
              "what": "Decrease the logical count.",
              "why": "Position 1 is now spare storage.",
              "values": [
                "2 | Grace | 99",
                "spare",
                "1"
              ],
              "output": ""
            },
            {
              "line": 61,
              "what": "Print the single remaining record.",
              "why": "Only index 0 belongs to the sequence.",
              "values": [
                "2 | Grace | 99",
                "spare",
                "1"
              ],
              "output": "2 | Grace | 99"
            },
            {
              "line": 63,
              "what": "Report the second deletion attempt.",
              "why": "ID 1 is absent and the count stays one.",
              "values": [
                "2 | Grace | 99",
                "spare",
                "1"
              ],
              "output": "2 | Grace | 99\nmissing=1 count=1"
            }
          ]
        }
      },
      "5": {
        "intro": "Test a sequence of database operations and check returned statuses and logical contents after each phase.",
        "explanation": "The starter inserts two records and compares them with an independently specified expected table, attempts a duplicate, verifies full logical preservation, updates Grace, compares both rows with expected values, deletes Ada and checks the entire remaining record. The expected score is a separate explicit specification. More extensive state-machine tests compare operations and complete contents with an independent reference model. Persistence and simultaneous access have separate later contracts.",
        "code": "#include <inttypes.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nStatus update_score(Table *t, uint32_t id, uint32_t score) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  t->rows[i].score = score;\n  return OK;\n}\nStatus delete_row(Table *t, uint32_t id) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  for (size_t j = (size_t)i + 1; j < t->count; ++j)\n    t->rows[j - 1] = t->rows[j];\n  --t->count;\n  return OK;\n}\nint same_rows(const Table *a, const Table *b) {\n  if (a->count != b->count || a->count > TABLE_CAP) return 0;\n  for (size_t i = 0; i < a->count; ++i) {\n    const Row *x = &a->rows[i], *y = &b->rows[i];\n    if (x->id != y->id || x->score != y->score ||\n        !memchr(x->name, 0, sizeof x->name) || !memchr(y->name, 0, sizeof y->name) ||\n        strcmp(x->name, y->name) != 0)\n      return 0;\n  }\n  return 1;\n}\n\nvoid display(const Table *t) {\n  for (size_t i = 0; i < t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id, t->rows[i].name, t->rows[i].score);\n}\n\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK ||\n      insert_row(&t, (Row){2, \"Grace\", 80}) != OK) {\n    puts(\"FAIL insertion\");\n    return 1;\n  }\n  Table before = {.rows = {{1, \"Ada\", 90}, {2, \"Grace\", 80}}, .count = 2};\n  if (!same_rows(&t, &before)) {\n    puts(\"FAIL insertion state\");\n    return 1;\n  }\n  if (insert_row(&t, (Row){2, \"Other\", 0}) != DUPLICATE ||\n      !same_rows(&t, &before)) {\n    puts(\"FAIL duplicate preservation\");\n    return 1;\n  }\n  if (update_score(&t, 2, 88) != OK) {\n    puts(\"FAIL update status\");\n    return 1;\n  }\n  before.rows[1].score = 88;\n  if (!same_rows(&t, &before)) {\n    puts(\"FAIL update state\");\n    return 1;\n  }\n  if (delete_row(&t, 1) != OK) {\n    puts(\"FAIL delete status\");\n    return 1;\n  }\n  int i = find_row(&t, 2);\n  if (t.count != 1 || i < 0 || (size_t)i >= t.count ||\n      t.rows[i].id != 2 || strcmp(t.rows[i].name, \"Grace\") != 0 ||\n      t.rows[i].score != 88) {\n    puts(\"FAIL final state\");\n    return 1;\n  }\n  display(&t);\n  puts(\"table contract passed\");\n  return 0;\n}\n",
        "expected": "2 | Grace | 88\ntable contract passed",
        "walkthrough": "Ada and Grace are inserted. Repeating Grace’s ID is rejected, preserving both rows. Grace’s score becomes 88. Removing Ada leaves one row with ID 2, name Grace and score 88, which the final check verifies before printing its success message.",
        "pitfall": "Passing this sequence does not establish every possible operation ordering or memory-safety property.",
        "question": "What should a generated operation test compare?",
        "choices": [
          "Public results and logical state against a reference",
          "Only whether the process prints a pass line"
        ],
        "answer": 0,
        "why": "An independent model can detect errors that the implementation’s own assumptions would miss.",
        "tryit": "Change only update_score(&t, 2, 88) to use 95. Run and observe the named failed state check. Restore the starter. To test a separate score-95 scenario, change the actual update from 88 to 95 again, change before.rows[1].score = 88 to 95, and change the final t.rows[i].score != 88 comparison to 95. Predict the successful output and explain why the actual operation and both independently expected comparisons must agree.",
        "input": "",
        "runtime": "browser",
        "prediction": "Will the existing test pass if the update changes to score 95 but the expected score stays 88?",
        "extension": "Add unit cases for update and delete of missing IDs and for removing the final row. Compare the complete table before and after each rejected call."
      }
    },
    "practice": "query",
    "practicePlan": {
      "goal": "Verify row operation sequences with an independent reference model.",
      "tasks": [
        "Use the supplied full table editor. Test the three insertion rejection statuses, missing updates and deletions, first/middle/last removal and an empty table.",
        "Build a reference for a bounded key domain, storing each key’s expected name and score separately from an ordered list of present IDs. Apply the same operations to this reference and the table, comparing returned status and all logical fields after each operation.",
        "Generate repeatable operations with a fixed integer seed, including repeated keys, invalid rows and full tables. On a disagreement print the seed and operation number; rerun only the prefix ending at that operation to inspect the first failure."
      ],
      "checks": [
        "Every live row is valid and uniquely identified. Insert appends, update preserves identity and name, and delete preserves relative order. Every rejected operation leaves the logical state unchanged.",
        "The reference must compute its own expected statuses and contents. Passing a bounded set of sequences provides regression evidence for those sequences."
      ],
      "example": "tables-5"
    },
    "practiceIntro": "The graded lookup practice uses a simpler two-field table with 32 rows. The chapter workshop uses the three-field table from the readings and checks the complete operation sequence."
  },
  "parsing": {
    "intro": "Turn a NUL-terminated SQL string into tokens, check whether they form one supported statement, then store its meaning in a C struct. This byte-oriented, ASCII-compatible, case-sensitive teaching subset supports INSERT INTO people VALUES and SELECT * FROM people with an optional WHERE id equality. It is not a general SQL implementation. Keep syntax checking, schema validation and table changes separate.",
    "outcomes": [
      "Tokenize bounded words, unsigned numbers, quoted byte strings and punctuation.",
      "Construct a typed statement only after complete syntax validation.",
      "Distinguish lexical, grammar, schema and table-operation errors; preserve state on rejection."
    ],
    "topics": {
      "1": {
        "intro": "A lexer groups source characters into tokens: words, numbers, quoted strings or punctuation. It does not execute a query.",
        "explanation": "next advances l->p through a valid NUL-terminated input. It skips spaces, tabs, LF and CR outside tokens. A word starts with an ASCII letter or underscore, then may contain letters, digits and underscores; at most 31 bytes fit before the terminator. Decimal digits become uint32_t values, with a checked multiplication and addition. The lexer returns WORD for both keywords and names; the parser decides which words are allowed. Quoted strings and ; ( ) , * = have their own kinds. BAD means invalid or oversized input: stop rather than attempting recovery. The cursor may be inside the bad token. Quoted payload bytes are not validated as Unicode. The cursor and token rules are in lexer.c; lexer.h exposes the types and function declarations. Use main.c for the experiments.",
        "code": "#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include \"lexer.h\"\n\nint main(void) {\n  const char *sql = \"SELECT * FROM people;\";\n  Lexer l = {.p = sql};\n  unsigned words = 0, numbers = 0, strings = 0, punctuation = 0;\n  for (;;) {\n    Token t = next(&l);\n    printf(\"[%zu,%zu) %s\", (size_t)(l.start - sql),\n           (size_t)(l.p - sql), token_name(t));\n    if (t == WORD || t == STRING) printf(\"(%s)\", l.text);\n    if (t == NUMBER) printf(\"(%\" PRIu32 \")\", l.number);\n    puts(\"\");\n    if (t == END || t == BAD) break;\n    if (t == WORD) ++words;\n    else if (t == NUMBER) ++numbers;\n    else if (t == STRING) ++strings;\n    else ++punctuation;\n  }\n  printf(\"words=%u numbers=%u strings=%u punctuation=%u\\n\",\n         words, numbers, strings, punctuation);\n  return 0;\n}\n",
        "expected": "[0,6) WORD(SELECT)\n[7,8) STAR\n[9,13) WORD(FROM)\n[14,20) WORD(people)\n[20,21) SEMI\n[21,21) END\nwords=3 numbers=0 strings=0 punctuation=2",
        "walkthrough": "The output shows each half-open byte span (start included, end excluded), token kind and value where meaningful. END consumes no byte and is not counted. Three words and two punctuation tokens were read; no table was accessed. For BAD, the displayed span is only the consumed prefix, not necessarily the entire invalid token.",
        "pitfall": "Treating a keyword-looking substring inside a quoted string as syntax corrupts valid data.",
        "question": "Does tokenization insert a row?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "Lexing identifies categories and values; execution is a later stage.",
        "tryit": "Change sql to SELECT * FROM people WHERE id = 7;. Predict the token kinds and values and the four counts before running. Identify NUMBER(7) and EQUAL. The new counts are five words, one number, zero strings and three punctuation tokens.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter, then try a 31-byte word and a 32-byte word, 4294967295 and 4294967296, and an unsupported punctuation mark in separate runs. Check the kind and consumed span; do not interpret the text or number field after BAD.",
        "prediction": "Predict the numbers of words, numbers, strings and punctuation in the original starter.",
        "files": {
          "main.c": "#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include \"lexer.h\"\n\nint main(void) {\n  const char *sql = \"SELECT * FROM people;\";\n  Lexer l = {.p = sql};\n  unsigned words = 0, numbers = 0, strings = 0, punctuation = 0;\n  for (;;) {\n    Token t = next(&l);\n    printf(\"[%zu,%zu) %s\", (size_t)(l.start - sql),\n           (size_t)(l.p - sql), token_name(t));\n    if (t == WORD || t == STRING) printf(\"(%s)\", l.text);\n    if (t == NUMBER) printf(\"(%\" PRIu32 \")\", l.number);\n    puts(\"\");\n    if (t == END || t == BAD) break;\n    if (t == WORD) ++words;\n    else if (t == NUMBER) ++numbers;\n    else if (t == STRING) ++strings;\n    else ++punctuation;\n  }\n  printf(\"words=%u numbers=%u strings=%u punctuation=%u\\n\",\n         words, numbers, strings, punctuation);\n  return 0;\n}\n",
          "lexer.h": "#ifndef LEXER_H\n#define LEXER_H\n#include <stdint.h>\ntypedef enum {\n  END,\n  WORD,\n  NUMBER,\n  STRING,\n  SEMI,\n  LP,\n  RP,\n  COMMA,\n  STAR,\n  EQUAL,\n  BAD\n} Token;\ntypedef struct {\n  const char *p;\n  char text[32];\n  uint32_t number;\n  const char *start;\n} Lexer;\nToken next(Lexer *l);\nconst char *token_name(Token t);\n\n#endif\n",
          "lexer.c": "#include \"lexer.h\"\n#include <stddef.h>\n\nToken next(Lexer *l) {\n  while (*l->p == ' ' || *l->p == '\\t' || *l->p == '\\n' || *l->p == '\\r')\n    ++l->p;\n  l->start = l->p;\n  unsigned char ch = (unsigned char)*l->p;\n  l->text[0] = 0;\n  if (!ch)\n    return END;\n  if (ch >= '0' && ch <= '9') {\n    uint32_t n = 0;\n    do {\n      unsigned digit = (unsigned)(*l->p - '0');\n      if (n > (UINT32_MAX - digit) / 10)\n        return BAD;\n      n = n * 10 + digit;\n      ++l->p;\n    } while (*l->p >= '0' && *l->p <= '9');\n    l->number = n;\n    return NUMBER;\n  }\n  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {\n    size_t n = 0;\n    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||\n           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p++;\n    }\n    l->text[n] = 0;\n    return WORD;\n  }\n  ++l->p;\n  if (ch == '\\'') {\n    size_t n = 0;\n    for (;;) {\n      if (!*l->p)\n        return BAD;\n      if (*l->p == '\\'' && l->p[1] != '\\'') {\n        ++l->p;\n        l->text[n] = 0;\n        return STRING;\n      }\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p;\n      if (*l->p == '\\'')\n        ++l->p;\n      ++l->p;\n    }\n  }\n  switch (ch) {\n  case ';':\n    return SEMI;\n  case '(':\n    return LP;\n  case ')':\n    return RP;\n  case ',':\n    return COMMA;\n  case '*':\n    return STAR;\n  case '=':\n    return EQUAL;\n  default:\n    return BAD;\n  }\n}\nconst char *token_name(Token t) {\n  const char *names[] = {\"END\", \"WORD\", \"NUMBER\", \"STRING\", \"SEMI\", \"LP\",\n                         \"RP\", \"COMMA\", \"STAR\", \"EQUAL\", \"BAD\"};\n  return names[t];\n}\n\n"
        },
        "browser": {
          "note": "The same named files compile together inline or with native GCC in Browser Linux. If you saved an earlier single-file draft, it still runs on its own; Reset loads the new tabs and Undo replacement restores your earlier draft."
        },
        "legacySingleFile": true
      },
      "2": {
        "intro": "Single quotes enclose a string token. Two consecutive quotes inside the string represent one quote character in the decoded value; spaces inside the quotes belong to that value.",
        "explanation": "next copies decoded bytes into its 32-byte text buffer after the opening quote. A single closing quote finishes the token; two consecutive quotes copy one quote and advance past both. A terminator before a closing quote returns BAD. Each decoded byte must leave room for the final zero, so at most 31 decoded bytes fit. Space, tab, LF and CR outside tokens are skipped; inside quotes nonzero bytes are preserved except for doubled quotes. The lexer is byte-oriented, not a Unicode validator. The input must already be a valid NUL-terminated string. The cursor and token rules are in lexer.c; lexer.h exposes the types and function declarations. Use main.c for the experiments.",
        "code": "#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include \"lexer.h\"\n\nint main(void) {\n  Lexer l = {.p = \"  'Ada Lovelace'  'O''Brien'\"};\n  for (;;) {\n    Token t = next(&l);\n    if (t == END) break;\n    if (t != STRING) { puts(token_name(t)); break; }\n    printf(\"string=[%s] bytes=%zu\\n\", l.text, strlen(l.text));\n  }\n  Lexer bad = {.p = \"'unfinished\"};\n  printf(\"unterminated=%d\\n\", next(&bad) == BAD);\n  return 0;\n}\n",
        "expected": "string=[Ada Lovelace] bytes=12\nstring=[O'Brien] bytes=7\nunterminated=1",
        "walkthrough": "The first string retains its space. The second has eight encoded payload bytes, but only seven decoded bytes because the doubled quote becomes one. next returns BAD for the separate unfinished token.",
        "pitfall": "A fixed-size token buffer needs a decoded-length check before every write, including escaped data.",
        "question": "Inside the SQL string 'O''Brien', is the doubled quote a token boundary?",
        "choices": [
          "Yes, it ends the statement",
          "No, it represents one quote character"
        ],
        "answer": 1,
        "why": "The lexer’s string state handles doubled quotes before looking for token boundaries.",
        "tryit": "Replace 'Ada Lovelace' with '' in l's initializer, leaving the other fixtures unchanged. Predict the bracketed value and length, then run. string=[] bytes=0 is a valid empty token, distinct from BAD.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter. Try 31 and 32 decoded bytes, a string with 30 letters followed by an encoded quote, and a string with no closing quote. Count decoded bytes rather than source characters. An empty string can be a valid token even if a subsequent schema rejects it.",
        "prediction": "Predict how many decoded bytes the doubled quote contributes to the second string.",
        "files": {
          "main.c": "#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include \"lexer.h\"\n\nint main(void) {\n  Lexer l = {.p = \"  'Ada Lovelace'  'O''Brien'\"};\n  for (;;) {\n    Token t = next(&l);\n    if (t == END) break;\n    if (t != STRING) { puts(token_name(t)); break; }\n    printf(\"string=[%s] bytes=%zu\\n\", l.text, strlen(l.text));\n  }\n  Lexer bad = {.p = \"'unfinished\"};\n  printf(\"unterminated=%d\\n\", next(&bad) == BAD);\n  return 0;\n}\n",
          "lexer.h": "#ifndef LEXER_H\n#define LEXER_H\n#include <stdint.h>\ntypedef enum {\n  END,\n  WORD,\n  NUMBER,\n  STRING,\n  SEMI,\n  LP,\n  RP,\n  COMMA,\n  STAR,\n  EQUAL,\n  BAD\n} Token;\ntypedef struct {\n  const char *p;\n  char text[32];\n  uint32_t number;\n  const char *start;\n} Lexer;\nToken next(Lexer *l);\nconst char *token_name(Token t);\n\n#endif\n",
          "lexer.c": "#include \"lexer.h\"\n#include <stddef.h>\n\nToken next(Lexer *l) {\n  while (*l->p == ' ' || *l->p == '\\t' || *l->p == '\\n' || *l->p == '\\r')\n    ++l->p;\n  l->start = l->p;\n  unsigned char ch = (unsigned char)*l->p;\n  l->text[0] = 0;\n  if (!ch)\n    return END;\n  if (ch >= '0' && ch <= '9') {\n    uint32_t n = 0;\n    do {\n      unsigned digit = (unsigned)(*l->p - '0');\n      if (n > (UINT32_MAX - digit) / 10)\n        return BAD;\n      n = n * 10 + digit;\n      ++l->p;\n    } while (*l->p >= '0' && *l->p <= '9');\n    l->number = n;\n    return NUMBER;\n  }\n  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {\n    size_t n = 0;\n    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||\n           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p++;\n    }\n    l->text[n] = 0;\n    return WORD;\n  }\n  ++l->p;\n  if (ch == '\\'') {\n    size_t n = 0;\n    for (;;) {\n      if (!*l->p)\n        return BAD;\n      if (*l->p == '\\'' && l->p[1] != '\\'') {\n        ++l->p;\n        l->text[n] = 0;\n        return STRING;\n      }\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p;\n      if (*l->p == '\\'')\n        ++l->p;\n      ++l->p;\n    }\n  }\n  switch (ch) {\n  case ';':\n    return SEMI;\n  case '(':\n    return LP;\n  case ')':\n    return RP;\n  case ',':\n    return COMMA;\n  case '*':\n    return STAR;\n  case '=':\n    return EQUAL;\n  default:\n    return BAD;\n  }\n}\nconst char *token_name(Token t) {\n  const char *names[] = {\"END\", \"WORD\", \"NUMBER\", \"STRING\", \"SEMI\", \"LP\",\n                         \"RP\", \"COMMA\", \"STAR\", \"EQUAL\", \"BAD\"};\n  return names[t];\n}\n\n"
        },
        "browser": {
          "note": "The same named files compile together inline or with native GCC in Browser Linux. If you saved an earlier single-file draft, it still runs on its own; Reset loads the new tabs and Undo replacement restores your earlier draft."
        },
        "legacySingleFile": true
      },
      "3": {
        "intro": "A grammar defines the complete legal token sequence. This parser accepts two statement shapes, and a valid prefix alone is not enough.",
        "explanation": "INSERT requires INSERT INTO people VALUES ( number , string , number ) ; then END. SELECT requires SELECT * FROM people, optionally WHERE id = number, then ; and END. Uppercase keywords and lowercase names are matched exactly. The lexer skips trailing space, tab, LF and CR before END. Numeric tokens are unsigned; signs, expressions and multiple statements are not supported. parse builds a local Statement and assigns *out only after the whole grammar succeeds; rejection preserves the caller’s fields. Syntax does not check schema or table state. The example starts in main.c. Open parser.c for the grammar and parser.h for the representation; lexer.c holds the earlier token reader.",
        "code": "#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include \"parser.h\"\n\nint main(void) {\n  Statement s = {0};\n  bool good = parse(\"INSERT INTO people VALUES (1, 'Ada', 90);\", &s);\n  bool second = parse(\"SELECT * FROM people\", &s);\n  bool trailing = parse(\"SELECT * FROM people; garbage\", &s);\n  printf(\"valid=%d second_rejected=%d trailing=%d\\n\", good, !second, !trailing);\n  printf(\"retained_insert=%d id=%\" PRIu32 \" name=%s score=%\" PRIu32 \"\\n\",\n         s.kind == INSERT_STMT, s.row.id, s.row.name, s.row.score);\n  return 0;\n}\n",
        "expected": "valid=1 second_rejected=1 trailing=1\nretained_insert=1 id=1 name=Ada score=90",
        "walkthrough": "The INSERT matches every required token. The second statement lacks its semicolon; the third has a word following its semicolon. Both reject, so the stored INSERT remains unchanged. The calls are separate statements; their execution order is explicit.",
        "pitfall": "Accepting a valid prefix while ignoring trailing tokens can hide malformed or unintended commands.",
        "question": "After the required semicolon, what may remain?",
        "choices": [
          "Only whitespace skipped by the lexer, then end of input",
          "Arbitrary additional tokens"
        ],
        "answer": 0,
        "why": "The parser requires the next token to be END.",
        "tryit": "Add a semicolon to the second SELECT string only. Predict all Boolean fields and the retained statement fields. The second parse now succeeds and overwrites s; the third still rejects. Explain why second_rejected=0 means acceptance.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter. Add space and a tab after the accepted INSERT semicolon, then a trailing word in a separate run. Verify full consumption and, for rejection, compare all logical fields of a sentinel Statement rather than comparing padding bytes.",
        "prediction": "Which input changes the caller-owned statement?",
        "files": {
          "main.c": "#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include \"parser.h\"\n\nint main(void) {\n  Statement s = {0};\n  bool good = parse(\"INSERT INTO people VALUES (1, 'Ada', 90);\", &s);\n  bool second = parse(\"SELECT * FROM people\", &s);\n  bool trailing = parse(\"SELECT * FROM people; garbage\", &s);\n  printf(\"valid=%d second_rejected=%d trailing=%d\\n\", good, !second, !trailing);\n  printf(\"retained_insert=%d id=%\" PRIu32 \" name=%s score=%\" PRIu32 \"\\n\",\n         s.kind == INSERT_STMT, s.row.id, s.row.name, s.row.score);\n  return 0;\n}\n",
          "lexer.h": "#ifndef LEXER_H\n#define LEXER_H\n#include <stdint.h>\ntypedef enum {\n  END,\n  WORD,\n  NUMBER,\n  STRING,\n  SEMI,\n  LP,\n  RP,\n  COMMA,\n  STAR,\n  EQUAL,\n  BAD\n} Token;\ntypedef struct {\n  const char *p;\n  char text[32];\n  uint32_t number;\n  const char *start;\n} Lexer;\nToken next(Lexer *l);\nconst char *token_name(Token t);\n\n#endif\n",
          "lexer.c": "#include \"lexer.h\"\n#include <stddef.h>\n\nToken next(Lexer *l) {\n  while (*l->p == ' ' || *l->p == '\\t' || *l->p == '\\n' || *l->p == '\\r')\n    ++l->p;\n  l->start = l->p;\n  unsigned char ch = (unsigned char)*l->p;\n  l->text[0] = 0;\n  if (!ch)\n    return END;\n  if (ch >= '0' && ch <= '9') {\n    uint32_t n = 0;\n    do {\n      unsigned digit = (unsigned)(*l->p - '0');\n      if (n > (UINT32_MAX - digit) / 10)\n        return BAD;\n      n = n * 10 + digit;\n      ++l->p;\n    } while (*l->p >= '0' && *l->p <= '9');\n    l->number = n;\n    return NUMBER;\n  }\n  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {\n    size_t n = 0;\n    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||\n           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p++;\n    }\n    l->text[n] = 0;\n    return WORD;\n  }\n  ++l->p;\n  if (ch == '\\'') {\n    size_t n = 0;\n    for (;;) {\n      if (!*l->p)\n        return BAD;\n      if (*l->p == '\\'' && l->p[1] != '\\'') {\n        ++l->p;\n        l->text[n] = 0;\n        return STRING;\n      }\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p;\n      if (*l->p == '\\'')\n        ++l->p;\n      ++l->p;\n    }\n  }\n  switch (ch) {\n  case ';':\n    return SEMI;\n  case '(':\n    return LP;\n  case ')':\n    return RP;\n  case ',':\n    return COMMA;\n  case '*':\n    return STAR;\n  case '=':\n    return EQUAL;\n  default:\n    return BAD;\n  }\n}\nconst char *token_name(Token t) {\n  const char *names[] = {\"END\", \"WORD\", \"NUMBER\", \"STRING\", \"SEMI\", \"LP\",\n                         \"RP\", \"COMMA\", \"STAR\", \"EQUAL\", \"BAD\"};\n  return names[t];\n}\n",
          "parser.h": "#ifndef PARSER_H\n#define PARSER_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef enum { INSERT_STMT, SELECT_STMT } Kind;\ntypedef struct {\n  Kind kind;\n  Row row;\n  bool filtered;\n  uint32_t key;\n} Statement;\nbool parse(const char *sql, Statement *out);\n\n#endif\n",
          "parser.c": "#include \"parser.h\"\n#include \"lexer.h\"\n#include <string.h>\n\nbool keyword(Lexer *l, const char *word) {\n  return next(l) == WORD && strcmp(l->text, word) == 0;\n}\nbool parse(const char *sql, Statement *out) {\n  Lexer l = {.p = sql};\n  Statement s = {0};\n  if (next(&l) != WORD)\n    return false;\n  if (strcmp(l.text, \"INSERT\") == 0) {\n    s.kind = INSERT_STMT;\n    if (!keyword(&l, \"INTO\") || !keyword(&l, \"people\") ||\n        !keyword(&l, \"VALUES\") || next(&l) != LP || next(&l) != NUMBER)\n      return false;\n    s.row.id = l.number;\n    if (next(&l) != COMMA || next(&l) != STRING)\n      return false;\n    memcpy(s.row.name, l.text, strlen(l.text) + 1);\n    if (next(&l) != COMMA || next(&l) != NUMBER)\n      return false;\n    s.row.score = l.number;\n    if (next(&l) != RP || next(&l) != SEMI || next(&l) != END)\n      return false;\n  } else if (strcmp(l.text, \"SELECT\") == 0) {\n    s.kind = SELECT_STMT;\n    if (next(&l) != STAR || !keyword(&l, \"FROM\") || !keyword(&l, \"people\"))\n      return false;\n    Token t = next(&l);\n    if (t == WORD && strcmp(l.text, \"WHERE\") == 0) {\n      if (!keyword(&l, \"id\") || next(&l) != EQUAL || next(&l) != NUMBER)\n        return false;\n      s.filtered = true;\n      s.key = l.number;\n      t = next(&l);\n    }\n    if (t != SEMI || next(&l) != END)\n      return false;\n  } else\n    return false;\n  *out = s;\n  return true;\n}\n\n"
        },
        "browser": {
          "note": "The same named files compile together inline or with native GCC in Browser Linux. If you saved an earlier single-file draft, it still runs on its own; Reset loads the new tabs and Undo replacement restores your earlier draft."
        },
        "legacySingleFile": true
      },
      "4": {
        "intro": "After checking syntax, copy the meaning into typed fields that outlive the local lexer.",
        "explanation": "Statement has a kind and fields for both statement shapes; it is not a union. INSERT uses row.id, row.name and row.score. Copy the decoded name because l.text is reused for later tokens and has automatic lifetime ending when parse returns. SELECT uses filtered and, only if filtered is true, key. The parser zero-initializes unused fields. A filtered SELECT with key zero is syntactically valid; the positive-key rule applies to inserted rows. The example starts in main.c. Open parser.c for the grammar and parser.h for the representation; lexer.c holds the earlier token reader.",
        "code": "#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include \"parser.h\"\n\nint main(void) {\n  Statement s = {0};\n  if (!parse(\"SELECT * FROM people WHERE id = 7;\", &s)) return 1;\n  printf(\"select=%d filtered=%d id=%\" PRIu32 \"\\n\",\n         s.kind == SELECT_STMT, s.filtered, s.key);\n  Statement insertion = {0};\n  if (!parse(\"INSERT INTO people VALUES (1, 'Ada', 90);\", &insertion)) return 1;\n  printf(\"insert=%d id=%\" PRIu32 \" name=%s score=%\" PRIu32 \"\\n\",\n         insertion.kind == INSERT_STMT, insertion.row.id,\n         insertion.row.name, insertion.row.score);\n  return 0;\n}\n",
        "expected": "select=1 filtered=1 id=7\ninsert=1 id=1 name=Ada score=90",
        "walkthrough": "The first statement stores the SELECT tag, a true predicate flag and key 7. The second stores the INSERT tag and a copied Row, including Ada after all subsequent token reads and after the local lexer has ceased to exist. Neither statement executes a query.",
        "pitfall": "A pointer into l.text would refer to a reused token buffer that ceases to exist when parse returns. Copy the needed bytes into the caller-owned Statement.",
        "question": "Why must the statement copy a string value out of the lexer’s reusable token buffer?",
        "choices": [
          "String literals always need malloc",
          "The lexer’s token buffer is reused"
        ],
        "answer": 1,
        "why": "The token buffer is reused and its lifetime ends when parse returns; the caller needs stable bytes.",
        "tryit": "Change id = 7 to id = 3 in the SELECT. Predict and run. Next remove the WHERE clause, keeping the semicolon. Explain why filtered=0 matters more than the unused key’s displayed zero.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter and use WHERE id = 0. Observe that filtered remains true. Change the INSERT name to a decoded doubled-quote string and observe the copied name after parsing.",
        "exampleTable": {
          "caption": "Which fields carry meaning?",
          "headings": [
            "Statement kind",
            "Meaningful values",
            "Unused fields"
          ],
          "rows": [
            [
              "INSERT",
              "row.id, row.name, row.score",
              "filtered, key"
            ],
            [
              "SELECT without WHERE",
              "filtered=false",
              "row, key"
            ],
            [
              "SELECT with WHERE",
              "filtered=true, key",
              "row"
            ]
          ]
        },
        "files": {
          "main.c": "#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include \"parser.h\"\n\nint main(void) {\n  Statement s = {0};\n  if (!parse(\"SELECT * FROM people WHERE id = 7;\", &s)) return 1;\n  printf(\"select=%d filtered=%d id=%\" PRIu32 \"\\n\",\n         s.kind == SELECT_STMT, s.filtered, s.key);\n  Statement insertion = {0};\n  if (!parse(\"INSERT INTO people VALUES (1, 'Ada', 90);\", &insertion)) return 1;\n  printf(\"insert=%d id=%\" PRIu32 \" name=%s score=%\" PRIu32 \"\\n\",\n         insertion.kind == INSERT_STMT, insertion.row.id,\n         insertion.row.name, insertion.row.score);\n  return 0;\n}\n",
          "lexer.h": "#ifndef LEXER_H\n#define LEXER_H\n#include <stdint.h>\ntypedef enum {\n  END,\n  WORD,\n  NUMBER,\n  STRING,\n  SEMI,\n  LP,\n  RP,\n  COMMA,\n  STAR,\n  EQUAL,\n  BAD\n} Token;\ntypedef struct {\n  const char *p;\n  char text[32];\n  uint32_t number;\n  const char *start;\n} Lexer;\nToken next(Lexer *l);\nconst char *token_name(Token t);\n\n#endif\n",
          "lexer.c": "#include \"lexer.h\"\n#include <stddef.h>\n\nToken next(Lexer *l) {\n  while (*l->p == ' ' || *l->p == '\\t' || *l->p == '\\n' || *l->p == '\\r')\n    ++l->p;\n  l->start = l->p;\n  unsigned char ch = (unsigned char)*l->p;\n  l->text[0] = 0;\n  if (!ch)\n    return END;\n  if (ch >= '0' && ch <= '9') {\n    uint32_t n = 0;\n    do {\n      unsigned digit = (unsigned)(*l->p - '0');\n      if (n > (UINT32_MAX - digit) / 10)\n        return BAD;\n      n = n * 10 + digit;\n      ++l->p;\n    } while (*l->p >= '0' && *l->p <= '9');\n    l->number = n;\n    return NUMBER;\n  }\n  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {\n    size_t n = 0;\n    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||\n           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p++;\n    }\n    l->text[n] = 0;\n    return WORD;\n  }\n  ++l->p;\n  if (ch == '\\'') {\n    size_t n = 0;\n    for (;;) {\n      if (!*l->p)\n        return BAD;\n      if (*l->p == '\\'' && l->p[1] != '\\'') {\n        ++l->p;\n        l->text[n] = 0;\n        return STRING;\n      }\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p;\n      if (*l->p == '\\'')\n        ++l->p;\n      ++l->p;\n    }\n  }\n  switch (ch) {\n  case ';':\n    return SEMI;\n  case '(':\n    return LP;\n  case ')':\n    return RP;\n  case ',':\n    return COMMA;\n  case '*':\n    return STAR;\n  case '=':\n    return EQUAL;\n  default:\n    return BAD;\n  }\n}\nconst char *token_name(Token t) {\n  const char *names[] = {\"END\", \"WORD\", \"NUMBER\", \"STRING\", \"SEMI\", \"LP\",\n                         \"RP\", \"COMMA\", \"STAR\", \"EQUAL\", \"BAD\"};\n  return names[t];\n}\n",
          "parser.h": "#ifndef PARSER_H\n#define PARSER_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef enum { INSERT_STMT, SELECT_STMT } Kind;\ntypedef struct {\n  Kind kind;\n  Row row;\n  bool filtered;\n  uint32_t key;\n} Statement;\nbool parse(const char *sql, Statement *out);\n\n#endif\n",
          "parser.c": "#include \"parser.h\"\n#include \"lexer.h\"\n#include <string.h>\n\nbool keyword(Lexer *l, const char *word) {\n  return next(l) == WORD && strcmp(l->text, word) == 0;\n}\nbool parse(const char *sql, Statement *out) {\n  Lexer l = {.p = sql};\n  Statement s = {0};\n  if (next(&l) != WORD)\n    return false;\n  if (strcmp(l.text, \"INSERT\") == 0) {\n    s.kind = INSERT_STMT;\n    if (!keyword(&l, \"INTO\") || !keyword(&l, \"people\") ||\n        !keyword(&l, \"VALUES\") || next(&l) != LP || next(&l) != NUMBER)\n      return false;\n    s.row.id = l.number;\n    if (next(&l) != COMMA || next(&l) != STRING)\n      return false;\n    memcpy(s.row.name, l.text, strlen(l.text) + 1);\n    if (next(&l) != COMMA || next(&l) != NUMBER)\n      return false;\n    s.row.score = l.number;\n    if (next(&l) != RP || next(&l) != SEMI || next(&l) != END)\n      return false;\n  } else if (strcmp(l.text, \"SELECT\") == 0) {\n    s.kind = SELECT_STMT;\n    if (next(&l) != STAR || !keyword(&l, \"FROM\") || !keyword(&l, \"people\"))\n      return false;\n    Token t = next(&l);\n    if (t == WORD && strcmp(l.text, \"WHERE\") == 0) {\n      if (!keyword(&l, \"id\") || next(&l) != EQUAL || next(&l) != NUMBER)\n        return false;\n      s.filtered = true;\n      s.key = l.number;\n      t = next(&l);\n    }\n    if (t != SEMI || next(&l) != END)\n      return false;\n  } else\n    return false;\n  *out = s;\n  return true;\n}\n\n"
        },
        "browser": {
          "note": "The same named files compile together inline or with native GCC in Browser Linux. If you saved an earlier single-file draft, it still runs on its own; Reset loads the new tabs and Undo replacement restores your earlier draft."
        },
        "legacySingleFile": true
      },
      "5": {
        "intro": "A grammatically valid statement can violate the schema. Report which stage fails before changing a table.",
        "explanation": "For syntax, take reads the next token and match compares its kind and, for a word, spelling. Errors distinguish BAD (lexical) from a grammar mismatch, store the unexpected token’s zero-based byte offset in the original valid NUL-terminated source, and name the expected token or word. The parser commits the new Statement only after END. validate then rejects unknown kinds and INSERT rows with a zero ID or an empty or unterminated name. SELECT accepts key zero. Schema and execution diagnostics identify the rule, not a source position. Duplicate IDs and capacity are checked by the table operation after validation. The example starts in main.c. Open parser.c for the grammar and parser.h for the representation; lexer.c holds the earlier token reader. table.c contains the established insertion contract.",
        "code": "#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include \"parser.h\"\n\nvoid report(const Error *error) {\n  printf(\"%s\", stage_name(error->stage));\n  if (error->stage == LEXICAL || error->stage == GRAMMAR)\n    printf(\" offset=%zu\", error->offset);\n  if (error->stage != ACCEPTED) printf(\" expected=%s\", error->expected);\n  puts(\"\");\n}\nint main(void) {\n  Table t = {.count = 0};\n  Error e = check_or_insert(&t, \"INSERT INTO people VALUES (2, 'Grace', 80);\");\n  report(&e);\n  e = check_or_insert(&t, \"INSERT INTO people VALUES (0, 'Ada', 90);\");\n  report(&e);\n  e = check_or_insert(&t, \"INSERT INTO people VALUES (1, 'Ada', 90;\");\n  report(&e);\n  printf(\"rows=%zu first=%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n         t.count, t.rows[0].id, t.rows[0].name, t.rows[0].score);\n  return 0;\n}\n",
        "expected": "accepted\nschema expected=valid kind, positive inserted ID and terminated nonempty name\ngrammar offset=39 expected=RP\nrows=1 first=2 | Grace | 80",
        "walkthrough": "The first command inserts Grace. The zero-ID statement parses but fails schema validation, while the missing right parenthesis fails at the semicolon (byte offset 39). Neither rejected command changes the existing row. This demonstration reports accepted SELECT without running its scan; actual query execution is the next chapter.",
        "pitfall": "Do not partially insert a row while still parsing later fields; a later syntax failure must leave the table unchanged.",
        "question": "Under the people schema’s positive-ID rule, which stage should reject ID zero?",
        "choices": [
          "Schema validation",
          "Character tokenization"
        ],
        "answer": 0,
        "why": "Zero is a valid numeric token but an invalid key under this schema.",
        "tryit": "Change only the second INSERT ID from 0 to 1, leaving the Grace starter and malformed third string unchanged. Predict the stages and row count, then run. The second insert now succeeds; the third still reports a grammar error. The original first row remains Grace.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter. Try an empty quoted name, an oversized number and a duplicate key in separate runs. Observe schema, lexical and execution errors (duplicate expects a new key), respectively; verify count and all logical fields of the original row remain unchanged.",
        "exampleTable": {
          "caption": "Where the original commands stop",
          "headings": [
            "Input",
            "Last stage",
            "Effect"
          ],
          "rows": [
            [
              "Grace, ID 2",
              "Accepted INSERT",
              "Append Grace"
            ],
            [
              "Ada, ID 0",
              "Schema",
              "No table change"
            ],
            [
              "Missing )",
              "Grammar (offset 39, RP)",
              "No table change"
            ]
          ]
        },
        "files": {
          "main.c": "#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include \"parser.h\"\n\nvoid report(const Error *error) {\n  printf(\"%s\", stage_name(error->stage));\n  if (error->stage == LEXICAL || error->stage == GRAMMAR)\n    printf(\" offset=%zu\", error->offset);\n  if (error->stage != ACCEPTED) printf(\" expected=%s\", error->expected);\n  puts(\"\");\n}\nint main(void) {\n  Table t = {.count = 0};\n  Error e = check_or_insert(&t, \"INSERT INTO people VALUES (2, 'Grace', 80);\");\n  report(&e);\n  e = check_or_insert(&t, \"INSERT INTO people VALUES (0, 'Ada', 90);\");\n  report(&e);\n  e = check_or_insert(&t, \"INSERT INTO people VALUES (1, 'Ada', 90;\");\n  report(&e);\n  printf(\"rows=%zu first=%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n         t.count, t.rows[0].id, t.rows[0].name, t.rows[0].score);\n  return 0;\n}\n",
          "lexer.h": "#ifndef LEXER_H\n#define LEXER_H\n#include <stdint.h>\ntypedef enum {\n  END,\n  WORD,\n  NUMBER,\n  STRING,\n  SEMI,\n  LP,\n  RP,\n  COMMA,\n  STAR,\n  EQUAL,\n  BAD\n} Token;\ntypedef struct {\n  const char *p;\n  char text[32];\n  uint32_t number;\n  const char *start;\n} Lexer;\nToken next(Lexer *l);\nconst char *token_name(Token t);\n\n#endif\n",
          "lexer.c": "#include \"lexer.h\"\n#include <stddef.h>\n\nToken next(Lexer *l) {\n  while (*l->p == ' ' || *l->p == '\\t' || *l->p == '\\n' || *l->p == '\\r')\n    ++l->p;\n  l->start = l->p;\n  unsigned char ch = (unsigned char)*l->p;\n  l->text[0] = 0;\n  if (!ch)\n    return END;\n  if (ch >= '0' && ch <= '9') {\n    uint32_t n = 0;\n    do {\n      unsigned digit = (unsigned)(*l->p - '0');\n      if (n > (UINT32_MAX - digit) / 10)\n        return BAD;\n      n = n * 10 + digit;\n      ++l->p;\n    } while (*l->p >= '0' && *l->p <= '9');\n    l->number = n;\n    return NUMBER;\n  }\n  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {\n    size_t n = 0;\n    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||\n           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p++;\n    }\n    l->text[n] = 0;\n    return WORD;\n  }\n  ++l->p;\n  if (ch == '\\'') {\n    size_t n = 0;\n    for (;;) {\n      if (!*l->p)\n        return BAD;\n      if (*l->p == '\\'' && l->p[1] != '\\'') {\n        ++l->p;\n        l->text[n] = 0;\n        return STRING;\n      }\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p;\n      if (*l->p == '\\'')\n        ++l->p;\n      ++l->p;\n    }\n  }\n  switch (ch) {\n  case ';':\n    return SEMI;\n  case '(':\n    return LP;\n  case ')':\n    return RP;\n  case ',':\n    return COMMA;\n  case '*':\n    return STAR;\n  case '=':\n    return EQUAL;\n  default:\n    return BAD;\n  }\n}\nconst char *token_name(Token t) {\n  const char *names[] = {\"END\", \"WORD\", \"NUMBER\", \"STRING\", \"SEMI\", \"LP\",\n                         \"RP\", \"COMMA\", \"STAR\", \"EQUAL\", \"BAD\"};\n  return names[t];\n}\n",
          "table.h": "#ifndef TABLE_H\n#define TABLE_H\n#include <stdint.h>\n#include <stddef.h>\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nStatus insert_row(Table *t, Row row);\n\n#endif\n",
          "table.c": "#include \"table.h\"\n#include <string.h>\n\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\n",
          "parser.h": "#ifndef PARSER_H\n#define PARSER_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include \"table.h\"\ntypedef enum { INSERT_STMT, SELECT_STMT } Kind;\ntypedef struct {\n  Kind kind;\n  Row row;\n  bool filtered;\n  uint32_t key;\n} Statement;\n\ntypedef enum { ACCEPTED, LEXICAL, GRAMMAR, SCHEMA, EXECUTION } Stage;\ntypedef struct { Stage stage; size_t offset; const char *expected; } Error;\nconst char *stage_name(Stage stage);\nbool parse(const char *sql, Statement *out, Error *error);\nbool validate(const Statement *s, Error *error);\nError check_or_insert(Table *t, const char *sql);\n\n#endif\n",
          "parser.c": "#include \"parser.h\"\n#include \"lexer.h\"\n#include <string.h>\n\nconst char *stage_name(Stage stage) {\n  const char *names[] = {\"accepted\", \"lexical\", \"grammar\", \"schema\", \"execution\"};\n  return names[stage];\n}\nbool match(Lexer *l, Token got, Token want, const char *word,\n           const char *sql, Error *error) {\n  if (got == want && (!word || strcmp(l->text, word) == 0)) return true;\n  *error = (Error){got == BAD ? LEXICAL : GRAMMAR,\n                   (size_t)(l->start - sql), word ? word : token_name(want)};\n  return false;\n}\nbool take(Lexer *l, Token want, const char *word, const char *sql, Error *error) {\n  return match(l, next(l), want, word, sql, error);\n}\n\nbool parse(const char *sql, Statement *out, Error *error) {\n  Lexer l = {.p = sql};\n  Statement s = {0};\n  *error = (Error){ACCEPTED, 0, \"\"};\n  Token first = next(&l);\n  if (first == WORD && strcmp(l.text, \"INSERT\") == 0) {\n    s.kind = INSERT_STMT;\n    if (!take(&l, WORD, \"INTO\", sql, error) ||\n        !take(&l, WORD, \"people\", sql, error) ||\n        !take(&l, WORD, \"VALUES\", sql, error) ||\n        !take(&l, LP, NULL, sql, error) || !take(&l, NUMBER, NULL, sql, error)) return false;\n    s.row.id = l.number;\n    if (!take(&l, COMMA, NULL, sql, error) || !take(&l, STRING, NULL, sql, error)) return false;\n    memcpy(s.row.name, l.text, strlen(l.text) + 1);\n    if (!take(&l, COMMA, NULL, sql, error) || !take(&l, NUMBER, NULL, sql, error)) return false;\n    s.row.score = l.number;\n    if (!take(&l, RP, NULL, sql, error) || !take(&l, SEMI, NULL, sql, error)) return false;\n  } else if (first == WORD && strcmp(l.text, \"SELECT\") == 0) {\n    s.kind = SELECT_STMT;\n    if (!take(&l, STAR, NULL, sql, error) || !take(&l, WORD, \"FROM\", sql, error) ||\n        !take(&l, WORD, \"people\", sql, error)) return false;\n    Token t = next(&l);\n    if (t == WORD && strcmp(l.text, \"WHERE\") == 0) {\n      if (!take(&l, WORD, \"id\", sql, error) || !take(&l, EQUAL, NULL, sql, error) ||\n          !take(&l, NUMBER, NULL, sql, error)) return false;\n      s.filtered = true;\n      s.key = l.number;\n      t = next(&l);\n    }\n    if (!match(&l, t, SEMI, NULL, sql, error)) return false;\n  } else {\n    *error = (Error){first == BAD ? LEXICAL : GRAMMAR,\n                     (size_t)(l.start - sql), \"INSERT or SELECT\"};\n    return false;\n  }\n  if (!take(&l, END, NULL, sql, error)) return false;\n  *out = s;\n  return true;\n}\nbool validate(const Statement *s, Error *error) {\n  *error = (Error){ACCEPTED, 0, \"\"};\n  if (s->kind == SELECT_STMT) return true;\n  if (s->kind == INSERT_STMT && s->row.id && s->row.name[0] &&\n      memchr(s->row.name, 0, sizeof s->row.name)) return true;\n  *error = (Error){SCHEMA, 0, \"valid kind, positive inserted ID and terminated nonempty name\"};\n  return false;\n}\n\nError check_or_insert(Table *t, const char *sql) {\n  Statement s = {0};\n  Error error;\n  if (!parse(sql, &s, &error) || !validate(&s, &error)) return error;\n  if (s.kind == INSERT_STMT) {\n    Status status = insert_row(t, s.row);\n    if (status == DUPLICATE) error = (Error){EXECUTION, 0, \"new key\"};\n    else if (status == FULL) error = (Error){EXECUTION, 0, \"available capacity\"};\n    else if (status != OK) error = (Error){EXECUTION, 0, \"valid row\"};\n  }\n  return error;\n}\n"
        },
        "browser": {
          "note": "The same named files compile together inline or with native GCC in Browser Linux. If you saved an earlier single-file draft, it still runs on its own; Reset loads the new tabs and Undo replacement restores your earlier draft."
        },
        "legacySingleFile": true
      }
    },
    "practicePlan": {
      "goal": "Test structured diagnostics and unchanged state for rejected statements.",
      "tasks": [
        "Use the completed Error stage, byte offset and expected-token interface in parsing-5. Extend main to check actual error fields rather than only printed strings.",
        "Check a missing semicolon, trailing token, unterminated string, oversized unsigned number, ID zero, empty name and duplicate ID. Initialize a sentinel Statement before rejected syntax and a populated table before rejected operations.",
        "For a valid INSERT and SELECT, compare the typed fields to independent expected values. Check filtered SELECT with key zero; do not execute a SELECT scan yet."
      ],
      "checks": [
        "Compare lexical and grammar offsets to the beginning of the unexpected token; schema and operation errors have no source offset.",
        "Compare each logical Statement or Row field and count after rejection; do not compare struct padding."
      ],
      "example": "parsing-5"
    }
  },
  "execution": {
    "intro": "Learn how a query scans, filters, projects, orders and summarizes rows. The first five examples are isolated direct C operators; the final example connects the supported single-statement INSERT and SELECT parser to the actual operators it implements. Connect the same logical scan and predicate to actual memory access order and optional scalar-versus-SIMD comparison; neither model changes the supported SQL grammar.",
    "outcomes": [
      "Scan and filter only initialized rows.",
      "Separate projection and ordering from storage mutation.",
      "Evaluate aggregates with defined empty-input behavior.",
      "Predict ordered row indices from independent unsigned lane comparisons and a bounded scalar tail."
    ],
    "topics": {
      "1": {
        "intro": "A table scan visits logical rows in storage order, not every reserved array slot.",
        "explanation": "The loop starts at index zero and visits each index i < t.count exactly once. It uses constant cursor state and makes Θ(n) row visits for n logical rows, plus the formatting and output work. The table appends rows and preserves relative order after deletion; SQL without ORDER BY need not promise presentation order. Five spare slots in this fixture are not rows. table.c provides the familiar checked insertion operation. Storage order is the index order used by the filter model in the next lesson. Capacity is not a license to examine uninitialized or spare slots.",
        "code": "#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include \"table.h\"\n\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  if (insert_row(&t, (Row){3, \"Ken\", 90}) != OK) return 1;\n  size_t examined = 0, emitted = 0;\n  for (size_t i = 0; i < t.count; ++i) {\n    ++examined;\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t.rows[i].id, t.rows[i].name, t.rows[i].score);\n    ++emitted;\n  }\n  printf(\"examined=%zu emitted=%zu\\n\", examined, emitted);\n  return 0;\n}\n",
        "expected": "1 | Ada | 90\n2 | Grace | 80\n3 | Ken | 90\nexamined=3 emitted=3",
        "walkthrough": "The checked inserts store Ada, Grace and Ken at indexes 0, 1 and 2. Each inspection emits exactly one row. The count reports three logical rows, not the eight allocated slots.",
        "pitfall": "Using capacity instead of count exposes storage that does not belong to the logical table.",
        "question": "Which value bounds the scan in main.c?",
        "choices": [
          "The initialized row count",
          "The maximum table capacity"
        ],
        "answer": 0,
        "why": "Unused capacity is reserved storage, not query input.",
        "tryit": "If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Swap the entire first and last checked insert_row calls. Predict the row order and both counters. Run and explain why IDs and contents are unchanged but presentation order changes.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter. Remove all three checked insertion lines. Predict no row lines and examined=0 emitted=0. In a separate run fill all eight slots with distinct IDs and verify both counters equal eight.",
        "prediction": "How many rows will the scan visit and emit, despite eight reserved slots?",
        "files": {
          "main.c": "#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include \"table.h\"\n\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  if (insert_row(&t, (Row){3, \"Ken\", 90}) != OK) return 1;\n  size_t examined = 0, emitted = 0;\n  for (size_t i = 0; i < t.count; ++i) {\n    ++examined;\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t.rows[i].id, t.rows[i].name, t.rows[i].score);\n    ++emitted;\n  }\n  printf(\"examined=%zu emitted=%zu\\n\", examined, emitted);\n  return 0;\n}\n",
          "table.h": "#ifndef TABLE_H\n#define TABLE_H\n#include <stdint.h>\n#include <stddef.h>\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nStatus insert_row(Table *t, Row row);\n\nvoid display(const Table *t);\n#endif\n",
          "table.c": "#include \"table.h\"\n#include <string.h>\n#include <inttypes.h>\n#include <stdio.h>\n\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\n\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\n"
        },
        "browser": {
          "note": "Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft."
        },
        "legacySingleFile": true
      },
      "2": {
        "intro": "A filter selects rows that satisfy a true/false predicate. The full scan still examines every rejected row.",
        "explanation": "passes compares score with threshold. The loop increments examined once for every logical row before calling passes. Only a true predicate increments matched and emits the row’s name. This is a direct C filter plus name-only display, not a parsed SQL score predicate. There are no null fields or three-valued logic. A later index may reduce candidates but must preserve results. The separate SIMD machine lesson compares a contiguous uint32_t score column rather than loading full Row structs. It groups four initialized scores when a complete batch remains, packs match bits into a mask, emits increasing row indices (the current batch base plus the matching lane number) and uses the scalar predicate for the tail. The score column is not a claim that Row.score fields are contiguous. Run the original C filter and edits first; then predict the lane mask and transfer result in the machine model below. The actual native code uses SSE2 on x86-64 or portable C otherwise.",
        "code": "#include <stdbool.h>\n#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include \"table.h\"\n\nbool passes(Row row, uint32_t threshold) {\n  return row.score >= threshold;\n}\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  if (insert_row(&t, (Row){3, \"Ken\", 90}) != OK) return 1;\n  uint32_t threshold = 90;\n  size_t examined = 0, matched = 0;\n  for (size_t i=0; i<t.count; ++i) {\n    ++examined;\n    if (passes(t.rows[i], threshold)) {\n      ++matched;\n      puts(t.rows[i].name);\n    }\n  }\n  printf(\"examined=%zu matched=%zu\\n\", examined, matched);\n  return 0;\n}\n",
        "expected": "Ada\nKen\nexamined=3 matched=2",
        "walkthrough": "Ada’s score 90 passes, Grace’s 80 fails, Ken’s 90 passes. Two matches come from three inspections; equality with threshold passes.",
        "pitfall": "Reporting only matching-row count as query work hides rejected-row comparisons.",
        "question": "In a full table scan, does emitting two matching rows imply that only two rows were examined?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "This operator must inspect the predicate for every scanned row.",
        "tryit": "If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Change threshold from 90 to 80. Predict the three names and both counts. Run, then change threshold to 91 and compare the no-match result. Explain why examined remains three.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter and remove all three checked insertion lines. The empty table visits no rows and matches none. Restore again and use threshold 90 to observe that equality passes. In the machine lesson, predict and step through threshold 90 and 100; compare the two-full-batches-plus-tail case (predict both masks and the selected indices before stepping), unsigned high-bit case, short and empty input. In native Linux or Browser Linux run python3 tools/check_machine_simd.py --compiler gcc from the course root; repeat with clang if available. Record the actual backend. The guest may use the scalar fallback, not the recorded x86-64 listing.",
        "prediction": "At threshold 90, which rows satisfy the predicate and how many rows are inspected?",
        "exampleTable": {
          "caption": "Predicate outcomes for the original fixture",
          "headings": [
            "Row",
            "Score",
            "score ≥ 90",
            "Emitted"
          ],
          "rows": [
            [
              "Ada",
              "90",
              "true",
              "Ada"
            ],
            [
              "Grace",
              "80",
              "false",
              "—"
            ],
            [
              "Ken",
              "90",
              "true",
              "Ken"
            ]
          ]
        },
        "files": {
          "main.c": "#include <stdbool.h>\n#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include \"table.h\"\n\nbool passes(Row row, uint32_t threshold) {\n  return row.score >= threshold;\n}\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  if (insert_row(&t, (Row){3, \"Ken\", 90}) != OK) return 1;\n  uint32_t threshold = 90;\n  size_t examined = 0, matched = 0;\n  for (size_t i=0; i<t.count; ++i) {\n    ++examined;\n    if (passes(t.rows[i], threshold)) {\n      ++matched;\n      puts(t.rows[i].name);\n    }\n  }\n  printf(\"examined=%zu matched=%zu\\n\", examined, matched);\n  return 0;\n}\n",
          "table.h": "#ifndef TABLE_H\n#define TABLE_H\n#include <stdint.h>\n#include <stddef.h>\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nStatus insert_row(Table *t, Row row);\n\nvoid display(const Table *t);\n#endif\n",
          "table.c": "#include \"table.h\"\n#include <string.h>\n#include <inttypes.h>\n#include <stdio.h>\n\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\n\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\n"
        },
        "browser": {
          "note": "Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft."
        },
        "legacySingleFile": true
      },
      "3": {
        "intro": "Projection chooses the result fields. It does not remove fields from storage.",
        "explanation": "The display loop prints id and name for every live row. score remains stored in the same Row objects. This direct C operator demonstration does not extend the SELECT * grammar to accept column lists. Ordinary SQL SELECT without DISTINCT can preserve multiple result rows with identical projected values; DISTINCT is separate. An ordered index list from a filter can select which stored rows to project. A row index refers to the current storage position, not the primary key; projection is a separate operation.",
        "code": "#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include \"table.h\"\n\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  if (insert_row(&t, (Row){3, \"Ken\", 90}) != OK) return 1;\n  for (size_t i=0; i<t.count; ++i)\n    printf(\"%\" PRIu32 \" | %s\\n\", t.rows[i].id, t.rows[i].name);\n  return 0;\n}\n",
        "expected": "1 | Ada\n2 | Grace\n3 | Ken",
        "walkthrough": "Each output line omits the score, but all three original scores remain in the table. Filtering chooses rows; projection chooses result columns.",
        "pitfall": "Do not erase unselected fields from the table while formatting a query result.",
        "question": "Does projection delete stored columns?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "It controls the result representation, not the underlying row schema.",
        "tryit": "If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Replace t.rows[i].id in the printf argument with t.rows[i].score, keeping PRIu32 and the name argument. Predict the three output lines. Then add display(&t); before return 0 to verify the original IDs and all stored fields remain.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter. Replace the whole printf with printf(\"%\" PRIu32 \"\\n\", t.rows[i].score);. Predict 90, 80, 90 on three lines. Duplicate projected scores are retained. The example prints fields directly; a typed operator could instead return a bounded array of value records.",
        "prediction": "Which original fields remain stored even when the output omits those fields?",
        "exampleTable": {
          "caption": "Stored fields and the projected output",
          "headings": [
            "Stored Row",
            "Output fields",
            "Stored score"
          ],
          "rows": [
            [
              "1 | Ada | 90",
              "1 | Ada",
              "90"
            ],
            [
              "2 | Grace | 80",
              "2 | Grace",
              "80"
            ],
            [
              "3 | Ken | 90",
              "3 | Ken",
              "90"
            ]
          ]
        },
        "files": {
          "main.c": "#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include \"table.h\"\n\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  if (insert_row(&t, (Row){3, \"Ken\", 90}) != OK) return 1;\n  for (size_t i=0; i<t.count; ++i)\n    printf(\"%\" PRIu32 \" | %s\\n\", t.rows[i].id, t.rows[i].name);\n  return 0;\n}\n",
          "table.h": "#ifndef TABLE_H\n#define TABLE_H\n#include <stdint.h>\n#include <stddef.h>\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nStatus insert_row(Table *t, Row row);\n\nvoid display(const Table *t);\n#endif\n",
          "table.c": "#include \"table.h\"\n#include <string.h>\n#include <inttypes.h>\n#include <stdio.h>\n\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\n\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\n"
        },
        "browser": {
          "note": "Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft."
        },
        "legacySingleFile": true
      },
      "4": {
        "intro": "ORDER BY determines result order; LIMIT keeps at most a requested number. Taking a prefix before ordering may change which rows are returned.",
        "explanation": "The direct C operator copies the count live rows into a disjoint bounded result array. qsort compares score ascending, then ID ascending to break ties; it does not rely on a stable sort. The output loop checks both limit and count. This fixture reserves eight slots regardless of count; a scalable copy needs O(n) additional row storage. ISO C does not specify qsort’s algorithm or stability. A valid top-k algorithm or appropriate index can reduce work while preserving results. The parser has no ORDER BY or LIMIT syntax yet. A SIMD filter mask does not implement ORDER BY or LIMIT. First select matching rows, then apply the specified ordering and limit; filling a lane batch does not change those semantics.",
        "code": "#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include \"table.h\"\n\nint by_score(const void *pa, const void *pb) {\n  const Row *a = pa, *b = pb;\n  if (a->score != b->score)\n    return (a->score > b->score) - (a->score < b->score);\n  return (a->id > b->id) - (a->id < b->id);\n}\n\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){3, \"Ken\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  size_t limit = 2;\n  Row result[TABLE_CAP];\n  memcpy(result, t.rows, t.count * sizeof result[0]);\n  qsort(result, t.count, sizeof result[0], by_score);\n  puts(\"result:\");\n  for (size_t i = 0; i < limit && i < t.count; ++i)\n    printf(\"%s %\" PRIu32 \"\\n\", result[i].name, result[i].score);\n  puts(\"stored:\");\n  display(&t);\n  return 0;\n}\n",
        "expected": "result:\nGrace 80\nAda 90\nstored:\n3 | Ken | 90\n1 | Ada | 90\n2 | Grace | 80",
        "walkthrough": "Storage order is Ken90, Ada90, Grace80. Sorted order is Grace80, Ada90, Ken90; ID 1 precedes ID 3 at the tied score. The first two sorted rows differ from the first two stored rows. The printed stored table proves sorting the copy leaves storage untouched.",
        "pitfall": "A limit does not generally permit stopping before sorting unless the input already satisfies the requested order or a correct top-k method is used.",
        "question": "Which happens first for ORDER BY score LIMIT 2?",
        "choices": [
          "Choose any two rows, then sort them",
          "Establish score order, then choose two rows"
        ],
        "answer": 1,
        "why": "The limit applies to the ordered result.",
        "tryit": "If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Change limit from 2 to 3. Predict all three sorted rows and the unchanged stored order. Then set limit to 0, and to 4, in separate runs. Explain why a limit above count never reads a spare slot.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter. Change only the count argument in qsort from t.count to limit. Here limit is 2 and count is 3. Predict Ada90, Ken90 instead of Grace80, Ada90. This intentionally sorts only the original prefix so it demonstrates why limiting before ordering can change membership. Restore before experimenting with any other limit.",
        "prediction": "Which two rows are returned after sorting, and would the same two be selected if only the initial prefix were sorted?",
        "exampleTable": {
          "caption": "Result ordering versus original row positions",
          "headings": [
            "Storage position",
            "Stored row",
            "Sorted position"
          ],
          "rows": [
            [
              "0",
              "Ken, 90, ID 3",
              "2"
            ],
            [
              "1",
              "Ada, 90, ID 1",
              "1"
            ],
            [
              "2",
              "Grace, 80, ID 2",
              "0"
            ]
          ]
        },
        "files": {
          "main.c": "#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include \"table.h\"\n\nint by_score(const void *pa, const void *pb) {\n  const Row *a = pa, *b = pb;\n  if (a->score != b->score)\n    return (a->score > b->score) - (a->score < b->score);\n  return (a->id > b->id) - (a->id < b->id);\n}\n\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){3, \"Ken\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  size_t limit = 2;\n  Row result[TABLE_CAP];\n  memcpy(result, t.rows, t.count * sizeof result[0]);\n  qsort(result, t.count, sizeof result[0], by_score);\n  puts(\"result:\");\n  for (size_t i = 0; i < limit && i < t.count; ++i)\n    printf(\"%s %\" PRIu32 \"\\n\", result[i].name, result[i].score);\n  puts(\"stored:\");\n  display(&t);\n  return 0;\n}\n",
          "table.h": "#ifndef TABLE_H\n#define TABLE_H\n#include <stdint.h>\n#include <stddef.h>\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nStatus insert_row(Table *t, Row row);\n\nvoid display(const Table *t);\n#endif\n",
          "table.c": "#include \"table.h\"\n#include <string.h>\n#include <inttypes.h>\n#include <stdio.h>\n\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\n\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\n"
        },
        "browser": {
          "note": "Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft."
        },
        "legacySingleFile": true
      },
      "5": {
        "intro": "An aggregate combines rows into a summary. Decide on the empty-input result before dividing.",
        "explanation": "At most eight uint32_t scores sum to at most 8 × UINT32_MAX, which fits uint64_t. Accumulate in this wide type; convert sum to double before division to preserve a fractional result. The conditional divides only when count is nonzero. This direct C example chooses count=0, sum=0 and average=0.00 for empty input. Standard SQL COUNT(*) returns zero for an empty result, while SUM and AVG return NULL. This demo has no nullable fields or aggregate syntax. The previous SIMD filter finds selected indices; an aggregate may instead combine many values into one result. Distinguish independent comparisons from dependent accumulation and the separate pipeline model below. The second scheduling model separates a ready operand from issue and ordered retirement. Predict which independent load could issue while an older addition waits, then compare the invented cycle counts without treating them as actual C or processor timing.",
        "code": "#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include \"table.h\"\n\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  if (insert_row(&t, (Row){3, \"Ken\", 90}) != OK) return 1;\n  uint64_t sum = 0;\n  for (size_t i=0; i<t.count; ++i) sum += t.rows[i].score;\n  double average = t.count ? (double)sum / (double)t.count : 0.0;\n  printf(\"count=%zu sum=%\" PRIu64 \" average=%.2f\\n\", t.count, sum, average);\n  return 0;\n}\n",
        "expected": "count=3 sum=260 average=86.67",
        "walkthrough": "The scores are 90, 80, 90; the running sum is 90, 170, 260. The mean is approximately 86.666…, printed as 86.67. A wide accumulator prevents wrapping on the bounded maximum sum.",
        "pitfall": "Widening a result after arithmetic does not repair an overflow that already occurred in the original type.",
        "question": "When is division for average permitted?",
        "choices": [
          "When the input count is nonzero",
          "For every possible table state"
        ],
        "answer": 0,
        "why": "Empty input requires a separate result policy.",
        "tryit": "If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Change Ken’s score from 90 to 100. Predict count, sum and average before running. Explain why count stays fixed. Restore and remove all three checked insertion lines to observe the explicit empty policy.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter. Replace the three scores with UINT32_MAX (keep the three distinct IDs). Predict sum=12884901885 and average=4294967295.00. Verify that the 64-bit accumulator does not wrap.",
        "prediction": "What are the successive sums and the formatted final average?",
        "exampleTable": {
          "caption": "Running aggregate in the original scan",
          "headings": [
            "Input score",
            "New sum",
            "Rows processed"
          ],
          "rows": [
            [
              "90 (Ada)",
              "90",
              "1"
            ],
            [
              "80 (Grace)",
              "170",
              "2"
            ],
            [
              "90 (Ken)",
              "260",
              "3"
            ]
          ]
        },
        "files": {
          "main.c": "#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include \"table.h\"\n\nint main(void) {\n  Table t = {.count = 0};\n  if (insert_row(&t, (Row){1, \"Ada\", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, \"Grace\", 80}) != OK) return 1;\n  if (insert_row(&t, (Row){3, \"Ken\", 90}) != OK) return 1;\n  uint64_t sum = 0;\n  for (size_t i=0; i<t.count; ++i) sum += t.rows[i].score;\n  double average = t.count ? (double)sum / (double)t.count : 0.0;\n  printf(\"count=%zu sum=%\" PRIu64 \" average=%.2f\\n\", t.count, sum, average);\n  return 0;\n}\n",
          "table.h": "#ifndef TABLE_H\n#define TABLE_H\n#include <stdint.h>\n#include <stddef.h>\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nStatus insert_row(Table *t, Row row);\n\nvoid display(const Table *t);\n#endif\n",
          "table.c": "#include \"table.h\"\n#include <string.h>\n#include <inttypes.h>\n#include <stdio.h>\n\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\n\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\n"
        },
        "browser": {
          "note": "Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft."
        },
        "legacySingleFile": true
      },
      "6": {
        "intro": "Turn complete SQL into a typed Statement, validate its schema, then execute a table operation. Keep result collection separate from formatting.",
        "explanation": "query calls parse then execute; execute validates its public typed input even if it came from somewhere other than parse. Invalid or unknown statement kinds are rejected. INSERT uses insert_row, which reports duplicate and full table separately. SELECT scans live rows and copies matches into a bounded Result; result publication takes place only on success. No mutation occurs for SELECT. Parsing, schema and execution errors retain the earlier stage, and rejection preserves both table and result. ORDER BY and LIMIT are standalone workshop helper operations, not yet recognized by the SQL grammar. Logical success does not guarantee delivery of printf output. Inspect executor.c for the new operator; parser.c, lexer.c and table.c are the previously studied components. The typed input Table and output Result obey their bounded count contracts; order_limit sorts a valid Result without changing the original table. The separate machine filter is not a new parser or SQL operator implementation. Keep grammar validation, bounded result collection and publication unchanged; optimize only a defined operator after verifying equivalent results.",
        "code": "#include <inttypes.h>\n#include <stdio.h>\n#include \"executor.h\"\n\nint main(void) {\n  Table t = {.count = 0};\n  Result result = {.count = 0};\n  const char *sql[] = {\"INSERT INTO people VALUES (1, 'Ada', 90);\",\n                       \"SELECT * FROM people WHERE id = 1;\"};\n  for (size_t i = 0; i < sizeof sql / sizeof *sql; ++i) {\n    Error error = query(&t, sql[i], &result);\n    if (error.stage != ACCEPTED) {\n      printf(\"%s\", stage_name(error.stage));\n      if (error.stage == LEXICAL || error.stage == GRAMMAR) printf(\" offset=%zu\", error.offset);\n      printf(\" expected=%s\\n\", error.expected);\n      continue;\n    }\n    for (size_t j=0; j<result.count; ++j)\n      printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\", result.rows[j].id,\n             result.rows[j].name, result.rows[j].score);\n    printf(\"matched=%zu\\n\", result.count);\n  }\n  printf(\"rows=%zu\\n\", t.count);\n  return 0;\n}\n",
        "expected": "matched=0\n1 | Ada | 90\nmatched=1\nrows=1",
        "walkthrough": "The INSERT appends Ada and returns an empty result (matched=0). The SELECT with id=1 returns a copied Row and matched=1. rows=1 is the stored table’s count. The result can be inspected without interpreting printed output. A missing key produces matched=0 without removing the stored row.",
        "pitfall": "Do not describe ORDER BY or SUM as accepted SQL until their grammar, validation, and executor paths are implemented together.",
        "question": "Which stage is allowed to mutate the table?",
        "choices": [
          "Tokenization as soon as INSERT is seen",
          "Execution after successful parsing and validation"
        ],
        "answer": 1,
        "why": "Malformed or invalid statements must leave stored state untouched.",
        "tryit": "If you have a draft, export the current source before restoring or editing; paste the saved draft back when finished. Change only the SELECT key from 1 to 2. Predict both matched counts and rows, then run. The valid SELECT returns no rows; storage still contains Ada.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter. Insert an additional string immediately after the successful INSERT: \"INSERT INTO people VALUES (1, 'Other', 9);\", (the trailing comma separates array elements). Run and observe execution expected=new key, followed by the original Ada row and rows=1. Repeat independently with ID zero and an incomplete INSERT; observe schema and grammar instead. Compare all logical fields in the contract workshop.",
        "prediction": "How many result rows does each command produce, and how many rows stay in storage?",
        "exampleTable": {
          "caption": "Actual pipeline for the starter",
          "headings": [
            "Command",
            "After parse/validate",
            "Execution effect",
            "Result rows"
          ],
          "rows": [
            [
              "INSERT",
              "Typed Row",
              "Append Ada",
              "0"
            ],
            [
              "SELECT WHERE id=1",
              "Predicate flag and key",
              "Read copied Ada",
              "1"
            ]
          ]
        },
        "files": {
          "main.c": "#include <inttypes.h>\n#include <stdio.h>\n#include \"executor.h\"\n\nint main(void) {\n  Table t = {.count = 0};\n  Result result = {.count = 0};\n  const char *sql[] = {\"INSERT INTO people VALUES (1, 'Ada', 90);\",\n                       \"SELECT * FROM people WHERE id = 1;\"};\n  for (size_t i = 0; i < sizeof sql / sizeof *sql; ++i) {\n    Error error = query(&t, sql[i], &result);\n    if (error.stage != ACCEPTED) {\n      printf(\"%s\", stage_name(error.stage));\n      if (error.stage == LEXICAL || error.stage == GRAMMAR) printf(\" offset=%zu\", error.offset);\n      printf(\" expected=%s\\n\", error.expected);\n      continue;\n    }\n    for (size_t j=0; j<result.count; ++j)\n      printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\", result.rows[j].id,\n             result.rows[j].name, result.rows[j].score);\n    printf(\"matched=%zu\\n\", result.count);\n  }\n  printf(\"rows=%zu\\n\", t.count);\n  return 0;\n}\n",
          "table.h": "#ifndef TABLE_H\n#define TABLE_H\n#include <stdint.h>\n#include <stddef.h>\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nStatus insert_row(Table *t, Row row);\n\nvoid display(const Table *t);\n#endif\n",
          "table.c": "#include \"table.h\"\n#include <string.h>\n#include <inttypes.h>\n#include <stdio.h>\n\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\n\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\n",
          "lexer.h": "#ifndef LEXER_H\n#define LEXER_H\n#include <stdint.h>\ntypedef enum {\n  END,\n  WORD,\n  NUMBER,\n  STRING,\n  SEMI,\n  LP,\n  RP,\n  COMMA,\n  STAR,\n  EQUAL,\n  BAD\n} Token;\ntypedef struct {\n  const char *p;\n  char text[32];\n  uint32_t number;\n  const char *start;\n} Lexer;\nToken next(Lexer *l);\nconst char *token_name(Token t);\n\n#endif\n",
          "lexer.c": "#include \"lexer.h\"\n#include <stddef.h>\n\nToken next(Lexer *l) {\n  while (*l->p == ' ' || *l->p == '\\t' || *l->p == '\\n' || *l->p == '\\r')\n    ++l->p;\n  l->start = l->p;\n  unsigned char ch = (unsigned char)*l->p;\n  l->text[0] = 0;\n  if (!ch)\n    return END;\n  if (ch >= '0' && ch <= '9') {\n    uint32_t n = 0;\n    do {\n      unsigned digit = (unsigned)(*l->p - '0');\n      if (n > (UINT32_MAX - digit) / 10)\n        return BAD;\n      n = n * 10 + digit;\n      ++l->p;\n    } while (*l->p >= '0' && *l->p <= '9');\n    l->number = n;\n    return NUMBER;\n  }\n  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {\n    size_t n = 0;\n    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||\n           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p++;\n    }\n    l->text[n] = 0;\n    return WORD;\n  }\n  ++l->p;\n  if (ch == '\\'') {\n    size_t n = 0;\n    for (;;) {\n      if (!*l->p)\n        return BAD;\n      if (*l->p == '\\'' && l->p[1] != '\\'') {\n        ++l->p;\n        l->text[n] = 0;\n        return STRING;\n      }\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p;\n      if (*l->p == '\\'')\n        ++l->p;\n      ++l->p;\n    }\n  }\n  switch (ch) {\n  case ';':\n    return SEMI;\n  case '(':\n    return LP;\n  case ')':\n    return RP;\n  case ',':\n    return COMMA;\n  case '*':\n    return STAR;\n  case '=':\n    return EQUAL;\n  default:\n    return BAD;\n  }\n}\nconst char *token_name(Token t) {\n  const char *names[] = {\"END\", \"WORD\", \"NUMBER\", \"STRING\", \"SEMI\", \"LP\",\n                         \"RP\", \"COMMA\", \"STAR\", \"EQUAL\", \"BAD\"};\n  return names[t];\n}\n",
          "parser.h": "#ifndef PARSER_H\n#define PARSER_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include \"table.h\"\ntypedef enum { INSERT_STMT, SELECT_STMT } Kind;\ntypedef struct {\n  Kind kind;\n  Row row;\n  bool filtered;\n  uint32_t key;\n} Statement;\n\ntypedef enum { ACCEPTED, LEXICAL, GRAMMAR, SCHEMA, EXECUTION } Stage;\ntypedef struct { Stage stage; size_t offset; const char *expected; } Error;\nconst char *stage_name(Stage stage);\nbool parse(const char *sql, Statement *out, Error *error);\nbool validate(const Statement *s, Error *error);\nError check_or_insert(Table *t, const char *sql);\n\n#endif\n",
          "parser.c": "#include \"parser.h\"\n#include \"lexer.h\"\n#include <string.h>\n\nconst char *stage_name(Stage stage) {\n  const char *names[] = {\"accepted\", \"lexical\", \"grammar\", \"schema\", \"execution\"};\n  return names[stage];\n}\nbool match(Lexer *l, Token got, Token want, const char *word,\n           const char *sql, Error *error) {\n  if (got == want && (!word || strcmp(l->text, word) == 0)) return true;\n  *error = (Error){got == BAD ? LEXICAL : GRAMMAR,\n                   (size_t)(l->start - sql), word ? word : token_name(want)};\n  return false;\n}\nbool take(Lexer *l, Token want, const char *word, const char *sql, Error *error) {\n  return match(l, next(l), want, word, sql, error);\n}\n\nbool parse(const char *sql, Statement *out, Error *error) {\n  Lexer l = {.p = sql};\n  Statement s = {0};\n  *error = (Error){ACCEPTED, 0, \"\"};\n  Token first = next(&l);\n  if (first == WORD && strcmp(l.text, \"INSERT\") == 0) {\n    s.kind = INSERT_STMT;\n    if (!take(&l, WORD, \"INTO\", sql, error) ||\n        !take(&l, WORD, \"people\", sql, error) ||\n        !take(&l, WORD, \"VALUES\", sql, error) ||\n        !take(&l, LP, NULL, sql, error) || !take(&l, NUMBER, NULL, sql, error)) return false;\n    s.row.id = l.number;\n    if (!take(&l, COMMA, NULL, sql, error) || !take(&l, STRING, NULL, sql, error)) return false;\n    memcpy(s.row.name, l.text, strlen(l.text) + 1);\n    if (!take(&l, COMMA, NULL, sql, error) || !take(&l, NUMBER, NULL, sql, error)) return false;\n    s.row.score = l.number;\n    if (!take(&l, RP, NULL, sql, error) || !take(&l, SEMI, NULL, sql, error)) return false;\n  } else if (first == WORD && strcmp(l.text, \"SELECT\") == 0) {\n    s.kind = SELECT_STMT;\n    if (!take(&l, STAR, NULL, sql, error) || !take(&l, WORD, \"FROM\", sql, error) ||\n        !take(&l, WORD, \"people\", sql, error)) return false;\n    Token t = next(&l);\n    if (t == WORD && strcmp(l.text, \"WHERE\") == 0) {\n      if (!take(&l, WORD, \"id\", sql, error) || !take(&l, EQUAL, NULL, sql, error) ||\n          !take(&l, NUMBER, NULL, sql, error)) return false;\n      s.filtered = true;\n      s.key = l.number;\n      t = next(&l);\n    }\n    if (!match(&l, t, SEMI, NULL, sql, error)) return false;\n  } else {\n    *error = (Error){first == BAD ? LEXICAL : GRAMMAR,\n                     (size_t)(l.start - sql), \"INSERT or SELECT\"};\n    return false;\n  }\n  if (!take(&l, END, NULL, sql, error)) return false;\n  *out = s;\n  return true;\n}\nbool validate(const Statement *s, Error *error) {\n  *error = (Error){ACCEPTED, 0, \"\"};\n  if (s->kind == SELECT_STMT) return true;\n  if (s->kind == INSERT_STMT && s->row.id && s->row.name[0] &&\n      memchr(s->row.name, 0, sizeof s->row.name)) return true;\n  *error = (Error){SCHEMA, 0, \"valid kind, positive inserted ID and terminated nonempty name\"};\n  return false;\n}\n\nError check_or_insert(Table *t, const char *sql) {\n  Statement s = {0};\n  Error error;\n  if (!parse(sql, &s, &error) || !validate(&s, &error)) return error;\n  if (s.kind == INSERT_STMT) {\n    Status status = insert_row(t, s.row);\n    if (status == DUPLICATE) error = (Error){EXECUTION, 0, \"new key\"};\n    else if (status == FULL) error = (Error){EXECUTION, 0, \"available capacity\"};\n    else if (status != OK) error = (Error){EXECUTION, 0, \"valid row\"};\n  }\n  return error;\n}\n",
          "executor.h": "#ifndef EXECUTOR_H\n#define EXECUTOR_H\n#include \"parser.h\"\ntypedef struct { Row rows[TABLE_CAP]; size_t count; } Result;\nError execute(Table *t, const Statement *s, Result *out);\nError query(Table *t, const char *sql, Result *out);\nvoid order_limit(Result *result, size_t limit);\n#endif\n",
          "executor.c": "#include \"executor.h\"\n#include <stdlib.h>\n\nError execute(Table *t, const Statement *s, Result *out) {\n  Error error;\n  if (!validate(s, &error)) return error;\n  Result result = {.count = 0};\n  if (s->kind == INSERT_STMT) {\n    Status status = insert_row(t, s->row);\n    if (status == DUPLICATE) return (Error){EXECUTION, 0, \"new key\"};\n    if (status == FULL) return (Error){EXECUTION, 0, \"available capacity\"};\n    if (status != OK) return (Error){EXECUTION, 0, \"valid row\"};\n  } else {\n    for (size_t i=0; i<t->count; ++i)\n      if (!s->filtered || t->rows[i].id == s->key)\n        result.rows[result.count++] = t->rows[i];\n  }\n  *out = result;\n  return error;\n}\n\nError query(Table *t, const char *sql, Result *out) {\n  Statement s;\n  Error error;\n  if (!parse(sql, &s, &error)) return error;\n  return execute(t, &s, out);\n}\n\nint by_score(const void *pa, const void *pb) {\n  const Row *a = pa, *b = pb;\n  if (a->score != b->score)\n    return (a->score > b->score) - (a->score < b->score);\n  return (a->id > b->id) - (a->id < b->id);\n}\n\n/* Workshop helper: the supported SQL parser does not call this yet. */\nvoid order_limit(Result *result, size_t limit) {\n  qsort(result->rows, result->count, sizeof result->rows[0], by_score);\n  if (limit < result->count) result->count = limit;\n}\n"
        },
        "browser": {
          "note": "Run the named source files together inline or with GCC in Browser Linux. If you saved an earlier single-file draft, Reset loads the current tabs; Undo replacement restores your previous runnable draft."
        },
        "legacySingleFile": true
      }
    },
    "practicePlan": {
      "goal": "Extend the bounded typed SELECT result with one earlier operator.",
      "tasks": [
        "First run the original INSERT and SELECT. Choose Open Browser Linux below and run make check-examples PART=5 to execute the independent native contract (look for PASS execution contract; order checks=720). In the Browser Linux source editor, select native/chapters/execution/contract.c to read or copy the fixture. To run the same fixture inline, first export the current main.c draft, then replace only the main.c tab below with that file’s complete contents; leave the helper tabs unchanged. Run code and expect execution contract passed; order checks=720. Restore the original main if needed before extending the grammar; retain the saved draft and paste it back when finished.",
        "Add optional ordered and limit fields to Statement in parser.h. In parser.c, accept ORDER BY score LIMIT 2 (or another unsigned limit) after the optional WHERE and before the required semicolon. Validate that these new fields are meaningful only for SELECT. Preserve all existing grammar and rejection behavior.",
        "After collecting SELECT rows, call the supplied order_limit helper only for the ordered form. Preserve the original storage order. Keep result collection separate from output.",
        "Test an empty table, fewer than two matches, ties, zero limit and a limit above the result count. Test no ORDER BY, malformed order/limit syntax, duplicate insertion and preserved state.",
        "Before changing the grammar, compare the machine lesson’s scalar and SIMD results, including high-bit unsigned scores and a partial tail. Explain why the selected indices remain in storage order and why this test does not implement a new SQL clause."
      ],
      "checks": [
        "Compare complete sorted result rows with an independent minimum-selection reference, including tie ID and original storage order.",
        "The provided contract verifies current grammar, operators and state preservation; extend it to cover your newly accepted SQL syntax before marking this workshop complete.",
        "Verify identical selected indices and count on the actual supported compiler backend; distinguish the hypothetical lane model from a native measurement."
      ],
      "example": "execution-6",
      "command": "make check-examples PART=5",
      "workspace": "native/chapters/execution"
    }
  },
  "persistence": {
    "intro": "Define the bytes of a file independently of struct layout. Save and load a bounded flat TDB1 record file, then learn a separate fixed-page addressing abstraction. Loading validates a temporary table before replacing live rows. These are separate teaching components, not a paged database or a crash-durable transaction protocol; the bundled TinyDB CLI and later portability target have their own contracts. Apply the same byte-contract reasoning to your own TinyDB table and query modules in portable save/load checkpoint 3.",
    "outcomes": [
      "Document a versioned little-endian record format.",
      "Read and write bounded fixed-size pages.",
      "Reject truncated, corrupt, duplicate-key, and trailing input without replacing live state.",
      "Implement portable save and validated load in the existing learner-owned TinyDB project."
    ],
    "topics": {
      "1": {
        "intro": "A header is a small byte sequence at the start of a file that identifies its format and supplies information for reading it. Unsupported versions require rejection or an explicit migration.",
        "explanation": "The header has eight bytes: offsets 0–3 are magic TDB1 (54 44 42 31 hexadecimal); offset 4 is version 1; offset 5 is record width 40 decimal (0x28); offset 6 is row count, at most eight; offset 7 is reserved zero. For n records the complete flat file needs 8 + 40n bytes. This example checks CHAR_BIT == 8; later records use uint32_t. Magic identifies a format, not authenticity. This starter only constructs the header array, not a complete file. TinyDB checkpoint 3 on the Part 5 project page uses different magic bytes (TDB3), version 1 and a one-byte bounded count. A TDB1 reader cannot assume it shares this layout.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n_Static_assert(CHAR_BIT == 8, \"eight-bit format required\");\n\nint main(void) {\n  unsigned char header[8] = {0x54, 0x44, 0x42, 0x31, 1, 40, 2, 0};\n  printf(\"version=%u record_bytes=%u rows=%u reserved=%u\\n\", (unsigned)header[4],\n         (unsigned)header[5], (unsigned)header[6], (unsigned)header[7]);\n  return 0;\n}\n",
        "expected": "version=1 record_bytes=40 rows=2 reserved=0",
        "walkthrough": "The array advertises two records. Console prints version 1, width 40, rows 2 and reserved 0. A valid complete file would have 88 bytes; the array has only eight. The reader must check magic, version, width, reserved byte, count, all declared records and clean end of file.",
        "pitfall": "An application must not treat an unknown version as if it were the current format.",
        "question": "What should an unsupported version cause?",
        "choices": [
          "Explicit rejection or a defined migration path",
          "An unchecked raw-struct read"
        ],
        "answer": 0,
        "why": "Different layouts need deliberate compatibility handling.",
        "tryit": "Change header[6] from 2 to 3. Predict the fields, run and calculate the required complete file length: 128 bytes. The array is still eight bytes; the 128-byte total is a coincidence, not pager integration.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run and change the format example here. The same source also builds with a native C17 toolchain."
        },
        "extension": "Use the later loader to reject a wrong magic, version, record width, reserved byte and count. The loader must not publish the replacement table until all checks succeed.",
        "prediction": "How long would a complete file with two declared records be?"
      },
      "2": {
        "intro": "Encode the specified fields and bytes, not a C struct’s object representation.",
        "explanation": "A 40-byte record stores the little-endian uint32_t ID at offsets 0–3, a 32-byte nonempty terminated name at 4–35, and little-endian score at 36–39. encode_row checks fields, clears all output bytes, copies only the name bytes before NUL and encodes the two numbers. decode_row first checks exact size and validity, builds a local Row and assigns only on success. It accepts any bytes after the first name NUL and normalizes the unused suffix to zeros in the decoded Row; it does not validate UTF-8. The encoder/decoder assume valid nonoverlapping pointers with space for the stated record/Row. Eight-bit bytes and uint32_t are required. Inspect codec.c for the helpers. In checkpoint 3, explicitly encode the positive ID as four big-endian bytes, the score and name length as one byte each, followed by exactly the declared nonzero name bytes. The C row has an in-memory terminator; the file does not store it. Inspect the small fixture and predict the independent record before implementing.",
        "code": "#include \"codec.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n  Row row = {513, \"Ada\", 90}, copy = {0};\n  unsigned char bytes[ROW_BYTES];\n  if (!encode_row(bytes,&row) || !decode_row(bytes,sizeof bytes,&copy)) return 1;\n  printf(\"id_bytes=%u,%u,%u,%u row=%\" PRIu32 \":%s:%\" PRIu32 \"\\n\",\n         (unsigned)bytes[0],(unsigned)bytes[1],(unsigned)bytes[2],(unsigned)bytes[3],\n         copy.id,copy.name,copy.score);\n  return 0;\n}\n",
        "expected": "id_bytes=1,2,0,0 row=513:Ada:90",
        "walkthrough": "ID 513 is 0x00000201, encoded as 01 02 00 00 in hex. On the supported ASCII-compatible target Ada starts 41 64 61 00; the suffix is zero through offset 35. Score 90 stores 5a 00 00 00. Console displays the decimal ID bytes and decoded row, not the entire record.",
        "pitfall": "A round trip alone can hide matching encoder/decoder bugs; also compare independently specified bytes.",
        "question": "Does the specified 40-byte row encoding depend on sizeof(Row)?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Its forty bytes are specified by offsets, independent of struct padding.",
        "tryit": "Change ID 513 to 258. Predict id_bytes and the decoded row. Run and explain the little-endian order. Expected decimal bytes are 2,1,0,0.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run the focused codec in the browser or GCC. Reset loads the current source tabs; Undo replacement recovers an earlier runnable single-file draft."
        },
        "extension": "Restore the starter. Add a hex dump before return: for (size_t i=0; i<ROW_BYTES; ++i) printf(\"%02x \", (unsigned)bytes[i]); then puts(\"\");. Compare with independent byte ranges for ID, name, score. Test 31-byte name, invalid zero ID, unterminated name, maximum score and rejected decode using the workshop fixture.",
        "prediction": "Which of the four ID bytes is nonzero for 513?",
        "legacySingleFile": true,
        "files": {
          "main.c": "#include \"codec.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n  Row row = {513, \"Ada\", 90}, copy = {0};\n  unsigned char bytes[ROW_BYTES];\n  if (!encode_row(bytes,&row) || !decode_row(bytes,sizeof bytes,&copy)) return 1;\n  printf(\"id_bytes=%u,%u,%u,%u row=%\" PRIu32 \":%s:%\" PRIu32 \"\\n\",\n         (unsigned)bytes[0],(unsigned)bytes[1],(unsigned)bytes[2],(unsigned)bytes[3],\n         copy.id,copy.name,copy.score);\n  return 0;\n}\n",
          "codec.h": "#ifndef CODEC_H\n#define CODEC_H\n#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <stdbool.h>\n_Static_assert(CHAR_BIT == 8, \"TDB1 requires eight-bit bytes\");\nenum { ROW_BYTES = 40, HEADER_BYTES = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\nbool encode_row(unsigned char *out, const Row *row);\nbool decode_row(const unsigned char *in, size_t n, Row *out);\n#endif\n",
          "codec.c": "#include \"codec.h\"\n#include <string.h>\n\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\n"
        }
      },
      "3": {
        "intro": "A database page is a fixed-size block addressed by number. It is not an OS virtual-memory page or CPU cache line. This separate page-file model is not the flat row format.",
        "explanation": "Page size is 128 bytes; pages counts contiguous initialized pages. write_page overwrites an existing ID or appends exactly id==pages; gaps reject. read_page accepts only id<pages. page_offset checks whether the multiplication fits size_t, then checks the full page extent in both size_t and long before converting to fseek’s offset. A successful append increments count only after a full write and successful fflush. Every read seeks then requires all bytes. The caller supplies an open binary update stream, a count matching contiguous initialized pages and valid buffers of 128 bytes. Actual I/O failure may partly change file bytes or read output; no crash-durability guarantee. The learner-owned checkpoint 3 uses a flat variable-length row file. It introduces no page allocation, so the page addressing model remains a separate prerequisite for later project work.",
        "code": "#include \"pager.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n  FILE *f=tmpfile();\n  if (!f) return 1;\n  Pager p={f,0};\n  unsigned char page[PAGE_BYTES]={0},copy[PAGE_BYTES];\n  page[7]=42;\n  if (!write_page(&p,0,page) || !read_page(&p,0,copy)) { fclose(f); return 1; }\n  unsigned marker=copy[7];\n  bool missing=!read_page(&p,1,copy);\n  printf(\"pages=%zu byte7=%u missing=%d\\n\",p.pages,marker,missing);\n  return fclose(f)!=0;\n}\n",
        "expected": "pages=1 byte7=42 missing=1",
        "walkthrough": "tmpfile opens an empty binary update stream. Write page 0 with marker 42 at byte 7, then read it. The attempt to read page 1 is rejected before I/O. The marker is captured and the rejection evaluated in separate statements before printing.",
        "pitfall": "An unchecked page_id×page_size can overflow before fseek receives the offset.",
        "question": "Under this pager’s contiguous-page policy, which page ID may be appended?",
        "choices": [
          "Exactly the current page count",
          "Any arbitrary unbounded page ID"
        ],
        "answer": 0,
        "why": "This pager rejects gaps and tracks contiguous initialized pages.",
        "tryit": "Open native/examples/persistence-3/main.c in Browser Linux’s source editor. Change page[7]=42 to page[7]=17. Choose Run edited source in Linux and predict pages=1 byte7=17 missing=1.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter. Append page 1 with marker 99, read both pages and verify markers at file offsets 7 and 135. Overwrite page 0 and verify count stays two. Test gap write and missing read; compare all bytes and count on pre-I/O rejection using the pager contract fixture.",
        "prediction": "Which page ID is missing after appending page zero?",
        "files": {
          "main.c": "#include \"pager.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n  FILE *f=tmpfile();\n  if (!f) return 1;\n  Pager p={f,0};\n  unsigned char page[PAGE_BYTES]={0},copy[PAGE_BYTES];\n  page[7]=42;\n  if (!write_page(&p,0,page) || !read_page(&p,0,copy)) { fclose(f); return 1; }\n  unsigned marker=copy[7];\n  bool missing=!read_page(&p,1,copy);\n  printf(\"pages=%zu byte7=%u missing=%d\\n\",p.pages,marker,missing);\n  return fclose(f)!=0;\n}\n",
          "pager.h": "#ifndef PAGER_H\n#define PAGER_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdio.h>\nenum { PAGE_BYTES = 128 };\ntypedef struct { FILE *file; size_t pages; } Pager;\nbool page_offset(size_t id, long *out);\nbool write_page(Pager *p, size_t id, const unsigned char *data);\nbool read_page(Pager *p, size_t id, unsigned char *out);\n#endif\n",
          "pager.c": "#include \"pager.h\"\n#include <limits.h>\n#include <stdint.h>\n\nbool page_offset(size_t id, long *out) {\n  if (id > SIZE_MAX / PAGE_BYTES) return false;\n  size_t start=id * PAGE_BYTES;\n  if (start > SIZE_MAX - PAGE_BYTES ||\n      (uintmax_t)start > (uintmax_t)LONG_MAX - PAGE_BYTES) return false;\n  *out=(long)start;\n  return true;\n}\nbool write_page(Pager *p, size_t id, const unsigned char *data) {\n  long offset;\n  if (id>p->pages || !page_offset(id,&offset)) return false;\n  if (fseek(p->file,offset,SEEK_SET)!=0 ||\n      fwrite(data,1,PAGE_BYTES,p->file)!=PAGE_BYTES || fflush(p->file)!=0) return false;\n  if (id==p->pages) ++p->pages;\n  return true;\n}\nbool read_page(Pager *p, size_t id, unsigned char *out) {\n  long offset;\n  if (id>=p->pages || !page_offset(id,&offset)) return false;\n  return fseek(p->file,offset,SEEK_SET)==0 &&\n         fread(out,1,PAGE_BYTES,p->file)==PAGE_BYTES;\n}\n"
        }
      },
      "4": {
        "intro": "A pager concentrates address arithmetic and stream operations in one interface, with explicit ownership and failure behavior.",
        "explanation": "Pager borrows a FILE pointer and counts initialized pages. The caller opens and closes the stream. write_page rejects gaps before seeking, and a failed seek, short write or failed flush leaves logical count unchanged. The bytes may nevertheless be partially changed on I/O failure; treat such a file as potentially inconsistent. Read failures after I/O can partly change the destination. Pre-I/O bounds failures do not touch it. Both lessons use the same pager implementation; there is no transaction or crash-durable guarantee. The checkpoint 3 save/load module owns its opened streams and checks each operation, including close. The C library may buffer output, and the OS can buffer file data. Successful write and close do not establish physical durability; save failure can leave partial file bytes.",
        "code": "#include \"pager.h\"\n#include <stdio.h>\n\nint main(void) {\n  FILE *f=tmpfile();\n  if (!f) return 1;\n  Pager p={f,0};\n  unsigned char page[PAGE_BYTES]={0},copy[PAGE_BYTES];\n  page[0]=9;\n  bool gap=!write_page(&p,2,page);\n  size_t after_gap=p.pages;\n  bool valid=write_page(&p,0,page) && read_page(&p,0,copy);\n  printf(\"gap_rejected=%d after_gap=%zu valid=%d pages=%zu marker=%u\\n\",\n         gap,after_gap,valid,p.pages,valid?(unsigned)copy[0]:0);\n  return fclose(f)!=0 || !valid;\n}\n",
        "expected": "gap_rejected=1 after_gap=0 valid=1 pages=1 marker=9",
        "walkthrough": "Writing page 2 with pages=0 is a gap and leaves count zero. Writing page 0 then appends successfully; reading it returns marker 9. The stream still belongs to main, which checks fclose.",
        "pitfall": "A boolean page write is not a transaction commit; naming it commit would imply guarantees it lacks.",
        "question": "Who closes the FILE stream borrowed by Pager?",
        "choices": [
          "Every read_page call",
          "The caller that owns it"
        ],
        "answer": 1,
        "why": "The pager borrows the FILE rather than taking ownership.",
        "tryit": "Open native/examples/persistence-4/main.c in Browser Linux. Change page[0]=9 to page[0]=17 and Run edited source in Linux. Predict gap_rejected=1 after_gap=0 valid=1 pages=1 marker=17.",
        "input": "",
        "runtime": "native",
        "extension": "Restore. Test existing-page overwrite, a gap and a deliberately shortened file in the independent pager contract. Compare the logical count, all initialized bytes and pre-I/O rejected read output. Do not assert that an actual partial I/O failure preserves bytes.",
        "prediction": "Why is page 0 still the next valid append after the rejected write?",
        "files": {
          "main.c": "#include \"pager.h\"\n#include <stdio.h>\n\nint main(void) {\n  FILE *f=tmpfile();\n  if (!f) return 1;\n  Pager p={f,0};\n  unsigned char page[PAGE_BYTES]={0},copy[PAGE_BYTES];\n  page[0]=9;\n  bool gap=!write_page(&p,2,page);\n  size_t after_gap=p.pages;\n  bool valid=write_page(&p,0,page) && read_page(&p,0,copy);\n  printf(\"gap_rejected=%d after_gap=%zu valid=%d pages=%zu marker=%u\\n\",\n         gap,after_gap,valid,p.pages,valid?(unsigned)copy[0]:0);\n  return fclose(f)!=0 || !valid;\n}\n",
          "pager.h": "#ifndef PAGER_H\n#define PAGER_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdio.h>\nenum { PAGE_BYTES = 128 };\ntypedef struct { FILE *file; size_t pages; } Pager;\nbool page_offset(size_t id, long *out);\nbool write_page(Pager *p, size_t id, const unsigned char *data);\nbool read_page(Pager *p, size_t id, unsigned char *out);\n#endif\n",
          "pager.c": "#include \"pager.h\"\n#include <limits.h>\n#include <stdint.h>\n\nbool page_offset(size_t id, long *out) {\n  if (id > SIZE_MAX / PAGE_BYTES) return false;\n  size_t start=id * PAGE_BYTES;\n  if (start > SIZE_MAX - PAGE_BYTES ||\n      (uintmax_t)start > (uintmax_t)LONG_MAX - PAGE_BYTES) return false;\n  *out=(long)start;\n  return true;\n}\nbool write_page(Pager *p, size_t id, const unsigned char *data) {\n  long offset;\n  if (id>p->pages || !page_offset(id,&offset)) return false;\n  if (fseek(p->file,offset,SEEK_SET)!=0 ||\n      fwrite(data,1,PAGE_BYTES,p->file)!=PAGE_BYTES || fflush(p->file)!=0) return false;\n  if (id==p->pages) ++p->pages;\n  return true;\n}\nbool read_page(Pager *p, size_t id, unsigned char *out) {\n  long offset;\n  if (id>=p->pages || !page_offset(id,&offset)) return false;\n  return fseek(p->file,offset,SEEK_SET)==0 &&\n         fread(out,1,PAGE_BYTES,p->file)==PAGE_BYTES;\n}\n"
        }
      },
      "5": {
        "intro": "The inline runner creates temporary program files for each run. To keep a file between commands, use the separate browser-backed command workspace or export a copy.",
        "explanation": "The no-argument mode writes people.tdb, closes it, reopens for reading and validates into a new table. The import mode takes two command-line arguments: import and a filename. It only reads that file. Opening with wb truncates an existing file; choose the demonstration filename only if it is safe to replace. The 88-byte two-row file has an eight-byte header and two 40-byte records. Inline files reset each run; workspace files are separately saved in browser storage and Download creates a separate copy. Browser Linux guest files and native files are separate. KEEP_FILES=1 controls native example cleanup, not physical durability. main is near the top of this single-file example so the whole program can transfer to command workspace; previously studied helpers follow it. The capstone checkpoint runs in the prepared Browser Linux project directory using its own C17 modules and scratch fixtures. Read the capstone instructions for work archive export and per-module backup before migrating an older guest. The bundled command workspace program is a separate implementation.",
        "code": "#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <stdbool.h>\n_Static_assert(CHAR_BIT == 8, \"TDB1 requires eight-bit bytes\");\nenum { ROW_BYTES = 40, HEADER_BYTES = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\nbool encode_row(unsigned char *out, const Row *row);\nbool decode_row(const unsigned char *in, size_t n, Row *out);\n#include <stdio.h>\nenum { TABLE_CAP = 8 };\ntypedef struct { Row rows[TABLE_CAP]; size_t count; } Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID } Status;\ntypedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,\n               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;\nStatus insert_row(Table *t, Row row);\nbool same_rows(const Table *a, const Table *b);\nvoid display(const Table *t);\nbool save(FILE *f, const Table *table);\nLoadStatus load(FILE *f, Table *out);\nconst char *load_name(LoadStatus status);\n#include <string.h>\n\nint main(int argc, char **argv) {\n  Table source={.count=0},copy={.count=0};\n  if (insert_row(&source,(Row){1,\"Ada\",90})!=OK ||\n      insert_row(&source,(Row){2,\"Grace\",80})!=OK) return 1;\n  if (argc==3 && strcmp(argv[1],\"import\")==0) {\n    FILE *in=fopen(argv[2],\"rb\");\n    if (!in) return 1;\n    LoadStatus status=load(in,&copy);\n    if (fclose(in)!=0) { puts(\"close failed\"); return 1; }\n    if (status!=LOAD_OK) { puts(load_name(status)); return 1; }\n    display(&copy);\n    return 0;\n  }\n  if (argc!=1) return 1;\n  FILE *out=fopen(\"people.tdb\",\"wb\");\n  if (!out) return 1;\n  bool written=save(out,&source);\n  if (fclose(out)!=0) { puts(\"close failed\"); return 1; }\n  if (!written) { puts(\"save failed\"); return 1; }\n  FILE *in=fopen(\"people.tdb\",\"rb\");\n  if (!in) return 1;\n  LoadStatus status=load(in,&copy);\n  if (fclose(in)!=0) { puts(\"close failed\"); return 1; }\n  if (status!=LOAD_OK) { puts(load_name(status)); return 1; }\n  bool equal=same_rows(&source,&copy);\n  printf(\"exported=1 imported=1 rows=%zu equal=%d\\n\",copy.count,equal);\n  return !equal;\n}\n\n#include <string.h>\n\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\n#include <inttypes.h>\n#include <string.h>\n\nStatus insert_row(Table *t, Row row) {\n  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;\n  for (size_t i=0; i<t->count; ++i)\n    if (t->rows[i].id == row.id) return DUPLICATE;\n  if (t->count == TABLE_CAP) return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nbool same_rows(const Table *a, const Table *b) {\n  if (a->count != b->count) return false;\n  for (size_t i=0; i<a->count; ++i)\n    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||\n        strcmp(a->rows[i].name,b->rows[i].name)) return false;\n  return true;\n}\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\nbool save(FILE *f, const Table *table) {\n  if (table->count > TABLE_CAP) return false;\n  unsigned char bytes[TABLE_CAP][ROW_BYTES];\n  for (size_t i=0; i<table->count; ++i) {\n    if (!encode_row(bytes[i],&table->rows[i])) return false;\n    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n  }\n  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};\n  header[6]=(unsigned char)table->count;\n  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;\n  for (size_t i=0; i<table->count; ++i)\n    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;\n  return fflush(f)==0;\n}\nLoadStatus load(FILE *f, Table *out) {\n  unsigned char header[HEADER_BYTES];\n  if (fread(header,1,sizeof header,f)!=sizeof header)\n    return ferror(f)?IO_ERROR:SHORT_HEADER;\n  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||\n      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)\n    return BAD_HEADER;\n  Table table={.count=0};\n  for (size_t i=0; i<header[6]; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    Row row;\n    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;\n    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;\n    Status status=insert_row(&table,row);\n    if (status==DUPLICATE) return DUPLICATE_ROW;\n    if (status!=OK) return BAD_ROW;\n  }\n  if (fgetc(f)!=EOF) return TRAILING;\n  if (ferror(f)) return IO_ERROR;\n  *out=table;\n  return LOAD_OK;\n}\nconst char *load_name(LoadStatus status) {\n  const char *names[]={\"ok\",\"short header\",\"bad header\",\"short row\",\"bad row\",\"duplicate row\",\"trailing byte\",\"I/O error\"};\n  return names[status];\n}\n",
        "expected": "exported=1 imported=1 rows=2 equal=1",
        "walkthrough": "The no-argument program checks successful saves, loads and closes and compares every logical source/copy row field; its status output does not expose the changed score itself. With arguments import people.tdb it instead displays validated rows. No crash-safe replacement, transaction or physical durability is implemented.",
        "pitfall": "A round trip should compare complete logical row values and independently specified bytes. Opening a file with wb can destroy its old contents; even a successful write and close are not a crash-safe transaction.",
        "question": "Does compiling in a browser automatically persist program files?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "Inline files reset for each run. Command workspace has separate browser-backed files; Download saves a separate copy outside that workspace.",
        "tryit": "Change the Ada score from 90 to 95 in main and Run code. The status remains exported=1 imported=1 rows=2 equal=1. Choose Editor tools → Open in command workspace and verify the transferred source contains 95. Check that people.tdb is safe to replace (it is a demonstration filename; rename any important file first). Run the prepared cc command, then ./program, then ./program import people.tdb. Expect 1 | Ada | 95 and 2 | Grace | 80. Select people.tdb in Files and choose Download to save a separate copy.",
        "input": "",
        "runtime": "native",
        "command": "make example EXAMPLE=persistence-5 KEEP_FILES=1",
        "artifact": {
          "href": "assets/tinydb-sample.tdb",
          "label": "Download original two-row TDB1 fixture (not your edited export)"
        },
        "browser": {
          "note": "Inline files are temporary. Transfer the source to the command workspace and run the program there to retain files between commands. Download a separate copy before clearing browser data."
        },
        "extension": "Restore the starter and import the provided original two-row fixture, not an edited export. Compare its 88 bytes against the independent codec layout. Try an invalid fixture and observe a rejection. Do not overwrite important workspace data.",
        "prediction": "Will the row count or equality status reveal the changed score?",
        "files": {
          "main.c": "#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <stdbool.h>\n_Static_assert(CHAR_BIT == 8, \"TDB1 requires eight-bit bytes\");\nenum { ROW_BYTES = 40, HEADER_BYTES = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\nbool encode_row(unsigned char *out, const Row *row);\nbool decode_row(const unsigned char *in, size_t n, Row *out);\n#include <stdio.h>\nenum { TABLE_CAP = 8 };\ntypedef struct { Row rows[TABLE_CAP]; size_t count; } Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID } Status;\ntypedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,\n               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;\nStatus insert_row(Table *t, Row row);\nbool same_rows(const Table *a, const Table *b);\nvoid display(const Table *t);\nbool save(FILE *f, const Table *table);\nLoadStatus load(FILE *f, Table *out);\nconst char *load_name(LoadStatus status);\n#include <string.h>\n\nint main(int argc, char **argv) {\n  Table source={.count=0},copy={.count=0};\n  if (insert_row(&source,(Row){1,\"Ada\",90})!=OK ||\n      insert_row(&source,(Row){2,\"Grace\",80})!=OK) return 1;\n  if (argc==3 && strcmp(argv[1],\"import\")==0) {\n    FILE *in=fopen(argv[2],\"rb\");\n    if (!in) return 1;\n    LoadStatus status=load(in,&copy);\n    if (fclose(in)!=0) { puts(\"close failed\"); return 1; }\n    if (status!=LOAD_OK) { puts(load_name(status)); return 1; }\n    display(&copy);\n    return 0;\n  }\n  if (argc!=1) return 1;\n  FILE *out=fopen(\"people.tdb\",\"wb\");\n  if (!out) return 1;\n  bool written=save(out,&source);\n  if (fclose(out)!=0) { puts(\"close failed\"); return 1; }\n  if (!written) { puts(\"save failed\"); return 1; }\n  FILE *in=fopen(\"people.tdb\",\"rb\");\n  if (!in) return 1;\n  LoadStatus status=load(in,&copy);\n  if (fclose(in)!=0) { puts(\"close failed\"); return 1; }\n  if (status!=LOAD_OK) { puts(load_name(status)); return 1; }\n  bool equal=same_rows(&source,&copy);\n  printf(\"exported=1 imported=1 rows=%zu equal=%d\\n\",copy.count,equal);\n  return !equal;\n}\n\n#include <string.h>\n\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\n#include <inttypes.h>\n#include <string.h>\n\nStatus insert_row(Table *t, Row row) {\n  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;\n  for (size_t i=0; i<t->count; ++i)\n    if (t->rows[i].id == row.id) return DUPLICATE;\n  if (t->count == TABLE_CAP) return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nbool same_rows(const Table *a, const Table *b) {\n  if (a->count != b->count) return false;\n  for (size_t i=0; i<a->count; ++i)\n    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||\n        strcmp(a->rows[i].name,b->rows[i].name)) return false;\n  return true;\n}\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\nbool save(FILE *f, const Table *table) {\n  if (table->count > TABLE_CAP) return false;\n  unsigned char bytes[TABLE_CAP][ROW_BYTES];\n  for (size_t i=0; i<table->count; ++i) {\n    if (!encode_row(bytes[i],&table->rows[i])) return false;\n    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n  }\n  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};\n  header[6]=(unsigned char)table->count;\n  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;\n  for (size_t i=0; i<table->count; ++i)\n    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;\n  return fflush(f)==0;\n}\nLoadStatus load(FILE *f, Table *out) {\n  unsigned char header[HEADER_BYTES];\n  if (fread(header,1,sizeof header,f)!=sizeof header)\n    return ferror(f)?IO_ERROR:SHORT_HEADER;\n  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||\n      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)\n    return BAD_HEADER;\n  Table table={.count=0};\n  for (size_t i=0; i<header[6]; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    Row row;\n    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;\n    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;\n    Status status=insert_row(&table,row);\n    if (status==DUPLICATE) return DUPLICATE_ROW;\n    if (status!=OK) return BAD_ROW;\n  }\n  if (fgetc(f)!=EOF) return TRAILING;\n  if (ferror(f)) return IO_ERROR;\n  *out=table;\n  return LOAD_OK;\n}\nconst char *load_name(LoadStatus status) {\n  const char *names[]={\"ok\",\"short header\",\"bad header\",\"short row\",\"bad row\",\"duplicate row\",\"trailing byte\",\"I/O error\"};\n  return names[status];\n}\n"
        }
      },
      "6": {
        "intro": "Validate the complete structure and row values in a temporary table before replacing the live table. A rejected load preserves its logical fields.",
        "explanation": "load reads exactly eight header bytes and checks magic, version, width, maximum count and reserved byte. It reads each declared 40-byte record, checks fields and inserts into a temporary Table, rejecting duplicate IDs. Any trailing byte or stream error rejects. Only clean EOF publishes the new table. Status distinguishes short header, bad header, short row, bad row, duplicate, trailing and I/O errors. The file cursor and stream flags may change even when logical state is preserved. Name suffix bytes after NUL are accepted; payload encoding is not validated as Unicode. Valid-looking changes in scores may still be valid files, not detected corruption; checksums/authenticity require separate policies. Implement the same complete-validation approach in your own TDB3 decoder. Check exact read lengths, field limits, duplicate IDs, trailing bytes, EOF versus stream error and fclose before assigning the temporary initialized table. Check named fields in a prepopulated destination after every rejection.",
        "code": "#include \"storage.h\"\n#include <inttypes.h>\n\nint main(void) {\n  FILE *f=tmpfile();\n  if (!f) return 1;\n  unsigned char bad[]={0x54,0x44,0x42,0x31,1,40,1,0,7};\n  if (fwrite(bad,1,sizeof bad,f)!=sizeof bad || fseek(f,0,SEEK_SET)!=0) {\n    fclose(f); return 1;\n  }\n  Table live={.count=0};\n  if (insert_row(&live,(Row){9,\"Keep\",1})!=OK) { fclose(f); return 1; }\n  Table before=live;\n  LoadStatus status=load(f,&live);\n  printf(\"rejected=%d reason=%s retained=%d count=%zu\\n\",\n         status!=LOAD_OK,load_name(status),same_rows(&before,&live),live.count);\n  display(&live);\n  return fclose(f)!=0;\n}\n",
        "expected": "rejected=1 reason=short row retained=1 count=1\n9 | Keep | 1",
        "walkthrough": "A valid-looking header declares one row, but the fixture contains only one of the 40 payload bytes. load rejects with short row. The caller initially held ID 9, Keep, score 1; compare every logical field with before and print the retained table, not only its name.",
        "pitfall": "Assigning decoded rows directly into the live table before validating the entire file makes rejection destructive.",
        "question": "When may load replace the caller’s live table?",
        "choices": [
          "Immediately after reading the magic bytes",
          "Only after complete validation succeeds"
        ],
        "answer": 1,
        "why": "Later records or trailing input may still invalidate the file.",
        "tryit": "Open native/examples/persistence-6/main.c in Browser Linux and run the short fixture. Predict the named reason and retained logical row. Then run the independent contract fixture covering short header, wrong version/reserved/count, duplicate ID, unterminated name, trailing data and all truncation lengths.",
        "input": "",
        "runtime": "native",
        "extension": "Use the independent complete fixture as a positive control and compare the status of each rejected load and all original logical fields. The pager tests are separate; this loader reads sequential flat records. No promise of atomic disk writes follows from a safe load.",
        "prediction": "Does the short file publish any new logical rows?",
        "files": {
          "main.c": "#include \"storage.h\"\n#include <inttypes.h>\n\nint main(void) {\n  FILE *f=tmpfile();\n  if (!f) return 1;\n  unsigned char bad[]={0x54,0x44,0x42,0x31,1,40,1,0,7};\n  if (fwrite(bad,1,sizeof bad,f)!=sizeof bad || fseek(f,0,SEEK_SET)!=0) {\n    fclose(f); return 1;\n  }\n  Table live={.count=0};\n  if (insert_row(&live,(Row){9,\"Keep\",1})!=OK) { fclose(f); return 1; }\n  Table before=live;\n  LoadStatus status=load(f,&live);\n  printf(\"rejected=%d reason=%s retained=%d count=%zu\\n\",\n         status!=LOAD_OK,load_name(status),same_rows(&before,&live),live.count);\n  display(&live);\n  return fclose(f)!=0;\n}\n",
          "codec.h": "#ifndef CODEC_H\n#define CODEC_H\n#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <stdbool.h>\n_Static_assert(CHAR_BIT == 8, \"TDB1 requires eight-bit bytes\");\nenum { ROW_BYTES = 40, HEADER_BYTES = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\nbool encode_row(unsigned char *out, const Row *row);\nbool decode_row(const unsigned char *in, size_t n, Row *out);\n#endif\n",
          "codec.c": "#include \"codec.h\"\n#include <string.h>\n\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\n",
          "storage.h": "#ifndef STORAGE_H\n#define STORAGE_H\n#include \"codec.h\"\n#include <stdio.h>\nenum { TABLE_CAP = 8 };\ntypedef struct { Row rows[TABLE_CAP]; size_t count; } Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID } Status;\ntypedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,\n               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;\nStatus insert_row(Table *t, Row row);\nbool same_rows(const Table *a, const Table *b);\nvoid display(const Table *t);\nbool save(FILE *f, const Table *table);\nLoadStatus load(FILE *f, Table *out);\nconst char *load_name(LoadStatus status);\n#endif\n",
          "storage.c": "#include \"storage.h\"\n#include <inttypes.h>\n#include <string.h>\n\nStatus insert_row(Table *t, Row row) {\n  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;\n  for (size_t i=0; i<t->count; ++i)\n    if (t->rows[i].id == row.id) return DUPLICATE;\n  if (t->count == TABLE_CAP) return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nbool same_rows(const Table *a, const Table *b) {\n  if (a->count != b->count) return false;\n  for (size_t i=0; i<a->count; ++i)\n    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||\n        strcmp(a->rows[i].name,b->rows[i].name)) return false;\n  return true;\n}\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\nbool save(FILE *f, const Table *table) {\n  if (table->count > TABLE_CAP) return false;\n  unsigned char bytes[TABLE_CAP][ROW_BYTES];\n  for (size_t i=0; i<table->count; ++i) {\n    if (!encode_row(bytes[i],&table->rows[i])) return false;\n    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n  }\n  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};\n  header[6]=(unsigned char)table->count;\n  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;\n  for (size_t i=0; i<table->count; ++i)\n    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;\n  return fflush(f)==0;\n}\nLoadStatus load(FILE *f, Table *out) {\n  unsigned char header[HEADER_BYTES];\n  if (fread(header,1,sizeof header,f)!=sizeof header)\n    return ferror(f)?IO_ERROR:SHORT_HEADER;\n  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||\n      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)\n    return BAD_HEADER;\n  Table table={.count=0};\n  for (size_t i=0; i<header[6]; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    Row row;\n    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;\n    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;\n    Status status=insert_row(&table,row);\n    if (status==DUPLICATE) return DUPLICATE_ROW;\n    if (status!=OK) return BAD_ROW;\n  }\n  if (fgetc(f)!=EOF) return TRAILING;\n  if (ferror(f)) return IO_ERROR;\n  *out=table;\n  return LOAD_OK;\n}\nconst char *load_name(LoadStatus status) {\n  const char *names[]={\"ok\",\"short header\",\"bad header\",\"short row\",\"bad row\",\"duplicate row\",\"trailing byte\",\"I/O error\"};\n  return names[status];\n}\n"
        }
      }
    },
    "practicePlan": {
      "goal": "Validate flat-file persistence and test the separate pager contract.",
      "tasks": [
        "Open Browser Linux below and run make check-examples PART=5. Inspect native/chapters/persistence/contract.c in the source editor; its independent bytes encode a complete two-row file. Look for PASS storage contract; 88 truncations and PASS pager contract.",
        "Test every truncated prefix, wrong header fields, invalid record values, duplicate IDs, trailing bytes, empty and maximum-capacity valid files. Compare all logical fields in the live table on each rejection.",
        "Run the independent native/chapters/persistence/pager-contract.c fixture in the same test command. Check two pages at offsets 0 and 128, overwrite and gap rejection, and a short read. Do not confuse these page files with the flat TDB1 record format.",
        "Open your TinyDB project from Part 5. After checkpoints 1 and 2 pass, predict and inspect the TDB3 fixture, implement persistence.c and run make project PROJECT=tinydb-persistence. Export and verify your three learner modules and whole-work archive before stopping or moving to a newer guest."
      ],
      "checks": [
        "Compare the written bytes to the independent 88-byte fixture, not merely round-trip values; state the accepted name-suffix policy.",
        "Compare logical rows, not struct padding. Save failures may leave partially changed disk bytes; no durability guarantee.",
        "For the learner-owned TDB3 format, match the independent bytes and verify the destination remains logically unchanged on failed load. Distinguish a stream failure from invalid encoded content, and accepted close from physical durability."
      ],
      "example": "persistence-6",
      "command": "make check-examples PART=5"
    }
  }
};
