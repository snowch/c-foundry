# Concept-diagram review — complete course

Reviewed all 227 reading lessons in 44 chapters and all 17 practice exercises against their explanations, starter source, supplied input, expected output, understanding check and existing illustration. The learner starts without C knowledge; later lessons may rely on earlier parts. This is an instructional review, not a learner study or a claim of measured learning gains.

The decision is to add pictures for relationships that otherwise require mentally tracking objects, dependencies, boundaries or lifecycle order. Keep short arithmetic, exact syntax, actual diagnostics and existing visual output in their current forms. One figure per selected reading remains the limit; no automatic animations, extra navigation, new completion rules or automatic program execution are introduced.

This revision adds 22 original figure definitions, including three replacements for less specific figures, and revises the stack/queue comparison. The resulting catalogue has 76 definitions at 126 reading placements. Nineteen lessons gain a first figure; three gain a more relevant replacement.

## Implemented recommendations

The quotations below identify the passage that benefits. Each entry names the learning question, the visual specification, placement, retained caveats and any prose replacement. Labels and descriptions are original course material; no external figures or layouts were reused.

### 2.2 Variables, initialization, and constants — `values/2`

> Declare and initialize small local variables near their first use. An uninitialized automatic int has an indeterminate value; do not read it before assigning a valid value. const expresses that an object should not be modified through that declaration. It helps document intent and lets the compiler reject accidental writes. In C, a const-qualified object is not automatically an integer constant expression in every context; that distinction matters later for array bounds and declarations.

**Learning question:** Does total change when quantity changes later?

**Visual:** With unit_price equal to 7 and quantity equal to 3, the initialization stores 21 in total. The later assignment stores 4 in quantity. It does not repeat the multiplication: total still contains 21. The program therefore prints total 21 followed by quantity 4. Align quantity and total in the same two columns before and after assignment. Highlight only quantity; keep total 21 in place. Remove the long expression from the narrow table column.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** These are values in the supplied example, not a live view of your edits. Reassign total to calculate a new product.

### 3.4 break and continue — `control-flow/4`

> break leaves the nearest enclosing loop or switch. continue skips the rest of the current loop iteration. In a for loop, continue proceeds to the update expression and then tests the condition again. In a while loop, it returns directly to the condition, so a necessary update below continue would be skipped. Trace these paths separately when debugging.

**Learning question:** Which values reach printf in the supplied for loop?

**Visual:** The loop prints 0 and 1. At i equal to 2, continue skips the remaining body and proceeds to the for loop update and next condition test. It then prints 3 and 4. At i equal to 5, break exits the loop without the for update. The output is 0, 1, 3, 4, one per line. Show all six visited i values in order, with the actual printed values and directly labelled skip/exit states. On phones, numbered iterations preserve order across wrapping.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** Printed output: 0, 1, 3, 4. continue proceeds to the for-loop update and condition; break leaves the loop without that update.

### 5.3 Reading lines with fgets — `arrays-strings/3`

> With a positive capacity of at least two, fgets reads at most capacity minus one characters, keeps a newline if it fits, and appends a zero terminator on success. It returns NULL when it cannot return a string, such as end-of-input before any characters. It can also return a partial line when the buffer fills first. Check its result before using the buffer, and do not assume every successful call consumed a whole logical line.

**Learning question:** Which bytes come from the input, which does fgets add, and which remain untouched?

**Visual:** The model always shows all 32 indexed bytes of line in fixed positions. Before the call every byte is uninitialized, shown as a question mark rather than an assumed zero. For the original input Ada Lovelace followed by a newline, bytes 0 through 11 contain the text, with SP denoting its space. Byte 12 contains the input newline and byte 13 the zero terminator added by fgets. Bytes 14 through 31 remain uninitialized. Thirteen input bytes plus one terminator occupy fourteen of the thirty-two bytes. The buffer can hold at most 31 input bytes plus the terminator. Shorter input moves the terminator earlier; longer input leaves a suffix unread by this call. The grid wraps for readability; it represents one contiguous array. This is an illustrative model, not a memory dump or an internal execution trace. Fixed 32-cell map, constant positions across Before/Next/After, original/short/long inputs, proportional occupancy bar and unread suffix. Presets explicitly load editor Input; only an unchanged starter run updates the model from its captured input. Edited C is never described as inspected memory.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Replaces the previous string figure.

**Prose and limits:** SP = space. ? = uninitialized, not a stored character.

### 6.4 const and pointer declarations — `pointers/4`

> const int *read prevents modifying an int through read, but read may be redirected. int *const fixed fixes the pointer after initialization, while permitting writes through it to a modifiable int. These declarations do not create ownership or extend the target’s lifetime. A read-only interface can accept a modifiable object without promising that the entire program has no other writer.

**Learning question:** May the pointer move, and may it change its target?

**Visual:** For const int *read, read may be assigned another valid address, but the integer cannot be changed through read. For int *const fixed, fixed cannot be redirected after initialization, but it may change the modifiable integer it points to. These are restrictions on operations through each declared pointer, not ownership or synchronization guarantees. A two-row permission comparison is the appropriate representation. Keep the exact declarations and distinct redirect/write questions; use readable labels.

**Placement:** After the conceptual explanation, before the worked example. Adds the first figure to this lesson.

**Prose and limits:** Dereferencing either pointer requires a live int object at that address. A read-only pointer to a modifiable int does not prevent changes through another writable pointer.

### 9.2 Declarations, definitions, linkage, and static — `larger-programs/2`

> This header declares operations with extern. One source file provides its initialized definition. The file-scope static private_count has internal linkage, so other translation units cannot access it by that name; they use the exported functions. A static local also has persistent storage duration, but its name remains block-scoped. The same keyword participates in different declaration contexts, so describe the effect rather than memorizing one slogan.

**Learning question:** Which state can main name directly, and which stays inside counter.c?

**Visual:** counter.h declares extern int operations and the tick and read_private functions. counter.c defines the one operations object and a separate static private_count object. main.c calls tick twice, which increments both objects. main can name operations through the header, but obtains private_count only by calling read_private. Both reported counts are 2. Draw the common header branching to the two source files. Label inclusion explicitly. Remove arrows that previously made declarations look like sequential execution.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** Both source files include counter.h. operations has one definition in counter.c; private_count stays private to that file.

### 10.2 Fixed-width integers, bitwise operations, and masks — `files-bytes/2`

> OR sets mask bits, AND selects them, XOR toggles them, and complement inverts them. Fixed-width uint32_t is available on our target platforms; its existence is a format requirement, not a promise for every imaginable C implementation. Use a suitably typed unsigned left operand for shifts and keep the shift count below the width. inttypes.h supplies portable printf format macros for fixed-width types.

**Learning question:** Which bit changes when the code clears bit 2?

**Visual:** Bits are numbered from zero at the least significant end. After setting bits 2 and 5, the low eight bits are 00100100, hexadecimal 24, decimal 36. Clearing bit 2 gives 00100000, hexadecimal 20, decimal 32. Bit 5 remains set. The upper 24 bits of the uint32_t value stay zero. Draw eight equally sized indexed bit positions in both states. Keep bit 5 aligned and set; outline bit 2 where 1 changes to 0. Retain hex/decimal values.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** Bit 5 stays set; only bit 2 is cleared. The upper 24 bits stay zero. These are bit positions, not memory byte order; hex=20 means decimal 32.

### 10.6 A portable binary record format — `files-bytes/6`

> Our ten-byte format is: bytes 0–1 ASCII C and F, byte 2 version 1, byte 3 reserved zero, bytes 4–7 a little-endian uint32_t ID, and bytes 8–9 a little-endian uint16_t score. The API requires non-null pointers to valid objects, and eight-bit bytes. The decoder checks the length before inspecting fields and commits its output only after validation. IDs and scores may span their entire unsigned type ranges.

**Learning question:** Where do the decoder’s version, ID, and score come from?

**Visual:** The ten-byte record begins with hexadecimal 43 46, the ASCII magic CF. Offset 2 holds version 01 and offset 3 is reserved 00. Offsets 4 through 7 hold the little-endian ID 513 as 01 02 00 00. Offsets 8 and 9 hold the little-endian score 90 as 5a 00. Changing offset 2 to 02 makes the version unsupported and the decoder rejects the record. Draw all ten equally sized indexed bytes. Show ID bytes 4–7 together with a range key that decodes each field. Wrapping preserves byte order and never shrinks the lettering.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Replaces the previous bytes figure.

**Prose and limits:** Each box is one byte, shown in hexadecimal. The ID starts at byte 4; the score starts at byte 8. The format requires 8-bit bytes and the exact-width integer types in the code.

### 13.3 Quicksort and pivot selection — `sorting/3`

> The example uses the last value as pivot, keeping values smaller than it before boundary. After partitioning, the pivot is excluded from both recursive calls. Balanced partitions give O(n log n) work; persistently one-sided partitions give Θ(n²) work and Θ(n) stack depth. Randomization can improve expected behavior but does not eliminate the worst case.

**Learning question:** Which regions still need sorting after the first partition?

**Visual:** The supplied array starts as 5, 2, 4, 1, 3. The last value, 3, is the pivot. The first partition leaves 2, 1 to its left, 3 at index 2, and 5, 4 to its right. The left values are smaller than 3; the right values are greater than or equal to 3. Recursive calls sort the two outer regions and exclude the pivot. This intermediate state differs from the program’s final sorted output. The left range, fixed pivot and right range already expose the recursive boundary. Keep the exact first-partition values and intermediate-state note. Narrow layouts keep the regions in order.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** This is the state after the first partition of the unchanged starter, not the final output or a trace of edited code.

### 13.4 Stability, in-place algorithms, and memory costs — `sorting/4`

> Sort records by key while keeping a distinguishing tag. The strict comparison in insertion sort moves only larger keys, preserving equal-key order. A common selection-sort swap can reverse equal records even when the final keys are sorted. Always specify whether stack storage is included when describing an algorithm as in-place.

**Learning question:** After sorting by key, does tag A still come before tag C?

**Visual:** The input records are key 2 tag A, key 1 tag B, and key 2 tag C. Stable insertion sorting produces 1B, 2A, 2C. The equal-key records 2A and 2C retain their input order. The comparison moves only strictly greater keys. Moving greater-or-equal keys instead would allow C to pass A. The same three tagged records remain visible in both sequences, so preserved A/C order can be checked directly. Keep tags separate from sort keys.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Replaces the previous merge figure.

**Prose and limits:** Tags identify records; they are not an additional sort key. The supplied code demonstrates insertion sort with a strict > comparison.

### 15.3 Bottom-up dynamic programming — `strategies/3`

> Let best[x] be the minimum number of coins needed for amount x, with best[0]=0. For each coin c≤x, try best[x−c]+1. The fixed bounded table and positive denominations make dependencies point to smaller states. With A amounts and C denominations, this version uses O(AC) time and O(A) space.

**Learning question:** Which last coin gives the fewest coins for amount 6?

**Visual:** With coin values 1, 3, and 4, best[a] means the minimum number of coins for amount a. For amount 6, choosing last coin 1 gives best[5] plus 1, or 3 coins. Last coin 3 gives best[3] plus 1, or 2 coins. Last coin 4 gives best[2] plus 1, or 3 coins. The minimum is 2 coins, achieved by 3 plus 3. Three candidate subproblems visibly converge on their minimum. The last coin and candidate coin count are labelled directly; no additional animation is needed.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** Coin values are positive and reusable in this example. The numbers on the arrows’ endpoints count coins, not time or currency units.

### 17.1 Array-backed stack operations — `queues/1`

> An array-backed stack keeps its next free position in count. Push checks capacity before writing; pop checks count before decrementing and reading. A linked implementation avoids a fixed array limit but introduces allocation failure and node ownership. Both can implement constant-time push/pop when their required node locations are known.

**Learning question:** After adding 10 then 20, which item leaves first?

**Visual:** Both structures receive 10 followed by 20. A stack removes the most recently added item, 20, leaving 10. A queue removes the oldest item, 10, leaving 20. The supplied worked program implements the stack branch and prints popped=20 remaining=1; the queue branch illustrates the contrasting removal rule. The common enqueue/push order branches to different removal rules. Each branch explicitly names what leaves and remains, and only the stack branch is claimed as executed output.

**Placement:** After the conceptual explanation, before the worked example. Revises the existing comparison.

**Prose and limits:** The starter executes the stack branch. The queue branch is a conceptual comparison, not additional output from that program.

### 17.5 Expression evaluation — `queues/5`

> For a binary operator, pop the right operand and then the left. The example intentionally recognizes only single decimal digits and + or −, ignoring spaces. It rejects unknown characters, insufficient operands, excess stack depth, and extra final operands. It also checks signed arithmetic before each addition or subtraction; a bounded stack alone would not bound a long expression’s accumulated value.

**Learning question:** Why does the minus token compute 8 − 3 rather than 3 − 8?

**Visual:** Read tokens 8, 3, minus, 2, plus from left to right. Push 8, then 3. For minus, pop right operand 3, then left operand 8, and push 8 minus 3 equal to 5. Push 2. For plus, pop right 2 then left 5, and push 7. One value remains, so the evaluation succeeds with result 7. Draw the occupied stack entries after each token. The rightmost occupied entry is explicitly the top. Keep operand-pop order beside the minus/plus steps; do not invent a two-slot capacity.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** Only occupied stack entries are drawn, bottom to top from left to right. The rightmost value is the top. The starter checks arithmetic, capacity and the final one-value result.

### 19.3 Why balancing matters — `trees-heaps/3`

> The fixture compares a three-node right chain with a balanced three-node tree. Both satisfy BST ordering and have the same inorder sequence, but maximum path lengths differ. For n sorted insertions into a naive BST, the final height is n; an AVL tree keeps each node’s child heights within one level of each other, giving O(log n) height.

**Learning question:** How many node levels must a root-to-leaf path cross?

**Visual:** The chain has root 1, right child 2, and right grandchild 3: height 3. The balanced tree has root 2, left child 1, and right child 3: height 2. Both have inorder traversal 1, 2, 3. In this program height counts node levels, and an empty tree has height zero. Actual tree links, left/right labels and the same three keys already support the comparison. Preserve height units as node levels.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** These are the two shapes constructed by the starter. Height bounds a search path; this picture does not measure runtime.

### 19.4 Rotations and a balanced-tree implementation — `trees-heaps/4`

> The implementation recursively inserts a borrowed fresh node, refreshes heights on the return path, and handles single or double rotations when the child-height difference exceeds one. Duplicate keys retain the existing node; ownership of a rejected node remains with the caller. This fixture uses an array of nodes rather than allocating them.

**Learning question:** How does inserting 2 rebalance the keys 3, 1, 2?

**Visual:** Immediately after linking the third key, root 3 has left child 1, whose right child is 2. This left-right shape is unbalanced. A left rotation at 1 followed by a right rotation at 3 gives root 2 with left child 1 and right child 3. Inorder traversal remains 1, 2, 3; the resulting height is 2 after height metadata is refreshed. Keep both tree drawings, replace the terse left-at/right-at heading with a clear final-root heading, and name both rotations in the visible note.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** Rotate left at node 1, then right at node 3. The links change; inorder order stays 1, 2, 3. The first tree is an intermediate insertion state.

### 20.5 Dijkstra’s shortest-path algorithm — `graphs/5`

> The matrix implementation scans for the next minimum, giving O(V²) time. Distances start at a sentinel larger than every possible path in this bounded fixture. Relaxation replaces a distance only when a shorter path is found. A general implementation must represent unreachable separately or check addition before combining path cost and weight.

**Learning question:** Why are the final distances to vertices 2 and 3 smaller than the first candidates?

**Visual:** Starting at vertex 0, the direct edge to vertex 2 costs 5. Going through vertex 1 costs 1 plus 2, or 3, so distance[2] becomes 3. A route to vertex 3 through vertex 1 costs 1 plus 7, or 8. Going through vertices 1 and 2 costs 1 plus 2 plus 1, or 4, so distance[3] becomes 4. The output distances for vertices 0 through 3 are 0, 1, 3, 4. Draw each candidate and improved route using vertex circles and edge weights. Display total cost separately. This replaces wrapped arrow strings in a narrow table.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** Weights are nonnegative costs, not measured time. A zero matrix entry means no edge in this fixture; these are selected relaxation steps, not every loop iteration.

### 23.3 A small SQL grammar — `parsing/3`

> The subset is INSERT INTO people VALUES (number, string, number); and SELECT * FROM people optionally followed by WHERE id = number. Both require a semicolon and end of input. The parser builds a temporary statement and assigns it to the output only after success, preserving output state after rejection.

**Learning question:** Where may the optional WHERE clause appear?

**Visual:** For the SELECT grammar in this lesson, begin with SELECT * FROM people. Either follow it directly with a semicolon, or add WHERE id = a number and then a semicolon. Both branches must then reach end of input. The keywords and table name are case-sensitive. INSERT follows its own grammar and is not drawn here. Two clearly named alternatives share the SELECT prefix and each requires semicolon/end-of-input. The branches describe only the supported SQL subset.

**Placement:** After the conceptual explanation, before the worked example. Adds the first figure to this lesson.

**Prose and limits:** This shows only the supported SELECT subset, not general SQL. Both paths require a semicolon and complete input consumption.

### 24.4 Ordering and limiting results — `execution/4`

> Copy the initialized rows into a result buffer, sort by score then ID, and return the first two. The table itself retains its storage order. This full-sort approach needs O(n) result storage; more advanced top-k or index-order plans can reduce work under additional assumptions. The C qsort interface does not guarantee stability.

**Learning question:** Which two records survive ORDER BY score LIMIT 2?

**Visual:** The source records are Ada with ID 1 score 90, Grace with ID 2 score 80, and Ken with ID 3 score 90. The copied result is sorted by ascending score with ID as a tie-breaker: Grace, Ada, Ken. LIMIT 2 then keeps Grace and Ada. The original table order remains unchanged. The three operator stages are already directly named. Make narrow stages a single ordered column with downward arrows, and retain the caveat that the original fixture returns the same rows if limited first.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** This starter happens to return the same two rows if it limits first. The diagram explains operator order; a changed score can make that order affect which rows survive.

### 25.6 Testing truncated and corrupt input — `persistence/6`

> load constructs a temporary table, validates the header, reads exact record lengths, checks decoded rows and duplicate IDs, and rejects trailing bytes. Only after reaching a clean end does it assign the output table. This fixed-size approach bounds memory use. A production format should also document checksums, limits, and evolution rules; checksums detect accidental corruption, not malicious authenticity.

**Learning question:** What happens to the existing Keep row when the load fails?

**Visual:** Before loading, the live table contains one row: ID 9, name Keep, score 1. The supplied file declares one forty-byte row but contains only one payload byte, 7. The loader reads into temporary candidate storage, detects the truncated row, and rejects the load. It never assigns the candidate to the live table, which still contains the same Keep row with count 1. Keep all three live row fields aligned before and after rejection. Put the invalid candidate between the states with an explicit reject-before-replace explanation.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** This illustrates failure-atomic replacement in memory. It does not establish crash durability or validate every possible malformed file.

### 27.2 Leaf pages and internal pages — `bplus-trees/2`

> This root chooses the rightmost child whose first key is no greater than the search key. Separators are derived from child minima after updates rather than stored separately. That makes separator maintenance observable without an extra cached array, but reading empty nonroot leaves would be invalid; deletion repairs underflow before returning.

**Learning question:** Which leaf does the routing rule choose for key 5?

**Visual:** After inserting keys 1 through 7, the root points to leaves containing 1,2; 3,4; and 5,6,7. The child minima are 1, 3, and 5. The loop advances while the next child minimum is at most the search key. Key 5 therefore passes the boundary 3 and then the boundary 5, selecting child 2, whose leaf contains 5,6,7. A root and three leaf children already show ordered ranges. The selected equality boundary is explicit; retain the bounded in-memory-model caveat.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** The starter derives boundaries from leaf minima rather than storing a separate separator array. It is a bounded in-memory model with at most eight leaves.

### 27.6 Deletion, redistribution, and merging — `bplus-trees/6`

> The implementation first tries a sibling with more than two entries, transferring one entry and preserving order. Otherwise it merges adjacent leaves, releases a pool slot, shifts root children, and repairs the forward link. The sole root leaf may be empty. This two-level model has no internal underflow beyond shrinking its root child array.

**Learning question:** Why do these two deletions leave one leaf?

**Visual:** After inserting keys 1 through 5, the leaves contain 1,2 and 3,4,5. Deleting 1 leaves the first leaf below the two-key minimum, so it borrows 3 from the right leaf: 2,3 and 4,5. Deleting 2 leaves the first leaf short again; the right leaf cannot lend while retaining two keys. The leaves merge into 3,4,5, the right pool slot is released, and the root has one child. Keep left/right positions aligned through insert, borrow and merge. Keep a labelled reusable-slot placeholder after the merge. Never imply released storage was zeroed or freed.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** Leaf positions stay aligned across the three states. The released pool slot is reusable, not zeroed or freed. This bounded model keeps at least two keys per non-root leaf.

### 32.4 Signed/unsigned comparisons and integer promotions — `c-guarantees/4`

> For operands of type int and unsigned int, the usual arithmetic conversions convert the int operand to unsigned int. Thus the mathematical comparison −1 < 1 differs from its mixed-type C counterpart. The program makes that conversion explicit so strict compiler warnings remain enabled. For index validation, first reject negatives, then compare in an unsigned type that can represent both nonnegative operands. Small integer types are promoted too: uint8_t operands commonly add as int, so a later narrowing cast is a separate operation.

**Learning question:** Which conversion turns −1 into an unsigned value, and which turns 260 into 4?

**Visual:** The starter explicitly casts int minus one to unsigned int, producing UINT_MAX. Comparing that value with unsigned one is false; an uncast mixed comparison would apply the same conversion here. In the uint8_t example, 250 and 10 are added as int to produce 260, then conversion back to uint8_t produces 4 modulo 256. The narrowing occurs after the addition. Separate conversion-before-comparison from addition-before-narrowing. Keep each calculation in order, with vertical arrows on narrow screens.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** This example has uint8_t and an int type that represents all its values. UINT_MAX depends on unsigned int width; signed overflow has different rules.

### 38.4 Shutdown, cancellation, and concurrency testing — `concurrent-storage/4`

> The queue’s close flag rejects future puts and lets takes drain existing items before returning false. Both condition variables are broadcast so blocked producers and consumers recheck their predicates. All workers join before mutex and condition-variable destruction. The fixture repeats startup and shutdown to expose lifecycle mistakes without using scheduling sleeps. Read the optional ThreadSanitizer note for detector scope and limitations; this is not an extra lab.

**Learning question:** What must finish between closing the queue and destroying its locks?

**Visual:** The producer closes the queue after offering eight items. Closing sets closed, rejects future puts, and broadcasts both condition variables so blocked participants recheck their conditions. The consumer drains accepted items, then an empty closed queue ends its take loop. main joins producer and consumer before destroying the two condition variables and the mutex. The fixture checks every received ID in order, total 36, repeated close, rejected offer and preserved empty output in each of twenty cycles. Name the completion milestone Both joins return. State that main may begin waiting earlier, so the lifecycle picture cannot be read as a literal call-order trace.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** Closing wakes waiters; accepted work drains before the consumer exits. Destruction waits until both joins return. Twenty cycles do not test every schedule.

### 40.1 Reader/writer locking — `isolation/1`

> The account transfer updates two fields under an exclusive lock; readers compute their sum under a shared lock. No reader may observe the half-completed transfer. The test verifies an invariant rather than a particular scheduling order. Lock fairness and starvation behavior depend on the implementation and policy, not merely the use of a reader/writer lock.

**Learning question:** Can a reader observe the state between the two field updates?

**Visual:** At the first transfer, accounts a and b start at 100 and 0. With the writer lock held, decrementing a produces the intermediate state 99,0. Incrementing b completes the transfer at 99,1. A reader holding the required reader lock cannot overlap that writer critical section, so it cannot observe the intermediate total 99. Before or after the transfer the protected total is 100. Enclose both decrement and increment in one writer-lock boundary. Show readers waiting across the intermediate total 99, followed by the readable complete total 100.

**Placement:** After the worked example’s actual console, optional expected output and walkthrough, before the next task. Adds the first figure to this lesson.

**Prose and limits:** This shows the first transfer, not the final account values after all iterations. Every participating reader and writer must use the same lock; no C data race is executed.

## Lesson-by-lesson decisions

“Retain” means the existing figure answers the lesson’s relationship question. “Add” and “Replace” refer to the recommendations above. “Keep text/output” names why another diagram would not improve the current task. All existing figures were checked against their stated illustrative assumptions; they are not live memory inspectors.

### Part 1: Learn the language

| Lesson | Decision | Learner benefit or reason |
| --- | --- | --- |
| [1.1 Run your first C program](https://snowch.github.io/c-foundry/#/chapter/first-program/1) | Retain after the first run | The optional build flow shows what each stage hands off before execution. |
| [1.2 main, statements, comments, and return values](https://snowch.github.io/c-foundry/#/chapter/first-program/2) | Add a source model | Step through both calls and the return status using the full original file and cumulative modeled output. |
| [1.3 Printing with printf](https://snowch.github.io/c-foundry/#/chapter/first-program/3) | Keep text/output | The two printf calls and their exact output show substitution and the literal percent sign directly. |
| [1.4 Reading compiler errors](https://snowch.github.io/c-foundry/#/chapter/first-program/4) | Keep text/output | The diagnostic already names the file, line and error; practise reading that real evidence. |
| [1.5 How the browser runs C](https://snowch.github.io/c-foundry/#/chapter/first-program/5) | Retain | Preprocessing, compilation, linking, and execution have different jobs. |
| [1.6 Finding and reading C documentation](https://snowch.github.io/c-foundry/#/chapter/first-program/6) | Keep text/output | The reference page and declaration are the objects to inspect; a navigation illustration would go stale. |
| [2.1 Integers, floating-point numbers, characters, and Boolean values](https://snowch.github.io/c-foundry/#/chapter/values/1) | Add a table | Match each declaration to the format and visible value. |
| [2.2 Variables, initialization, and constants](https://snowch.github.io/c-foundry/#/chapter/values/2) | Add a source model | Follow the stored values, then run a new assignment to recalculate total. |
| [2.3 Operators and precedence](https://snowch.github.io/c-foundry/#/chapter/values/3) | Keep text/output | Parentheses and evaluated expressions show precedence more precisely than another flow. |
| [2.4 Conversions and casts](https://snowch.github.io/c-foundry/#/chapter/values/4) | Add a table | Compare the type at division with the double stored after conversion. |
| [2.5 Integer ranges, signed overflow, and unsigned arithmetic](https://snowch.github.io/c-foundry/#/chapter/values/5) | Retain | Only the unsigned result is defined to wrap modulo its type’s range. |
| [3.1 if, else, and switch](https://snowch.github.io/c-foundry/#/chapter/control-flow/1) | Add a source model | Follow the if and switch separately using the original source and cumulative output. |
| [3.2 Logical expressions and short-circuit evaluation](https://snowch.github.io/c-foundry/#/chapter/control-flow/2) | Retain | && evaluates its right operand only if its left operand is true. |
| [3.3 for and while loops](https://snowch.github.io/c-foundry/#/chapter/control-flow/3) | Add a source model | Follow each loop’s updates and stopping condition before comparing a bounded do–while edit. |
| [3.4 break and continue](https://snowch.github.io/c-foundry/#/chapter/control-flow/4) | Add | Which values reach printf in the supplied for loop? |
| [3.5 Number guessing and input validation](https://snowch.github.io/c-foundry/#/chapter/control-flow/5) | Keep text/output | The starter classifies a single guess. The separate practice adds repetition and higher/lower feedback. |
| [4.1 Parameters, return values, and prototypes](https://snowch.github.io/c-foundry/#/chapter/functions/1) | Add a source model | Follow entry, the returned value and the caller’s output using the original file. |
| [4.2 Passing arguments by value](https://snowch.github.io/c-foundry/#/chapter/functions/2) | Retain | Follow original, the copied parameter value, and the result in the supplied add_one example. |
| [4.3 Scope, lifetime, and storage duration](https://snowch.github.io/c-foundry/#/chapter/functions/3) | Add a source model and retain the lifetime diagram | Follow one static object across calls and compare with an automatic local recreated on each call. |
| [4.4 Decomposing a problem into functions](https://snowch.github.io/c-foundry/#/chapter/functions/4) | Keep text/output | Named helper functions already show the decomposition; an architecture chart would add navigation without explaining a hidden state. |
| [4.5 Testing functions independently](https://snowch.github.io/c-foundry/#/chapter/functions/5) | Keep text/output | The individual expected/actual checks are the evidence; a figure would repeat their pass/fail output. |
| [5.1 Array indexing and bounds](https://snowch.github.io/c-foundry/#/chapter/arrays-strings/1) | Retain | Index 4 is the boundary, not another element. |
| [5.2 Character arrays and zero termination](https://snowch.github.io/c-foundry/#/chapter/arrays-strings/2) | Retain | "cat" uses three character positions and one terminating zero. |
| [5.3 Reading lines with fgets](https://snowch.github.io/c-foundry/#/chapter/arrays-strings/3) | Replace | What does the supplied input put into the 32-byte line buffer? |
| [5.4 String comparison, copying, and parsing](https://snowch.github.io/c-foundry/#/chapter/arrays-strings/4) | Keep text/output | The string comparisons and checked copy show the operations directly; termination already has figures in lessons 2 and 3. |
| [5.5 Text statistics and word counting](https://snowch.github.io/c-foundry/#/chapter/arrays-strings/5) | Keep text/output | Counts and the word-boundary condition are inspectable in the short program; do not add a second tokenization model to the chapter project. |

### Part 2: Understand memory and practical C

| Lesson | Decision | Learner benefit or reason |
| --- | --- | --- |
| [6.1 Addresses, dereferencing, and null pointers](https://snowch.github.io/c-foundry/#/chapter/pointers/1) | Retain | Dereferencing p accesses the object designated by the address it holds. |
| [6.2 Pointers as function arguments](https://snowch.github.io/c-foundry/#/chapter/pointers/2) | Retain | The parameter has its own pointer value and still points to the caller’s object. |
| [6.3 Arrays, pointers, and pointer arithmetic](https://snowch.github.io/c-foundry/#/chapter/pointers/3) | Retain | For [2, 5), the candidate indices are 2, 3, and 4. |
| [6.4 const and pointer declarations](https://snowch.github.io/c-foundry/#/chapter/pointers/4) | Add | May the pointer move, and may it change its target? |
| [6.5 Swapping values through pointers](https://snowch.github.io/c-foundry/#/chapter/pointers/5) | Retain | The parameter has its own pointer value and still points to the caller’s object. |
| [7.1 Stack storage and heap allocation](https://snowch.github.io/c-foundry/#/chapter/allocation/1) | Add a source model and retain the lifetime diagram | Follow one static object across calls and compare with an automatic local recreated on each call. |
| [7.2 malloc, calloc, realloc, and free](https://snowch.github.io/c-foundry/#/chapter/allocation/2) | Retain | For a nonzero size, failure preserves the original allocation. |
| [7.3 Allocation failure and size calculations](https://snowch.github.io/c-foundry/#/chapter/allocation/3) | Retain | For a nonzero size, failure preserves the original allocation. |
| [7.4 Leaks, dangling pointers, and double frees](https://snowch.github.io/c-foundry/#/chapter/allocation/4) | Replace with a table | Compare saved-reference validity after edits and allocation changes. |
| [7.5 A growing array and string builder](https://snowch.github.io/c-foundry/#/chapter/allocation/5) | Retain | Length counts content; capacity includes every allocated character position. |
| [8.1 Structs, initialization, and member access](https://snowch.github.io/c-foundry/#/chapter/structured-data/1) | Keep text/output | The aggregate initializer and named fields are directly visible; byte layout is intentionally deferred to lesson 3. |
| [8.2 typedef, enums, and tagged unions](https://snowch.github.io/c-foundry/#/chapter/structured-data/2) | Keep text/output | The tag and selected union member are explicit in the small switch; a storage drawing could distract from the active-member rule. |
| [8.3 Padding, alignment, and sizeof](https://snowch.github.io/c-foundry/#/chapter/structured-data/3) | Retain | Padding can separate members even when the source lists them together. |
| [8.4 Pointers to structs and linked objects](https://snowch.github.io/c-foundry/#/chapter/structured-data/4) | Keep text/output | The two node objects and next pointer fit in the example; pointer links already have a figure in pointers/5 and later list traversal. |
| [8.5 An in-memory record collection](https://snowch.github.io/c-foundry/#/chapter/structured-data/5) | Retain | Capacity describes available slots; count describes rows actually stored. |
| [9.1 Header files and separate compilation](https://snowch.github.io/c-foundry/#/chapter/larger-programs/1) | Retain | Preprocessing, compilation, linking, and execution have different jobs. |
| [9.2 Declarations, definitions, linkage, and static](https://snowch.github.io/c-foundry/#/chapter/larger-programs/2) | Add | Which state can main name directly, and which stays inside counter.c? |
| [9.3 Include guards and the preprocessor](https://snowch.github.io/c-foundry/#/chapter/larger-programs/3) | Keep text/output | The include guard is a short literal preprocessor pattern; retain the real header instead of another build-stage chart. |
| [9.4 Function pointers and callbacks](https://snowch.github.io/c-foundry/#/chapter/larger-programs/4) | Keep text/output | The callback parameter and calls are visible in the compact example; follow the function signature directly. |
| [9.5 Interfaces, ownership contracts, and error reporting](https://snowch.github.io/c-foundry/#/chapter/larger-programs/5) | Keep text/output | The interface signature, ownership contract and returned status are the actual reference; no additional state diagram is needed. |
| [10.1 Text and binary file I/O](https://snowch.github.io/c-foundry/#/chapter/files-bytes/1) | Keep text/output | The write, reposition and read calls plus actual bytes demonstrate stream sequencing; later stream-error work makes its conditions explicit. |
| [10.2 Fixed-width integers, bitwise operations, and masks](https://snowch.github.io/c-foundry/#/chapter/files-bytes/2) | Add | Which bit changes when the code clears bit 2? |
| [10.3 Endianness and explicit serialization](https://snowch.github.io/c-foundry/#/chapter/files-bytes/3) | Retain | The same unsigned value can be encoded independently of host layout. |
| [10.4 Undefined behavior, assertions, and debugging](https://snowch.github.io/c-foundry/#/chapter/files-bytes/4) | Keep text/output | The assertion and invalid-operation explanation require code evidence; a success path could imply undefined behavior is predictable. |
| [10.5 Testing, sanitizers, portability, and browser runtime limits](https://snowch.github.io/c-foundry/#/chapter/files-bytes/5) | Keep text/output | The check output and stated tool limits are clearer than a graphic suggesting safety is proved. |
| [10.6 A portable binary record format](https://snowch.github.io/c-foundry/#/chapter/files-bytes/6) | Replace | Where do the decoder’s version, ID, and score come from? |
| [10.7 Optional lab: Debugging C with GDB](https://snowch.github.io/c-foundry/#/chapter/files-bytes/7) | Keep text/output | The optional GDB lab already exposes source, breakpoint and variable state in the debugger; use that genuine view. |

### Part 3: Learn to reason about algorithms

| Lesson | Decision | Learner benefit or reason |
| --- | --- | --- |
| [11.1 Input size and counting work](https://snowch.github.io/c-foundry/#/chapter/big-o/1) | Retain | This search trace illustrates linear growth versus logarithmic growth. |
| [11.2 O, Θ, and Ω notation](https://snowch.github.io/c-foundry/#/chapter/big-o/2) | Keep text/output | The inequalities and definitions distinguish upper, lower and tight bounds; avoid another growth graphic being mistaken for a proof. |
| [11.3 Constant, logarithmic, linear, linearithmic, and quadratic growth](https://snowch.github.io/c-foundry/#/chapter/big-o/3) | Retain | This search trace illustrates linear growth versus logarithmic growth. |
| [11.4 Best, average, and worst cases](https://snowch.github.io/c-foundry/#/chapter/big-o/4) | Keep text/output | The concrete inputs and comparison counts already distinguish cases without implying a universal average distribution. |
| [11.5 Time, auxiliary space, and amortized analysis](https://snowch.github.io/c-foundry/#/chapter/big-o/5) | Keep text/output | The stated total work and storage counts support amortized reasoning; capacity already has a figure in lists/1. |
| [11.6 Loop invariants and correctness arguments](https://snowch.github.io/c-foundry/#/chapter/big-o/6) | Keep text/output | The invariant and before/after reasoning are the learning evidence; a trace alone cannot establish correctness. |
| [11.7 Predict growth before measuring it](https://snowch.github.io/c-foundry/#/chapter/big-o/7) | Retain | This search trace illustrates linear growth versus logarithmic growth. |
| [12.1 Linear search](https://snowch.github.io/c-foundry/#/chapter/searching/1) | Keep text/output | A linear traversal is explicit in the short loop and count output; save the range picture for binary search. |
| [12.2 Binary search and its sorted-input requirement](https://snowch.github.io/c-foundry/#/chapter/searching/2) | Retain | When the middle value is too small, all earlier values are too small as well. |
| [12.3 Inclusive versus half-open search intervals](https://snowch.github.io/c-foundry/#/chapter/searching/3) | Retain | For [2, 5), the candidate indices are 2, 3, and 4. |
| [12.4 Lower bounds, upper bounds, and duplicate values](https://snowch.github.io/c-foundry/#/chapter/searching/4) | Retain | Lower bound is the first not-less value; upper bound is the first greater value. |
| [12.5 Searching a sorted record collection](https://snowch.github.io/c-foundry/#/chapter/searching/5) | Keep text/output | Reuse the sorted-range concepts from lessons 2–4 while inspecting actual record IDs; another search diagram would repeat them. |
| [13.1 Selection sort and insertion sort](https://snowch.github.io/c-foundry/#/chapter/sorting/1) | Keep text/output | A shared source stepper follows the first minimum swap and the first insertion on separate copies. |
| [13.2 Merge sort](https://snowch.github.io/c-foundry/#/chapter/sorting/2) | Retain | A small illustrative merge and a source stepper show how two sorted inputs form one sorted output. |
| [13.3 Quicksort and pivot selection](https://snowch.github.io/c-foundry/#/chapter/sorting/3) | Add | Which regions still need sorting after the first partition? |
| [13.4 Stability, in-place algorithms, and memory costs](https://snowch.github.io/c-foundry/#/chapter/sorting/4) | Replace | After sorting by key, does tag A still come before tag C? |
| [13.5 Using qsort safely](https://snowch.github.io/c-foundry/#/chapter/sorting/5) | Keep text/output | The comparator signature and three-way result need exact C syntax, not another sorting picture. |
| [13.6 Comparisons, moves, and input order](https://snowch.github.io/c-foundry/#/chapter/sorting/6) | Keep text/output | The counted comparisons and moves are already the comparison display; do not replace them with a timing-like graphic. |
| [14.1 Base cases and recursive progress](https://snowch.github.io/c-foundry/#/chapter/recursion/1) | Replace with source steps | Follow the active visit invocations from entry through return. |
| [14.2 Drawing the call stack](https://snowch.github.io/c-foundry/#/chapter/recursion/2) | Replace with source steps | Follow the active visit invocations from entry through return. |
| [14.3 Recursive versus iterative implementations](https://snowch.github.io/c-foundry/#/chapter/recursion/3) | Keep text/output | The side-by-side implementations and equal results already support the comparison; call storage is pictured in lesson 1. |
| [14.4 Recursion trees and simple recurrences](https://snowch.github.io/c-foundry/#/chapter/recursion/4) | Retain | For eight elements, four depths contain fifteen calls and eight leaves. |
| [14.5 Recursive directory-like tree traversal](https://snowch.github.io/c-foundry/#/chapter/recursion/5) | Keep text/output | The indented directory-like output is already a tree visualization with names and depth. |
| [15.1 Brute force and backtracking](https://snowch.github.io/c-foundry/#/chapter/strategies/1) | Keep text/output | Source steps show the three entered calls of the successful subset and the short-circuited alternatives. |
| [15.2 Greedy choices and counterexamples](https://snowch.github.io/c-foundry/#/chapter/strategies/2) | Keep text/output | The greedy counterexample is a short numerical comparison; the dependency choice gets a diagram in the next lesson. |
| [15.3 Bottom-up dynamic programming](https://snowch.github.io/c-foundry/#/chapter/strategies/3) | Add | Which last coin gives the fewest coins for amount 6? |
| [15.4 One-dimensional and two-dimensional state](https://snowch.github.io/c-foundry/#/chapter/strategies/4) | Retain | For the unchanged 3×3 grid, the last cell receives three paths from each predecessor. |
| [15.5 0/1 knapsack and update order](https://snowch.github.io/c-foundry/#/chapter/strategies/5) | Retain | One item of weight two and value three can contribute at most once in the 0/1 problem. |

### Part 4: Build data structures in C

| Lesson | Decision | Learner benefit or reason |
| --- | --- | --- |
| [16.1 Capacity growth and amortized append](https://snowch.github.io/c-foundry/#/chapter/lists/1) | Replace with source steps | Follow length, capacity and live values through appends. |
| [16.2 Singly and doubly linked lists](https://snowch.github.io/c-foundry/#/chapter/lists/2) | Replace with source steps | Follow the four link assignments or the incoming pointer used for removal. |
| [16.3 Insertion, removal, and traversal](https://snowch.github.io/c-foundry/#/chapter/lists/3) | Replace with source steps | Follow the four link assignments or the incoming pointer used for removal. |
| [16.4 Ownership and iterator invalidation](https://snowch.github.io/c-foundry/#/chapter/lists/4) | Replace with a table | Compare saved-reference validity after edits and allocation changes. |
| [16.5 Locality, memory overhead, and operation costs](https://snowch.github.io/c-foundry/#/chapter/lists/5) | Keep text/output | The storage/cost discussion explicitly separates operation counts from hardware timing; a locality cartoon would not measure a cache effect. |
| [17.1 Array-backed stack operations](https://snowch.github.io/c-foundry/#/chapter/queues/1) | Revise | After adding 10 then 20, which item leaves first? |
| [17.2 Circular buffers](https://snowch.github.io/c-foundry/#/chapter/queues/2) | Replace with source steps | Follow the actual occupied slots, head, count and logical order. |
| [17.3 Bounded queue rejection](https://snowch.github.io/c-foundry/#/chapter/queues/3) | Keep text/output | The Boolean rejection and count values expose overflow/underflow directly; the ring positions are already pictured in lesson 2. |
| [17.4 Bracket matching](https://snowch.github.io/c-foundry/#/chapter/queues/4) | Add source steps | Follow the first mismatch and the two unmatched openers. |
| [17.5 Expression evaluation](https://snowch.github.io/c-foundry/#/chapter/queues/5) | Replace with source steps | Why does the minus token compute 8 − 3 rather than 3 − 8? |
| [18.1 Hash functions for integers and strings](https://snowch.github.io/c-foundry/#/chapter/hash-tables/1) | Keep text/output | The code computes an actual hash value; a decorative bucket picture would not explain that arithmetic. |
| [18.2 Separate chaining and open addressing](https://snowch.github.io/c-foundry/#/chapter/hash-tables/2) | Retain | A collision policy decides where the second key goes. |
| [18.3 Collisions, load factor, and resizing](https://snowch.github.io/c-foundry/#/chapter/hash-tables/3) | Replace with source steps | Follow actual reinsertion under the changed capacity. |
| [18.4 Deletion and tombstones](https://snowch.github.io/c-foundry/#/chapter/hash-tables/4) | Replace with source steps | Track the deleted slot and surviving lookup. |
| [18.5 Average versus worst-case complexity](https://snowch.github.io/c-foundry/#/chapter/hash-tables/5) | Keep text/output | The probe counts and collision assumptions are the relevant evidence; existing collision figures cover the spatial relationship. |
| [18.6 A word-frequency index](https://snowch.github.io/c-foundry/#/chapter/hash-tables/6) | Keep text/output | The source steps follow actual occupied slots, repeated words, ownership and rehash. |
| [19.1 Binary trees and traversals](https://snowch.github.io/c-foundry/#/chapter/trees-heaps/1) | Keep text/output | Follow the actual inorder source steps and compare real preorder and postorder outputs. |
| [19.2 Binary search trees](https://snowch.github.io/c-foundry/#/chapter/trees-heaps/2) | Retain | For this tree, smaller keys go left and larger keys go right. |
| [19.3 Why balancing matters](https://snowch.github.io/c-foundry/#/chapter/trees-heaps/3) | Add | How many node levels must a root-to-leaf path cross? |
| [19.4 Rotations and a balanced-tree implementation](https://snowch.github.io/c-foundry/#/chapter/trees-heaps/4) | Add | How does inserting 2 rebalance the keys 3, 1, 2? |
| [19.5 Binary heaps and priority queues](https://snowch.github.io/c-foundry/#/chapter/trees-heaps/5) | Source steps or table | Follow the actual heap operations and the scheduler’s priority/sequence rule. |
| [19.6 A task scheduler](https://snowch.github.io/c-foundry/#/chapter/trees-heaps/6) | Source steps or table | Follow the actual heap operations and the scheduler’s priority/sequence rule. |
| [20.1 Adjacency matrices and adjacency lists](https://snowch.github.io/c-foundry/#/chapter/graphs/1) | Replace with source steps or table | Use the exact graph and actual neighbor or queue state for this lesson. |
| [20.2 Breadth-first and depth-first search](https://snowch.github.io/c-foundry/#/chapter/graphs/2) | Replace with source steps or table | Use the exact graph and actual neighbor or queue state for this lesson. |
| [20.3 Connected components and cycle detection](https://snowch.github.io/c-foundry/#/chapter/graphs/3) | Keep text/output | The graph topology already appears in this chapter; the component/cycle result and visited checks are the new evidence. |
| [20.4 Topological sorting](https://snowch.github.io/c-foundry/#/chapter/graphs/4) | Replace with source steps or table | Use the exact graph and actual neighbor or queue state for this lesson. |
| [20.5 Dijkstra’s shortest-path algorithm](https://snowch.github.io/c-foundry/#/chapter/graphs/5) | Add | Why are the final distances to vertices 2 and 3 smaller than the first candidates? |
| [20.6 Route finding with a priority queue](https://snowch.github.io/c-foundry/#/chapter/graphs/6) | Source steps | Follow the pending distances, parent updates and stale candidates. |

### Part 5: Build TinyDB

| Lesson | Decision | Learner benefit or reason |
| --- | --- | --- |
| [21.1 Records, tables, schemas, and keys](https://snowch.github.io/c-foundry/#/chapter/database-foundations/1) | Retain | Capacity describes available slots; count describes rows actually stored. |
| [21.2 Storage, indexes, and query execution](https://snowch.github.io/c-foundry/#/chapter/database-foundations/2) | Replace with source steps | Follow the actual ID scan and physical row positions. |
| [21.3 Designing a deliberately small database](https://snowch.github.io/c-foundry/#/chapter/database-foundations/3) | Keep text/output | The feature boundary is a scope contract, not a data flow; a larger architecture picture could imply unsupported SQL behavior. |
| [21.4 Building a command loop](https://snowch.github.io/c-foundry/#/chapter/database-foundations/4) | Keep text/output | The prompt, command and response are already an interaction trace; keep the executable command loop primary. |
| [21.5 Defining behavior and writing acceptance tests](https://snowch.github.io/c-foundry/#/chapter/database-foundations/5) | Keep text/output | The acceptance checks explicitly define behavior; a success diagram would add no evidence of correctness. |
| [22.1 Representing rows with structs](https://snowch.github.io/c-foundry/#/chapter/tables/1) | Retain | Capacity describes available slots; count describes rows actually stored. |
| [22.2 Inserting and selecting records](https://snowch.github.io/c-foundry/#/chapter/tables/2) | Retain | Capacity describes available slots; count describes rows actually stored. |
| [22.3 Duplicate IDs and capacity limits](https://snowch.github.io/c-foundry/#/chapter/tables/3) | Retain | Capacity describes available slots; count describes rows actually stored. |
| [22.4 Updating and deleting rows](https://snowch.github.io/c-foundry/#/chapter/tables/4) | Keep text/output | Follow each actual update, shift and count change in source steps. |
| [22.5 A working in-memory database](https://snowch.github.io/c-foundry/#/chapter/tables/5) | Keep text/output | Use the integrated command loop and actual table output to combine the preceding operations rather than add another overview. |
| [23.1 Tokens, keywords, identifiers, and literals](https://snowch.github.io/c-foundry/#/chapter/parsing/1) | Keep text/output | The token-kind/text output is already a structured representation of lexical input. |
| [23.2 Whitespace, quoted strings, and malformed input](https://snowch.github.io/c-foundry/#/chapter/parsing/2) | Keep text/output | The quoted input and rejection output directly expose the boundary; retain exact characters instead of an approximate string drawing. |
| [23.3 A small SQL grammar](https://snowch.github.io/c-foundry/#/chapter/parsing/3) | Add | Where may the optional WHERE clause appear? |
| [23.4 Building a statement representation](https://snowch.github.io/c-foundry/#/chapter/parsing/4) | Retain | Parsing syntax is different from validating and executing it. |
| [23.5 Clear syntax and validation errors](https://snowch.github.io/c-foundry/#/chapter/parsing/5) | Keep text/output | The syntax/validation status and location are the evidence to inspect; a branch graphic would repeat the error categories. |
| [24.1 Table scans](https://snowch.github.io/c-foundry/#/chapter/execution/1) | Keep text/output | The scanned rows and comparison loop are directly visible; the shared query pipeline already locates a scan. |
| [24.2 Filtering with WHERE](https://snowch.github.io/c-foundry/#/chapter/execution/2) | Keep text/output | The predicate and matched rows show filtering directly without another data-flow panel. |
| [24.3 Selecting columns](https://snowch.github.io/c-foundry/#/chapter/execution/3) | Keep text/output | The emitted field names and values demonstrate projection directly. |
| [24.4 Ordering and limiting results](https://snowch.github.io/c-foundry/#/chapter/execution/4) | Add | Which two records survive ORDER BY score LIMIT 2? |
| [24.5 Simple aggregation](https://snowch.github.io/c-foundry/#/chapter/execution/5) | Keep text/output | The counts and sums are the aggregate summary; the short accumulator loop explains the transition without a second model. |
| [24.6 Separating parsing, validation, and execution](https://snowch.github.io/c-foundry/#/chapter/execution/6) | Retain | Parsing syntax is different from validating and executing it. |
| [25.1 Encoding a file header and schema](https://snowch.github.io/c-foundry/#/chapter/persistence/1) | Retain | The course format uses an explicit eight-byte header before the rows. |
| [25.2 Serializing rows without dumping raw structs](https://snowch.github.io/c-foundry/#/chapter/persistence/2) | Retain | The same unsigned value can be encoded independently of host layout. |
| [25.3 Reading and writing fixed-size pages](https://snowch.github.io/c-foundry/#/chapter/persistence/3) | Keep text/output | The file offset calculation and page-sized read are the concrete evidence; page structure is pictured in the next chapter. |
| [25.4 Building a pager abstraction](https://snowch.github.io/c-foundry/#/chapter/persistence/4) | Keep text/output | The pager API and calls expose the abstraction; cache hit/miss gets its own exact request-state table in pages/5. |
| [25.5 Browser-backed files, import, and export](https://snowch.github.io/c-foundry/#/chapter/persistence/5) | Keep text/output | Import/export controls and actual files are the task; a host-storage chart could overstate durability. |
| [25.6 Testing truncated and corrupt input](https://snowch.github.io/c-foundry/#/chapter/persistence/6) | Add | What happens to the existing Keep row when the load fails? |

### Part 6: Make the database faster and more reliable

| Lesson | Decision | Learner benefit or reason |
| --- | --- | --- |
| [26.1 Page IDs, headers, and record offsets](https://snowch.github.io/c-foundry/#/chapter/pages/1) | Replace with fitted example | Exact starter offsets and directory state rather than unrelated illustrative ranges. |
| [26.2 Fixed-length and variable-length records](https://snowch.github.io/c-foundry/#/chapter/pages/2) | Fitted comparison table | Compare fixed and variable payload sizes with metadata explicitly excluded. |
| [26.3 Slotted pages](https://snowch.github.io/c-foundry/#/chapter/pages/3) | Replace with fitted example | Exact starter offsets and directory state rather than unrelated illustrative ranges. |
| [26.4 Free space and deleted records](https://snowch.github.io/c-foundry/#/chapter/pages/4) | Replace with fitted example | Exact starter offsets and directory state rather than unrelated illustrative ranges. |
| [26.5 A bounded page cache](https://snowch.github.io/c-foundry/#/chapter/pages/5) | Replace with fitted example | Exact requests, resident frames, and modeled backing reads/writes. |
| [26.6 Inspecting a validated in-memory page](https://snowch.github.io/c-foundry/#/chapter/pages/6) | Keep text/output | The worked program already prints a visual slot/offset map; a static duplicate would hide the actual inspector output. |
| [27.1 Why databases use page-oriented trees](https://snowch.github.io/c-foundry/#/chapter/bplus-trees/1) | Keep text/output | The fitted directory table and actual insertion-only split count explain fanout. |
| [27.2 Leaf pages and internal pages](https://snowch.github.io/c-foundry/#/chapter/bplus-trees/2) | Add | Which leaf does the routing rule choose for key 5? |
| [27.3 Searching and ordered traversal](https://snowch.github.io/c-foundry/#/chapter/bplus-trees/3) | Keep text/output | The actual point lookup and unchanged-output evidence follow the root-routing figure in lesson 2. |
| [27.4 Inserting keys and splitting pages](https://snowch.github.io/c-foundry/#/chapter/bplus-trees/4) | Retain fitted split | Exact first split: five entries become two in the left leaf and three in the right leaf. |
| [27.5 Range queries and linked leaves](https://snowch.github.io/c-foundry/#/chapter/bplus-trees/5) | Replace with range table | Follow actual ordered key/value pairs across three linked leaves. |
| [27.6 Deletion, redistribution, and merging](https://snowch.github.io/c-foundry/#/chapter/bplus-trees/6) | Add | Why do these two deletions leave one leaf? |
| [28.1 Table scans versus index lookups](https://snowch.github.io/c-foundry/#/chapter/planning/1) | Fitted estimate table | Exact crossover and tie using distinct matched data pages. |
| [28.2 Simple cost estimates and selectivity](https://snowch.github.io/c-foundry/#/chapter/planning/2) | Keep text/output | Separate numeric estimate and actual correlated-score table. |
| [28.3 Index-assisted filtering and ordering](https://snowch.github.io/c-foundry/#/chapter/planning/3) | Keep text/output | Inspect the indexed results against the scan result; the chapter already has access-path and pipeline figures. |
| [28.4 Implementing EXPLAIN](https://snowch.github.io/c-foundry/#/chapter/planning/4) | Keep fitted output | Both candidate estimates and the chosen pure plan are explicit; no query executes. |
| [28.5 Measuring page reads and comparisons](https://snowch.github.io/c-foundry/#/chapter/planning/5) | Keep text/output | Actual logical row/index/cache counters in an explicitly modeled page table. |
| [28.6 Optional: nested-loop joins](https://snowch.github.io/c-foundry/#/chapter/planning/6) | Keep text/output | Actual candidate-pair matrix plus one-to-many index equality and separate costs. |
| [29.1 Atomicity, consistency, isolation, and durability](https://snowch.github.io/c-foundry/#/chapter/recovery/1) | Fitted example table | Actual original transaction state, writer admission or stream readback boundaries. |
| [29.2 A single-writer transaction model](https://snowch.github.io/c-foundry/#/chapter/recovery/2) | Fitted example table | Actual original transaction state, writer admission or stream readback boundaries. |
| [29.3 BEGIN, COMMIT, and ROLLBACK](https://snowch.github.io/c-foundry/#/chapter/recovery/3) | Fitted example table | Actual original transaction state, writer admission or stream readback boundaries. |
| [29.4 Write-ahead logging](https://snowch.github.io/c-foundry/#/chapter/recovery/4) | Fitted example table | Actual original transaction state, writer admission or stream readback boundaries. |
| [29.5 Recovery after an interrupted write](https://snowch.github.io/c-foundry/#/chapter/recovery/5) | Retain fitted replay | Exact committed 10, pending 99 and prefix visibility boundary. |
| [29.6 Browser storage guarantees and their limits](https://snowch.github.io/c-foundry/#/chapter/recovery/6) | Keep text/output | Storage guarantees and missing guarantees are claims to read explicitly; no diagram can make this model establish host crash durability. |
| [30.1 End-to-end SQL tests](https://snowch.github.io/c-foundry/#/chapter/ship/1) | Keep text/output | Acceptance output records real checks; a pass/fail graphic would duplicate the report. |
| [30.2 Property tests and fuzzing the parser](https://snowch.github.io/c-foundry/#/chapter/ship/2) | Keep text/output | Seeds, generated inputs and failures are the useful evidence; a diagram must not suggest exhaustive fuzz coverage. |
| [30.3 Fault injection and recovery tests](https://snowch.github.io/c-foundry/#/chapter/ship/3) | Fitted prefix table | Exact independently checked prefix values and status boundaries. |
| [30.4 Counting scan work before benchmarking](https://snowch.github.io/c-foundry/#/chapter/ship/4) | Keep actual counts | Instrumented search comparisons on initialized arrays; no fabricated timing curve. |
| [30.5 Memory and resource audits](https://snowch.github.io/c-foundry/#/chapter/ship/5) | Keep text/output | The resource checks and cleanup paths are explicit in code; existing lifetime figures cover the core relationship. |
| [30.6 File-format documentation and compatibility](https://snowch.github.io/c-foundry/#/chapter/ship/6) | Keep text/output | The format specification is already a byte-level reference; retain exact version and field rules. |
| [30.7 Exportable database files and a browser demonstration](https://snowch.github.io/c-foundry/#/chapter/ship/7) | Keep text/output | The exported file and reloaded rows are directly inspectable through the working interface. |
| [30.8 Optional workshop: Repair a broken TinyDB with GDB](https://snowch.github.io/c-foundry/#/chapter/ship/8) | Keep text/output | The repair workshop already uses GDB to reveal the real broken state; retain the debugger as the visual tool. |

### Part 7: Writing portable C

| Lesson | Decision | Learner benefit or reason |
| --- | --- | --- |
| [31.1 C89/C90, C99, C11, C17, and C23](https://snowch.github.io/c-foundry/#/chapter/standards-evolution/1) | Keep text/output | The named revisions and feature guards are the reference; a date timeline would not change the portability decision. |
| [31.2 Language standards versus compiler extensions](https://snowch.github.io/c-foundry/#/chapter/standards-evolution/2) | Keep text/output | Compiler mode and accepted/rejected constructs provide direct evidence; facility selection has an existing figure in lesson 3. |
| [31.3 Choosing a baseline and checking feature support](https://snowch.github.io/c-foundry/#/chapter/standards-evolution/3) | Retain | A supported language mode and an available library API are separate checks. |
| [32.1 Defined, implementation-defined, unspecified, and undefined behavior](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/1) | Retain | Only the unsigned result is defined to wrap modulo its type’s range. |
| [32.2 Integer representation, alignment, object lifetime, and aliasing](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/2) | Keep text/output | Keep the distinct alignment/lifetime/aliasing rules explicit rather than suggest one universal byte layout. |
| [32.3 Why code can behave differently under optimization](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/3) | Keep text/output | The same defined program under two builds is the evidence; no picture can assign a stable result to undefined behavior. |
| [32.4 Signed/unsigned comparisons and integer promotions](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/4) | Add | Which conversion turns −1 into an unsigned value, and which turns 260 into 4? |
| [32.5 Narrowing conversions and range-checked casts](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/5) | Retain | A defined conversion can still violate the application’s input policy. |
| [32.6 Checked addition, subtraction, and multiplication](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/6) | Retain | Only the unsigned result is defined to wrap modulo its type’s range. |
| [32.7 Division, remainder, and negating INT_MIN](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/7) | Keep text/output | The exact division, remainder and INT_MIN guards need arithmetic bounds, not another generic overflow diagram. |
| [32.8 Floating-point rounding, cancellation, and tolerances](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/8) | Keep text/output | The printed rounded values and tolerance formula are the comparison; a number line would introduce scale without resolving the error test. |
| [32.9 NaN, infinity, and finite numeric input](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/9) | Retain | The finite/nonfinite branch matches the actual parser and preserved output; the reading separately covers range and complete-field checks. |
| [32.10 Floating-point underflow, subnormals, and range errors](https://snowch.github.io/c-foundry/#/chapter/c-guarantees/10) | Retain | Binary64 gradual underflow extends below DBL_MIN without unsigned-style wraparound. |
| [33.1 Standard library versus operating-system APIs](https://snowch.github.io/c-foundry/#/chapter/portable-c/1) | Retain | The same data contract can have different storage adapters. |
| [33.2 Fixed-width types, endianness, and binary compatibility](https://snowch.github.io/c-foundry/#/chapter/portable-c/2) | Retain | The same unsigned value can be encoded independently of host layout. |
| [33.3 Feature detection and conditional compilation](https://snowch.github.io/c-foundry/#/chapter/portable-c/3) | Retain | A supported language mode and an available library API are separate checks. |
| [33.4 A portable core and explicit host adapters](https://snowch.github.io/c-foundry/#/chapter/portable-c/4) | Retain | The same data contract can have different storage adapters. |
| [33.5 Text and binary streams, LF and CRLF](https://snowch.github.io/c-foundry/#/chapter/portable-c/5) | Retain | The precise byte model distinguishes LF, CRLF and lone CR; the helper requires an already complete field. |
| [33.6 Paths, filenames, case, and bounded construction](https://snowch.github.io/c-foundry/#/chapter/portable-c/6) | Keep text/output | The bounded path construction and rejection status directly show the contract; no universal filesystem layout is assumed. |
| [33.7 Encodings, locale, and safe byte classification](https://snowch.github.io/c-foundry/#/chapter/portable-c/7) | Retain | The six-byte UTF-8 model groups the two octets of é while distinguishing single-byte C-locale classification from Unicode decoding. |
| [33.8 Bounded records and reliable numeric parsing](https://snowch.github.io/c-foundry/#/chapter/portable-c/8) | Keep text/output | The accepted/rejected text and numeric range checks are the useful representation; retain exact parsing conditions. |
| [33.9 Stream errors, EOF, and saved positions](https://snowch.github.io/c-foundry/#/chapter/portable-c/9) | Keep text/output | The return counts, EOF/error flags and saved positions are already the evidence to compare. |
| [34.1 Auditing assumptions about types and memory](https://snowch.github.io/c-foundry/#/chapter/hardening-tinydb/1) | Retain | The model shows the division guard before multiplying, with separate zero and allocation-failure policies. |
| [34.2 Versioning the database format](https://snowch.github.io/c-foundry/#/chapter/hardening-tinydb/2) | Replace with verified reader compatibility table | The source and prose identify exact header offsets; compare actual reader acceptance policies and preserved output. |
| [34.3 Multiple compilers and warning settings](https://snowch.github.io/c-foundry/#/chapter/hardening-tinydb/3) | Keep text/output | Compiler diagnostics and build flags are the real comparison; no diagram can substitute for those reports. |
| [34.4 Sanitizers and portability checks](https://snowch.github.io/c-foundry/#/chapter/hardening-tinydb/4) | Keep text/output | The tool output and its limitations are explicit; avoid suggesting passing checks prove portability or safety. |
| [34.5 Audit and exchange TinyDB files across platforms](https://snowch.github.io/c-foundry/#/chapter/hardening-tinydb/5) | Retain | The same data contract can have different storage adapters. |

### Part 8: Concurrency in C

| Lesson | Decision | Learner benefit or reason |
| --- | --- | --- |
| [35.1 Concurrency versus parallelism](https://snowch.github.io/c-foundry/#/chapter/threads/1) | Keep text/output | Worker results and joins establish completion; a parallel-lanes graphic could incorrectly imply simultaneous execution or speedup. |
| [35.2 Thread lifetimes and shared memory](https://snowch.github.io/c-foundry/#/chapter/threads/2) | Retain | The Job scope and join are visible in the short code; the course already pictures object lifetime and copied pointers. |
| [35.3 Data races and reproducible interleavings](https://snowch.github.io/c-foundry/#/chapter/threads/3) | Replace with exact ordering table | Compare the barrier-enforced split snapshots and complete locked increments; this is not a scheduler trace. |
| [36.1 Mutexes and condition variables](https://snowch.github.io/c-foundry/#/chapter/coordination/1) | Retain | Every participating access must follow the same locking contract. |
| [36.2 Producer–consumer queues](https://snowch.github.io/c-foundry/#/chapter/coordination/2) | Replace with exact state table | Both offer and take depend on open/full/empty state; closed and empty returns without changing output. |
| [36.3 Lock ordering, deadlocks, and starvation](https://snowch.github.io/c-foundry/#/chapter/coordination/3) | Retain | Both threads can wait forever while retaining the lock the other needs. |
| [37.1 Atomic operations and happens-before relationships](https://snowch.github.io/c-foundry/#/chapter/atomics/1) | Replace with actual counter table | Compare relaxed and seq_cst totals without implying publication of another object. The release/acquire model belongs to 37.3. |
| [37.2 Sequential consistency first](https://snowch.github.io/c-foundry/#/chapter/atomics/2) | Add exact order table | Distinguish permitted total orders from actual finite SC trials and the impossible pair. |
| [37.3 Acquire/release through concrete examples](https://snowch.github.io/c-foundry/#/chapter/atomics/3) | Retain | The acquiring load must observe the value from the releasing store. |
| [37.4 Why volatile does not provide thread synchronization](https://snowch.github.io/c-foundry/#/chapter/atomics/4) | Keep text/output | The local volatile and shared atomic output distinguish their roles; an interleaving picture must not imply volatile provides synchronization. |
| [38.1 C11 threading facilities versus POSIX threads](https://snowch.github.io/c-foundry/#/chapter/concurrent-storage/1) | Keep text/output | The C11 return values and API names are the contract; a diagram could suggest C11 and POSIX handles are interchangeable. |
| [38.2 A bounded work queue](https://snowch.github.io/c-foundry/#/chapter/concurrent-storage/2) | Replace with actual copy table | Show caller 7→9, independent slot values, closed rejection and FIFO drain. |
| [38.3 A single writer processing requests](https://snowch.github.io/c-foundry/#/chapter/concurrent-storage/3) | Retain | A single writer can own database mutations while callers submit work. |
| [38.4 Shutdown, cancellation, and concurrency testing](https://snowch.github.io/c-foundry/#/chapter/concurrent-storage/4) | Add | What must finish between closing the queue and destroying its locks? |

### Advanced TinyDB (historical Part 9; reordered Part 10; current Part 11)

Historical lesson numbers in this decision table identify the original audit; the route links identify the current lessons.

| Lesson | Decision | Learner benefit or reason |
| --- | --- | --- |
| [39.1 Request scheduling](https://snowch.github.io/c-foundry/#/chapter/multi-client/1) | Retain | A single writer can own database mutations while callers submit work. |
| [39.2 Transaction boundaries](https://snowch.github.io/c-foundry/#/chapter/multi-client/2) | Replace with exact session state table | Show all four fields and wrong-session preservation, owner commit and next-session rollback. |
| [39.3 Contention and backpressure](https://snowch.github.io/c-foundry/#/chapter/multi-client/3) | Replace with actual admission policy table | Distinguish immediate full, deadline, closed rejection and immediate space; preserve existing IDs. |
| [40.1 Reader/writer locking](https://snowch.github.io/c-foundry/#/chapter/isolation/1) | Add | Can a reader observe the state between the two field updates? |
| [40.2 Lost updates and inconsistent reads](https://snowch.github.io/c-foundry/#/chapter/isolation/2) | Replace with exact version table | Show first commit, stale rejection/preservation, and separately labeled refresh edit. |
| [40.3 Defining and testing an isolation contract](https://snowch.github.io/c-foundry/#/chapter/isolation/3) | Retain | Creation is inclusive; deletion is exclusive in this model. |
| [41.1 Snapshot reads](https://snowch.github.io/c-foundry/#/chapter/snapshots/1) | Revise | Exact interval lookup at 0, 2 and 3; missing output preserved. |
| [41.2 An introduction to MVCC](https://snowch.github.io/c-foundry/#/chapter/snapshots/2) | Revise | Show all five actual visibility, lookup and output rows; separate the gap edit. |
| [41.3 Visibility rules and reclaiming old versions](https://snowch.github.io/c-foundry/#/chapter/snapshots/3) | Revise | Derive the horizon from actual active readers and demonstrate stale handle rejection after reuse. |
| [42.1 Extending the write-ahead log](https://snowch.github.io/c-foundry/#/chapter/maintenance/1) | Revise | Compare exact complete, repeat, open, gap and duplicate statuses and retained checkpoint. |
| [42.2 Checkpoints and log truncation](https://snowch.github.io/c-foundry/#/chapter/maintenance/2) | Retain | Log retirement depends on persisted state and the readers that still need it. |
| [42.3 Free-page reuse, compaction, and integrity checking](https://snowch.github.io/c-foundry/#/chapter/maintenance/3) | Add exact guard table | Root reachability, snapshot and WAL pins prevent reuse; new generation rejects the old handle. |
| [43.1 Joins, composite indexes, and prepared statements](https://snowch.github.io/c-foundry/#/chapter/richer-queries/1) | Add exact result table | Include distinct order identities, composite keys and missing match. |
| [43.2 Better statistics and query planning](https://snowch.github.io/c-foundry/#/chapter/richer-queries/2) | Revise | Show actual original, stale and refreshed frequency after mutation. |
| [43.3 Explaining and measuring execution choices](https://snowch.github.io/c-foundry/#/chapter/richer-queries/3) | Replace with exact result table | Compare complete canonical pair identities including duplicates, missing and cross-tenant cases before work counts. |
| [44.1 Concurrent workloads and contention measurements](https://snowch.github.io/c-foundry/#/chapter/reliability/1) | Keep text/output | Measured counters and stated scheduling limits are the evidence; do not draw illustrative timing as multicore performance. |
| [44.2 Cache behavior and allocation costs](https://snowch.github.io/c-foundry/#/chapter/reliability/2) | Replace with fitted example | Exact requests, resident frames, and modeled backing reads/writes. |
| [44.3 Fault injection, fuzzing, and recovery testing](https://snowch.github.io/c-foundry/#/chapter/reliability/3) | Keep text/output | Named fault cases and recovery checks are concrete; existing recovery figures already distinguish committed work from incomplete tails. |

## Practice exercises

The 17 practice pages already contain an example or an optional illustration. Keep those displays and the executable editor primary rather than duplicating reading figures. The decision below covers each exercise.

| Practice | Decision |
| --- | --- |
| `hello` — Your first C program | Retain the source → program → console illustration; the first reading also has the build pipeline. |
| `loops` — Variables & loops | Retain the loop’s sum progression and actual console; a second loop diagram adds no new relationship. |
| `pointers` — Pointers & memory | Retain the step-through swap and target cells; it already contrasts pointer address and stored value. |
| `heap` — Allocate & release | Retain allocation/release ownership steps; the reading figures cover lifetime and reallocation failure. |
| `search` — Binary search | Retain the shrinking candidate range; it already shows discarded halves and comparisons. |
| `sort` — Insertion sort | Retain the step-through insertion example; separate readings now picture partitioning and tagged stability. |
| `merge-runs` — Merge two sorted runs | Show the original sorted runs and complete tagged output, including the order of equal keys. |
| `partition-values` — Partition around the last value | Show one valid partition and test the pivot boundary and preserved values. |
| `rows` — Your first database row | Retain the struct-to-row illustration and actual fields; this is the concrete representation task. |
| `query` — Insert & query rows | Retain the insert/scan illustration and actual table output; no larger database architecture is needed. |
| `numbers` — Calculate a total and a share | Retain the concrete total/share calculation; the new values/2 snapshot explains assignment without duplicating it here. |
| `guess` — Build a guessing game | Retain the guess-to-feedback example; the real lower/higher responses already reveal the branch. |
| `functions` — Build a rectangle calculator | Retain the rectangle input/result example; the function definition is directly inspectable. |
| `textstats` — Count characters and words | Retain the bounded text/count example; the new fgets figure supplies byte-level context in the reading. |
| `grow` — Build a growable int array | Retain the length/capacity snapshot; the allocation and vector readings already explain storage changes. |
| `records` — Update a record collection | Retain the before/after record update example; the valid-prefix figure explains which rows exist. |
| `arithmetic` — Build a checked integer calculator | Retain the accepted/rejected arithmetic example; numeric-boundary figures are linked through the reading sequence. |

## Verification and boundaries

The source/output checks establish whether the illustrated states match the unchanged examples. Responsive checks inspect phone, tablet and desktop layouts, both themes, text alternatives, one-figure placement and absence of page overflow. Existing source, predictions and explicit reading completion must survive opening a diagram. The `fgets` example is also run through the real C/WebAssembly toolchain.

The full catalogue and provenance are maintained in [concept-diagrams.md](concept-diagrams.md). Revisit these decisions if a starter program, prerequisite, format or UI control changes. In particular, intermediate partition/rotation states must not be presented as printed output; concurrency drawings must not imply measured parallelism; and database models must not imply host crash durability.

The later [visual-design review](visual-design-review.md) records the fixed-buffer redesign and the corresponding improvements to the other recent figures.

## SIMD programming in C (historical Part 10; now Part 9) — dedicated SIMD foundations

The original nine-part review above remains the historical record. For the
eight newly authored readings, the existing machine SIMD model, literal tables,
source traces and actual C output are more specific than a second generic
concept-diagram catalogue entry. The traces follow the original scalar source;
they are not instruction traces or timing measurements. These decisions extend
coverage to the current 48 chapters and 235 readings without changing the
historical concept-diagram placement inventory.

| Reading | Contextual decision |
|---|---|
| [45.1 Independent lanes and unsigned wrap](https://snowch.github.io/c-foundry/#/chapter/simd-lanes/1) | Keep the five-position literal table beside the actual scalar output; first and fourth modulo conversions are visible, and the fifth position is explicitly a tail. Link the existing machine SIMD model. |
| [45.2 Batch widths and leftover elements](https://snowch.github.io/c-foundry/#/chapter/simd-lanes/2) | The selected-width table and keyboard/touch source trace show complete batches, suffix and all written values. Width edits change the actual C output partition, not the result vector. |
| [46.1 From a scalar loop to target code](https://snowch.github.io/c-foundry/#/chapter/simd-compiler/1) | Inspect real compiler reports and assembly with the supplied commands. A static picture of hypothetical instructions would hide target-dependent decisions. |
| [46.2 Restricted pointers and valid overlap](https://snowch.github.io/c-foundry/#/chapter/simd-compiler/2) | Compare actual output arrays and the separate ordinary exact-alias call. Retain explicit restrict contract; avoid drawing or executing invalid aliases. |
| [47.1 Contiguous elements and safe bounds](https://snowch.github.io/c-foundry/#/chapter/simd-memory/1) | Use actual stride, pointer-distance and tail output. No drawn large aligned vector load should suggest permission to read beyond an object. |
| [47.2 Predicate masks and stable selection](https://snowch.github.io/c-foundry/#/chapter/simd-memory/2) | Use the source trace of mask construction, original positions and scalar tail after the learner prediction; test novel base and equality changes against independent expected values. |
| [48.1 Wide integer sum, minimum and maximum](https://snowch.github.io/c-foundry/#/chapter/simd-reductions/1) | Keep the full decimal literal results and empty contract; a bar chart could obscure an overflowed intermediate or absent extrema. |
| [48.2 Floating-point grouping and rounded results](https://snowch.github.io/c-foundry/#/chapter/simd-reductions/2) | Show the two actual parenthesized sums, target contract and explicit intermediate stores; no drawing suggests equality on untested targets. |

All four workshops extend their editable chapter source and independent check
rather than reusing a generic architecture animation.

## SIMD programming in C (Part 9) — SIMD applications

| Reading | Contextual decision |
|---|---|
| [49.1 Rows and contiguous columns](https://snowch.github.io/c-foundry/#/chapter/simd-layout/1) | Retain the concrete row/column C listing and actual target sizes rather than draw assumed padding. |
| [49.2 Blocking without padding reads](https://snowch.github.io/c-foundry/#/chapter/simd-layout/2) | Show exact block starts and scalar tail through actual output; a fixed-width diagram would obscure the edited width. |
| [50.1 Masks to stable row positions](https://snowch.github.io/c-foundry/#/chapter/simd-selection/1) | Use a six-step accessible source trace of the original two masks and scalar tail; relative lanes and original row indices are explicit and independently checked. |
| [50.2 Gather selected IDs and aggregate](https://snowch.github.io/c-foundry/#/chapter/simd-selection/2) | Retain literal gathered IDs, sum, count and invalid-index contract rather than a picture hiding order. |
| [51.1 A guarded x86-64 SSE2 predicate](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/1) | Use the actual conditional source, selected and forced portable results. A drawing cannot prove native instruction execution. |
| [51.2 NEON, Wasm SIMD and scalable vectors](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/2) | Explain compile-time features, fixed versus scalable width and the separate fallback. No untested target is depicted as executing. |
| [51.3 Optional AVX2 runtime dispatch](https://snowch.github.io/c-foundry/#/chapter/simd-dispatch/3) | Keep the actual full-batch bound, runtime feature gate and independent prefix output. No physical-device or speed claims. |

## Performance engineering — Part 10 (Package D1)

| Reading | Contextual decision |
|---|---|
| [46.1 Equivalent work before timing](https://snowch.github.io/c-foundry/#/chapter/perf-method/1) | Keep the explicit 3×4 value table and both actual C visit counts. No depiction of hardware speed. |
| [46.2 Verify repeated trials](https://snowch.github.io/c-foundry/#/chapter/perf-method/2) | Use the three literal illustrative records and reject incorrect work before summarizing; a chart could mislabel these as actual timing. |
| [46.3 Sizes and clock boundaries](https://snowch.github.io/c-foundry/#/chapter/perf-method/3) | Retain observable rejection and preserved outputs, including equal timestamps; no physical timer simulation. |
| [47.1 Compare equivalent C reductions](https://snowch.github.io/c-foundry/#/chapter/perf-compiler/1) | Use two complete C loops, the tail and actual compiler listings on the host, not a speculative assembly animation. |
| [47.2 Keep measured work observable](https://snowch.github.io/c-foundry/#/chapter/perf-compiler/2) | Retain the closed-form checksum and separate actual host harness. No generalized speed claim. |
| [48.1 Row, column and tiled order](https://snowch.github.io/c-foundry/#/chapter/perf-locality/1) | Use the responsive source trace and textual logical tile table; show every partial edge with What/Why and actual printed sequence. Not a hardware cache trace. |
| [48.2 Verify partial tiles and coverage](https://snowch.github.io/c-foundry/#/chapter/perf-locality/2) | Keep actual uniqueness, empty and invalid-tile checks; no picture suggesting permission to access padding. |

## Performance engineering — D2
| Lesson | Decision |
| --- | --- |
| [49.1 Event totals, rates and IPC](https://snowch.github.io/c-foundry/#/chapter/perf-counters/1) | Use explicitly synthetic denominator table and actual rejection output; no physical counter illustration. |
| [49.2 Sample attribution and call stacks](https://snowch.github.io/c-foundry/#/chapter/perf-counters/2) | Use six literal stack rows and actual counts; no fabricated profiler capture. |
| [50.1 Amdahl and fixed work](https://snowch.github.io/c-foundry/#/chapter/perf-scaling/1) | Use labeled exact rational table with ideal model boundary. |
| [50.2 Partition workers and verify ownership](https://snowch.github.io/c-foundry/#/chapter/perf-scaling/2) | Use actual half-open ranges and independent results; portable example is sequential, native thread adapter is distinct. |
| [51.1 A synthetic Roofline bound](https://snowch.github.io/c-foundry/#/chapter/perf-intensity/1) | Use literal model inputs and min bound; no measured roof or hardware claim. |
| [51.2 Logical operations and payload bytes](https://snowch.github.io/c-foundry/#/chapter/perf-intensity/2) | Retain actual C output and stated logical payload definition rather than implying physical byte traffic. |

## Advanced declarations, objects and interfaces — Part 7 (E1)

| Reading | Contextual decision |
|---|---|
| [35.1 Pointers to rows and arrays of pointers](https://snowch.github.io/c-foundry/#/chapter/advanced-declarations/1) | Use a labeled declarator/target table plus actual row and indirect values, no assumed byte size. |
| [35.2 Read-only access and pointer qualifiers](https://snowch.github.io/c-foundry/#/chapter/advanced-declarations/2) | Use the three-row qualifier matrix and actual mutated/suffix values rather than a misleading ownership diagram. |
| [36.1 Flexible array ownership and overlap](https://snowch.github.io/c-foundry/#/chapter/advanced-objects/1) | Keep the literal before/after bytes, overflow retention and empty payload contract; no host-layout drawing. |
| [36.2 Bit-fields, initialization and byte encoding](https://snowch.github.io/c-foundry/#/chapter/advanced-objects/2) | Compare explicit encoded field values and copies; a raw bit-field layout image would imply a portable allocation order. |
| [37.1 Generic selection and macro tokens](https://snowch.github.io/c-foundry/#/chapter/advanced-interfaces/1) | Use exact single-evaluation output and preprocessing token text; no speculative instruction sequence. |
| [37.2 Variadic promotions and typed contracts](https://snowch.github.io/c-foundry/#/chapter/advanced-interfaces/2) | Keep the typed wrapper, actual accepted and rejected result and linker probe; no diagram that implies missing arguments can be inspected safely. |

## Building and distributing C libraries — Part 7, Chapter 38 (#164)

This block uses the current Chapter 38 numbering. Earlier review tables retain their historical snapshot ordinals; their stable lesson route URLs are authoritative.

| Reading | Contextual decision |
|---|---|
| [38.1 Public headers, private objects, and separate compilation](https://snowch.github.io/c-foundry/#/chapter/building-libraries/1) | Retain the concrete header/implementation/caller source list, separately compiled objects and actual accepted/rejected ownership output. A memory picture of the private Sample fields would undermine the opaque interface; inspect real symbols instead. |
| [38.2 Static archives, symbols, and link order](https://snowch.github.io/c-foundry/#/chapter/building-libraries/2) | Use the actual archive member list, defined and unresolved symbols, wrong-order link failure and repaired caller result. An arrow-only dependency picture would conceal the ordered archive search and actual linker evidence. |
| [38.3 Shared objects, position-independent code, and exports](https://snowch.github.io/c-foundry/#/chapter/building-libraries/3) | Keep the explicit public export names, PIC/shared build commands, recorded ELF NEEDED/SONAME and real loader result. A generic memory-address figure would imply a fixed placement or universal binary format that the supported Linux ELF experiment does not establish. |
| [38.4 API, ABI, and compatible private changes](https://snowch.github.io/c-foundry/#/chapter/building-libraries/4) | Contrast the same previously compiled public caller and actual two private implementations with their same ABI-major response and equal observed result. Retain the literal version test; do not picture private layout equivalence or infer cross-platform binary compatibility. |
| [38.5 Loading a known local library and refusing errors](https://snowch.github.io/c-foundry/#/chapter/building-libraries/5) | Use the exact known-local load, checked symbol and version results plus separate missing-library/missing-symbol/wrong-major refusals. A generic loader sequence cannot establish success; the real negative controls and explicit ownership are the evidence. |
| [38.6 Incremental Make builds and staged pkg-config consumption](https://snowch.github.io/c-foundry/#/chapter/building-libraries/6) | Preserve the concrete touch of the copied header, dependency/rebuild and no-op observations, staged file paths, actual pkg-config flags and consumer result rather than a dependency graph implying unobserved rebuilds. |
| [38.7 Versioned distribution and installed consumers](https://snowch.github.io/c-foundry/#/chapter/building-libraries/7) | Retain the staged private install paths, independent copied consumer, actual ELF NEEDED, SONAME and emitted runtime search-path metadata (RPATH or RUNPATH as observed). A system-wide install picture would misrepresent the local non-root staging and supported runtime boundary. |
| [38.8 Package your TinyDB table and query modules](https://snowch.github.io/c-foundry/#/chapter/building-libraries/8) | Use the public opaque wrapper, actual copied selected row, independent caller and preserving-output error/ownership observations. Keep learner CP1/CP2 modules separate from comparison reference code; a picture of internal tables could imply exposing their private representation or completing the learner's implementation for them. |

## POSIX process lifecycle — E2.1

| Lesson | Decision |
| --- | --- |
| [38.1 Separate process state and pipe bytes](https://snowch.github.io/c-foundry/#/chapter/os-processes/1) | Keep the accessible three-observation table and actual separate state, pipe bytes and collected status. A schedule diagram would suggest an order the OS does not promise. |
| [38.2 Replacing a child program and collecting status](https://snowch.github.io/c-foundry/#/chapter/os-processes/2) | Use actual fixed local exec and checked failure output; no invented timeline or universal interpretation of an exit code. |

## POSIX descriptor I/O — E2.2

| Lesson | Decision |
| --- | --- |
| [39.1 Descriptor ownership, short reads and EOF](https://snowch.github.io/c-foundry/#/chapter/os-fd-io/1) | Retain actual pipe output and accessible read-contract table; no drawing implies a fixed kernel read split. |
| [39.2 Recoverable interruption and partial writes](https://snowch.github.io/c-foundry/#/chapter/os-fd-io/2) | Keep the finite scripted adapter, exact transferred bytes and remaining/error result; do not depict a simulated interrupt as an observed device event. |

## POSIX mapped files — E2.3

| Lesson | Decision |
| --- | --- |
| [40.1 Mapping bounded file bytes](https://snowch.github.io/c-foundry/#/chapter/os-mapping/1) | Use a labeled contract table and actual independent backing-file bytes; avoid implying that rounded page boundaries extend the logical file or that readback proves crash survival. |
| [40.2 Private mappings and the durability boundary](https://snowch.github.io/c-foundry/#/chapter/os-mapping/2) | Keep the independent private and file observations as exact four-byte strings; no speculative drawing of physical copy counts or durability. |

## E2.4 readiness and local framed streams

The six adjacent readings use custom, accessible HTML state tables instead of
a decorative network diagram. Each table maps observed or explicitly scripted
state to the next action: pipe queue/hangup/EOF, retry offsets, signal handler
and normal code, frame publication by chunk, directional shutdown, and bounded
lifecycle cleanup. The frame decoder is ISO C; actual readiness, signal and
socketpair behavior is POSIX-only. No timing or external-network behavior is
inferred from a controlled adapter. The E2.4 regression checks the tables and
transfer status over responsive emulated viewports and both themes.

| Lesson | Visual decision |
| --- | --- |
| [41.1 Poll and buffered EOF](https://snowch.github.io/c-foundry/#/chapter/os-readiness/1) | Keep the actual local-pipe table: empty live pipe, readable bytes, drain after writer close, then EOF. Do not draw a fixed event-bit combination or imply readiness returns message bytes. |
| [41.2 Nonblocking flags and bounded retries](https://snowch.github.io/c-foundry/#/chapter/os-readiness/2) | Use the explicitly scripted offset/publication table alongside actual would-block and EOF observations; do not depict the script as observed syscall interruption. |
| [41.3 Signal dispositions and interruption policy](https://snowch.github.io/c-foundry/#/chapter/os-readiness/3) | Keep the stage-and-owner table, raw flag versus Boolean printed check, and requested restart policy; no timing or automatic restart animation. |
| [42.1 Bounded byte frame decoding](https://snowch.github.io/c-foundry/#/chapter/os-ipc/1) | Use the chunk-by-chunk pending/published frame table with exact header and payload bytes, bounded lengths and a distinct incomplete-EOF state. No packet-boundary inference. |
| [42.2 Local socketpair and directional shutdown](https://snowch.github.io/c-foundry/#/chapter/os-ipc/2) | Use the two-direction half-close table and actual reply/EOF/EPIPE output; do not imply stream writes define message boundaries or shutdown closes the descriptor. |
| [42.3 A bounded exchange and cleanup](https://snowch.github.io/c-foundry/#/chapter/os-ipc/3) | Use the outcome table for retained offsets, validated publication, bounded retry/error/timeout and exact cleanup. Keep scripted failure separate from the successful actual local exchange. |

## E3 local loopback connection bridge

| Lesson | Visual decision |
| --- | --- |
| [43.1 A loopback listener and connected sockets](https://snowch.github.io/c-foundry/#/chapter/os-loopback/1) | Use the actual listener/client/accepted descriptor ownership table and observed assigned-port check; no generic external network topology, fixed port or assertion that writability proves connection success. |
| [43.2 Framed bytes over loopback TCP](https://snowch.github.io/c-foundry/#/chapter/os-loopback/2) | Reuse the earlier frame contract and show distinct pending/published and two-direction EOF states; no assumption that TCP writes, reads or packets preserve application frames. |
| [43.3 Incomplete EOF and bounded connection teardown](https://snowch.github.io/c-foundry/#/chapter/os-loopback/3) | Retain the actual prior complete payload, rejected pending frame and reverse reply, with the bounded outcome/cleanup table; no rollback or production service claim. |

## Advanced TinyDB — composed column analytics (F1)

| Reading | Contextual decision |
| --- | --- |
| [61.1 Intersect inclusive range masks](https://snowch.github.io/c-foundry/#/chapter/columnar-pipeline/1) | Use the accessible three-batch score/mask table and exact actual C output, including the single active tail lane. The edited upper bound removes the exclusion mask; do not depict a fixed four-row tail or imply a particular machine instruction. |
| [61.2 Gather stable row identities](https://snowch.github.io/c-foundry/#/chapter/columnar-pipeline/2) | Show the exact storage index:ID pairs before and after the mask edit. A diagram sorted by ID would conceal the required original order and the nonzero batch base. |
| [61.3 Check with an independent row oracle](https://snowch.github.io/c-foundry/#/chapter/columnar-pipeline/3) | Compare the literal ordered index fixture with direct row predicates and actual mismatch after reordering. No picture should imply that equal count, membership or sum proves equal ordered results. |
| [62.1 Reduce selected scores](https://snowch.github.io/c-foundry/#/chapter/columnar-aggregates/1) | Retain the exact count/sum/min/max/presence output and separate empty versus selected-zero transfer. A bar chart would hide the empty distinction because both can have zero numeric fields. |
| [62.2 Retain a snapshot, refresh an app action](https://snowch.github.io/c-foundry/#/chapter/columnar-aggregates/2) | Keep the before/after copied value output and literal full-project old/fresh result. This bounded example copies values, not a concurrently shared row pointer; no fabricated concurrency timeline. |
| [62.3 Count work without claiming hardware speed](https://snowch.github.io/c-foundry/#/chapter/columnar-aggregates/3) | Show the exact logical calls, comparisons, mask intersections, lane checks, reductions and payload elements. No throughput plot for a sixteen-row bound or inference about physical cache or instruction behavior. |

## F2 typed operators (on exact F1 merge #155)

- [typed-selection/1](https://snowch.github.io/c-foundry/#/chapter/typed-selection/1): explicit full-row listing is the identity/field oracle; extra artwork would obscure canonical ID order.
- [typed-selection/2](https://snowch.github.io/c-foundry/#/chapter/typed-selection/2): actual candidate-set table shows intersecting predicates and distinguishes first candidates from final rows.
- [typed-selection/3](https://snowch.github.io/c-foundry/#/chapter/typed-selection/3): numeric estimate and exact candidate comparison show the skew error and tie; no made-up cost chart.
- [typed-joins/1](https://snowch.github.io/c-foundry/#/chapter/typed-joins/1): ordered printed pair listing shows repeated-score Cartesian multiplicity; each pair remains visible.
- [typed-joins/2](https://snowch.github.io/c-foundry/#/chapter/typed-joins/2): trace the sorted run heads in the displayed code and raw emission listing; canonical output is explicitly separate.
- [typed-joins/3](https://snowch.github.io/c-foundry/#/chapter/typed-joins/3): bucket table uses actual five right rows with four distinct scores colliding in bucket zero; edited output demonstrates repeated matches.
- [typed-joins/4](https://snowch.github.io/c-foundry/#/chapter/typed-joins/4): separately named work quantities and optional measured native trials; unlike counters must not share an invented unit or speed chart.

The seven examples are intermediate illustrations tied to the actual learner-owned operators.c contract. No physical cache claim. Responsive browser viewport and source-transfer checks are separate from real device or guest execution.

## Advanced TinyDB — actual staged transactions, copied owner and joined analytics (F3)

| Reading | Contextual decision |
| --- | --- |
| [68.1 Stage ordered typed operations](https://snowch.github.io/c-foundry/#/chapter/typed-transactions/1) | Retain exact original/fresh ordered IDs and one generation increment from the actual reference-linked caller; avoid implying struct assignment is concurrently atomic. |
| [68.2 Discard the entire failed candidate](https://snowch.github.io/c-foundry/#/chapter/typed-transactions/2) | Use the complete-publication/rejection table and actual preserved score/output, not a transaction diagram suggesting a failed intermediate writes live rows. |
| [68.3 Query retained and fresh owned snapshots](https://snowch.github.io/c-foundry/#/chapter/typed-transactions/3) | Compare exact old/fresh generation and actual analytics/typed selection, including storage versus sorted order; no MVCC timeline. |
| [69.1 Publish with one POSIX writer](https://snowch.github.io/c-foundry/#/chapter/bounded-coordinator/1) | Show exact ticket and copied results before/after worker drain, not a speculative scheduler timeline. |
| [69.2 Reserve request and response slots](https://snowch.github.io/c-foundry/#/chapter/bounded-coordinator/2) | Use pre-start capacity and actual ordered reply generation; no assumed wake order or claim that a completed uncollected slot is free. |
| [69.3 Collect unique tickets and close safely](https://snowch.github.io/c-foundry/#/chapter/bounded-coordinator/3) | Show exact exhaustion/stale outcome and sentinel result; no drawing equating physical slots with ticket identity. |
| [70.1 Split aligned column slices and reassemble](https://snowch.github.io/c-foundry/#/chapter/snapshot-workers/1) | Use the accessible two-slice masks/count/sum table and full actual ordered result including tail; no hardware or simultaneous-execution picture. |
| [70.2 Verify ordinary fallback and joined results](https://snowch.github.io/c-foundry/#/chapter/snapshot-workers/2) | Check actual cut, job flag, exact row-oracle result and edited boundary at eight rows, not a physical throughput plot. |

## F4 retained history and verified journal (on exact F3 merge #157)

- [retained-versions/1](https://snowch.github.io/c-foundry/#/chapter/retained-versions/1): literal old/fresh ID-and-score lists explain owned copies; actual caller additionally compares complete names and generation.
- [retained-versions/2](https://snowch.github.io/c-foundry/#/chapter/retained-versions/2): accessible three-generation table identifies pinned/current entries and conservative horizon; no diagram suggesting row-level MVCC.
- [retained-versions/3](https://snowch.github.io/c-foundry/#/chapter/retained-versions/3): two-field staged capacity output isolates all-or-nothing publication; actual same-owner test includes live app, history, log and mutex.
- [journal-replay/1](https://snowch.github.io/c-foundry/#/chapter/journal-replay/1): explicit spaced byte string and length, with chosen endian and score position; no native-layout artwork.
- [journal-replay/2](https://snowch.github.io/c-foundry/#/chapter/journal-replay/2): accessible actual independent boundary table shows status/commits/stop; never label available fixture as a physical torn write.
- [journal-replay/3](https://snowch.github.io/c-foundry/#/chapter/journal-replay/3): exact named-row equality comparison illustrates same-count negative; actual recovery collaborator required.
- [verified-checkpoint/1](https://snowch.github.io/c-foundry/#/chapter/verified-checkpoint/1): distinct old versus candidate output and actual failed-readback test, no claimed physical atomic rename.
- [verified-checkpoint/2](https://snowch.github.io/c-foundry/#/chapter/verified-checkpoint/2): exact before/reset/next metadata output; old base and copied log receipt, no disk log truncation or persisted generation.

All eight examples have varied actual transfer predictions/edits, independent durable markers and responsive CSS viewports. Actual F4 native same-owner contract and actual browser route/source parity are separate checks, not physical device or crash evidence.

## Actual bounded local TinyDB stream service (on exact F4 merge #158)

- [service-frames/1](https://snowch.github.io/c-foundry/#/chapter/service-frames/1): show actual consumed counts and deferred copied output; no packet diagram implying read boundaries.
- [service-frames/2](https://snowch.github.io/c-foundry/#/chapter/service-frames/2): explicit coalesced frame values and invalid-length preserved output; no speculative recovery arrow.
- [service-frames/3](https://snowch.github.io/c-foundry/#/chapter/service-frames/3): accessible exact hex field table distinguishes length from score; use actual portable reference decoder.
- [local-db-service/1](https://snowch.github.io/c-foundry/#/chapter/local-db-service/1): actual journal commit and copied SELECT generation output; no toy server diagram.
- [local-db-service/2](https://snowch.github.io/c-foundry/#/chapter/local-db-service/2): exact local byte response and split counts; avoid implying packet boundaries.
- [local-db-service/3](https://snowch.github.io/c-foundry/#/chapter/local-db-service/3): actual two connected local clients and same copied row; no remote topology.
- [local-db-service/4](https://snowch.github.io/c-foundry/#/chapter/local-db-service/4): show actual generation versus zero complete replies; no rollback or exactly-once claim.
