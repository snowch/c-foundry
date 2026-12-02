# Chapter 8: Structured data

Part 2: Understand memory and practical C. Teaching baseline: C17.

Group related values into records and connect records with pointers. Inspect a struct’s layout, then find and update records in a collection. This chapter builds on arrays, pointers and ownership. Use measured record sizes and a separate cache model to reason about access order without assuming hardware timing.

## Outcomes

- Choose fields, tags, and ownership rules for records.
- Inspect padding without treating memory layout as a file format.
- Find and update records while respecting collection lifetime.

## 8.1 Structs, initialization, and member access

A struct groups fields into one object with a defined type. Each field has a name and type, so a record can express more meaning than parallel arrays with matching indexes. A layout includes embedded members; a pointer member does not embed the object it points to.

`struct Row` defines the integer id and the character array name. These named parts are members. Use a dot to access row.id or row.name. A designated initializer selects a member by name, as in `.id = 1`. Unspecified members receive the initialization used for static storage, such as zero for an omitted int. Assigning one Row to another copies its member values, including the elements of its embedded array.

### main.c

```c
#include <stdio.h>

struct Row { int id; char name[32]; };

int main(void) {
    struct Row row = {.id = 1, .name = "Ada"};
    struct Row copy = row;
    copy.id = 2;
    printf("%d | %s\n%d | %s\n", row.id, row.name, copy.id, copy.name);
    return 0;
}
```

**Predict before running:** After the edit to copy.name, what ID and name will each row print?

Output:

```text
1 | Ada
2 | Ada
```

row starts with id 1 and the string Ada. The initialization of copy makes another row object with its own name array. Assigning 2 to copy.id leaves row.id at 1. The two local objects remain alive through the printf.

**The two row objects after changing copy.id**

| Object | id | Beginning of its name array |
| --- | --- | --- |
| row | 1 | A, d, a, \0 |
| copy | 2 | A, d, a, \0 |

**Watch for:** An embedded array is part of the struct. If a struct has a pointer member, a struct assignment copies the address and both pointers can reach the same object. To make an independent copy of dynamically allocated data, copy the bytes into a separate allocation and document who frees it.

**Check:** Does struct assignment automatically duplicate a heap string reached by a pointer member?

1. Yes
2. No

<details><summary>Answer</summary>

No. Pointer members are copied as values; the pointed-to allocation is not duplicated.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/structured-data/1). In main.c, add copy.name[0] = 'E'; after copy.id = 2;. Predict both lines, then choose Run code. Compare the IDs and names in Console and explain which object each assignment changes.

**Extend the example:** Keep the first edit and add row.name[1] = 'l'; after it. Predict both lines and run. Identify which array each assignment reaches.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: structures (included in the explanation above) — Find member access, layout constraints, and padding rules.
- Course notes: initialization (included in the explanation above) — Find the rules for explicit initializers and omitted aggregate members.

**Optional further reading (internet required):**

- [C reference: structures](https://en.cppreference.com/w/c/language/struct.html)
- [C reference: initialization](https://en.cppreference.com/w/c/language/initialization.html)

Native source: `native/examples/structured-data-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=structured-data-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 8.2 typedef, enums, and tagged unions

An enum names a set of integer choices. A union lets several member types use overlapping storage. A tagged union pairs that storage with a tag field that tells the program which member holds the intended value. This application tag names a payload choice; it is different from a cache tag that identifies a modeled memory block.

Kind names NUMBER and TEXT. `typedef` gives the struct the name Value. It holds a Kind tag and a union named data. NUMBER goes with data.number. TEXT goes with data.text pointing to a valid string. This rule is an invariant because it must hold whenever show reads the two fields. The text literal lives for the whole program.

### main.c

```c
#include <stdio.h>

typedef enum { NUMBER, TEXT } Kind;
typedef struct {
    Kind kind;
    union { int number; const char *text; } data;
} Value;

void show(Value value) {
    switch (value.kind) {
        case NUMBER: printf("number=%d\n", value.data.number); break;
        case TEXT: printf("text=%s\n", value.data.text); break;
    }
}

int main(void) {
    Value value = {.kind = NUMBER, .data.number = 7};
    show(value);
    value.kind = TEXT;
    value.data.text = "Ada";
    show(value);
    return 0;
}
```

**Predict before running:** Which case of show handles each call after changing the text literal?

Output:

```text
number=7
text=Ada
```

The first initializer sets the tag to NUMBER and stores 7. show gets a copy of the Value and selects the NUMBER case. The next two assignments prepare a matching TEXT tag and text pointer before the second call. show copies the pointer value when copying the struct. The string literal itself stays in its original storage.

### Follow the tag and overlapping payload

- Line 17. Initialize the NUMBER alternative. The tag and stored integer agree. (kind = NUMBER, Payload for this tag = number = 7)
- Line 18. Call show with a copy. The switch selects the NUMBER case and prints the int. (kind = NUMBER, Payload for this tag = number = 7)
- Line 19. Change kind to TEXT. The tag now expects a text pointer. The corresponding payload is still being prepared. (kind = TEXT, Payload for this tag = Text pointer pending)
- Line 20. Store the address of Ada in data.text. The payload now agrees with the TEXT tag. (kind = TEXT, Payload for this tag = text points to Ada)
- Line 21. Call show again. The TEXT case uses the stored pointer to print the string. (kind = TEXT, Payload for this tag = text points to Ada)

**Watch for:** Assigning kind changes just the tag. Prepare the matching payload before passing the Value to show. The example’s contract admits the two named kinds. A parser accepting other values needs to reject them before treating data as a payload.

**Check:** Which field tells show whether to read value.data.number or value.data.text?

1. The tag
2. The size of the union

<details><summary>Answer</summary>

The tag. The program’s invariant associates each Kind value with an established payload member.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/structured-data/2). In main.c, change value.data.text = "Ada"; to value.data.text = "Grace";. Predict the two Console lines and run. Match each line with its tag.

**Extend the example:** After the second show(value);, add value.kind = NUMBER; value.data.number = 9; show(value);. Predict all three lines and run. Explain why changing both fields matters.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: enumerations (included in the explanation above) — Check enumeration constants and how a tagged union can identify its active representation.
- Course notes: structures (included in the explanation above) — Find member access, layout constraints, and padding rules.

**Optional further reading (internet required):**

- [C reference: enumerations](https://en.cppreference.com/w/c/language/enum.html)
- [C reference: structures](https://en.cppreference.com/w/c/language/struct.html)

Native source: `native/examples/structured-data-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=structured-data-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 8.3 Padding, alignment, and sizeof

A struct can contain unused bytes between members or after the last member. These bytes are padding. Alignment constrains where an object may start. The compiler chooses a valid layout for its target. After measuring the layout, predict how byte offsets select cache sets in the separate cache geometry lesson.

`sizeof(Row)` counts every byte of the struct, including padding. `offsetof(Row, count)` from stddef.h gives the count member’s byte offset from the start. `_Alignof(int)` gives the alignment requirement of int. Inspect these quantities on the active target before drawing a byte layout. A file format specifies its field widths and byte order separately.

### main.c

```c
#include <stdio.h>
#include <stddef.h>

typedef struct { char flag; int count; } Row;

int main(void) {
    printf("fields fit=%d\n", sizeof(Row) >= sizeof(char) + sizeof(int));
    printf("count aligned=%d\n", offsetof(Row, count) % _Alignof(int) == 0);
    return 0;
}
```

**Predict before running:** If count moves to the front, must sizeof(Row) also change?

Output:

```text
fields fit=1
count aligned=1
```

The first output field checks that the complete struct has storage for both member sizes. The second checks one alignment property: whether the count offset is a multiple of int alignment. Both print 1. Add a printf to see the measured byte sizes and offsets.

### Padding in one layout of Row

Padding can separate members even when the source lists them together.

One possible layout gives flag byte offset 0, padding offsets 1 through 3, and count offsets 4 through 7. An entire Row uses eight bytes in this layout. Two consecutive Row elements in an array begin eight bytes apart. Inspect sizeof and offsetof to check the active target.

This illustration uses 8-bit bytes and a 4-byte int with 4-byte alignment.

**Watch for:** Compare member values explicitly for equality. memcmp compares whole bytes, including padding that may differ. Writing a raw struct with fwrite also writes its target-specific representation. The files chapter shows how to encode chosen bytes.

**Check:** Does sizeof(Row) necessarily equal the sum of its field sizes?

1. Yes
2. No

<details><summary>Answer</summary>

No. Padding can make the complete object larger.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/structured-data/3). Before return 0; add printf("size=%zu offset=%zu alignment=%zu\n", sizeof(Row), offsetof(Row, count), _Alignof(int));. Run and record all three quantities. Then change the declaration to typedef struct { int count; char flag; } Row; and run again. Compare size and offset. If size stays the same, locate the padding in each layout.

**Extend the example:** Keep the added printf. Compare typedef struct { char flag; int count; char state; } Row; with typedef struct { int count; char flag; char state; } Row;. Predict where each layout can place padding. Run both declarations and check the two measured sizes.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: structures (included in the explanation above) — Find member access, layout constraints, and padding rules.
- Course notes: initialization (included in the explanation above) — Find the rules for explicit initializers and omitted aggregate members.

**Optional further reading (internet required):**

- [C reference: structures](https://en.cppreference.com/w/c/language/struct.html)
- [C reference: initialization](https://en.cppreference.com/w/c/language/initialization.html)

**Use the documentation (optional):** Does the order of struct members guarantee that sizeof(struct) equals the sum of their sizes?

<details><summary>Compare your answer</summary>

No. Members preserve their declared order, but an implementation may insert internal and trailing padding. External file formats need an explicit encoding.

</details>

Native source: `native/examples/structured-data-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=structured-data-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 8.4 Pointers to structs and linked objects

A struct can contain a pointer to another object of the same type. This lets objects represent relationships, but each relationship needs a clear ownership and lifetime policy. Following a link does not imply the next object is stored next to the current one.

A Node contains a value and a pointer named next. A pointer fits even while the Node type is being defined. The arrow operator reads or writes a member through a pointer: first->value means (*first).value. The expression `(Node){.value = 1, .next = second}` builds a struct value to assign to the allocated object. A NULL next marks the end of the chain.

### main.c

```c
#include <stdio.h>
#include <stdlib.h>

typedef struct Node { int value; struct Node *next; } Node;

int main(void) {
    Node *first = malloc(sizeof *first);
    Node *second = malloc(sizeof *second);
    if (!first || !second) { free(first); free(second); return 1; }
    *first = (Node){.value = 1, .next = second};
    *second = (Node){.value = 2, .next = NULL};
    printf("sum=%d\n", first->value + first->next->value);
    while (first) {
        Node *next = first->next;
        free(first);
        first = next;
    }
    return 0;
}
```

**Predict before running:** What sum will the starter print, and which node will each cleanup iteration release?

Output:

```text
sum=3
```

first points to the node storing 1. Its next leads to the node storing 2. first->next->value follows that reference and reads 2. To release the nodes, the loop saves the current next pointer while the node is alive, frees the node, then continues at the saved next. If either allocation fails, the early branch calls free for each result. free(NULL) has no effect.

### Follow the two cleanup iterations

- Line 11. Finish the two-node chain. first reaches node 1. Its next reaches node 2, whose next is NULL. (Node reached by first = Node 1, Saved successor = —, Live nodes = 1 and 2)
- Line 12. Read and print the sum. The two nodes are still live when main reads their values. (Node reached by first = Node 1, Saved successor = —, Live nodes = 1 and 2)
- Line 14. Save the address of node 2. Read the next member while node 1 exists. (Node reached by first = Node 1, Saved successor = Node 2, Live nodes = 1 and 2)
- Line 15. Release node 1. The saved pointer still reaches the separate live node 2. (Node reached by first = —, Saved successor = Node 2, Live nodes = 2)
- Line 16. Advance to node 2. Assign the saved pointer to first for the next iteration. (Node reached by first = Node 2, Saved successor = Node 2, Live nodes = 2)
- Line 14. Save node 2’s next value. NULL marks the end of the chain. (Node reached by first = Node 2, Saved successor = NULL, Live nodes = 2)
- Line 15. Release node 2. Both allocations have been released. (Node reached by first = —, Saved successor = NULL, Live nodes = —)
- Line 16. Assign NULL to first. The loop test will stop before another member access. (Node reached by first = NULL, Saved successor = NULL, Live nodes = —)

**Watch for:** Reads from a node after free have undefined behavior. Save the successor while the node is live. Copying a Node by value copies the next pointer and gives another way to reach the same successor.

**Check:** When must the loop read the next pointer?

1. Before freeing the current node
2. After freeing the current node

<details><summary>Answer</summary>

Before freeing the current node. Accessing a member requires the current node to still be alive.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/structured-data/4). In main.c, set .value = 20 in the second node initializer. Predict sum=, then run and check Console. Follow first->next->value to the changed field, then trace the two cleanup iterations.

**Extend the example:** Restore the starter. Set the second allocation’s initializer to NULL. Inside the early failure branch, add puts("allocation failed"); before the calls to free. Change that branch to return 0 after cleanup so you can inspect the message. Run and identify which pointer still needs to be released.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: structures (included in the explanation above) — Find member access, layout constraints, and padding rules.
- Course notes: initialization (included in the explanation above) — Find the rules for explicit initializers and omitted aggregate members.

**Optional further reading (internet required):**

- [C reference: structures](https://en.cppreference.com/w/c/language/struct.html)
- [C reference: initialization](https://en.cppreference.com/w/c/language/initialization.html)

Native source: `native/examples/structured-data-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=structured-data-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 8.5 An in-memory record collection

Find a row by ID and update its score when the row exists. The helper returns a borrowed pointer into the existing collection. An array of records has a fixed element stride; later database scans use this fact when comparing access orders.

`find` checks count initialized rows in order. It returns the address of the first match, or NULL if every ID differs. The caller checks the result before assigning through it. The returned pointer is valid while that row remains alive at that location. Resizing the underlying array can end the old storage’s lifetime. Moving rows within it can change which logical row occupies a location.

### main.c

```c
#include <stdio.h>

typedef struct { int id; char name[32]; int score; } Row;

Row *find(Row *rows, size_t count, int id) {
    for (size_t i = 0; i < count; i++) {
        if (rows[i].id == id) return &rows[i];
    }
    return NULL;
}

int main(void) {
    Row rows[] = {{1, "Ada", 80}, {2, "Grace", 90}};
    Row *found = find(rows, 2, 2);
    if (found) found->score = 99;
    printf("%s %d\n", rows[1].name, rows[1].score);
    return 0;
}
```

**Predict before running:** What score will Grace keep if the lookup requests an absent ID?

Output:

```text
Grace 99
```

ID 2 belongs to Grace at index 1. find returns that row’s address. The assignment through found changes the score at rows[1] to 99. The returned pointer borrows the existing array member, so responsibility for storage stays with the caller. With a missing ID, the conditional skips the write.

### A returned pointer reaches an existing row

Which row changes when the caller writes found->score = 99?

Which row changes when the caller writes found->score = 99? Row index; Before find(rows,2,2); After writing through found. 0; 1 | Ada | 80; 1 | Ada | 80; 1; 2 | Grace | 90; 2 | Grace | 99 ← found. . . This starter has an exact two-element Row array. find returns a pointer into that array or NULL; the caller checks before dereferencing. It does not allocate a new row.

This starter has an exact two-element Row array. find returns a pointer into that array or NULL; the caller checks before dereferencing. It does not allocate a new row. Illustration of the supplied example; edits do not update this picture.

**Watch for:** Give the helper a count within the number of initialized rows in the array. Keep its borrowed result only while the row locations are stable. State which operations can move or release rows.

**Check:** When find returns a pointer into the caller’s automatic rows array, should the caller free that pointer?

1. Yes
2. No

<details><summary>Answer</summary>

No. It designates an element inside an existing array, not an independently owned allocation.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/structured-data/5). In main.c, change find(rows, 2, 2) to find(rows, 2, 3). Predict the name and score that Console will show. Run and use the return value of find to explain whether the write runs.

**Extend the example:** Add printf("found=%d\n", found != NULL); before the final printf. Compare find(rows, 2, 2), find(rows, 2, 1), and find(rows, 0, 2). Predict both fields and explain why the zero-count call checks no row.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: structures (included in the explanation above) — Find member access, layout constraints, and padding rules.
- Course notes: initialization (included in the explanation above) — Find the rules for explicit initializers and omitted aggregate members.

**Optional further reading (internet required):**

- [C reference: structures](https://en.cppreference.com/w/c/language/struct.html)
- [C reference: initialization](https://en.cppreference.com/w/c/language/initialization.html)

Native source: `native/examples/structured-data-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=structured-data-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

Use the readings to update a bounded name in a record. Check that an absent ID or invalid name leaves the collection intact.

### Your first database row

Edit `native/exercises/rows.c`, then run:

```sh
make exercise EXERCISE=rows
```

### Update a record collection

Edit `native/exercises/records.c`, then run:

```sh
make exercise EXERCISE=records
```

Chapter workspace command: `make chapter CHAPTER=structured-data`.

Generated from dist/part2.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/structured-data
