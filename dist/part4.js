window.PART_FOUR = {
  "lists": {
    "intro": "Compare a growable array with a chain of linked nodes. Learn how edits change a sequence, which saved access paths remain valid, and what each representation costs.",
    "outcomes": [
      "Grow a vector without losing its owner on failure.",
      "Reconnect and remove linked nodes while preserving the list’s relationships.",
      "Explain when saved references become invalid and compare logical access costs."
    ],
    "topics": {
      "1": {
        "intro": "A vector is a growable array. Length counts elements in the sequence; capacity counts the allocated slots. Appending can fill an existing spare slot.",
        "explanation": "A valid Vector has length at most capacity and storage for capacity integers when capacity is positive. Start with Vector v = {0}. When length equals capacity, append checks the size_t doubling bound before computing the larger capacity, then checks the byte multiplication. It asks realloc for the new storage and saves the returned pointer in next. On failure all three fields and the existing values stay unchanged. On success replace data and capacity, write at the current length, then increment length. Across a sequence, doubling gives O(1) amortized modeled append work; a single growth may copy all existing elements. The caller releases the final allocation once.",
        "code": "#include <stdbool.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n\ntypedef struct {\n  int *data;\n  size_t length, capacity;\n} Vector;\nbool append(Vector *v, int x) {\n  if (v->length == v->capacity) {\n    if (v->capacity > SIZE_MAX / 2) return false;\n    size_t cap = v->capacity ? v->capacity * 2 : 2;\n    if (cap > SIZE_MAX / sizeof *v->data) return false;\n    int *next = realloc(v->data, cap * sizeof *next);\n    if (!next)\n      return false;\n    v->data = next;\n    v->capacity = cap;\n  }\n  v->data[v->length] = x;\n  ++v->length;\n  return true;\n}\n\nint main(void) {\n  Vector v = {0};\n  for (int i = 1; i <= 5; ++i)\n    if (!append(&v, i)) {\n      free(v.data);\n      return 1;\n    }\n  printf(\"length=%zu capacity=%zu last=%d\\n\", v.length, v.capacity, v.data[4]);\n  free(v.data);\n  return 0;\n}\n",
        "expected": "length=5 capacity=8 last=5",
        "walkthrough": "The empty vector begins with length and capacity zero. Append 1 grows to capacity 2 and append 2 fills it. Append 3 grows to 4, and append 5 grows to 8. The final length is 5, and the element at index 4 is 5. The remaining slots are spare capacity.",
        "pitfall": "After successful realloc, old pointer values into the original allocation are invalid. Recompute element access from the current data pointer for an index that still exists.",
        "question": "May code read unused capacity as initialized elements?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "Capacity reserves storage; length defines which elements belong to the sequence.",
        "tryit": "Change i <= 5 to i <= 9 and replace v.data[4] with v.data[v.length - 1]. Predict the printed fields and run. The ninth append is the first needing capacity above 8.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which append first grows capacity above four?",
        "extension": "Simulate a failed growth from capacity 2 by replacing int *next = realloc(v->data, cap * sizeof *next); with int *next = v->capacity == 2 ? NULL : realloc(v->data, cap * sizeof *next);. In main’s failure branch, print length, capacity and all live values before free(v.data). Change that branch to return 0 so the intentional simulation reports in Console. Verify that values 1 and 2 survive and length and capacity stay 2.",
        "sourceTrace": {
          "title": "Follow length and capacity",
          "scope": "The model follows successful appends from the original empty vector. Spare cells have no logical element value.",
          "stateLabels": [
            "Length",
            "Capacity",
            "Live sequence"
          ],
          "steps": [
            {
              "line": 27,
              "what": "Start with an empty vector.",
              "why": "No allocation is required yet.",
              "values": [
                "0",
                "0",
                ""
              ],
              "output": ""
            },
            {
              "line": 19,
              "what": "Grow for the first append.",
              "why": "Allocation has succeeded.",
              "values": [
                "0",
                "2",
                ""
              ],
              "output": ""
            },
            {
              "line": 22,
              "what": "Append value 1.",
              "why": "One slot becomes part of the sequence.",
              "values": [
                "1",
                "2",
                "1"
              ],
              "output": ""
            },
            {
              "line": 22,
              "what": "Append value 2.",
              "why": "The allocated slots are now full.",
              "values": [
                "2",
                "2",
                "1, 2"
              ],
              "output": ""
            },
            {
              "line": 19,
              "what": "Grow for value 3.",
              "why": "The existing two values survive successful realloc.",
              "values": [
                "2",
                "4",
                "1, 2"
              ],
              "output": ""
            },
            {
              "line": 22,
              "what": "Append value 3.",
              "why": "One of the new slots becomes live.",
              "values": [
                "3",
                "4",
                "1, 2, 3"
              ],
              "output": ""
            },
            {
              "line": 22,
              "what": "Append value 4.",
              "why": "The newly allocated slots are now full.",
              "values": [
                "4",
                "4",
                "1, 2, 3, 4"
              ],
              "output": ""
            },
            {
              "line": 19,
              "what": "Grow for value 5.",
              "why": "Capacity doubles to eight.",
              "values": [
                "4",
                "8",
                "1, 2, 3, 4"
              ],
              "output": ""
            },
            {
              "line": 22,
              "what": "Append value 5.",
              "why": "Three slots remain spare.",
              "values": [
                "5",
                "8",
                "1, 2, 3, 4, 5"
              ],
              "output": ""
            },
            {
              "line": 33,
              "what": "Print the final state.",
              "why": "The index 4 is within the live prefix.",
              "values": [
                "5",
                "8",
                "1, 2, 3, 4, 5"
              ],
              "output": "length=5 capacity=8 last=5"
            }
          ]
        }
      },
      "2": {
        "intro": "A singly linked node points to its successor. A doubly linked node also points to its predecessor. Inserting a node must preserve both directions.",
        "explanation": "The starter uses three ordinary caller-owned Node objects with automatic storage duration. next is the successor, previous the predecessor, and NULL marks an absent neighbor. In link_after(a,b), a belongs to a consistent list and b is a distinct detached node. Set b’s next to a’s old successor and b’s previous to a. If the old successor exists, set its previous to b. Finally set a’s next to b. For every adjacent pair, x->next == y implies y->previous == x, and a non-null previous link implies the corresponding next link. The head has previous NULL and the tail has next NULL in this noncircular list. In a singly linked list, insertion after a known node requires only the two next assignments.",
        "code": "#include <stdio.h>\n\ntypedef struct Node {\n  int value;\n  struct Node *next, *previous;\n} Node;\nvoid link_after(Node *a, Node *b) {\n  b->next = a->next;\n  b->previous = a;\n  if (a->next)\n    a->next->previous = b;\n  a->next = b;\n}\n\nint main(void) {\n  Node a = {1, NULL, NULL}, b = {2, NULL, NULL}, middle = {9, NULL, NULL};\n  link_after(&a, &b);\n  link_after(&a, &middle);\n  printf(\"forward=%d,%d,%d backward=%d\\n\", a.value, a.next->value,\n         a.next->next->value, b.previous->value);\n  return 0;\n}\n",
        "expected": "forward=1,9,2 backward=9",
        "walkthrough": "Link a to b, then insert middle after a. The forward sequence becomes 1, 9, 2; b.previous points to middle. The displayed backward value checks only one of the reverse links. Full invariant checking follows all reciprocal relationships.",
        "pitfall": "A forward traversal alone can succeed with stale backward links. The borrowed objects belong to their caller and the linking operations never free them.",
        "question": "When inserting a node immediately before b in a doubly linked list, which existing backward link must change?",
        "choices": [
          "Only the new node’s value",
          "b.previous"
        ],
        "answer": 1,
        "why": "Before insertion b.previous points to a. Afterwards it must point back to middle, in agreement with the forward link.",
        "tryit": "Replace link_after(&a, &middle) with link_after(&b, &middle) and b.previous->value with middle.previous->value in printf. Predict the new forward and backward output, then run.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which existing links will change when middle is placed between a and b?",
        "extension": "Before return 0;, add printf(\"reciprocal=%d\\n\", a.previous == NULL && a.next->previous == &a && a.next->next->previous == a.next && a.next->next->next == NULL);. Run this for the original and tail-insertion variants.",
        "sourceTrace": {
          "title": "Reconnect the two directions",
          "scope": "This model follows the second link_after call on the original a ↔ b chain and detached middle.",
          "stateLabels": [
            "a links (prev, next)",
            "middle links",
            "b links"
          ],
          "steps": [
            {
              "line": 8,
              "what": "Set the detached middle’s successor to the original b.",
              "why": "The original forward chain still skips middle.",
              "values": [
                "NULL, b",
                "NULL, b",
                "a, NULL"
              ],
              "output": ""
            },
            {
              "line": 9,
              "what": "Set middle’s predecessor.",
              "why": "The two links of middle now name its intended neighbors.",
              "values": [
                "NULL, b",
                "a, b",
                "a, NULL"
              ],
              "output": ""
            },
            {
              "line": 11,
              "what": "Repair the original successor’s reverse link.",
              "why": "The function parameter b names the new middle node.",
              "values": [
                "NULL, b",
                "a, b",
                "middle, NULL"
              ],
              "output": ""
            },
            {
              "line": 12,
              "what": "Point a’s successor to middle.",
              "why": "Both adjacent relationships now agree.",
              "values": [
                "NULL, middle",
                "a, b",
                "middle, NULL"
              ],
              "output": ""
            },
            {
              "line": 19,
              "what": "Report the forward chain and one backward value.",
              "why": "All three nodes are still alive.",
              "values": [
                "NULL, middle",
                "a, b",
                "middle, NULL"
              ],
              "output": "forward=1,9,2 backward=9"
            }
          ]
        }
      },
      "3": {
        "intro": "To remove a singly linked node, redirect the pointer slot that currently reaches it. A pointer-to-pointer handles the head pointer and an interior next member with the same code.",
        "explanation": "Start link at head, the address of the caller’s head pointer. If *link is non-null, it points to the current node. When the value does not match, advance link to &(*link)->next, the address of the live node’s next member. On a match, save *link as old, assign old->next to *link, then free old. The list owns the allocated nodes and authorizes removal to release them. Searching for the first match may take O(n) steps; redirecting a known incoming slot takes constant logical link operations.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\ntypedef struct Node {\n  int value;\n  struct Node *next;\n} Node;\nbool remove_value(Node **head, int x) {\n  for (Node **link = head; *link; link = &(*link)->next)\n    if ((*link)->value == x) {\n      Node *old = *link;\n      *link = old->next;\n      free(old);\n      return true;\n    }\n  return false;\n}\n\nint main(void) {\n  Node *head = NULL;\n  for (int x = 3; x >= 1; --x) {\n    Node *n = malloc(sizeof *n);\n    if (!n) {\n      while (head) {\n        Node *next = head->next;\n        free(head);\n        head = next;\n      }\n      return 1;\n    }\n    *n = (Node){x, head};\n    head = n;\n  }\n  bool removed = remove_value(&head, 2);\n  printf(\"removed=%d\\n\", removed);\n  for (Node *n = head; n; n = n->next)\n    printf(\"%d%s\", n->value, n->next ? \" \" : \"\");\n  puts(\"\");\n  while (head) {\n    Node *next = head->next;\n    free(head);\n    head = next;\n  }\n  return 0;\n}\n",
        "expected": "removed=1\n1 3",
        "walkthrough": "The successful allocations form head → 1 → 2 → 3 → NULL. After inspecting 1, link names the next member of node 1. On finding 2, old points to node 2. Redirect the incoming slot to node 3 before freeing node 2. The remaining traversal reports 1 3, and cleanup saves each successor before releasing its current node.",
        "pitfall": "This representation has only next links. A doubly linked removal must also repair previous links. Pass only owned heap nodes to this releasing helper.",
        "question": "What is redirected before freeing the removed node?",
        "choices": [
          "The incoming link",
          "The freed node’s value afterward"
        ],
        "answer": 0,
        "why": "Read the successor and update the incoming slot while old is alive. After free, do not read old->next.",
        "tryit": "Replace remove_value(&head, 2) with remove_value(&head, 1). Predict removed=, the new head and traversal. Restore the original and repeat for 3 and an absent value.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which pointer slot will change when the first element is removed?",
        "extension": "Change the allocation loop to start at x=1 and remove 1. Verify removed=1 and an empty printed row. Change the loop to start at x=0 and confirm removal from an empty list returns zero.",
        "sourceTrace": {
          "title": "Redirect a live incoming slot",
          "scope": "The model follows removal of value 2 from the original owned singly linked list.",
          "stateLabels": [
            "Incoming slot",
            "Live sequence",
            "Removed node"
          ],
          "steps": [
            {
              "line": 10,
              "what": "Begin at the caller’s head pointer.",
              "why": "The first node contains 1.",
              "values": [
                "head",
                "1 → 2 → 3",
                ""
              ],
              "output": ""
            },
            {
              "line": 10,
              "what": "Advance to the next pointer field of node 1.",
              "why": "Its successor holds the target value.",
              "values": [
                "node 1.next",
                "1 → 2 → 3",
                ""
              ],
              "output": ""
            },
            {
              "line": 12,
              "what": "Save the node that will be released.",
              "why": "It still owns a next member naming node 3.",
              "values": [
                "node 1.next",
                "1 → 2 → 3",
                "2 (alive)"
              ],
              "output": ""
            },
            {
              "line": 13,
              "what": "Redirect the incoming pointer to node 3.",
              "why": "Node 2 is detached but still alive.",
              "values": [
                "node 1.next",
                "1 → 3",
                "2 (detached)"
              ],
              "output": ""
            },
            {
              "line": 14,
              "what": "Release the detached node.",
              "why": "Its lifetime has ended.",
              "values": [
                "node 1.next",
                "1 → 3",
                "released"
              ],
              "output": ""
            },
            {
              "line": 36,
              "what": "Report a successful removal.",
              "why": "The remaining sequence is printed by the next loop.",
              "values": [
                "",
                "1 → 3",
                "released"
              ],
              "output": "removed=1"
            },
            {
              "line": 39,
              "what": "Finish the output row.",
              "why": "The traversal followed live nodes only.",
              "values": [
                "",
                "1 → 3",
                "released"
              ],
              "output": "removed=1\n1 3"
            }
          ]
        }
      },
      "4": {
        "intro": "A saved reference is an access path into a collection. Its validity depends on the operation contract: array growth and linked-node removal have different effects.",
        "explanation": "Appending to this vector preserves existing indexes. A successful growth through realloc invalidates pointers into the old allocation. Save a valid index and evaluate it with the current data pointer. Inserting or deleting before an index can change which logical value it denotes. Linked-node insertion elsewhere may preserve the identity of a live borrowed node; deleting it ends its lifetime. Borrowed access cannot outlive the relevant object.",
        "code": "#include <stdbool.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n\ntypedef struct {\n  int *data;\n  size_t length, capacity;\n} Vector;\nbool append(Vector *v, int x) {\n  if (v->length == v->capacity) {\n    if (v->capacity > SIZE_MAX / 2) return false;\n    size_t cap = v->capacity ? v->capacity * 2 : 2;\n    if (cap > SIZE_MAX / sizeof *v->data) return false;\n    int *next = realloc(v->data, cap * sizeof *next);\n    if (!next)\n      return false;\n    v->data = next;\n    v->capacity = cap;\n  }\n  v->data[v->length] = x;\n  ++v->length;\n  return true;\n}\n\nint main(void) {\n  Vector v = {0};\n  if (!append(&v, 10) || !append(&v, 20)) {\n    free(v.data);\n    return 1;\n  }\n  size_t selected = 1;\n  if (!append(&v, 30)) {\n    free(v.data);\n    return 1;\n  }\n  printf(\"reacquired=%d\\n\", v.data[selected]);\n  free(v.data);\n  return 0;\n}\n",
        "expected": "reacquired=20",
        "walkthrough": "Appending 10 and 20 fills capacity 2. selected=1 identifies 20. Appending 30 grows to 4. The expression v.data[selected] evaluates an index in the current allocation; no old pointer is stored or compared.",
        "pitfall": "An index can also become stale after insertion or deletion changes logical positions.",
        "question": "Why can a saved element index be reused after an append that preserves earlier positions but may relocate the vector?",
        "choices": [
          "Indices survive every possible edit",
          "It does not contain an address into the old allocation"
        ],
        "answer": 1,
        "why": "The guarantee is specific to append preserving earlier positions.",
        "tryit": "Change selected from 1 to 0. Predict reacquired= and run. Add printf calls of length and capacity before and after append(&v, 30). Explain why the index still refers to the first value.",
        "input": "",
        "runtime": "browser",
        "prediction": "What will selected=0 access after the third append?",
        "exampleTable": {
          "caption": "Validity rules for the supplied vector and linked nodes",
          "headings": [
            "Edit",
            "Saved access"
          ],
          "rows": [
            [
              "Append within capacity",
              "Existing live element pointers and indexes remain valid."
            ],
            [
              "Successful growth",
              "Old allocation pointers are invalid; recompute from a valid index."
            ],
            [
              "Insertion, removal or reorder",
              "An index may now refer to a different logical element."
            ],
            [
              "Free or remove an owned node",
              "Borrowed pointers to the ended object become invalid."
            ]
          ]
        }
      },
      "5": {
        "intro": "Two representations can have the same growth bound for a full traversal but different operation costs. Compare indexing with following successive links.",
        "explanation": "An array accesses a valid index i with a constant number of index operations. A singly linked list starting at its head follows i next links to reach index i. A full traversal of either visits n elements. Nodes also carry link fields and may have padding and allocator overhead. Contiguous layouts often improve cache locality, while separately allocated nodes may be scattered. This example uses contiguous Node array elements and counts logical link steps. It measures neither hardware cache events nor elapsed time.",
        "code": "#include <stdio.h>\n\ntypedef struct Node {\n  int value;\n  struct Node *next;\n} Node;\n\nint main(void) {\n  Node nodes[] = {{4, NULL}, {5, NULL}, {6, NULL}};\n  nodes[0].next = &nodes[1];\n  nodes[1].next = &nodes[2];\n  Node *n = nodes;\n  size_t target = 2, steps = 0;\n  while (steps < target) {\n    n = n->next;\n    ++steps;\n  }\n  printf(\"value=%d link_steps=%zu indexed=%d\\n\", n->value, steps,\n         nodes[target].value);\n  return 0;\n}\n",
        "expected": "value=6 link_steps=2 indexed=6",
        "walkthrough": "The three nodes are array elements linked in their array order. From the head, two successor operations reach value 6; nodes[target].value indexes the same array directly. The output confirms equal values and a link count of two.",
        "pitfall": "The sample’s contiguous node array must not be presented as evidence about scattered heap allocation performance.",
        "question": "Which operation is O(1) for a vector but O(n) for a list?",
        "choices": [
          "Access by arbitrary index",
          "Visiting every value"
        ],
        "answer": 0,
        "why": "A list must follow links to find an index.",
        "tryit": "Change target to 1. Predict all fields and run. Repeat for target 0. Explain why moving one position closer changes the link count and why a complete traversal always visits all three values.",
        "input": "",
        "runtime": "browser",
        "prediction": "How many successor links lead to the first element?",
        "extension": "Add printf(\"node=%zu int=%zu\\n\", sizeof(Node), sizeof(int)); before return 0;. Compare sizes on the active target. The link field and any padding contribute to sizeof(Node); individual heap allocator overhead is outside that object size."
      }
    },
    "practice": "list-extract",
    "practiceIntro": "First try the independent graded transfer task on unfamiliar data, then keep extending your original workshop. Output checks and your explicit practice mark remain separate.",
    "practicePlan": {
      "goal": "Implement list operations and compare them with a dynamic array.",
      "tasks": [
        "This editor shares your saved draft of Insertion, removal, and traversal (lesson 3). If you previously edited Locality, memory overhead, and operation costs (lesson 5), that draft remains available in lesson 5. Run head, middle, tail and missing-value removal by changing the target. Test the singleton and empty cases and a duplicate value, where only the first match is removed.",
        "Use the local Node fixture and link_after from the doubly linked lesson as your second starter. Add a detach helper for local nodes: update the previous node’s next or the head pointer, update the successor’s previous or the tail pointer, then set both links of the detached node to NULL. This helper does not release caller-owned local objects.",
        "Check forward and reverse traversals after each edit. Verify reciprocal links, empty head and tail, and endpoints. Compare a known-node splice with indexed lookup in the growable array."
      ],
      "checks": [
        "A missing value in the owned singly linked chain leaves the original sequence intact. Successful removal releases one node and preserves the order of the rest. The final owner frees the remaining nodes.",
        "In the doubly linked fixture each traversed next link agrees with the reverse link, and detaching the last node sets both head and tail to NULL. Detached local objects stay alive.",
        "State which saved access paths are invalidated by vector growth and node removal."
      ],
      "example": "lists-3"
    }
  },
  "queues": {
    "intro": "Learn last-in, first-out removal for stacks and first-in, first-out removal for queues. Build bounded operations, follow circular slots and reject operations while preserving state. Apply a stack to nested brackets and postfix arithmetic.",
    "outcomes": [
      "Maintain head, count, and capacity invariants in a ring.",
      "Reject overflow and underflow without changing state.",
      "Apply stacks to matching and expression evaluation."
    ],
    "topics": {
      "1": {
        "intro": "A stack removes the newest value: last in, first out (LIFO). A queue removes the oldest value: first in, first out (FIFO). Storage choices do not change these removal rules.",
        "explanation": "The array-backed Stack keeps its live count, which is also the next free index when space remains. push rejects a full stack before writing at count and incrementing. pop rejects an empty stack before decrementing and reading, preserving the caller’s output on rejection. Both use constant logical work with fixed capacity. A linked stack can push and pop at its head; a linked FIFO queue can maintain head and tail pointers. Those operations require allocation and ownership rules. The circular queue lesson implements FIFO with an array.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { CAP = 3 };\ntypedef struct { int data[CAP]; size_t count; } Stack;\n\nbool push(Stack *s, int value) {\n  if (s->count == CAP) return false;\n  s->data[s->count++] = value;\n  return true;\n}\n\nbool pop(Stack *s, int *out) {\n  if (!s->count) return false;\n  *out = s->data[--s->count];\n  return true;\n}\n\nint main(void) {\n  Stack s = {0};\n  int out = 0;\n  if (!push(&s, 10) || !push(&s, 20) || !pop(&s, &out)) return 1;\n  printf(\"popped=%d remaining=%zu\\n\", out, s.count);\n  return 0;\n}\n",
        "expected": "popped=20 remaining=1",
        "walkthrough": "The stack has three slots. The two pushes add 10 then 20. Pop reduces count from 2 to 1 and returns value 20. Only 10 remains in the logical stack.",
        "pitfall": "Check count before decrementing an unsigned size_t or writing into a full array. Stale bytes in an unused slot are outside the logical sequence.",
        "question": "Which item leaves a stack first?",
        "choices": [
          "The most recently pushed item",
          "The oldest item"
        ],
        "answer": 0,
        "why": "LIFO is the defining removal order.",
        "tryit": "Add || !push(&s, 30) immediately before || !pop(&s, &out) in main’s status check. Predict and run; the third value fits because CAP is 3.",
        "input": "",
        "runtime": "browser",
        "prediction": "If 30 is inserted after 20, which value will pop return?",
        "extension": "Fill all three slots, then call push once more, saving its result. Drain the stack with a loop of pop calls and check the reverse insertion order. After it empties, set out to 99 and call pop once more. Check that both rejected operations report false and preserve the documented state."
      },
      "2": {
        "intro": "A circular queue treats the end of a fixed array as connected to its beginning. A later insertion can reuse slots freed by removal.",
        "explanation": "head is the physical index of the oldest queued element when count is positive. If room remains, push writes at (head + count) % QCAP. For example, (1 + 3) % 4 is zero. pop rejects an empty queue before reading; otherwise it writes data[head] to a valid caller output, advances head modulo QCAP, and decreases count. The logical sequence uses data[(head + i) % QCAP] for 0 ≤ i < count. The invariant is head < QCAP and count ≤ QCAP; the four-slot arithmetic stays representable. These functions require valid queue state and no concurrent access without synchronization.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { QCAP = 4 };\ntypedef struct {\n  int data[QCAP];\n  size_t head, count;\n} Queue;\nbool push(Queue *q, int x) {\n  if (q->count == QCAP)\n    return false;\n  q->data[(q->head + q->count) % QCAP] = x;\n  ++q->count;\n  return true;\n}\nbool pop(Queue *q, int *out) {\n  if (!q->count)\n    return false;\n  *out = q->data[q->head];\n  q->head = (q->head + 1) % QCAP;\n  --q->count;\n  return true;\n}\n\nint main(void) {\n  Queue q = {0};\n  int x;\n  if (!push(&q, 1) || !push(&q, 2) || !pop(&q, &x) ||\n      !push(&q, 3) || !push(&q, 4) || !push(&q, 5)) return 1;\n  while (pop(&q, &x))\n    printf(\"%d%s\", x, q.count ? \" \" : \"\");\n  puts(\"\");\n  return 0;\n}\n",
        "expected": "2 3 4 5",
        "walkthrough": "Push 1 and 2 at slots 0 and 1. Pop 1, leaving head=1 and count=1. Push 3 at slot 2, 4 at slot 3 and 5 at slot 0. The physical array is 5, 2, 3, 4, while the FIFO order from head is 2, 3, 4, 5. The program drains that order.",
        "pitfall": "A modulo expression does not by itself prevent writing when the queue is full.",
        "question": "In the circular queue with an explicit count field, what distinguishes full from empty?",
        "choices": [
          "The contents of the first array cell",
          "The count field"
        ],
        "answer": 1,
        "why": "The computed insertion index equals head in both full and empty states. count distinguishes them.",
        "tryit": "Change push(&q, 5) to push(&q, 9). Predict the overwritten physical slot and drained order, then run.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which physical slot will the final push reuse?",
        "extension": "Before the draining loop, print head and count and all four data slots. At that point every slot contains a live value. Compare physical array order with FIFO order.",
        "sourceTrace": {
          "title": "Follow circular slots",
          "scope": "The slot display marks removed and unused cells as —. The count describes the live FIFO sequence.",
          "stateLabels": [
            "Physical slots 0–3",
            "Head",
            "Count",
            "FIFO order"
          ],
          "steps": [
            {
              "line": 26,
              "what": "Begin empty.",
              "why": "No physical slot belongs to the sequence.",
              "values": [
                "—, —, —, —",
                "0",
                "0",
                ""
              ],
              "output": ""
            },
            {
              "line": 13,
              "what": "Push 1.",
              "why": "Slot 0 is the next insertion position.",
              "values": [
                "1, —, —, —",
                "0",
                "1",
                "1"
              ],
              "output": ""
            },
            {
              "line": 13,
              "what": "Push 2.",
              "why": "The oldest element remains at head 0.",
              "values": [
                "1, 2, —, —",
                "0",
                "2",
                "1, 2"
              ],
              "output": ""
            },
            {
              "line": 21,
              "what": "Pop 1 and finish updating the queue.",
              "why": "The head advances to 1 and slot 0 is no longer live.",
              "values": [
                "—, 2, —, —",
                "1",
                "1",
                "2"
              ],
              "output": ""
            },
            {
              "line": 13,
              "what": "Push 3.",
              "why": "(1 + 1) % 4 gives slot 2.",
              "values": [
                "—, 2, 3, —",
                "1",
                "2",
                "2, 3"
              ],
              "output": ""
            },
            {
              "line": 13,
              "what": "Push 4.",
              "why": "Slot 3 is the last physical index.",
              "values": [
                "—, 2, 3, 4",
                "1",
                "3",
                "2, 3, 4"
              ],
              "output": ""
            },
            {
              "line": 13,
              "what": "Push 5.",
              "why": "(1 + 3) % 4 gives slot 0; count becomes four.",
              "values": [
                "5, 2, 3, 4",
                "1",
                "4",
                "2, 3, 4, 5"
              ],
              "output": ""
            },
            {
              "line": 32,
              "what": "Finish printing drained values.",
              "why": "All four successful pops preserve FIFO order.",
              "values": [
                "—, —, —, —",
                "1",
                "0",
                ""
              ],
              "output": "2 3 4 5"
            }
          ]
        }
      },
      "3": {
        "intro": "A bounded queue can reject a push at capacity and a pop when empty. These failures preserve the operation’s promised state.",
        "explanation": "Capacity is four. An extra push returns false before writing or changing any queue field. An empty pop returns false before writing to the caller’s output. A growable ring is a separate design: allocate more storage, copy live values in FIFO order, then change the owner, capacity and head only after success. The example uses a fixed array. A concurrent service may reject or delay producers when full as a form of backpressure.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { QCAP = 4 };\ntypedef struct {\n  int data[QCAP];\n  size_t head, count;\n} Queue;\nbool push(Queue *q, int x) {\n  if (q->count == QCAP)\n    return false;\n  q->data[(q->head + q->count) % QCAP] = x;\n  ++q->count;\n  return true;\n}\nbool pop(Queue *q, int *out) {\n  if (!q->count)\n    return false;\n  *out = q->data[q->head];\n  q->head = (q->head + 1) % QCAP;\n  --q->count;\n  return true;\n}\n\nint main(void) {\n  Queue q = {0};\n  int x = 99;\n  bool empty = pop(&q, &x);\n  for (int i = 0; i < 4; ++i)\n    push(&q, i);\n  bool final_push_ok = push(&q, 8);\n  printf(\"empty_ok=%d output=%d final_push_ok=%d count=%zu\\n\", empty, x, final_push_ok,\n         q.count);\n  while (pop(&q, &x))\n    printf(\"%d%s\", x, q.count ? \" \" : \"\");\n  puts(\"\");\n  return 0;\n}\n",
        "expected": "empty_ok=0 output=99 final_push_ok=0 count=4\n0 1 2 3",
        "walkthrough": "x starts at 99. The empty pop leaves x unchanged. Four pushes fill the queue with 0 through 3. The final push of 8 is rejected. The program then drains the queue, proving the retained values and their order for this fixture.",
        "pitfall": "Silently overwriting the oldest item changes a reliable work queue into a lossy buffer.",
        "question": "What should a rejected push do to count?",
        "choices": [
          "Leave it unchanged",
          "Increment it and fix it later"
        ],
        "answer": 0,
        "why": "The capacity invariant must remain true when the operation returns.",
        "tryit": "Change i < 4 to i < 3 in the fill loop. Predict all status fields and drained values, then run. Explain why the final push now succeeds.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which values will remain if the fifth push is rejected?",
        "extension": "After draining, set x to 42 and print the empty-pop result and x in separate statements. Verify the output value remains unchanged."
      },
      "4": {
        "intro": "Bracket matching uses a stack because the most recent unmatched opening bracket must close first.",
        "explanation": "Push ( or [ when encountered in a valid terminated string. On ) or ], ensure the stack is nonempty before removing its most recent opener, then check the matching type. Reject unmatched closes, crossed types or leftover openers. Capacity is 32 simultaneously unmatched openers. Reject another opener when full. All other characters, including braces, are ignored; no C string or comment handling is performed.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\nbool balanced(const char *s) {\n  char stack[32];\n  size_t n = 0;\n  for (; *s; ++s) {\n    if (*s == '(' || *s == '[') {\n      if (n == sizeof stack)\n        return false;\n      stack[n++] = *s;\n    } else if (*s == ')' || *s == ']') {\n      if (!n)\n        return false;\n      char open = stack[--n];\n      if ((*s == ')' && open != '(') || (*s == ']' && open != '['))\n        return false;\n    }\n  }\n  return n == 0;\n}\n\nint main(void) {\n  printf(\"balanced=%d crossed=%d\\n\", balanced(\"([])\"), balanced(\"([)]\"));\n  return 0;\n}\n",
        "expected": "balanced=1 crossed=0",
        "walkthrough": "For ([]), push ( then [, pop [ on ], and pop ( on ). The stack is empty at the end. For ([)], push ( and [, then the first ) fails because the top of the stack is [. Equal totals of each bracket type are insufficient.",
        "pitfall": "Counting opens and closes without their order cannot validate nesting.",
        "question": "Why does ([)] fail?",
        "choices": [
          "It contains too many brackets",
          "The first close does not match the most recent open"
        ],
        "answer": 1,
        "why": "The top is [ when ) arrives.",
        "tryit": "Replace the second argument string ([)] with [()]. Predict the stack after each byte and run. Rename crossed= to second= because the second example is now balanced.",
        "input": "",
        "runtime": "browser",
        "prediction": "In ([)], which opening bracket is waiting when ) arrives?",
        "extension": "Try the empty string, a lone ], a lone (, and two strings containing 32 or 33 nested pairs. The former nested sequence fits and the latter is rejected. Compare strings containing letters or braces to confirm which characters the function ignores.",
        "sourceTrace": {
          "title": "Follow the first mismatched close",
          "scope": "The model follows the second original input ([)]. The stack reads bottom to top.",
          "stateLabels": [
            "Byte",
            "Stack before next byte",
            "Count",
            "Status"
          ],
          "steps": [
            {
              "line": 6,
              "what": "Start empty.",
              "why": "No opener has been scanned.",
              "values": [
                "",
                "",
                "0",
                ""
              ],
              "output": ""
            },
            {
              "line": 11,
              "what": "Read ( and push it.",
              "why": "One opener is waiting.",
              "values": [
                "(",
                "(",
                "1",
                ""
              ],
              "output": ""
            },
            {
              "line": 11,
              "what": "Read [ and push it.",
              "why": "The newer opener is now on top.",
              "values": [
                "[",
                "( [",
                "2",
                ""
              ],
              "output": ""
            },
            {
              "line": 15,
              "what": "Read ) and pop [.",
              "why": "The popped opener must match the current close.",
              "values": [
                ")",
                "(",
                "1",
                "open=["
              ],
              "output": ""
            },
            {
              "line": 16,
              "what": "Reject the mismatched type.",
              "why": "A closing parenthesis requires a matching opening parenthesis.",
              "values": [
                ")",
                "(",
                "1",
                "false"
              ],
              "output": ""
            }
          ]
        }
      },
      "5": {
        "intro": "Postfix notation places an operator after its operands: 8 3 - means eight minus three. A stack remembers values until their operator arrives.",
        "explanation": "Scan a terminated string. Ignore literal spaces; each digit is a separate operand, so 12 represents 1 and 2, not twelve. For an operator, check that at least two operands are present, pop right first and left second, and call apply. The helper accepts + and - and checks signed arithmetic bounds before computing a result. A bounded stack can still encounter unrepresentable arithmetic. A successful expression ends with exactly one value, and only then writes to a valid output pointer. Rejected expressions preserve the output. The integer-range lessons explain the guard formulas in more detail.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stdio.h>\n\nbool apply(char op, int left, int right, int *out) {\n  if (op == '+') {\n    if ((right > 0 && left > INT_MAX - right) ||\n        (right < 0 && left < INT_MIN - right)) return false;\n    *out = left + right;\n  } else if (op == '-') {\n    if ((right > 0 && left < INT_MIN + right) ||\n        (right < 0 && left > INT_MAX + right)) return false;\n    *out = left - right;\n  } else return false;\n  return true;\n}\n\nbool evaluate(const char *s, int *out) {\n  int stack[32];\n  size_t n = 0;\n  for (; *s; ++s) {\n    if (*s == ' ') continue;\n    if (*s >= '0' && *s <= '9') {\n      if (n == 32) return false;\n      stack[n++] = *s - '0';\n    } else {\n      if (n < 2) return false;\n      int right = stack[--n];\n      int left = stack[--n];\n      int result;\n      if (!apply(*s, left, right, &result)) return false;\n      stack[n++] = result;\n    }\n  }\n  if (n != 1) return false;\n  *out = stack[0];\n  return true;\n}\n\nint main(void) {\n  int value = 99;\n  bool ok = evaluate(\"8 3 - 2 +\", &value);\n  if (ok) printf(\"ok=1 result=%d\\n\", value);\n  else printf(\"ok=0 output_unchanged=%d\\n\", value == 99);\n  return 0;\n}\n",
        "expected": "ok=1 result=7",
        "walkthrough": "For 8 3 - 2 +, push 8 and 3. Pop right=3 and left=8, then push 5. Push 2, pop right=2 and left=5, then push 7. Exactly one value remains, so evaluate writes 7 and main prints the successful result.",
        "pitfall": "This bounded recognizer accepts only single decimal digits, the explicit operators and literal spaces. Missing operands, excess operands, oversized intermediate results and unsupported bytes all cause rejection.",
        "question": "When evaluate applies a binary operator to postfix operands, which operand does it pop first?",
        "choices": [
          "The right operand",
          "The left operand"
        ],
        "answer": 0,
        "why": "The left operand was pushed earlier and lies below the right.",
        "tryit": "Change the final + in the expression to -. Predict the stack at each operator and run. The final subtraction uses 5 as its left operand.",
        "input": "",
        "runtime": "browser",
        "prediction": "What number remains after the second operator if it is subtraction?",
        "extension": "Try \"8 +\", \"2 3\", \"8 3 *\", the empty string and a string of 33 digits. Check that each rejects without changing value. The sentinel 99 is compared only to demonstrate output preservation; successful values are printed separately.",
        "sourceTrace": {
          "title": "Follow the postfix stack",
          "scope": "The model follows the original expression. Operands and accumulated values are shown bottom to top.",
          "stateLabels": [
            "Token",
            "Live stack",
            "Operation"
          ],
          "steps": [
            {
              "line": 25,
              "what": "Push 8.",
              "why": "The first digit supplies a value.",
              "values": [
                "8",
                "8",
                ""
              ],
              "output": ""
            },
            {
              "line": 25,
              "what": "Push 3.",
              "why": "The values await an operator.",
              "values": [
                "3",
                "8, 3",
                ""
              ],
              "output": ""
            },
            {
              "line": 28,
              "what": "Pop right=3.",
              "why": "Subtraction must preserve operand order.",
              "values": [
                "-",
                "8",
                "right=3"
              ],
              "output": ""
            },
            {
              "line": 29,
              "what": "Pop left=8.",
              "why": "The second pop supplies the left operand.",
              "values": [
                "-",
                "",
                "left=8"
              ],
              "output": ""
            },
            {
              "line": 32,
              "what": "Push 8 − 3 = 5.",
              "why": "apply accepted the arithmetic.",
              "values": [
                "-",
                "5",
                "8 − 3 = 5"
              ],
              "output": ""
            },
            {
              "line": 25,
              "what": "Push 2.",
              "why": "Two operands await the next operator.",
              "values": [
                "2",
                "5, 2",
                ""
              ],
              "output": ""
            },
            {
              "line": 32,
              "what": "Pop right=2 and left=5, then push 7.",
              "why": "The addition fits the integer range.",
              "values": [
                "+",
                "7",
                "5 + 2 = 7"
              ],
              "output": ""
            },
            {
              "line": 36,
              "what": "Write the single surviving result.",
              "why": "The expression is valid.",
              "values": [
                "",
                "7",
                "result=7"
              ],
              "output": ""
            },
            {
              "line": 43,
              "what": "Print 7.",
              "why": "Only a successful result is printed.",
              "values": [
                "",
                "7",
                "result=7"
              ],
              "output": "ok=1 result=7"
            }
          ]
        }
      }
    },
    "practice": "queue-move",
    "practiceIntro": "First try the independent graded transfer task on unfamiliar data, then keep extending your original workshop. Output checks and your explicit practice mark remain separate.",
    "practicePlan": {
      "goal": "Verify a circular queue and a postfix evaluator.",
      "tasks": [
        "This editor shares your saved draft of Circular buffers (lesson 2). If you previously edited Expression evaluation (lesson 5), that draft remains available in lesson 5. Check the queue’s successful and rejected operations. Fill it, reject one extra value, drain in FIFO order, then repeat after a pop and wraparound.",
        "In the separate expression-evaluation lesson, use its checked evaluate and apply functions. Test invalid strings and a rejected arithmetic operation. Save a sentinel in the output and verify rejection preserves it.",
        "For a successful expression, compare the result with a hand calculation. For a queue, compare the entire drained sequence and check head and count at each operation."
      ],
      "checks": [
        "Both full and empty rejections preserve documented state and output. Wrapped physical slots still drain in insertion order.",
        "The expression 8 3 - 2 + evaluates to 7. Changing + to - yields 3. Rejected expressions preserve the caller’s sentinel."
      ],
      "example": "queues-2"
    }
  },
  "hash-tables": {
    "intro": "Choose a starting bucket with a hash and resolve collisions by comparing actual keys. Follow probe sequences during lookup, insertion and deletion, then reinsert live entries when capacity changes.",
    "outcomes": [
      "Implement lookup, insertion, and tombstone deletion.",
      "Rehash live entries when capacity changes.",
      "Build a bounded word-frequency index."
    ],
    "topics": {
      "1": {
        "intro": "A hash function maps a key to a numeric hash. A table reduces that value to a home bucket. Different keys may share a hash or a home bucket, so an actual key comparison establishes a match.",
        "explanation": "The integer example converts each key to unsigned and takes its remainder modulo HCAP, eight. This simple mapping makes collisions easy to see. hash_text begins with a fixed 32-bit value, XORs each unsigned character byte, then multiplies by a constant using the supported target’s unsigned 32-bit arithmetic. The terminating zero stops the loop. Equal strings produce equal hash values. Different strings can still share a hash or bucket.",
        "code": "#include <stdint.h>\n#include <stdio.h>\n\nenum { HCAP = 8 };\nsize_t bucket(int key) { return (unsigned)key % HCAP; }\nuint32_t hash_text(const char *s) {\n  uint32_t h = UINT32_C(2166136261);\n  for (; *s; ++s) {\n    h ^= (unsigned char)*s;\n    h *= UINT32_C(16777619);\n  }\n  return h;\n}\n\nint main(void) {\n  printf(\"bucket1=%zu bucket9=%zu same_text=%d\\n\", bucket(1), bucket(9),\n         hash_text(\"cat\") == hash_text(\"cat\"));\n  return 0;\n}\n",
        "expected": "bucket1=1 bucket9=1 same_text=1",
        "walkthrough": "Keys 1 and 9 both have remainder 1 modulo 8. They remain different keys. The repeated hash computation on the same string shows agreement for that key; it does not establish uniqueness across strings.",
        "pitfall": "This noncryptographic hash is a lookup aid. Collision resolution must still compare keys.",
        "question": "Can different keys share a bucket?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 0,
        "why": "A finite bucket set generally has fewer positions than possible keys.",
        "tryit": "Replace bucket(9) with bucket(17) and rename bucket9= to bucket17=. Predict the bucket values and run. Then change HCAP to 16 and predict why these two keys still collide.",
        "input": "",
        "runtime": "browser",
        "prediction": "What are the home buckets of 1, 9 and 17 at capacity 8?",
        "extension": "With HCAP=16, compare keys 1 and 9 instead. Both keys started at bucket 1 when capacity was eight, and their new starting buckets differ."
      },
      "2": {
        "intro": "Colliding keys require a collision-resolution policy. Separate chaining keeps entries in a list for each bucket. Open addressing stores them in the slot array.",
        "explanation": "For linear probing, examine the home slot and following slots, wrapping at the capacity limit. Lookup stops at an equal live key, an unused EMPTY slot or after visiting the whole bounded array. put first looks for an existing key to update. Otherwise, insert in the first non-live slot. DEAD is the deleted state explained later. The separate chained example keeps two caller-owned nodes in one bucket and follows links to compare the actual keys. The integers are copied into slots or nodes.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { HCAP = 8, EMPTY = 0, LIVE = 1, DEAD = 2 };\ntypedef struct {\n  int key, value;\n  unsigned state;\n} Slot;\nsize_t bucket(int key) { return (unsigned)key % HCAP; }\nint lookup(const Slot *table, int key) {\n  for (size_t k = 0; k < HCAP; ++k) {\n    size_t i = (bucket(key) + k) % HCAP;\n    if (table[i].state == EMPTY)\n      return -1;\n    if (table[i].state == LIVE && table[i].key == key)\n      return (int)i;\n  }\n  return -1;\n}\nbool put(Slot *table, int key, int value) {\n  int existing = lookup(table, key);\n  if (existing >= 0) {\n    table[existing].value = value;\n    return true;\n  }\n  for (size_t k = 0; k < HCAP; ++k) {\n    size_t i = (bucket(key) + k) % HCAP;\n    if (table[i].state != LIVE) {\n      table[i] = (Slot){key, value, LIVE};\n      return true;\n    }\n  }\n  return false;\n}\ntypedef struct Node {\n  int key, value;\n  const struct Node *next;\n} Node;\n\nconst Node *chain_lookup(const Node *node, int key) {\n  while (node && node->key != key) node = node->next;\n  return node;\n}\n\nint main(void) {\n  Slot table[HCAP] = {0};\n  if (!put(table, 1, 10) || !put(table, 9, 90)) return 1;\n  printf(\"one=%d nine=%d missing=%d\\n\", lookup(table, 1), lookup(table, 9),\n         lookup(table, 17));\n  Node first = {1, 10, NULL}, second = {9, 90, &first};\n  const Node *buckets[HCAP] = {0};\n  buckets[bucket(9)] = &second;\n  const Node *a = chain_lookup(buckets[bucket(1)], 1);\n  const Node *b = chain_lookup(buckets[bucket(9)], 9);\n  if (!a || !b) return 1;\n  printf(\"chained values=%d,%d\\n\", a->value, b->value);\n  return 0;\n}\n",
        "expected": "one=1 nine=2 missing=-1\nchained values=10,90",
        "walkthrough": "The open-addressed table inserts key 1 in slot 1 and key 9 in slot 2. A lookup of 17 sees two different live keys and then EMPTY in slot 3. The first row reports slot indexes. The chained lookup starts at the same bucket for both keys, follows the local nodes and returns values 10 and 90 in the second row.",
        "pitfall": "Insertion and lookup must follow the same probing policy. A bounded probe stops after at most the capacity, including when all slots are occupied.",
        "question": "Why must lookup continue past the first occupied nonmatching slot?",
        "choices": [
          "The first bucket cannot contain valid data",
          "A colliding key may be farther along the probe chain"
        ],
        "answer": 1,
        "why": "An occupied slot is evidence to continue, not evidence of absence.",
        "tryit": "Insert if (!put(table, 17, 170)) return 1; before the first printf. Rename missing= to seventeen= and predict the printed indexes. The separate chained fixture is unchanged.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which slot will open addressing use for a new key 17?",
        "extension": "Use a fresh open-addressed table with keys 7 and 15 to observe wrap from slot 7 to slot 0. Update key 15 and check both the slot and its new value."
      },
      "3": {
        "intro": "Live load is the number of live entries divided by capacity. Deleted slots can also lengthen a probe even though they are outside the live count.",
        "explanation": "This program uses owned dynamically allocated slots. A lookup returns the capacity itself as a missing sentinel. resize checks the new capacity and byte count, allocates an empty replacement and reinserts every live pair using the new modulus. If allocation or any insertion fails, it releases the new array and leaves the original unchanged. After all insertions succeed it frees the original and publishes the replacement table. Linear probing still resolves collisions under the new capacity. Expected linear reinsertion work relies on suitable key distribution and enough spare slots; clustered insertions can cost more.",
        "code": "#include <stdbool.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n\nenum { EMPTY, LIVE, DEAD };\ntypedef struct { int key, value; unsigned state; } Slot;\ntypedef struct { Slot *slots; size_t capacity; } Table;\n\nsize_t lookup(const Table *t, int key) {\n  if (!t->capacity) return 0;\n  size_t i = (unsigned)key % t->capacity;\n  for (size_t k = 0; k < t->capacity; ++k) {\n    Slot s = t->slots[i];\n    if (s.state == EMPTY) break;\n    if (s.state == LIVE && s.key == key) return i;\n    if (++i == t->capacity) i = 0;\n  }\n  return t->capacity;\n}\n\nbool put(Table *t, int key, int value) {\n  if (!t->capacity) return false;\n  size_t i = lookup(t, key);\n  if (i < t->capacity) {\n    t->slots[i].value = value;\n    return true;\n  }\n  i = (unsigned)key % t->capacity;\n  for (size_t k = 0; k < t->capacity; ++k) {\n    if (t->slots[i].state != LIVE) {\n      t->slots[i] = (Slot){key, value, LIVE};\n      return true;\n    }\n    if (++i == t->capacity) i = 0;\n  }\n  return false;\n}\n\nbool resize(Table *t, size_t capacity) {\n  if (!capacity || capacity > SIZE_MAX / sizeof(Slot)) return false;\n  Table next = {calloc(capacity, sizeof(Slot)), capacity};\n  if (!next.slots) return false;\n  for (size_t i = 0; i < t->capacity; ++i) {\n    Slot s = t->slots[i];\n    if (s.state == LIVE && !put(&next, s.key, s.value)) {\n      free(next.slots);\n      return false;\n    }\n  }\n  free(t->slots);\n  *t = next;\n  return true;\n}\n\nint main(void) {\n  int keys[] = {1, 9, 17};\n  size_t old[3];\n  Table t = {0};\n  if (!resize(&t, 8)) return 1;\n  for (size_t i = 0; i < 3; ++i) {\n    if (!put(&t, keys[i], (int)(10 * (i + 1)))) {\n      free(t.slots);\n      return 1;\n    }\n    old[i] = lookup(&t, keys[i]);\n  }\n  if (!resize(&t, 16)) {\n    free(t.slots);\n    return 1;\n  }\n  for (size_t i = 0; i < 3; ++i) {\n    size_t slot = lookup(&t, keys[i]);\n    if (slot == t.capacity) {\n      free(t.slots);\n      return 1;\n    }\n    printf(\"key=%d old=%zu new=%zu value=%d\\n\", keys[i], old[i], slot,\n           t.slots[slot].value);\n  }\n  size_t live = 0;\n  for (size_t i = 0; i < t.capacity; ++i)\n    if (t.slots[i].state == LIVE) ++live;\n  printf(\"live=%zu capacity=%zu\\n\", live, t.capacity);\n  free(t.slots);\n  return 0;\n}\n",
        "expected": "key=1 old=1 new=1 value=10\nkey=9 old=2 new=9 value=20\nkey=17 old=3 new=2 value=30\nlive=3 capacity=16",
        "walkthrough": "At capacity eight, the home bucket is 1 for keys 1, 9 and 17, and their physical slots are 1, 2 and 3. After rehash at capacity sixteen, insertion places them at 1, 9 and 2 respectively, preserving values 10, 20 and 30. The home bucket of 17 is still 1. The live load changes from 3/8 to 3/16.",
        "pitfall": "Load factor alone does not describe clustering; a poor hash can create long probes even at low load.",
        "question": "Should a resize copy slots to the same indices?",
        "choices": [
          "No, reinsert live entries under the new capacity",
          "Yes, capacity does not affect hash placement"
        ],
        "answer": 0,
        "why": "The bucket calculation depends on table capacity.",
        "tryit": "Change the third key from 17 to 25. Predict the actual new physical slot after rehash and run. Which keys now share a home bucket?",
        "input": "",
        "runtime": "browser",
        "prediction": "Which old physical slot will key 9 move to after growth?",
        "extension": "Simulate a failed allocation during growth by making the calloc expression return NULL for capacity 16. In the second resize failure branch, print capacity and each old lookup value before freeing the original table; return 0 so the report appears in Console. Repeat by requesting capacity 2 instead, which cannot hold all three live keys.",
        "sourceTrace": {
          "title": "Reinsert under the new capacity",
          "scope": "The original three records are scanned in old physical-slot order. They are published only after the replacement is complete.",
          "stateLabels": [
            "Old slots (key:value)",
            "New slots (key:value)",
            "Capacity"
          ],
          "steps": [
            {
              "line": 42,
              "what": "Allocate a new empty array.",
              "why": "The original table still owns all three records.",
              "values": [
                "1=1:10, 2=9:20, 3=17:30",
                "",
                "8 → 16"
              ],
              "output": ""
            },
            {
              "line": 46,
              "what": "Reinsert key 1.",
              "why": "Its home bucket is slot 1.",
              "values": [
                "1=1:10, 2=9:20, 3=17:30",
                "1=1:10",
                "8 → 16"
              ],
              "output": ""
            },
            {
              "line": 46,
              "what": "Reinsert key 9.",
              "why": "Its new home is slot 9, which is unused.",
              "values": [
                "1=1:10, 2=9:20, 3=17:30",
                "1=1:10, 9=9:20",
                "8 → 16"
              ],
              "output": ""
            },
            {
              "line": 46,
              "what": "Reinsert key 17.",
              "why": "Its home 1 already holds key 1; probing reaches slot 2.",
              "values": [
                "1=1:10, 2=9:20, 3=17:30",
                "1=1:10, 2=17:30, 9=9:20",
                "8 → 16"
              ],
              "output": ""
            },
            {
              "line": 52,
              "what": "Publish the replacement after freeing the old slots.",
              "why": "Every value remains accessible through the new probe sequence.",
              "values": [
                "released",
                "1=1:10, 2=17:30, 9=9:20",
                "16"
              ],
              "output": ""
            },
            {
              "line": 84,
              "what": "Report the lookup results and capacity.",
              "why": "Three live keys are present.",
              "values": [
                "released",
                "1=1:10, 2=17:30, 9=9:20",
                "16"
              ],
              "output": "key=1 old=1 new=1 value=10\nkey=9 old=2 new=9 value=20\nkey=17 old=3 new=2 value=30\nlive=3 capacity=16"
            }
          ]
        }
      },
      "4": {
        "intro": "An open-addressed deletion must preserve the probe path for colliding keys. A tombstone marks a formerly occupied slot.",
        "explanation": "EMPTY means never used since initialization or rehash. LIVE holds a valid pair, and DEAD marks deletion. lookup stops on EMPTY because the consistent insertion sequence would have stopped there. DEAD does not establish absence. erase marks a matching live slot DEAD. put first searches the complete possible lookup path for an equal key, updating it if found; only after absence is established does it reuse the first non-live slot. Integer keys and values are copied, and no separate key allocation is owned here.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { HCAP = 8, EMPTY = 0, LIVE = 1, DEAD = 2 };\ntypedef struct {\n  int key, value;\n  unsigned state;\n} Slot;\nsize_t bucket(int key) { return (unsigned)key % HCAP; }\nint lookup(const Slot *table, int key) {\n  for (size_t k = 0; k < HCAP; ++k) {\n    size_t i = (bucket(key) + k) % HCAP;\n    if (table[i].state == EMPTY)\n      return -1;\n    if (table[i].state == LIVE && table[i].key == key)\n      return (int)i;\n  }\n  return -1;\n}\nbool put(Slot *table, int key, int value) {\n  int existing = lookup(table, key);\n  if (existing >= 0) {\n    table[existing].value = value;\n    return true;\n  }\n  for (size_t k = 0; k < HCAP; ++k) {\n    size_t i = (bucket(key) + k) % HCAP;\n    if (table[i].state != LIVE) {\n      table[i] = (Slot){key, value, LIVE};\n      return true;\n    }\n  }\n  return false;\n}\nbool erase(Slot *table, int key) {\n  int i = lookup(table, key);\n  if (i < 0)\n    return false;\n  table[i].state = DEAD;\n  return true;\n}\nconst char *state_name(unsigned state) {\n  return state == EMPTY ? \"EMPTY\" : state == LIVE ? \"LIVE\" : \"DEAD\";\n}\nint main(void) {\n  Slot table[HCAP] = {0};\n  if (!put(table, 1, 10) || !put(table, 9, 90) || !erase(table, 1)) return 1;\n  printf(\"removed=%d survivor=%d slot1=%s\\n\", lookup(table, 1),\n         lookup(table, 9), state_name(table[1].state));\n  return 0;\n}\n",
        "expected": "removed=-1 survivor=2 slot1=DEAD",
        "walkthrough": "Insert keys 1 and 9 into physical slots 1 and 2, then mark slot 1 DEAD. Lookup of 1 fails. Lookup of 9 skips slot 1 and returns slot 2. If slot 1 were incorrectly changed to EMPTY, key 9 would become unreachable through the lookup path.",
        "pitfall": "Accumulated tombstones can make probes long even when few entries remain live; periodic rehashing removes them.",
        "question": "Can lookup stop at a tombstone?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "A collision chain may continue beyond a deleted entry.",
        "tryit": "Insert if (!put(table, 17, 170)) return 1; after the setup. Predict the removed, survivor and slot1 fields. Add a printf of lookup(table, 17) and confirm its physical slot.",
        "input": "",
        "runtime": "browser",
        "prediction": "What happens when a new key 17 visits the deleted slot?",
        "extension": "Instead update key 9 with put(table, 9, 99). Inspect lookup(table, 9), table[2].value and slot1. The update must keep a single live key 9 at slot 2 and leave slot 1 DEAD.",
        "sourceTrace": {
          "title": "Follow deletion and lookup",
          "scope": "The original table has two colliding entries. Only live slots display a valid key and value.",
          "stateLabels": [
            "Slot 1",
            "Slot 2",
            "Probe"
          ],
          "steps": [
            {
              "line": 39,
              "what": "Mark key 1 deleted.",
              "why": "Its old key bytes are outside the live set.",
              "values": [
                "DEAD",
                "LIVE 9:90",
                "erase 1 at slot 1"
              ],
              "output": ""
            },
            {
              "line": 13,
              "what": "Begin lookup of key 9.",
              "why": "Slot 1 is DEAD, not EMPTY.",
              "values": [
                "DEAD",
                "LIVE 9:90",
                "9 at slot 1"
              ],
              "output": ""
            },
            {
              "line": 15,
              "what": "Continue to slot 2.",
              "why": "The slot is live and its key is 9.",
              "values": [
                "DEAD",
                "LIVE 9:90",
                "9 at slot 2"
              ],
              "output": ""
            },
            {
              "line": 48,
              "what": "Report both lookups.",
              "why": "The colliding survivor is reachable.",
              "values": [
                "DEAD",
                "LIVE 9:90",
                "removed=-1, survivor=2"
              ],
              "output": "removed=-1 survivor=2 slot1=DEAD"
            }
          ]
        }
      },
      "5": {
        "intro": "Hash-table work depends on key placement, effective occupancy and collision policy. Constant expected probes require distribution and occupancy assumptions.",
        "explanation": "With suitable hashing and effective occupancy bounded away from one, expected lookup and insertion can use O(1) probes. A cluster of n live colliding entries may require Θ(n) probes, and many deleted slots may lead to Θ(capacity) probes despite few live entries. Rehash insertion work can be expected linear under suitable conditions, or much greater with repeated clusters. This lookup counts every inspected slot, including an EMPTY slot. Computing a hash and comparing variable-length string keys may incur additional work.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { HCAP = 8, EMPTY = 0, LIVE = 1, DEAD = 2 };\ntypedef struct {\n  int key, value;\n  unsigned state;\n} Slot;\nsize_t bucket(int key) { return (unsigned)key % HCAP; }\nint lookup(const Slot *table, int key, size_t *probes) {\n  *probes = 0;\n  for (size_t k = 0; k < HCAP; ++k) {\n    ++*probes;\n    size_t i = (bucket(key) + k) % HCAP;\n    if (table[i].state == EMPTY)\n      return -1;\n    if (table[i].state == LIVE && table[i].key == key)\n      return (int)i;\n  }\n  return -1;\n}\nbool put(Slot *table, int key, int value) {\n  size_t probes;\n  int existing = lookup(table, key, &probes);\n  if (existing >= 0) {\n    table[existing].value = value;\n    return true;\n  }\n  for (size_t k = 0; k < HCAP; ++k) {\n    size_t i = (bucket(key) + k) % HCAP;\n    if (table[i].state != LIVE) {\n      table[i] = (Slot){key, value, LIVE};\n      return true;\n    }\n  }\n  return false;\n}\nint main(void) {\n  Slot table[HCAP] = {0};\n  if (!put(table, 1, 1) || !put(table, 9, 2) || !put(table, 17, 3)) return 1;\n  size_t probes;\n  int found = lookup(table, 25, &probes);\n  printf(\"slot=%d absent_probes=%zu\\n\", found, probes);\n  return 0;\n}\n",
        "expected": "slot=-1 absent_probes=4",
        "walkthrough": "Insert 1, 9 and 17 into slots 1, 2 and 3. Key 25 starts at slot 1; its absent lookup examines three live slots and EMPTY at slot 4. Using inserted keys 1, 2 and 3 creates the same occupied cluster despite different home buckets. With keys 1, 3 and 5 the absent lookup stops at slot 2.",
        "pitfall": "A benchmark using uniformly distributed keys does not test chosen-collision behavior.",
        "question": "How many probes can an absent lookup require when a cluster contains n live entries?",
        "choices": [
          "Θ(n)",
          "Always exactly one probe"
        ],
        "answer": 0,
        "why": "A lookup may inspect every clustered entry. Deleted slots can also increase inspection count to the capacity.",
        "tryit": "Replace inserted keys 9 and 17 with 2 and 3, leaving the absent key 25 unchanged. Predict and run. Then use inserted keys 1, 3 and 5. Draw the occupied slots and compare the first EMPTY position.",
        "input": "",
        "runtime": "browser",
        "prediction": "How many slots will be inspected if the middle key moves to slot 3 and the last to slot 5?",
        "extension": "Fill all eight slots with distinct keys and look up absent 25 again. The bounded probe inspects all eight slots before reporting absence."
      },
      "6": {
        "intro": "A word-frequency table keeps one record for each distinct token and its number of occurrences. The table compares string contents, even when equal words have different addresses.",
        "explanation": "The input is already separated into valid terminated strings. find probes from the hash and compares live words with strcmp. increment updates an equal record unless its unsigned count is at the limit. For a new word, first locate a non-live slot, allocate space for the characters and terminating zero, copy the entire word, then publish the entry. The index owns these copies, which remain stable when source buffers change. erase releases the matching copy and leaves DEAD; resize transfers live records to a newly allocated slot array after checking the capacity. The existing key allocations remain owned by the index and are released once by erase or destroy. A new entry is rejected when the table is full or allocation fails, while an existing key can still be updated. The example has explicit cleanup on all main failure paths.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nenum { EMPTY, LIVE, DEAD };\ntypedef struct { char *word; unsigned count, state; } Word;\ntypedef struct { Word *slots; size_t capacity, length; } Index;\n\nuint32_t hash_text(const char *s) {\n  uint32_t h = UINT32_C(2166136261);\n  for (; *s; ++s) {\n    h ^= (unsigned char)*s;\n    h *= UINT32_C(16777619);\n  }\n  return h;\n}\n\nsize_t find(const Index *index, const char *word) {\n  if (!index->capacity) return 0;\n  size_t i = hash_text(word) % index->capacity;\n  for (size_t k = 0; k < index->capacity; ++k) {\n    Word s = index->slots[i];\n    if (s.state == EMPTY) break;\n    if (s.state == LIVE && strcmp(s.word, word) == 0) return i;\n    if (++i == index->capacity) i = 0;\n  }\n  return index->capacity;\n}\n\nsize_t available(const Index *index, const char *word) {\n  if (!index->capacity) return 0;\n  size_t i = hash_text(word) % index->capacity;\n  for (size_t k = 0; k < index->capacity; ++k) {\n    if (index->slots[i].state != LIVE) return i;\n    if (++i == index->capacity) i = 0;\n  }\n  return index->capacity;\n}\n\nbool increment(Index *index, const char *word) {\n  size_t i = find(index, word);\n  if (i < index->capacity) {\n    if (index->slots[i].count == UINT_MAX) return false;\n    ++index->slots[i].count;\n    return true;\n  }\n  i = available(index, word);\n  if (i == index->capacity) return false;\n  size_t n = strlen(word);\n  if (n == SIZE_MAX) return false;\n  char *copy = malloc(n + 1);\n  if (!copy) return false;\n  memcpy(copy, word, n + 1);\n  index->slots[i] = (Word){copy, 1, LIVE};\n  ++index->length;\n  return true;\n}\n\nunsigned frequency(const Index *index, const char *word) {\n  size_t i = find(index, word);\n  return i == index->capacity ? 0 : index->slots[i].count;\n}\n\nbool erase(Index *index, const char *word) {\n  size_t i = find(index, word);\n  if (i == index->capacity) return false;\n  free(index->slots[i].word);\n  index->slots[i] = (Word){NULL, 0, DEAD};\n  --index->length;\n  return true;\n}\n\nbool resize(Index *index, size_t cap) {\n  if (!cap || cap < index->length || cap > SIZE_MAX / sizeof(Word)) return false;\n  Index next = {calloc(cap, sizeof(Word)), cap, index->length};\n  if (!next.slots) return false;\n  for (size_t i = 0; i < index->capacity; ++i) {\n    Word s = index->slots[i];\n    if (s.state != LIVE) continue;\n    size_t at = available(&next, s.word);\n    if (at == cap) {\n      free(next.slots);\n      return false;\n    }\n    next.slots[at] = s;\n  }\n  free(index->slots);\n  *index = next;\n  return true;\n}\n\nvoid destroy(Index *index) {\n  for (size_t i = 0; i < index->capacity; ++i)\n    if (index->slots[i].state == LIVE) free(index->slots[i].word);\n  free(index->slots);\n  *index = (Index){0};\n}\n\nint main(void) {\n  const char *tokens[] = {\"red\", \"blue\", \"red\", \"green\", \"red\"};\n  Index index = {0};\n  if (!resize(&index, 8)) return 1;\n  for (size_t i = 0; i < sizeof tokens / sizeof tokens[0]; ++i) {\n    if (!increment(&index, tokens[i])) {\n      destroy(&index);\n      return 1;\n    }\n  }\n  if (!resize(&index, 16)) {\n    destroy(&index);\n    return 1;\n  }\n  printf(\"red=%u blue=%u green=%u absent=%u distinct=%zu\\n\",\n         frequency(&index, \"red\"), frequency(&index, \"blue\"),\n         frequency(&index, \"green\"), frequency(&index, \"black\"), index.length);\n  destroy(&index);\n  return 0;\n}\n",
        "expected": "red=3 blue=1 green=1 absent=0 distinct=3",
        "walkthrough": "Five tokens include red three times, blue once and green once. Three distinct owned strings are stored. The main program rehashes the records from eight slots to sixteen before printing their counts. Black is absent, so its frequency is zero. destroy releases the three copies and the slot array.",
        "pitfall": "Borrowing words would require both valid lifetimes and immutable contents; a reused input buffer can change earlier keys. Owned copies instead retain the stored key contents until deletion.",
        "question": "Why must an owned-key table copy the complete word including its terminating zero?",
        "choices": [
          "Only for visual formatting",
          "To preserve a valid independent string for hashing and comparison"
        ],
        "answer": 1,
        "why": "A stable, terminated copy remains valid when the input buffer is reused.",
        "tryit": "Replace the last red token with blue. Predict red, blue, green, absent and distinct before running. The two counts change while every distinct word remains represented.",
        "input": "",
        "runtime": "browser",
        "extension": "Before the resize to 16, call erase(&index, \"red\") and increment(&index, \"red\"), checking both returned statuses. Predict the new red count and explain why the original red allocation is released exactly once. Test equal strings from different source buffers and a full table that can still update an existing word.",
        "prediction": "What will the distinct count be after the last red token becomes blue?",
        "sourceTrace": {
          "title": "Follow new and repeated words",
          "scope": "The supported course target uses ASCII-compatible bytes. These modeled slots follow the original token list and the successful resize.",
          "stateLabels": [
            "Live slots (key:count)",
            "Distinct",
            "Capacity"
          ],
          "steps": [
            {
              "line": 105,
              "what": "Start with an empty eight-slot index.",
              "why": "All slots start EMPTY.",
              "values": [
                "",
                "0",
                "8"
              ],
              "output": ""
            },
            {
              "line": 58,
              "what": "Store an independent copy of red.",
              "why": "Its home bucket is 4.",
              "values": [
                "4=red:1",
                "1",
                "8"
              ],
              "output": ""
            },
            {
              "line": 58,
              "what": "Store blue at its home bucket 5.",
              "why": "It is a distinct word.",
              "values": [
                "4=red:1, 5=blue:1",
                "2",
                "8"
              ],
              "output": ""
            },
            {
              "line": 47,
              "what": "Increment the existing red record.",
              "why": "The equality test compares contents.",
              "values": [
                "4=red:2, 5=blue:1",
                "2",
                "8"
              ],
              "output": ""
            },
            {
              "line": 58,
              "what": "Store green.",
              "why": "The home slot 4 is occupied, so probe to 6.",
              "values": [
                "4=red:2, 5=blue:1, 6=green:1",
                "3",
                "8"
              ],
              "output": ""
            },
            {
              "line": 47,
              "what": "Increment red again.",
              "why": "The live record count stays three.",
              "values": [
                "4=red:3, 5=blue:1, 6=green:1",
                "3",
                "8"
              ],
              "output": ""
            },
            {
              "line": 91,
              "what": "Publish the new slot array.",
              "why": "All live key owners and counts survive rehash.",
              "values": [
                "12=red:3, 13=blue:1, 14=green:1",
                "3",
                "16"
              ],
              "output": ""
            },
            {
              "line": 116,
              "what": "Print the observed counts.",
              "why": "Missing black returns zero.",
              "values": [
                "12=red:3, 13=blue:1, 14=green:1",
                "3",
                "16"
              ],
              "output": "red=3 blue=1 green=1 absent=0 distinct=3"
            }
          ]
        }
      }
    },
    "practice": "probe-lookup",
    "practiceIntro": "First try the independent graded transfer task on unfamiliar data, then keep extending your original workshop. Output checks and your explicit practice mark remain separate.",
    "practicePlan": {
      "goal": "Verify owned-word lookup, deletion and rehash through collisions.",
      "tasks": [
        "The supplied word-frequency editor owns copies and supports explicit resize, erase and destroy. With capacity eight on the course target, red and green share home bucket 4. Add them from separate mutable char arrays, alter those source arrays after insertion, and confirm the index still finds its independent copies.",
        "Delete the first of the two colliding keys. Confirm the other remains reachable. Reinsert the removed word, then grow the index and check the counts against an independent small list of expected words.",
        "Fill a small table, test rejection of one new word and success when incrementing an existing key. Simulate a failed key allocation or a failed slot-array allocation by returning NULL from the selected allocation expression. Confirm all live counts and capacity survive the failure.",
        "Release each owned word exactly once on deletion or destroy, and every temporary slot array on a failed resize. Check that destroy resets the fields."
      ],
      "checks": [
        "Every stored key has exactly one live record and a positive count. The survivor remains reachable after deletion, and rehash keeps all live counts while discarding tombstones.",
        "A failed allocation or full-table insertion preserves the original owner, capacity, counts and keys. Each complete run ends with owned allocations released."
      ],
      "example": "hash-tables-6"
    }
  },
  "trees-heaps": {
    "intro": "Follow binary-tree traversals and the ordering rule of binary search trees. Compare search paths, repair AVL balance with rotations, then use a separate min-heap invariant to choose the next pending task.",
    "outcomes": [
      "Traverse a tree and preserve BST ordering.",
      "Restore balance with rotations.",
      "Use a heap to select the next priority."
    ],
    "topics": {
      "1": {
        "intro": "A binary tree gives a node at most two children, left and right. Traversal defines the visit order independently of physical addresses.",
        "explanation": "Inorder visits the left subtree, current node and right subtree. Preorder visits the current node before both children; postorder visits it after both. A null child returns immediately without a visit. A binary search tree with distinct keys has all left-subtree keys smaller than its root and all right-subtree keys larger. Inorder prints an increasing sequence under that invariant. In a valid acyclic tree of distinct nodes each traversal visits each node once. If height counts node levels along the longest path, the logical active depth is at most height plus one for a null invocation.",
        "code": "#include <stdio.h>\n\ntypedef struct Node {\n  int key;\n  struct Node *left, *right;\n} Node;\n\nvoid inorder(const Node *node) {\n  if (!node) return;\n  inorder(node->left);\n  printf(\" %d\", node->key);\n  inorder(node->right);\n}\n\nvoid preorder(const Node *node) {\n  if (!node) return;\n  printf(\" %d\", node->key);\n  preorder(node->left);\n  preorder(node->right);\n}\n\nvoid postorder(const Node *node) {\n  if (!node) return;\n  postorder(node->left);\n  postorder(node->right);\n  printf(\" %d\", node->key);\n}\n\nint main(void) {\n  Node a = {1, NULL, NULL}, b = {3, NULL, NULL}, root = {2, &a, &b};\n  printf(\"inorder:\"); inorder(&root); puts(\"\");\n  printf(\"preorder:\"); preorder(&root); puts(\"\");\n  printf(\"postorder:\"); postorder(&root); puts(\"\");\n  return 0;\n}\n",
        "expected": "inorder: 1 2 3\npreorder: 2 1 3\npostorder: 1 3 2",
        "walkthrough": "Root 2 has left leaf 1 and right leaf 3. Inorder visits 1, 2, 3; preorder visits 2, 1, 3; postorder visits 1, 3, 2. The local nodes remain alive during each traversal and no allocation is needed.",
        "pitfall": "Tree traversal must not assume that every non-null pointer belongs to a validated acyclic tree.",
        "question": "When is inorder output sorted?",
        "choices": [
          "When the BST ordering invariant holds",
          "For every binary tree"
        ],
        "answer": 0,
        "why": "The left and right subtree key constraints establish the sorted concatenation.",
        "tryit": "Change the root key from 2 to 7. Predict all three traversal rows and run. Identify the violated ordering rule and explain why traversal still visits every node.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which key will preorder visit first?",
        "extension": "In main, add printf(\"empty:\"); inorder(NULL); puts(\"\");. Confirm that an empty tree generates no key output.",
        "sourceTrace": {
          "title": "Follow inorder visits",
          "scope": "The first original traversal is shown. The active node list runs from the outermost invocation to the current node; calls with null children return immediately.",
          "stateLabels": [
            "Active nodes",
            "Printed keys"
          ],
          "steps": [
            {
              "line": 10,
              "what": "Start at root 2.",
              "why": "Inorder visits its left child first.",
              "values": [
                "2",
                ""
              ],
              "output": "inorder:"
            },
            {
              "line": 10,
              "what": "Visit the left subtree root 1.",
              "why": "Its left child is null.",
              "values": [
                "2 → 1",
                ""
              ],
              "output": "inorder:"
            },
            {
              "line": 11,
              "what": "Print the left leaf.",
              "why": "There is no smaller live child.",
              "values": [
                "2 → 1",
                "1"
              ],
              "output": "inorder: 1"
            },
            {
              "line": 11,
              "what": "Return to the root, then print 2.",
              "why": "All nodes in its left subtree have been visited.",
              "values": [
                "2",
                "1, 2"
              ],
              "output": "inorder: 1 2"
            },
            {
              "line": 12,
              "what": "Visit the right subtree root 3.",
              "why": "Its left child is null.",
              "values": [
                "2 → 3",
                "1, 2"
              ],
              "output": "inorder: 1 2"
            },
            {
              "line": 11,
              "what": "Print the right leaf.",
              "why": "The final traversal sequence is complete.",
              "values": [
                "2 → 3",
                "1, 2, 3"
              ],
              "output": "inorder: 1 2 3"
            }
          ]
        }
      },
      "2": {
        "intro": "A binary search tree stores distinct keys under an all-descendants ordering rule. A search can follow a single child at each node.",
        "explanation": "A left subtree contains keys smaller than its root, and a right subtree contains larger keys. insert follows this rule for a distinct detached node with null children; equal keys leave the existing node. find begins at the root and returns the current node on equality. Otherwise choose left for a smaller target and right for a larger one. A null child means absence. With height h measured in node levels, search inspects at most h non-null nodes. The returned pointer is borrowed and needs a live tree.",
        "code": "#include <stdio.h>\n\ntypedef struct Node {\n  int key;\n  struct Node *left, *right;\n} Node;\n\nNode *insert(Node *root, Node *item) {\n  if (!root) return item;\n  if (item->key < root->key) root->left = insert(root->left, item);\n  else if (item->key > root->key) root->right = insert(root->right, item);\n  return root;\n}\n\nconst Node *find(const Node *node, int key) {\n  while (node && node->key != key)\n    node = key < node->key ? node->left : node->right;\n  return node;\n}\n\nint main(void) {\n  Node nodes[] = {{2, NULL, NULL}, {1, NULL, NULL}, {3, NULL, NULL}};\n  Node *root = NULL;\n  for (size_t i = 0; i < 3; ++i) root = insert(root, &nodes[i]);\n  printf(\"three=%d second_missing=%d\\n\", find(root, 3) != NULL,\n         find(root, 7) == NULL);\n  return 0;\n}\n",
        "expected": "three=1 second_missing=1",
        "walkthrough": "The starter inserts 2, then 1 and 3. To find 3, compare with 2 and take the right child. To find 7, take the right child of 2 and the missing right child of 3. The three field reports success; second_missing reports absence of 7.",
        "pitfall": "A BST is not automatically balanced, so its height need not be logarithmic.",
        "question": "What determines the maximum number of levels visited by a binary-search-tree lookup?",
        "choices": [
          "Only the key’s numeric magnitude",
          "Tree height"
        ],
        "answer": 1,
        "why": "Each step follows one level of the tree.",
        "tryit": "Change find(root, 7) to find(root, 2). Predict both Boolean fields and run. The second search succeeds, so second_missing is false.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which branch is followed when searching for 1?",
        "extension": "Before return 0;, test find(root,1) == &nodes[1], find(root,3) == &nodes[2], and find(NULL,2) == NULL. Compare those Boolean results with the expected borrowed identities."
      },
      "3": {
        "intro": "A binary search tree can become tall and narrow even with correct ordering. Sorted insertions into an unbalanced tree can produce a chain.",
        "explanation": "Both example trees contain the same three keys. The first receives increasing keys and forms a right chain. The second receives 2 first and has two leaves. height computes node levels along the longest path from actual child links, with empty height zero and leaf height one. A plain BST receiving n increasing distinct keys reaches height n. An AVL tree keeps the child heights at every node within one level, giving logarithmic height. Cached heights may accelerate balancing but need separate consistency checks.",
        "code": "#include <stdio.h>\n\ntypedef struct Node {\n  int key;\n  struct Node *left, *right;\n} Node;\n\nNode *insert(Node *root, Node *item) {\n  if (!root) return item;\n  if (item->key < root->key) root->left = insert(root->left, item);\n  else if (item->key > root->key) root->right = insert(root->right, item);\n  return root;\n}\n\nint height(const Node *node) {\n  if (!node) return 0;\n  int left = height(node->left), right = height(node->right);\n  return 1 + (left > right ? left : right);\n}\n\nsize_t visits(const Node *node, int target) {\n  size_t steps = 0;\n  while (node) {\n    ++steps;\n    if (node->key == target) break;\n    node = target < node->key ? node->left : node->right;\n  }\n  return steps;\n}\n\nint main(void) {\n  Node chain_nodes[] = {{1, NULL, NULL}, {2, NULL, NULL}, {3, NULL, NULL}};\n  Node balanced_nodes[] = {{2, NULL, NULL}, {1, NULL, NULL}, {3, NULL, NULL}};\n  Node *chain = NULL, *balanced = NULL;\n  for (size_t i = 0; i < 3; ++i) {\n    chain = insert(chain, &chain_nodes[i]);\n    balanced = insert(balanced, &balanced_nodes[i]);\n  }\n  printf(\"chain_height=%d balanced_height=%d\\n\", height(chain), height(balanced));\n  printf(\"visits=%zu,%zu\\n\", visits(chain, 3), visits(balanced, 3));\n  return 0;\n}\n",
        "expected": "chain_height=3 balanced_height=2\nvisits=3,2",
        "walkthrough": "The program builds both trees and computes heights 3 and 2. It counts non-null nodes visited while searching for key 3: three in the chain, two in the balanced tree. Each count uses the same key, and neither measures elapsed time.",
        "pitfall": "Testing only inorder output verifies order but does not verify balance or correct height metadata.",
        "question": "Can two correct BSTs have different lookup costs?",
        "choices": [
          "Yes, their shapes may differ",
          "No, ordering fixes the shape"
        ],
        "answer": 0,
        "why": "Ordering constrains key placement relative to ancestors, not one unique structure.",
        "tryit": "Change both visits calls from target 3 to target 1. Predict the new counts and run. Compare the shape-dependent path lengths.",
        "input": "",
        "runtime": "browser",
        "prediction": "How many nodes will each search inspect for key 1?",
        "extension": "Change the insertion order in balanced_nodes to 3, 2, 1. Predict its independently computed height and the search count for key 3."
      },
      "4": {
        "intro": "A rotation reconnects neighboring nodes while preserving the inorder key sequence. AVL insertion follows BST ordering and repairs balance on the return path.",
        "explanation": "Each fresh caller-owned Node is detached, with null children and height one. Equal keys leave the existing node in place. After inserting recursively, refresh the current node’s cached height, then calculate left height minus right height. When the difference exceeds one in magnitude, rotate toward the shorter side, first rotating the taller child in a double-rotation case. A right rotation promotes the original left child, transfers that child’s former right subtree to the original root’s left link, and makes the original root its new right child. Refresh the demoted node before the promoted node. A left rotation mirrors these operations. The precondition is a valid AVL subtree with consistent cached heights; rotation requires its promoted child to exist. Always assign the returned subtree root.",
        "code": "#include <stdio.h>\n\ntypedef struct Node {\n  int key;\n  struct Node *left, *right;\n  int height;\n} Node;\nvoid inorder(const Node *n) {\n  if (!n)\n    return;\n  inorder(n->left);\n  printf(\" %d\", n->key);\n  inorder(n->right);\n}\nint height(const Node *n) { return n ? n->height : 0; }\nint maximum(int a, int b) { return a > b ? a : b; }\nvoid refresh(Node *n) {\n  n->height = 1 + maximum(height(n->left), height(n->right));\n}\nstatic size_t left_rotations, right_rotations;\n\nNode *rotate_right(Node *root) {\n  ++right_rotations;\n  Node *next = root->left;\n  root->left = next->right;\n  next->right = root;\n  refresh(root);\n  refresh(next);\n  return next;\n}\nNode *rotate_left(Node *root) {\n  ++left_rotations;\n  Node *next = root->right;\n  root->right = next->left;\n  next->left = root;\n  refresh(root);\n  refresh(next);\n  return next;\n}\nNode *avl_insert(Node *root, Node *item) {\n  if (!root)\n    return item;\n  if (item->key < root->key)\n    root->left = avl_insert(root->left, item);\n  else if (item->key > root->key)\n    root->right = avl_insert(root->right, item);\n  else\n    return root;\n  refresh(root);\n  int balance = height(root->left) - height(root->right);\n  if (balance > 1) {\n    if (item->key > root->left->key)\n      root->left = rotate_left(root->left);\n    return rotate_right(root);\n  }\n  if (balance < -1) {\n    if (item->key < root->right->key)\n      root->right = rotate_right(root->right);\n    return rotate_left(root);\n  }\n  return root;\n}\n\nint main(void) {\n  Node nodes[] = {{3, NULL, NULL, 1}, {1, NULL, NULL, 1}, {2, NULL, NULL, 1}};\n  Node *root = NULL;\n  for (size_t i = 0; i < 3; ++i)\n    root = avl_insert(root, &nodes[i]);\n  printf(\"root=%d height=%d order:\", root->key, root->height);\n  inorder(root);\n  puts(\"\");\n  printf(\"left_rotations=%zu right_rotations=%zu\\n\", left_rotations, right_rotations);\n  return 0;\n}\n",
        "expected": "root=2 height=2 order: 1 2 3\nleft_rotations=1 right_rotations=1",
        "walkthrough": "Insert 3, then 1 to its left, then 2 to the right of 1. Root 3 has balance +2. Rotate left at 1, promoting 2, then right at 3. The result has root 2 with children 1 and 3 and height 2. The two counters distinguish the two rotations even when another insertion order produces the same final tree.",
        "pitfall": "Fixing pointers but leaving stale heights can cause later insertions to choose incorrect rotations.",
        "question": "What must a rotation preserve?",
        "choices": [
          "Every node’s original parent",
          "The inorder key sequence"
        ],
        "answer": 1,
        "why": "Reparenting is the mechanism; ordering is the preserved invariant.",
        "tryit": "Change the initializer order to 1, 2, 3, keeping each fresh node detached with height 1. Predict the final output and rotation counts, then run.",
        "input": "",
        "runtime": "browser",
        "prediction": "Which single rotation fixes the insertion order 1, 2, 3?",
        "extension": "Compare all four three-key insertion orders requiring repair: 3, 2, 1; 1, 2, 3; 3, 1, 2; 1, 3, 2. Check the counts and final inorder sequence.",
        "sourceTrace": {
          "title": "Repair the left-right imbalance",
          "scope": "This follows the original insertion order 3, 1, 2. The arrows name child links; the model includes the transfer slots even when the transferred subtree is empty.",
          "stateLabels": [
            "Local tree links",
            "Cached heights",
            "Rotations (L,R)"
          ],
          "steps": [
            {
              "line": 50,
              "what": "Detect balance +2 at root 3.",
              "why": "Its left subtree rooted at 1 has height 2.",
              "values": [
                "3.left=1; 1.right=2",
                "3:3; 1:2; 2:1",
                "0,0"
              ],
              "output": ""
            },
            {
              "line": 34,
              "what": "Begin left rotation of subtree 1.",
              "why": "The promoted node 2 has an empty former left subtree.",
              "values": [
                "1.right=NULL; 2.left=NULL",
                "3:3; 1:2; 2:1",
                "1,0"
              ],
              "output": ""
            },
            {
              "line": 35,
              "what": "Attach 1 as left child of 2.",
              "why": "Refresh the demoted node and then 2.",
              "values": [
                "2.left=1; 1.right=NULL",
                "3:3; 1:2; 2:1",
                "1,0"
              ],
              "output": ""
            },
            {
              "line": 53,
              "what": "Return the new subtree root to node 3.",
              "why": "The cached heights are now 1 for node 1 and 2 for node 2.",
              "values": [
                "3.left=2; 2.left=1",
                "3:3; 1:1; 2:2",
                "1,0"
              ],
              "output": ""
            },
            {
              "line": 25,
              "what": "Begin right rotation of root 3.",
              "why": "The former right subtree of node 2 is empty.",
              "values": [
                "3.left=NULL; 2.left=1",
                "3:3; 1:1; 2:2",
                "1,1"
              ],
              "output": ""
            },
            {
              "line": 26,
              "what": "Attach node 3 as right child of 2.",
              "why": "Both children are now leaves.",
              "values": [
                "2.left=1; 2.right=3",
                "3:3; 1:1; 2:2",
                "1,1"
              ],
              "output": ""
            },
            {
              "line": 72,
              "what": "After both refreshes, print the final structure.",
              "why": "The new root is 2 and the inorder ordering is preserved.",
              "values": [
                "2.left=1; 2.right=3",
                "3:1; 1:1; 2:2",
                "1,1"
              ],
              "output": "root=2 height=2 order: 1 2 3\nleft_rotations=1 right_rotations=1"
            }
          ]
        }
      },
      "5": {
        "intro": "A min-heap is a complete binary tree where each parent is no greater than either child. The root holds a minimum while sibling values can be in any order.",
        "explanation": "The live array length is n. For index i, children are 2i+1 and 2i+2 when below n, and for i>0 the parent is (i−1)/2. Push inserts at the last logical slot and moves larger parents down until the new key fits. Pop saves the root, decreases the live length and moves the smaller child upward until the saved last key fits. Each path uses logarithmic levels. The fixed capacity of sixteen keeps index arithmetic bounded. Push rejects full storage, and pop rejects empty storage without modifying the caller’s output.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\ntypedef struct {\n  int data[16];\n  size_t n;\n} Heap;\nbool heap_push(Heap *h, int x) {\n  if (h->n == 16)\n    return false;\n  size_t i = h->n++;\n  while (i && h->data[(i - 1) / 2] > x) {\n    h->data[i] = h->data[(i - 1) / 2];\n    i = (i - 1) / 2;\n  }\n  h->data[i] = x;\n  return true;\n}\nbool heap_pop(Heap *h, int *out) {\n  if (!h->n)\n    return false;\n  *out = h->data[0];\n  int x = h->data[--h->n];\n  if (!h->n)\n    return true;\n  size_t i = 0;\n  while (i * 2 + 1 < h->n) {\n    size_t child = i * 2 + 1;\n    if (child + 1 < h->n && h->data[child + 1] < h->data[child])\n      ++child;\n    if (h->data[child] >= x)\n      break;\n    h->data[i] = h->data[child];\n    i = child;\n  }\n  h->data[i] = x;\n  return true;\n}\n\nint main(void) {\n  Heap h = {0};\n  if (!heap_push(&h, 7) || !heap_push(&h, 2) || !heap_push(&h, 5))\n    return 1;\n  int x;\n  while (heap_pop(&h, &x))\n    printf(\"%d%s\", x, h.n ? \" \" : \"\");\n  puts(\"\");\n  return 0;\n}\n",
        "expected": "2 5 7",
        "walkthrough": "Insert 7 to obtain [7]. Insert 2 and move 7 down to obtain [2, 7]. Insert 5 to obtain [2, 7, 5]. Pop returns 2, saves the last key 5, and places 5 above 7. Repeated removal prints 2, 5, 7.",
        "pitfall": "Binary-searching a heap array assumes an ordering it does not provide.",
        "question": "In a min-heap, which element is guaranteed to be minimal?",
        "choices": [
          "The root",
          "Every leftmost array prefix"
        ],
        "answer": 0,
        "why": "Only the ancestor-to-descendant ordering invariant is required.",
        "tryit": "Change heap_push(&h, 5) to heap_push(&h, 2). Predict and run the complete removal order.",
        "input": "",
        "runtime": "browser",
        "prediction": "What sequence will two equal minimum keys produce?",
        "extension": "Test full and empty operations using the returned Boolean. After each successful operation check every child against its parent. Drain the heap and compare with a separately sorted copy of the original values.",
        "sourceTrace": {
          "title": "Follow the min-heap array",
          "scope": "The model follows the original operations, including temporary gaps while a saved key is held separately.",
          "stateLabels": [
            "Live array",
            "Count",
            "Returned keys"
          ],
          "steps": [
            {
              "line": 41,
              "what": "Begin empty.",
              "why": "There are no live keys.",
              "values": [
                "",
                "0",
                ""
              ],
              "output": ""
            },
            {
              "line": 16,
              "what": "Insert 7 into index 0.",
              "why": "It is the root.",
              "values": [
                "7",
                "1",
                ""
              ],
              "output": ""
            },
            {
              "line": 13,
              "what": "Move 7 down for the incoming key 2.",
              "why": "The saved key 2 is separate until the gap is filled.",
              "values": [
                "7, 7 (temporary gap at 0)",
                "2",
                ""
              ],
              "output": ""
            },
            {
              "line": 16,
              "what": "Fill the root gap with 2.",
              "why": "The parent is no larger than its child.",
              "values": [
                "2, 7",
                "2",
                ""
              ],
              "output": ""
            },
            {
              "line": 16,
              "what": "Insert 5 into index 2.",
              "why": "It is already at least the root key.",
              "values": [
                "2, 7, 5",
                "3",
                ""
              ],
              "output": ""
            },
            {
              "line": 23,
              "what": "Remove minimum 2 and save the last key 5.",
              "why": "The logical length decreases.",
              "values": [
                "2, 7 (temporary gap at 0)",
                "2",
                "2"
              ],
              "output": ""
            },
            {
              "line": 36,
              "what": "Place 5 in the root gap.",
              "why": "Child 7 is no smaller than 5.",
              "values": [
                "5, 7",
                "2",
                "2"
              ],
              "output": ""
            },
            {
              "line": 46,
              "what": "Print the returned minimum.",
              "why": "The pop has completed and the remaining heap is valid.",
              "values": [
                "5, 7",
                "2",
                "2"
              ],
              "output": "2"
            },
            {
              "line": 47,
              "what": "Finish the removal sequence.",
              "why": "The remaining pops return 5 and 7.",
              "values": [
                "",
                "0",
                "2, 5, 7"
              ],
              "output": "2 5 7"
            }
          ]
        }
      },
      "6": {
        "intro": "A priority queue selects the next pending task using a stated ordering. Here smaller numeric priority comes first; equal priorities use admission order.",
        "explanation": "Each Task stores priority, identity and an admission sequence. submit assigns the next sequence only when capacity and sequence bounds allow admission. earlier compares priority first, then the unique increasing sequence. The min-heap uses that comparison for both insertion and removal. A rejected submission leaves the pending set and sequence counter unchanged. This fixture models selection order among pending tasks; actual execution, interruption, concurrency and fairness need additional policies.",
        "code": "#include <stdbool.h>\n#include <stdint.h>\n#include <stdio.h>\n\ntypedef struct { int priority, id; size_t sequence; } Task;\ntypedef struct { Task data[16]; size_t n, next_sequence; } Scheduler;\n\nbool earlier(Task a, Task b) {\n  if (a.priority != b.priority) return a.priority < b.priority;\n  return a.sequence < b.sequence;\n}\n\nbool submit(Scheduler *h, int priority, int id) {\n  if (h->n == 16 || h->next_sequence == SIZE_MAX) return false;\n  Task value = {priority, id, h->next_sequence++};\n  size_t i = h->n++;\n  while (i && earlier(value, h->data[(i - 1) / 2])) {\n    h->data[i] = h->data[(i - 1) / 2];\n    i = (i - 1) / 2;\n  }\n  h->data[i] = value;\n  return true;\n}\n\nbool take(Scheduler *h, Task *out) {\n  if (!h->n) return false;\n  *out = h->data[0];\n  Task value = h->data[--h->n];\n  if (!h->n) return true;\n  size_t i = 0;\n  while (i * 2 + 1 < h->n) {\n    size_t child = i * 2 + 1;\n    if (child + 1 < h->n && earlier(h->data[child + 1], h->data[child])) ++child;\n    if (!earlier(h->data[child], value)) break;\n    h->data[i] = h->data[child];\n    i = child;\n  }\n  h->data[i] = value;\n  return true;\n}\n\nint main(void) {\n  Scheduler h = {0};\n  if (!submit(&h, 2, 101) || !submit(&h, 1, 102) || !submit(&h, 1, 103)) return 1;\n  Task task;\n  while (take(&h, &task))\n    printf(\"priority=%d sequence=%zu id=%d\\n\", task.priority, task.sequence, task.id);\n  return 0;\n}\n",
        "expected": "priority=1 sequence=1 id=102\npriority=1 sequence=2 id=103\npriority=2 sequence=0 id=101",
        "walkthrough": "Task 101 receives priority 2 and sequence 0. Tasks 102 and 103 receive priority 1 and sequences 1 and 2. The heap selects 102 then 103, then 101. The equal-priority tasks retain admission order.",
        "pitfall": "A strict priority policy may delay low-priority work indefinitely if higher-priority work keeps arriving. The heap alone specifies no fairness guarantee.",
        "question": "Does a heap alone guarantee scheduler fairness?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "It implements the ordering rule, which may permit starvation.",
        "tryit": "Add if (!submit(&h, 1, 104)) return 1; before the take loop. Predict and run the resulting priority, sequence and identity rows.",
        "input": "",
        "runtime": "browser",
        "prediction": "Where will a fourth priority-1 task be selected?",
        "extension": "Test admission when full and when next_sequence reaches SIZE_MAX, and verify rejection preserves the next sequence and pending tasks. Check an empty take leaves an initialized Task output unchanged.",
        "exampleTable": {
          "caption": "Original tasks and their selection order",
          "headings": [
            "Task ID",
            "Priority",
            "Admission sequence",
            "Selection position"
          ],
          "rows": [
            [
              "101",
              "2",
              "0",
              "3"
            ],
            [
              "102",
              "1",
              "1",
              "1"
            ],
            [
              "103",
              "1",
              "2",
              "2"
            ]
          ]
        }
      }
    },
    "practice": "task-choice",
    "practiceIntro": "First try the independent graded transfer task on unfamiliar data, then keep extending your original workshop. Output checks and your explicit practice mark remain separate.",
    "practicePlan": {
      "goal": "Verify AVL invariants and priority selection with a stable tie-break.",
      "tasks": [
        "In the rotations and balanced-tree lesson, test all four insertion directions. Add a recursive checker that independently computes child heights, checks each key against ancestor bounds, verifies cached height and balance, and counts each reachable node. Repeat after each insertion.",
        "Use this supplied scheduler editor for admission and selection. Admit a fourth equal-priority task, then compare the complete identity sequence. Fill the capacity and check rejected admission leaves n and next_sequence unchanged.",
        "Check sequence saturation and empty take without overflowing a counter or reading an uninitialized output. Compare popped tasks with an independent ordered sequence, including multiple equal priorities."
      ],
      "checks": [
        "Every inserted distinct AVL node is reachable, strictly ordered and balanced, and its cached height equals the computed height. Equal rejected keys leave the original tree unchanged.",
        "Priority selection is ascending numeric priority, then ascending admission sequence. A full or saturated scheduler preserves pending tasks and the next sequence."
      ],
      "example": "trees-heaps-6"
    }
  },
  "graphs": {
    "intro": "Represent objects as vertices and relationships as edges. Choose a representation, explore reachable vertices, find components and ordering constraints, then compute shortest paths under an explicit weight contract.",
    "outcomes": [
      "Traverse without enqueuing the same vertex repeatedly.",
      "Find undirected components and cycles, then produce or reject a topological ordering of a directed graph.",
      "Apply Dijkstra to bounded nonnegative edge weights, distinguishing absent edges and unreachable vertices."
    ],
    "topics": {
      "1": {
        "intro": "A graph has vertices and edges connecting them. The storage representation determines how connections are found.",
        "explanation": "For V vertices and E edges, a matrix has V rows and V columns. edges[u][v] selects the cell from u to v. This simple undirected graph has symmetric 0/1 entries and no self-loops. Matrix storage is Θ(V²) cells and one pair is tested with a constant number of accesses. The compact adjacency list stores one actual neighbor for each directed entry, plus V+1 offsets; neighbors of u occupy offset[u] through offset[u+1] exclusive. For an undirected edge there are two list entries. This representation uses Θ(V+E) logical storage. Its allocation holds exactly the six entries for the starter. A weighted graph later uses a separate presence field so an edge with cost zero can still exist.",
        "code": "#include <stdio.h>\n#include <stdlib.h>\n\nenum { V = 4 };\n\nint main(void) {\n  const int edges[V][V] = {{0,1,1,0},{1,0,0,0},{1,0,0,1},{0,0,1,0}};\n  size_t offset[V + 1] = {0};\n  for (int u = 0; u < V; ++u) {\n    for (int v = 0; v < V; ++v) {\n      if (edges[u][v] != edges[v][u] || (u == v && edges[u][v]) ||\n          (edges[u][v] != 0 && edges[u][v] != 1)) return 1;\n      offset[u + 1] += edges[u][v] != 0;\n    }\n    offset[u + 1] += offset[u];\n  }\n  size_t entries = offset[V];\n  int *neighbors = entries ? malloc(entries * sizeof *neighbors) : NULL;\n  if (entries && !neighbors) return 1;\n  for (int u = 0; u < V; ++u) {\n    size_t at = offset[u];\n    for (int v = 0; v < V; ++v)\n      if (edges[u][v]) neighbors[at++] = v;\n  }\n  printf(\"vertices=%d undirected_edges=%zu matrix_cells=%d list_entries=%zu\\n\",\n         V, entries / 2, V * V, entries);\n  for (int u = 0; u < V; ++u) {\n    printf(\"%d:\", u);\n    for (size_t i = offset[u]; i < offset[u + 1]; ++i) printf(\" %d\", neighbors[i]);\n    puts(\"\");\n  }\n  free(neighbors);\n  return 0;\n}\n",
        "expected": "vertices=4 undirected_edges=3 matrix_cells=16 list_entries=6\n0: 1 2\n1: 0\n2: 0 3\n3: 2",
        "walkthrough": "Vertices are 0, 1, 2 and 3. Edges 0–1, 0–2 and 2–3 produce six directed matrix entries and six list entries. The matrix has sixteen cells including zeroes. The printed rows show each actual neighbor list, including isolated vertices as empty rows.",
        "pitfall": "Dividing by two assumes symmetry and no special self-loop counting; it is not a generic directed-edge count.",
        "question": "Which representation is usually smaller for a sparse graph?",
        "choices": [
          "An adjacency list",
          "A full adjacency matrix"
        ],
        "answer": 0,
        "why": "It stores actual edges rather than every possible pair.",
        "tryit": "Set edges[0][3] and edges[3][0] to 1. Predict and run the counts and all neighbor lists. The matrix still has sixteen cells.",
        "input": "",
        "runtime": "browser",
        "prediction": "Why does one added undirected edge add two neighbor entries?",
        "extension": "Restore the original matrix before this experiment. Remove edge 2–3 by changing edges[2][3] and edges[3][2] to zero. Predict vertex 3’s empty neighbor row and run.",
        "exampleTable": {
          "caption": "One undirected edge corresponds to two entries",
          "headings": [
            "Edge",
            "Matrix cells",
            "List entries"
          ],
          "rows": [
            [
              "0–1",
              "[0][1], [1][0]",
              "0 lists 1; 1 lists 0"
            ],
            [
              "0–2",
              "[0][2], [2][0]",
              "0 lists 2; 2 lists 0"
            ],
            [
              "2–3",
              "[2][3], [3][2]",
              "2 lists 3; 3 lists 2"
            ]
          ]
        }
      },
      "2": {
        "intro": "Breadth-first search explores reachable vertices by increasing edge-count distance using a FIFO queue. Depth-first search follows a branch before backtracking.",
        "explanation": "The unweighted matrix uses 0/1 presence. distance starts at −1 for every unseen vertex. On enqueue, assign the vertex its distance before appending it. head is the next vertex to process; count counts all enqueued vertices, including processed ones. Each vertex enters once, so the append-only V-slot queue suffices. Neighbors are considered in increasing index order. A discovered vertex can still be pending. BFS computes minimum numbers of edges, and −1 denotes unreachable. DFS marks a vertex before recursively following unseen neighbors. This matrix scans V potential neighbors per visited vertex, costing O(V²) worst-case work. A list traversal uses O(V+E) logical work.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { V = 4 };\n\nbool bfs(const int edges[V][V], int start, int *distance) {\n  if (start < 0 || start >= V) return false;\n  int queue[V];\n  size_t head = 0, count = 0;\n  for (int i = 0; i < V; ++i) distance[i] = -1;\n  distance[start] = 0;\n  queue[count++] = start;\n  printf(\"bfs:\");\n  while (head < count) {\n    int u = queue[head++];\n    printf(\" %d\", u);\n    for (int v = 0; v < V; ++v)\n      if (edges[u][v] && distance[v] < 0) {\n        distance[v] = distance[u] + 1;\n        queue[count++] = v;\n      }\n  }\n  puts(\"\");\n  return true;\n}\n\nvoid dfs(const int edges[V][V], int u, bool *seen) {\n  seen[u] = true;\n  printf(\" %d\", u);\n  for (int v = 0; v < V; ++v)\n    if (edges[u][v] && !seen[v]) dfs(edges, v, seen);\n}\n\nint main(void) {\n  const int edges[V][V] = {{0,1,1,0},{1,0,0,1},{1,0,0,0},{0,1,0,0}};\n  int start = 0, distance[V];\n  bool seen[V] = {0};\n  if (!bfs(edges, start, distance)) { puts(\"invalid start\"); return 0; }\n  printf(\"dfs:\"); dfs(edges, start, seen); puts(\"\");\n  printf(\"distance:\");\n  for (int i = 0; i < V; ++i) printf(\" %d\", distance[i]);\n  puts(\"\");\n  return 0;\n}\n",
        "expected": "bfs: 0 1 2 3\ndfs: 0 1 3 2\ndistance: 0 1 1 2",
        "walkthrough": "This graph connects 0 to 1 and 2, and 1 to 3. BFS starting at 0 discovers 1 and 2, then 3 from 1, producing 0,1,2,3. DFS follows 0,1,3 before returning to visit 2. The distance vector reports 0,1,1,2 in vertex-index order.",
        "pitfall": "BFS minimizes edge count on unweighted graphs, not total cost on arbitrary weighted graphs.",
        "question": "In the BFS queue algorithm, when should a vertex be marked seen?",
        "choices": [
          "Only after all its neighbors are processed",
          "When it is enqueued"
        ],
        "answer": 1,
        "why": "Early marking prevents duplicate pending copies.",
        "tryit": "Change start to 3. Predict both orders and all distances, then run. Next disconnect vertex 2 by removing both directions of edge 0–2. The unreachable distance is −1.",
        "input": "",
        "runtime": "browser",
        "prediction": "Why can DFS visit 3 before the vertex 2 at distance one?",
        "extension": "Add both directions of edge 2–3 to the original graph. Predict when the shared neighbor is first discovered and why no vertex appears twice in either traversal.",
        "sourceTrace": {
          "title": "Watch the breadth-first queue",
          "scope": "This models the original BFS. Pending vertices are the unprocessed portion of the append-only array.",
          "stateLabels": [
            "Pending FIFO",
            "Head / total",
            "Distances by vertex",
            "Printed order"
          ],
          "steps": [
            {
              "line": 12,
              "what": "Enqueue start vertex 0.",
              "why": "Assign its distance before enqueuing.",
              "values": [
                "0",
                "0 / 1",
                "0, −1, −1, −1",
                ""
              ],
              "output": ""
            },
            {
              "line": 16,
              "what": "Process vertex 0.",
              "why": "Advance head before inspecting neighbors.",
              "values": [
                "",
                "1 / 1",
                "0, −1, −1, −1",
                "0"
              ],
              "output": "bfs: 0"
            },
            {
              "line": 20,
              "what": "Discover and enqueue vertex 1.",
              "why": "Its distance is 1.",
              "values": [
                "1",
                "1 / 2",
                "0, 1, −1, −1",
                "0"
              ],
              "output": "bfs: 0"
            },
            {
              "line": 20,
              "what": "Discover and enqueue vertex 2.",
              "why": "Both children are one edge away.",
              "values": [
                "1, 2",
                "1 / 3",
                "0, 1, 1, −1",
                "0"
              ],
              "output": "bfs: 0"
            },
            {
              "line": 16,
              "what": "Process vertex 1.",
              "why": "Vertex 2 remains pending.",
              "values": [
                "2",
                "2 / 3",
                "0, 1, 1, −1",
                "0, 1"
              ],
              "output": "bfs: 0 1"
            },
            {
              "line": 20,
              "what": "Discover vertex 3 through vertex 1.",
              "why": "Its distance is 2.",
              "values": [
                "2, 3",
                "2 / 4",
                "0, 1, 1, 2",
                "0, 1"
              ],
              "output": "bfs: 0 1"
            },
            {
              "line": 16,
              "what": "Process vertex 2.",
              "why": "No new neighbor remains.",
              "values": [
                "3",
                "3 / 4",
                "0, 1, 1, 2",
                "0, 1, 2"
              ],
              "output": "bfs: 0 1 2"
            },
            {
              "line": 16,
              "what": "Process vertex 3.",
              "why": "The queue is exhausted after all four vertices.",
              "values": [
                "",
                "4 / 4",
                "0, 1, 1, 2",
                "0, 1, 2, 3"
              ],
              "output": "bfs: 0 1 2 3"
            }
          ]
        }
      },
      "3": {
        "intro": "An undirected connected component groups vertices that can reach each other. A cycle returns to its starting vertex without repeating the other vertices.",
        "explanation": "Keep seen across traversals. The outer loop launches a traversal from each unseen vertex, counting one component. The DFS carries its parent vertex. In this simple symmetric graph with no self-loops or parallel edges, encountering a previously discovered neighbor other than the parent identifies a cycle. Continue visiting even after finding a cycle so all components are counted. An isolated vertex is one component. Visiting each vertex and scanning its complete matrix row needs O(V²) worst-case work. Directed graphs need a different cycle policy, such as topological sorting or tracking active and finished DFS states.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { V = 4 };\n\nbool visit(const int edges[V][V], int u, int parent, bool *seen) {\n  seen[u] = true;\n  bool cycle = false;\n  for (int v = 0; v < V; ++v) {\n    if (!edges[u][v]) continue;\n    if (!seen[v]) {\n      if (visit(edges, v, u, seen)) cycle = true;\n    } else if (v != parent) cycle = true;\n  }\n  return cycle;\n}\n\nint main(void) {\n  const int edges[V][V] = {{0,1,0,0},{1,0,0,0},{0,0,0,1},{0,0,1,0}};\n  bool seen[V] = {0}, cycle = false;\n  unsigned components = 0;\n  for (int u = 0; u < V; ++u)\n    if (!seen[u]) {\n      ++components;\n      if (visit(edges, u, -1, seen)) cycle = true;\n    }\n  printf(\"components=%u cycle=%d\\n\", components, cycle);\n  return 0;\n}\n",
        "expected": "components=2 cycle=0",
        "walkthrough": "The starter has separate edges 0–1 and 2–3. The first traversal marks vertices 0 and 1. The second marks 2 and 3. Each return follows the expected parent edge; there is no cycle.",
        "pitfall": "The edge back to a DFS node’s parent is expected in an undirected graph and is not by itself a cycle.",
        "question": "What starts a new component?",
        "choices": [
          "An unseen vertex after earlier traversals finish",
          "Every edge between two seen vertices"
        ],
        "answer": 0,
        "why": "A completed traversal already reached every vertex in its component.",
        "tryit": "Set edges[1][2] and edges[2][1] to 1. Predict the component and cycle flags, then run. Also set edges[3][0] and edges[0][3] to 1; predict which field changes.",
        "input": "",
        "runtime": "browser",
        "prediction": "Can an added edge create a cycle without changing the component count?",
        "extension": "Restore the original and remove both directions of edge 2–3. Predict the two isolated components in addition to the connected pair."
      },
      "4": {
        "intro": "A topological order places u before v for every directed edge u→v. A finite directed graph has such an order exactly when it has no directed cycle.",
        "explanation": "Kahn’s algorithm counts incoming edges, called indegrees. Enqueue each vertex with indegree zero. When processing a vertex, subtract one from the remaining indegree of each outgoing neighbor; enqueue a neighbor when its count reaches zero. The matrix uses presence entries and degree counts nonzero cells. Each vertex enters the queue at most once. If head reaches V after draining, the queue array is a complete valid order. Otherwise the remaining graph contains a directed cycle and no complete order is reported. Different zero-indegree choices can produce different valid orders. The matrix implementation scans O(V²) cells.",
        "code": "#include <stdio.h>\n\nenum { V = 4 };\n\nint main(void) {\n  int edges[V][V] = {{0,1,1,0},{0,0,0,1},{0,0,0,1},{0,0,0,0}};\n  int degree[V] = {0}, queue[V];\n  size_t head = 0, count = 0;\n  for (int u = 0; u < V; ++u)\n    for (int v = 0; v < V; ++v)\n      degree[v] += edges[u][v] != 0;\n  for (int u = 0; u < V; ++u)\n    if (degree[u] == 0) queue[count++] = u;\n  while (head < count) {\n    int u = queue[head++];\n    for (int v = 0; v < V; ++v)\n      if (edges[u][v] && --degree[v] == 0) queue[count++] = v;\n  }\n  if (head == V) {\n    printf(\"order:\");\n    for (size_t i = 0; i < head; ++i) printf(\" %d\", queue[i]);\n    puts(\"\");\n  } else puts(\"no complete order\");\n  printf(\"acyclic=%d emitted=%zu\\n\", head == V, head);\n  return 0;\n}\n",
        "expected": "order: 0 1 2 3\nacyclic=1 emitted=4",
        "walkthrough": "Initial indegrees for 0→1, 0→2, 1→3 and 2→3 are 0,1,1,2. Queue 0, then processing 0 unlocks 1 and 2. Processing 1 leaves degree 3 equal to one; processing 2 reduces it to zero. Queue and process 3. All four vertices were emitted.",
        "pitfall": "Returning a partial ordering as a full solution hides cycles.",
        "question": "What indicates a cycle in the indegree-based topological-sort algorithm?",
        "choices": [
          "Two vertices are initially available",
          "Fewer than V emitted vertices"
        ],
        "answer": 1,
        "why": "A cycle retains positive indegrees after removable vertices are exhausted.",
        "tryit": "Change edges[3][0] from 0 to 1. Predict the initial indegrees and whether the queue can start. Run and inspect the explicit rejection.",
        "input": "",
        "runtime": "browser",
        "prediction": "What initial indegree changes if edge 3→0 is added?",
        "extension": "Use a directed cycle between vertices 0 and 1, and an edge 2→3. Predict emitted=2 despite rejection of a complete order. For any successful result, check the positions of both ends of every edge.",
        "sourceTrace": {
          "title": "Follow remaining indegrees",
          "scope": "The model follows the original directed acyclic graph. Processing removes outgoing edge contributions from the counts.",
          "stateLabels": [
            "Pending queue",
            "Indegrees",
            "Emitted vertices"
          ],
          "steps": [
            {
              "line": 13,
              "what": "Enqueue vertex 0.",
              "why": "Only 0 has no incoming edge.",
              "values": [
                "0",
                "0,1,1,2",
                ""
              ],
              "output": ""
            },
            {
              "line": 15,
              "what": "Process 0.",
              "why": "Its outgoing edges allow two vertices to become ready.",
              "values": [
                "",
                "0,1,1,2",
                "0"
              ],
              "output": ""
            },
            {
              "line": 17,
              "what": "Finish its outgoing updates.",
              "why": "Both 1 and 2 are now ready.",
              "values": [
                "1,2",
                "0,0,0,2",
                "0"
              ],
              "output": ""
            },
            {
              "line": 15,
              "what": "Process 1 and reduce degree 3.",
              "why": "Vertex 3 still has one unprocessed prerequisite.",
              "values": [
                "2",
                "0,0,0,1",
                "0,1"
              ],
              "output": ""
            },
            {
              "line": 17,
              "what": "Process 2 and unlock vertex 3.",
              "why": "Its remaining indegree is now zero.",
              "values": [
                "3",
                "0,0,0,0",
                "0,1,2"
              ],
              "output": ""
            },
            {
              "line": 15,
              "what": "Process vertex 3.",
              "why": "All vertices are emitted.",
              "values": [
                "",
                "0,0,0,0",
                "0,1,2,3"
              ],
              "output": ""
            },
            {
              "line": 24,
              "what": "Report success after printing the order.",
              "why": "The complete order meets every directed edge constraint.",
              "values": [
                "",
                "0,0,0,0",
                "0,1,2,3"
              ],
              "output": "order: 0 1 2 3\nacyclic=1 emitted=4"
            }
          ]
        }
      },
      "5": {
        "intro": "Dijkstra finds shortest weighted paths when edges have nonnegative costs. It repeatedly settles the reachable vertex with the smallest tentative distance.",
        "explanation": "An Edge has separate presence and weight fields, so a present zero-cost edge is valid. This bounded four-vertex graph accepts weights 0 through 1000 and validates all represented edges and the start before using them. INF is an internal marker for an unknown distance, larger than the possible finite shortest-path costs here. Initialize the start to zero, then choose the unsettled vertex with the smallest known cost. If none remains, every reachable vertex is settled. Check candidate arithmetic and relax a represented edge by replacing a larger tentative cost. Nonnegative weights ensure a settled minimum cannot later improve. Scanning vertices and complete rows costs O(V²) logical operations.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { V = 4, INF = 10000, MAX_WEIGHT = 1000 };\ntypedef struct { bool present; int weight; } Edge;\n\nbool valid(const Edge edges[V][V], int start) {\n  if (start < 0 || start >= V) return false;\n  for (int u = 0; u < V; ++u)\n    for (int v = 0; v < V; ++v)\n      if (edges[u][v].present &&\n          (edges[u][v].weight < 0 || edges[u][v].weight > MAX_WEIGHT)) return false;\n  return true;\n}\n\nvoid print_distances(const int *dist) {\n  printf(\"distances=\");\n  for (int i = 0; i < V; ++i) {\n    if (i) printf(\",\");\n    if (dist[i] == INF) printf(\"unreachable\");\n    else printf(\"%d\", dist[i]);\n  }\n  puts(\"\");\n}\n\nbool distances(const Edge edges[V][V], int start, int *dist) {\n  if (!valid(edges, start)) return false;\n  bool done[V] = {0};\n  for (int i = 0; i < V; ++i) dist[i] = INF;\n  dist[start] = 0;\n  for (int step = 0; step < V; ++step) {\n    int u = -1;\n    for (int i = 0; i < V; ++i)\n      if (!done[i] && dist[i] != INF && (u < 0 || dist[i] < dist[u])) u = i;\n    if (u < 0) break;\n    done[u] = true;\n    for (int v = 0; v < V; ++v) {\n      if (!edges[u][v].present) continue;\n      int weight = edges[u][v].weight;\n      if (dist[u] > INF - 1 - weight) return false;\n      int candidate = dist[u] + weight;\n      if (candidate < dist[v]) dist[v] = candidate;\n    }\n  }\n  return true;\n}\n\nint main(void) {\n  const Edge edges[V][V] = {\n    {{0},{true,1},{true,5},{0}},\n    {{0},{0},{true,2},{true,7}},\n    {{0},{0},{0},{true,1}},\n    {{0},{0},{0},{0}}\n  };\n\n  int dist[V];\n  if (!distances(edges, 0, dist)) { puts(\"rejected\"); return 0; }\n  print_distances(dist);\n  return 0;\n}\n",
        "expected": "distances=0,1,3,4",
        "walkthrough": "Settle 0, giving tentative costs 1 to vertex 1 and 5 to vertex 2. Settle 1, improving 2 to cost 3 and discovering 3 at cost 8. Settle 2, improving 3 to cost 4. Settle 3. The resulting distances by vertex are 0,1,3,4.",
        "pitfall": "Negative represented edges violate Dijkstra’s assumptions and this implementation explicitly rejects them. Absent edges have present=false. Unreachable distances are displayed as unreachable.",
        "question": "Can Dijkstra’s algorithm safely accept arbitrary negative edge weights?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "A settled distance may later decrease through a negative edge, breaking the proof.",
        "tryit": "Change {true,1} in row 0 to {true,6}. Predict all four distances and run. Then restore it and replace the two present edges into vertex 3 with {0}. Predict the unreachable field.",
        "input": "",
        "runtime": "browser",
        "prediction": "What will the distance to vertex 2 be if the weight from 0 to 1 becomes six?",
        "extension": "Restore the original and change the edge 0→1 to {true,0}; a zero-weight edge remains present. Then try {true,-1} and confirm that validation rejects it instead of silently skipping it.",
        "sourceTrace": {
          "title": "Settle and relax",
          "scope": "The model uses the original graph. Tentative distances show unknown vertices as ∞. Current vertex identifies the vertex being settled or whose outgoing edges are being relaxed; it is empty before selection and after completion.",
          "stateLabels": [
            "Settled vertices",
            "Distances 0–3",
            "Current vertex"
          ],
          "steps": [
            {
              "line": 30,
              "what": "Initialize the start cost.",
              "why": "Other vertices are unknown.",
              "values": [
                "",
                "0,∞,∞,∞",
                ""
              ],
              "output": ""
            },
            {
              "line": 36,
              "what": "Settle vertex 0.",
              "why": "It is the reachable minimum.",
              "values": [
                "0",
                "0,∞,∞,∞",
                "0"
              ],
              "output": ""
            },
            {
              "line": 42,
              "what": "Relax outgoing edges from 0.",
              "why": "Costs to 1 and 2 become 1 and 5.",
              "values": [
                "0",
                "0,1,5,∞",
                "0"
              ],
              "output": ""
            },
            {
              "line": 42,
              "what": "Settle 1 and relax its outgoing edges.",
              "why": "Cost 3 improves vertex 2 and cost 8 reaches vertex 3.",
              "values": [
                "0,1",
                "0,1,3,8",
                "1"
              ],
              "output": ""
            },
            {
              "line": 42,
              "what": "Settle 2 and improve vertex 3.",
              "why": "The new candidate 3 + 1 is 4.",
              "values": [
                "0,1,2",
                "0,1,3,4",
                "2"
              ],
              "output": ""
            },
            {
              "line": 36,
              "what": "Settle vertex 3.",
              "why": "Every vertex is now finalized.",
              "values": [
                "0,1,2,3",
                "0,1,3,4",
                "3"
              ],
              "output": ""
            },
            {
              "line": 58,
              "what": "Print all final costs.",
              "why": "No vertex is unreachable in this fixture.",
              "values": [
                "0,1,2,3",
                "0,1,3,4",
                ""
              ],
              "output": "distances=0,1,3,4"
            }
          ]
        }
      },
      "6": {
        "intro": "A min-heap can choose the next candidate by tentative cost. Store new candidates when a shorter route is discovered; older candidates can remain pending until removed.",
        "explanation": "A Pending contains a vertex and the distance at admission. The heap orders candidates by distance; take is called only when nonempty. The input matrix validates presence/weight and is converted into a compact neighbor list with offsets. This small fixture reserves V² arc slots but only scans stored neighbors. If an extracted distance differs from the current distance, skip that stale candidate. Otherwise relax actual outgoing arcs, record parent on every strict improvement and admit the new candidate. Failure to admit or represent a cost rejects the run. For an already supplied adjacency list, lazy-duplicate heap processing uses O((V+E) log(V+E)) work under the bounded-weight assumptions, plus matrix construction’s O(V²) scan here. The work fields count processed candidates, stale candidates and inspected actual arcs.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\nenum { V = 4, INF = 10000, MAX_WEIGHT = 1000 };\ntypedef struct { bool present; int weight; } Edge;\n\nbool valid(const Edge edges[V][V], int start) {\n  if (start < 0 || start >= V) return false;\n  for (int u = 0; u < V; ++u)\n    for (int v = 0; v < V; ++v)\n      if (edges[u][v].present &&\n          (edges[u][v].weight < 0 || edges[u][v].weight > MAX_WEIGHT)) return false;\n  return true;\n}\n\nvoid print_distances(const int *dist) {\n  printf(\"distances=\");\n  for (int i = 0; i < V; ++i) {\n    if (i) printf(\",\");\n    if (dist[i] == INF) printf(\"unreachable\");\n    else printf(\"%d\", dist[i]);\n  }\n  puts(\"\");\n}\n\ntypedef struct { int to, weight; } Arc;\ntypedef struct { size_t offset[V + 1]; Arc arcs[V * V]; } Graph;\n\nvoid build_graph(const Edge edges[V][V], Graph *g) {\n  size_t n = 0;\n  for (int u = 0; u < V; ++u) {\n    g->offset[u] = n;\n    for (int v = 0; v < V; ++v)\n      if (edges[u][v].present) g->arcs[n++] = (Arc){v, edges[u][v].weight};\n  }\n  g->offset[V] = n;\n}\n\ntypedef struct {\n  int vertex, distance;\n} Pending;\ntypedef struct {\n  Pending a[32];\n  size_t n;\n} MinQueue;\nbool offer(MinQueue *q, Pending x) {\n  if (q->n == 32)\n    return false;\n  size_t i = q->n++;\n  while (i && q->a[(i - 1) / 2].distance > x.distance) {\n    q->a[i] = q->a[(i - 1) / 2];\n    i = (i - 1) / 2;\n  }\n  q->a[i] = x;\n  return true;\n}\nPending take(MinQueue *q) {\n  Pending result = q->a[0], x = q->a[--q->n];\n  if (!q->n)\n    return result;\n  size_t i = 0;\n  while (i * 2 + 1 < q->n) {\n    size_t child = i * 2 + 1;\n    if (child + 1 < q->n && q->a[child + 1].distance < q->a[child].distance)\n      ++child;\n    if (q->a[child].distance >= x.distance)\n      break;\n    q->a[i] = q->a[child];\n    i = child;\n  }\n  q->a[i] = x;\n  return result;\n}\n\ntypedef struct { size_t processed, stale, inspections; } Work;\n\nbool routes(const Edge edges[V][V], int start, int *dist,\n            int *parent, Work *work) {\n  if (!valid(edges, start)) return false;\n  Graph g;\n  build_graph(edges, &g);\n  *work = (Work){0};\n  for (int i = 0; i < V; ++i) { dist[i] = INF; parent[i] = -1; }\n  dist[start] = 0;\n  MinQueue q = {0};\n  if (!offer(&q, (Pending){start, 0})) return false;\n  while (q.n) {\n    Pending x = take(&q);\n    if (x.distance != dist[x.vertex]) { ++work->stale; continue; }\n    ++work->processed;\n    for (size_t i = g.offset[x.vertex]; i < g.offset[x.vertex + 1]; ++i) {\n      ++work->inspections;\n      Arc edge = g.arcs[i];\n      int v = edge.to;\n      if (x.distance > INF - 1 - edge.weight) return false;\n      int candidate = x.distance + edge.weight;\n      if (candidate < dist[v]) {\n        dist[v] = candidate;\n        parent[v] = x.vertex;\n        if (!offer(&q, (Pending){v, candidate})) return false;\n      }\n    }\n  }\n  return true;\n}\n\nbool print_route(const int *dist, const int *parent, int start, int target) {\n  if (start < 0 || start >= V || target < 0 || target >= V) return false;\n  if (dist[target] == INF) { puts(\"unreachable\"); return true; }\n  int path[V], v = target;\n  size_t n = 0;\n  while (n < V && v >= 0 && v < V) {\n    path[n++] = v;\n    if (v == start) break;\n    v = parent[v];\n  }\n  if (!n || path[n - 1] != start) return false;\n  printf(\"cost=%d reverse_path=\", dist[target]);\n  for (size_t i = 0; i < n; ++i) printf(\"%s%d\", i ? \",\" : \"\", path[i]);\n  puts(\"\");\n  return true;\n}\n\nint main(void) {\n  const Edge edges[V][V] = {\n    {{0},{true,1},{true,5},{0}},\n    {{0},{0},{true,2},{true,7}},\n    {{0},{0},{0},{true,1}},\n    {{0},{0},{0},{0}}\n  };\n\n  int start = 0, target = 3, dist[V], parent[V];\n  Work work;\n  if (target < 0 || target >= V || !routes(edges, start, dist, parent, &work)) { puts(\"rejected\"); return 0; }\n  print_distances(dist);\n  if (!print_route(dist, parent, start, target)) { puts(\"invalid path\"); return 0; }\n  printf(\"processed=%zu stale=%zu inspections=%zu\\n\",\n         work.processed, work.stale, work.inspections);\n  return 0;\n}\n",
        "expected": "distances=0,1,3,4\ncost=4 reverse_path=3,2,1,0\nprocessed=4 stale=2 inspections=5",
        "walkthrough": "Admit (0,0). Processing it offers (1,1) and (2,5). Processing (1,1) improves 2 to 3 and discovers 3 at 8. Processing (2,3) improves 3 to 4. Process (3,4); older (2,5) and (3,8) are stale and skipped. The final route follows parents 3,2,1,0 back to the start, with cost 4. An unreachable destination produces no path.",
        "pitfall": "An older candidate is stale if its recorded cost differs from the current distance. Validate weights and endpoints, and bound predecessor traversal so an unreachable or broken chain cannot be presented as a valid route.",
        "question": "What makes an older pending entry stale?",
        "choices": [
          "Its vertex number is larger than the start",
          "Its distance differs from the current best distance"
        ],
        "answer": 1,
        "why": "A newer relaxation established a better candidate for that vertex.",
        "tryit": "In row 0, change the present edge to vertex 1 from {true,1} to {true,6}. Predict the cost and reverse route to target 3, then run. Make the identical weight edit in the matrix-scan lesson and compare all four distances. Restore both original examples before the extension.",
        "input": "",
        "runtime": "browser",
        "extension": "Start each experiment from the original matrix (including {true,1} in row 0, column 1), start=0 and target=3, restoring these settings after each run. To disconnect vertex 3, replace row 1, column 3 ({true,7}) and row 2, column 3 ({true,1}) with {0}; verify no route appears, and make the same edits in the matrix-scan lesson. Restore both edges, then set target=0 to test the zero-cost singleton. Restore target=3 and change row 0, column 1 to {true,0} to test a present zero-cost edge; compare the same edit in the matrix-scan lesson. Restore the original again and change that edge to {true,-1}; confirm rejection in both lessons.",
        "prediction": "Which stale candidate will be skipped first in the original example?",
        "sourceTrace": {
          "title": "Follow pending distances and predecessors",
          "scope": "Pending entries are displayed in increasing cost order for readability. This is a model of the original candidate sequence, not the physical heap array.",
          "stateLabels": [
            "Pending (vertex:cost)",
            "Distances by vertex",
            "Parents by vertex"
          ],
          "steps": [
            {
              "line": 86,
              "what": "Admit start vertex 0.",
              "why": "All parents are initially unset.",
              "values": [
                "0:0",
                "0,∞,∞,∞",
                "−,−,−,−"
              ],
              "output": ""
            },
            {
              "line": 100,
              "what": "Process 0, adding 1 and 2.",
              "why": "Record parent 0 for both improvements.",
              "values": [
                "1:1, 2:5",
                "0,1,5,∞",
                "−,0,0,−"
              ],
              "output": ""
            },
            {
              "line": 100,
              "what": "Process 1, improving 2 and discovering 3.",
              "why": "The earlier candidate 2:5 remains pending.",
              "values": [
                "2:3, 2:5, 3:8",
                "0,1,3,8",
                "−,0,1,1"
              ],
              "output": ""
            },
            {
              "line": 100,
              "what": "Process 2 at cost 3, improving 3 to 4.",
              "why": "The old cost 8 remains pending.",
              "values": [
                "3:4, 2:5, 3:8",
                "0,1,3,4",
                "−,0,1,2"
              ],
              "output": ""
            },
            {
              "line": 90,
              "what": "Process 3 at cost 4.",
              "why": "There are no outgoing arcs.",
              "values": [
                "2:5, 3:8",
                "0,1,3,4",
                "−,0,1,2"
              ],
              "output": ""
            },
            {
              "line": 89,
              "what": "Skip old candidate 2:5.",
              "why": "Its recorded cost is no longer current.",
              "values": [
                "3:8",
                "0,1,3,4",
                "−,0,1,2"
              ],
              "output": ""
            },
            {
              "line": 89,
              "what": "Skip old candidate 3:8.",
              "why": "The queue is now empty.",
              "values": [
                "",
                "0,1,3,4",
                "−,0,1,2"
              ],
              "output": ""
            },
            {
              "line": 137,
              "what": "Report distances, route and observed work.",
              "why": "The checked parent chain reaches the source.",
              "values": [
                "",
                "0,1,3,4",
                "−,0,1,2"
              ],
              "output": "distances=0,1,3,4\ncost=4 reverse_path=3,2,1,0\nprocessed=4 stale=2 inspections=5"
            }
          ]
        }
      }
    },
    "practice": "ready-order",
    "practiceIntro": "First try the independent graded transfer task on unfamiliar data, then keep extending your original workshop. Output checks and your explicit practice mark remain separate.",
    "practicePlan": {
      "goal": "Verify route finding with an independent bounded reference.",
      "tasks": [
        "Use the supplied neighbor-list and heap editor. Compare the full distance vector with the scanning Dijkstra example for the same represented edges. Count actual inspected arcs and stale candidates separately.",
        "Create an independent small reference for four vertices by repeatedly relaxing every present edge for V−1 passes, starting at cost zero for the source. Compare the final distances and unreachable marker on the original, changed-weight, zero-cost and disconnected fixtures.",
        "Check each reconstructed reverse route: its first vertex is the target, its last is the start, every directed edge in the forward route is present, and their weights sum to the reported optimal cost. Handle source=target, ties and unreachable targets.",
        "Test rejection for a represented negative weight or out-of-range endpoint before using any result. Check that candidate-capacity failure cannot be reported as success."
      ],
      "checks": [
        "The original vector is 0,1,3,4; the reverse route 3,2,1,0 has forward edge costs 1,2,1. The changed 0→1 weight of six gives route 3,2,0 at cost six.",
        "An unreachable target produces no route. A zero-cost edge is still present. A valid route to the start contains one vertex and costs zero. Equal minimum routes may differ in parent choice."
      ],
      "example": "graphs-6"
    }
  }
};
