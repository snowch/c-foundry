# Chapter 18: Hash tables

Part 4: Build data structures in C. Teaching baseline: C17.

Choose a starting bucket with a hash and resolve collisions by comparing actual keys. Follow probe sequences during lookup, insertion and deletion, then reinsert live entries when capacity changes.

## Outcomes

- Implement lookup, insertion, and tombstone deletion.
- Rehash live entries when capacity changes.
- Build a bounded word-frequency index.

## 18.1 Hash functions for integers and strings

A hash function maps a key to a numeric hash. A table reduces that value to a home bucket. Different keys may share a hash or a home bucket, so an actual key comparison establishes a match.

The integer example converts each key to unsigned and takes its remainder modulo HCAP, eight. This simple mapping makes collisions easy to see. hash_text begins with a fixed 32-bit value, XORs each unsigned character byte, then multiplies by a constant using the supported target’s unsigned 32-bit arithmetic. The terminating zero stops the loop. Equal strings produce equal hash values. Different strings can still share a hash or bucket.

### main.c

```c
#include <stdint.h>
#include <stdio.h>

enum { HCAP = 8 };
size_t bucket(int key) { return (unsigned)key % HCAP; }
uint32_t hash_text(const char *s) {
  uint32_t h = UINT32_C(2166136261);
  for (; *s; ++s) {
    h ^= (unsigned char)*s;
    h *= UINT32_C(16777619);
  }
  return h;
}

int main(void) {
  printf("bucket1=%zu bucket9=%zu same_text=%d\n", bucket(1), bucket(9),
         hash_text("cat") == hash_text("cat"));
  return 0;
}
```

**Predict before running:** What are the home buckets of 1, 9 and 17 at capacity 8?

Output:

```text
bucket1=1 bucket9=1 same_text=1
```

Keys 1 and 9 both have remainder 1 modulo 8. They remain different keys. The repeated hash computation on the same string shows agreement for that key; it does not establish uniqueness across strings.

**Watch for:** This noncryptographic hash is a lookup aid. Collision resolution must still compare keys.

**Check:** Can different keys share a bucket?

1. Yes
2. No

<details><summary>Answer</summary>

Yes. A finite bucket set generally has fewer positions than possible keys.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/hash-tables/1). Replace bucket(9) with bucket(17) and rename bucket9= to bucket17=. Predict the bucket values and run. Then change HCAP to 16 and predict why these two keys still collide.

**Extend the example:** With HCAP=16, compare keys 1 and 9 instead. Both keys started at bucket 1 when capacity was eight, and their new starting buckets differ.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: hash tables (included in the explanation above) — Check collisions and the assumptions behind expected lookup cost.

**Optional further reading (internet required):**

- [NIST DADS: hash tables](https://xlinux.nist.gov/dads/HTML/hashtab.html)

Native source: `native/examples/hash-tables-1.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=hash-tables-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 18.2 Separate chaining and open addressing

Colliding keys require a collision-resolution policy. Separate chaining keeps entries in a list for each bucket. Open addressing stores them in the slot array.

For linear probing, examine the home slot and following slots, wrapping at the capacity limit. Lookup stops at an equal live key, an unused EMPTY slot or after visiting the whole bounded array. put first looks for an existing key to update. Otherwise, insert in the first non-live slot. DEAD is the deleted state explained later. The separate chained example keeps two caller-owned nodes in one bucket and follows links to compare the actual keys. The integers are copied into slots or nodes.

### Two keys can start at the same bucket

A collision policy decides where the second key goes.

In a five-slot linear-probing table with bucket(key) equal to key modulo five, keys 1 and 6 both start at slot 1. Insert 1 at slot 1. Probing forward puts 6 in slot 2. A later lookup for 6 must follow the same probe sequence rather than stopping at slot 1.

Illustrative five-slot table; this does not promise constant worst-case lookup cost.

### main.c

```c
#include <stdbool.h>
#include <stdio.h>

enum { HCAP = 8, EMPTY = 0, LIVE = 1, DEAD = 2 };
typedef struct {
  int key, value;
  unsigned state;
} Slot;
size_t bucket(int key) { return (unsigned)key % HCAP; }
int lookup(const Slot *table, int key) {
  for (size_t k = 0; k < HCAP; ++k) {
    size_t i = (bucket(key) + k) % HCAP;
    if (table[i].state == EMPTY)
      return -1;
    if (table[i].state == LIVE && table[i].key == key)
      return (int)i;
  }
  return -1;
}
bool put(Slot *table, int key, int value) {
  int existing = lookup(table, key);
  if (existing >= 0) {
    table[existing].value = value;
    return true;
  }
  for (size_t k = 0; k < HCAP; ++k) {
    size_t i = (bucket(key) + k) % HCAP;
    if (table[i].state != LIVE) {
      table[i] = (Slot){key, value, LIVE};
      return true;
    }
  }
  return false;
}
typedef struct Node {
  int key, value;
  const struct Node *next;
} Node;

const Node *chain_lookup(const Node *node, int key) {
  while (node && node->key != key) node = node->next;
  return node;
}

int main(void) {
  Slot table[HCAP] = {0};
  if (!put(table, 1, 10) || !put(table, 9, 90)) return 1;
  printf("one=%d nine=%d missing=%d\n", lookup(table, 1), lookup(table, 9),
         lookup(table, 17));
  Node first = {1, 10, NULL}, second = {9, 90, &first};
  const Node *buckets[HCAP] = {0};
  buckets[bucket(9)] = &second;
  const Node *a = chain_lookup(buckets[bucket(1)], 1);
  const Node *b = chain_lookup(buckets[bucket(9)], 9);
  if (!a || !b) return 1;
  printf("chained values=%d,%d\n", a->value, b->value);
  return 0;
}
```

**Predict before running:** Which slot will open addressing use for a new key 17?

Output:

```text
one=1 nine=2 missing=-1
chained values=10,90
```

The open-addressed table inserts key 1 in slot 1 and key 9 in slot 2. A lookup of 17 sees two different live keys and then EMPTY in slot 3. The first row reports slot indexes. The chained lookup starts at the same bucket for both keys, follows the local nodes and returns values 10 and 90 in the second row.

**Watch for:** Insertion and lookup must follow the same probing policy. A bounded probe stops after at most the capacity, including when all slots are occupied.

**Check:** Why must lookup continue past the first occupied nonmatching slot?

1. The first bucket cannot contain valid data
2. A colliding key may be farther along the probe chain

<details><summary>Answer</summary>

A colliding key may be farther along the probe chain. An occupied slot is evidence to continue, not evidence of absence.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/hash-tables/2). Insert if (!put(table, 17, 170)) return 1; before the first printf. Rename missing= to seventeen= and predict the printed indexes. The separate chained fixture is unchanged.

**Extend the example:** Use a fresh open-addressed table with keys 7 and 15 to observe wrap from slot 7 to slot 0. Update key 15 and check both the slot and its new value.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: hash tables (included in the explanation above) — Check collisions and the assumptions behind expected lookup cost.

**Optional further reading (internet required):**

- [NIST DADS: hash tables](https://xlinux.nist.gov/dads/HTML/hashtab.html)

Native source: `native/examples/hash-tables-2.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=hash-tables-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 18.3 Collisions, load factor, and resizing

Live load is the number of live entries divided by capacity. Deleted slots can also lengthen a probe even though they are outside the live count.

This program uses owned dynamically allocated slots. A lookup returns the capacity itself as a missing sentinel. resize checks the new capacity and byte count, allocates an empty replacement and reinserts every live pair using the new modulus. If allocation or any insertion fails, it releases the new array and leaves the original unchanged. After all insertions succeed it frees the original and publishes the replacement table. Linear probing still resolves collisions under the new capacity. Expected linear reinsertion work relies on suitable key distribution and enough spare slots; clustered insertions can cost more.

### main.c

```c
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

enum { EMPTY, LIVE, DEAD };
typedef struct { int key, value; unsigned state; } Slot;
typedef struct { Slot *slots; size_t capacity; } Table;

size_t lookup(const Table *t, int key) {
  if (!t->capacity) return 0;
  size_t i = (unsigned)key % t->capacity;
  for (size_t k = 0; k < t->capacity; ++k) {
    Slot s = t->slots[i];
    if (s.state == EMPTY) break;
    if (s.state == LIVE && s.key == key) return i;
    if (++i == t->capacity) i = 0;
  }
  return t->capacity;
}

bool put(Table *t, int key, int value) {
  if (!t->capacity) return false;
  size_t i = lookup(t, key);
  if (i < t->capacity) {
    t->slots[i].value = value;
    return true;
  }
  i = (unsigned)key % t->capacity;
  for (size_t k = 0; k < t->capacity; ++k) {
    if (t->slots[i].state != LIVE) {
      t->slots[i] = (Slot){key, value, LIVE};
      return true;
    }
    if (++i == t->capacity) i = 0;
  }
  return false;
}

bool resize(Table *t, size_t capacity) {
  if (!capacity || capacity > SIZE_MAX / sizeof(Slot)) return false;
  Table next = {calloc(capacity, sizeof(Slot)), capacity};
  if (!next.slots) return false;
  for (size_t i = 0; i < t->capacity; ++i) {
    Slot s = t->slots[i];
    if (s.state == LIVE && !put(&next, s.key, s.value)) {
      free(next.slots);
      return false;
    }
  }
  free(t->slots);
  *t = next;
  return true;
}

int main(void) {
  int keys[] = {1, 9, 17};
  size_t old[3];
  Table t = {0};
  if (!resize(&t, 8)) return 1;
  for (size_t i = 0; i < 3; ++i) {
    if (!put(&t, keys[i], (int)(10 * (i + 1)))) {
      free(t.slots);
      return 1;
    }
    old[i] = lookup(&t, keys[i]);
  }
  if (!resize(&t, 16)) {
    free(t.slots);
    return 1;
  }
  for (size_t i = 0; i < 3; ++i) {
    size_t slot = lookup(&t, keys[i]);
    if (slot == t.capacity) {
      free(t.slots);
      return 1;
    }
    printf("key=%d old=%zu new=%zu value=%d\n", keys[i], old[i], slot,
           t.slots[slot].value);
  }
  size_t live = 0;
  for (size_t i = 0; i < t.capacity; ++i)
    if (t.slots[i].state == LIVE) ++live;
  printf("live=%zu capacity=%zu\n", live, t.capacity);
  free(t.slots);
  return 0;
}
```

**Predict before running:** Which old physical slot will key 9 move to after growth?

Output:

```text
key=1 old=1 new=1 value=10
key=9 old=2 new=9 value=20
key=17 old=3 new=2 value=30
live=3 capacity=16
```

At capacity eight, the home bucket is 1 for keys 1, 9 and 17, and their physical slots are 1, 2 and 3. After rehash at capacity sixteen, insertion places them at 1, 9 and 2 respectively, preserving values 10, 20 and 30. The home bucket of 17 is still 1. The live load changes from 3/8 to 3/16.

### Reinsert under the new capacity

- Line 42. Allocate a new empty array. The original table still owns all three records. (Old slots (key:value) = 1=1:10, 2=9:20, 3=17:30, New slots (key:value) = —, Capacity = 8 → 16)
- Line 46. Reinsert key 1. Its home bucket is slot 1. (Old slots (key:value) = 1=1:10, 2=9:20, 3=17:30, New slots (key:value) = 1=1:10, Capacity = 8 → 16)
- Line 46. Reinsert key 9. Its new home is slot 9, which is unused. (Old slots (key:value) = 1=1:10, 2=9:20, 3=17:30, New slots (key:value) = 1=1:10, 9=9:20, Capacity = 8 → 16)
- Line 46. Reinsert key 17. Its home 1 already holds key 1; probing reaches slot 2. (Old slots (key:value) = 1=1:10, 2=9:20, 3=17:30, New slots (key:value) = 1=1:10, 2=17:30, 9=9:20, Capacity = 8 → 16)
- Line 52. Publish the replacement after freeing the old slots. Every value remains accessible through the new probe sequence. (Old slots (key:value) = released, New slots (key:value) = 1=1:10, 2=17:30, 9=9:20, Capacity = 16)
- Line 84. Report the lookup results and capacity. Three live keys are present. (Old slots (key:value) = released, New slots (key:value) = 1=1:10, 2=17:30, 9=9:20, Capacity = 16)

**Watch for:** Load factor alone does not describe clustering; a poor hash can create long probes even at low load.

**Check:** Should a resize copy slots to the same indices?

1. No, reinsert live entries under the new capacity
2. Yes, capacity does not affect hash placement

<details><summary>Answer</summary>

No, reinsert live entries under the new capacity. The bucket calculation depends on table capacity.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/hash-tables/3). Change the third key from 17 to 25. Predict the actual new physical slot after rehash and run. Which keys now share a home bucket?

**Extend the example:** Simulate a failed allocation during growth by making the calloc expression return NULL for capacity 16. In the second resize failure branch, print capacity and each old lookup value before freeing the original table; return 0 so the report appears in Console. Repeat by requesting capacity 2 instead, which cannot hold all three live keys.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: hash tables (included in the explanation above) — Check collisions and the assumptions behind expected lookup cost.

**Optional further reading (internet required):**

- [NIST DADS: hash tables](https://xlinux.nist.gov/dads/HTML/hashtab.html)

Native source: `native/examples/hash-tables-3.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=hash-tables-3 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 18.4 Deletion and tombstones

An open-addressed deletion must preserve the probe path for colliding keys. A tombstone marks a formerly occupied slot.

EMPTY means never used since initialization or rehash. LIVE holds a valid pair, and DEAD marks deletion. lookup stops on EMPTY because the consistent insertion sequence would have stopped there. DEAD does not establish absence. erase marks a matching live slot DEAD. put first searches the complete possible lookup path for an equal key, updating it if found; only after absence is established does it reuse the first non-live slot. Integer keys and values are copied, and no separate key allocation is owned here.

### main.c

```c
#include <stdbool.h>
#include <stdio.h>

enum { HCAP = 8, EMPTY = 0, LIVE = 1, DEAD = 2 };
typedef struct {
  int key, value;
  unsigned state;
} Slot;
size_t bucket(int key) { return (unsigned)key % HCAP; }
int lookup(const Slot *table, int key) {
  for (size_t k = 0; k < HCAP; ++k) {
    size_t i = (bucket(key) + k) % HCAP;
    if (table[i].state == EMPTY)
      return -1;
    if (table[i].state == LIVE && table[i].key == key)
      return (int)i;
  }
  return -1;
}
bool put(Slot *table, int key, int value) {
  int existing = lookup(table, key);
  if (existing >= 0) {
    table[existing].value = value;
    return true;
  }
  for (size_t k = 0; k < HCAP; ++k) {
    size_t i = (bucket(key) + k) % HCAP;
    if (table[i].state != LIVE) {
      table[i] = (Slot){key, value, LIVE};
      return true;
    }
  }
  return false;
}
bool erase(Slot *table, int key) {
  int i = lookup(table, key);
  if (i < 0)
    return false;
  table[i].state = DEAD;
  return true;
}
const char *state_name(unsigned state) {
  return state == EMPTY ? "EMPTY" : state == LIVE ? "LIVE" : "DEAD";
}
int main(void) {
  Slot table[HCAP] = {0};
  if (!put(table, 1, 10) || !put(table, 9, 90) || !erase(table, 1)) return 1;
  printf("removed=%d survivor=%d slot1=%s\n", lookup(table, 1),
         lookup(table, 9), state_name(table[1].state));
  return 0;
}
```

**Predict before running:** What happens when a new key 17 visits the deleted slot?

Output:

```text
removed=-1 survivor=2 slot1=DEAD
```

Insert keys 1 and 9 into physical slots 1 and 2, then mark slot 1 DEAD. Lookup of 1 fails. Lookup of 9 skips slot 1 and returns slot 2. If slot 1 were incorrectly changed to EMPTY, key 9 would become unreachable through the lookup path.

### Follow deletion and lookup

- Line 39. Mark key 1 deleted. Its old key bytes are outside the live set. (Slot 1 = DEAD, Slot 2 = LIVE 9:90, Probe = erase 1 at slot 1)
- Line 13. Begin lookup of key 9. Slot 1 is DEAD, not EMPTY. (Slot 1 = DEAD, Slot 2 = LIVE 9:90, Probe = 9 at slot 1)
- Line 15. Continue to slot 2. The slot is live and its key is 9. (Slot 1 = DEAD, Slot 2 = LIVE 9:90, Probe = 9 at slot 2)
- Line 48. Report both lookups. The colliding survivor is reachable. (Slot 1 = DEAD, Slot 2 = LIVE 9:90, Probe = removed=-1, survivor=2)

**Watch for:** Accumulated tombstones can make probes long even when few entries remain live; periodic rehashing removes them.

**Check:** Can lookup stop at a tombstone?

1. Yes
2. No

<details><summary>Answer</summary>

No. A collision chain may continue beyond a deleted entry.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/hash-tables/4). Insert if (!put(table, 17, 170)) return 1; after the setup. Predict the removed, survivor and slot1 fields. Add a printf of lookup(table, 17) and confirm its physical slot.

**Extend the example:** Instead update key 9 with put(table, 9, 99). Inspect lookup(table, 9), table[2].value and slot1. The update must keep a single live key 9 at slot 2 and leave slot 1 DEAD.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: hash tables (included in the explanation above) — Check collisions and the assumptions behind expected lookup cost.

**Optional further reading (internet required):**

- [NIST DADS: hash tables](https://xlinux.nist.gov/dads/HTML/hashtab.html)

Native source: `native/examples/hash-tables-4.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=hash-tables-4 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 18.5 Average versus worst-case complexity

Hash-table work depends on key placement, effective occupancy and collision policy. Constant expected probes require distribution and occupancy assumptions.

With suitable hashing and effective occupancy bounded away from one, expected lookup and insertion can use O(1) probes. A cluster of n live colliding entries may require Θ(n) probes, and many deleted slots may lead to Θ(capacity) probes despite few live entries. Rehash insertion work can be expected linear under suitable conditions, or much greater with repeated clusters. This lookup counts every inspected slot, including an EMPTY slot. Computing a hash and comparing variable-length string keys may incur additional work.

### main.c

```c
#include <stdbool.h>
#include <stdio.h>

enum { HCAP = 8, EMPTY = 0, LIVE = 1, DEAD = 2 };
typedef struct {
  int key, value;
  unsigned state;
} Slot;
size_t bucket(int key) { return (unsigned)key % HCAP; }
int lookup(const Slot *table, int key, size_t *probes) {
  *probes = 0;
  for (size_t k = 0; k < HCAP; ++k) {
    ++*probes;
    size_t i = (bucket(key) + k) % HCAP;
    if (table[i].state == EMPTY)
      return -1;
    if (table[i].state == LIVE && table[i].key == key)
      return (int)i;
  }
  return -1;
}
bool put(Slot *table, int key, int value) {
  size_t probes;
  int existing = lookup(table, key, &probes);
  if (existing >= 0) {
    table[existing].value = value;
    return true;
  }
  for (size_t k = 0; k < HCAP; ++k) {
    size_t i = (bucket(key) + k) % HCAP;
    if (table[i].state != LIVE) {
      table[i] = (Slot){key, value, LIVE};
      return true;
    }
  }
  return false;
}
int main(void) {
  Slot table[HCAP] = {0};
  if (!put(table, 1, 1) || !put(table, 9, 2) || !put(table, 17, 3)) return 1;
  size_t probes;
  int found = lookup(table, 25, &probes);
  printf("slot=%d absent_probes=%zu\n", found, probes);
  return 0;
}
```

**Predict before running:** How many slots will be inspected if the middle key moves to slot 3 and the last to slot 5?

Output:

```text
slot=-1 absent_probes=4
```

Insert 1, 9 and 17 into slots 1, 2 and 3. Key 25 starts at slot 1; its absent lookup examines three live slots and EMPTY at slot 4. Using inserted keys 1, 2 and 3 creates the same occupied cluster despite different home buckets. With keys 1, 3 and 5 the absent lookup stops at slot 2.

**Watch for:** A benchmark using uniformly distributed keys does not test chosen-collision behavior.

**Check:** How many probes can an absent lookup require when a cluster contains n live entries?

1. Θ(n)
2. Always exactly one probe

<details><summary>Answer</summary>

Θ(n). A lookup may inspect every clustered entry. Deleted slots can also increase inspection count to the capacity.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/hash-tables/5). Replace inserted keys 9 and 17 with 2 and 3, leaving the absent key 25 unchanged. Predict and run. Then use inserted keys 1, 3 and 5. Draw the occupied slots and compare the first EMPTY position.

**Extend the example:** Fill all eight slots with distinct keys and look up absent 25 again. The bounded probe inspects all eight slots before reporting absence.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: hash tables (included in the explanation above) — Check collisions and the assumptions behind expected lookup cost.

**Optional further reading (internet required):**

- [NIST DADS: hash tables](https://xlinux.nist.gov/dads/HTML/hashtab.html)

**Use the documentation (optional):** Is constant-time hash lookup an unconditional worst-case guarantee?

<details><summary>Compare your answer</summary>

No. Expected performance depends on hashing and occupancy assumptions. Collisions can make individual operations or a workload substantially more expensive.

</details>

Native source: `native/examples/hash-tables-5.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=hash-tables-5 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## 18.6 A word-frequency index

A word-frequency table keeps one record for each distinct token and its number of occurrences. The table compares string contents, even when equal words have different addresses.

The input is already separated into valid terminated strings. find probes from the hash and compares live words with strcmp. increment updates an equal record unless its unsigned count is at the limit. For a new word, first locate a non-live slot, allocate space for the characters and terminating zero, copy the entire word, then publish the entry. The index owns these copies, which remain stable when source buffers change. erase releases the matching copy and leaves DEAD; resize transfers live records to a newly allocated slot array after checking the capacity. The existing key allocations remain owned by the index and are released once by erase or destroy. A new entry is rejected when the table is full or allocation fails, while an existing key can still be updated. The example has explicit cleanup on all main failure paths.

### main.c

```c
#include <limits.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

enum { EMPTY, LIVE, DEAD };
typedef struct { char *word; unsigned count, state; } Word;
typedef struct { Word *slots; size_t capacity, length; } Index;

uint32_t hash_text(const char *s) {
  uint32_t h = UINT32_C(2166136261);
  for (; *s; ++s) {
    h ^= (unsigned char)*s;
    h *= UINT32_C(16777619);
  }
  return h;
}

size_t find(const Index *index, const char *word) {
  if (!index->capacity) return 0;
  size_t i = hash_text(word) % index->capacity;
  for (size_t k = 0; k < index->capacity; ++k) {
    Word s = index->slots[i];
    if (s.state == EMPTY) break;
    if (s.state == LIVE && strcmp(s.word, word) == 0) return i;
    if (++i == index->capacity) i = 0;
  }
  return index->capacity;
}

size_t available(const Index *index, const char *word) {
  if (!index->capacity) return 0;
  size_t i = hash_text(word) % index->capacity;
  for (size_t k = 0; k < index->capacity; ++k) {
    if (index->slots[i].state != LIVE) return i;
    if (++i == index->capacity) i = 0;
  }
  return index->capacity;
}

bool increment(Index *index, const char *word) {
  size_t i = find(index, word);
  if (i < index->capacity) {
    if (index->slots[i].count == UINT_MAX) return false;
    ++index->slots[i].count;
    return true;
  }
  i = available(index, word);
  if (i == index->capacity) return false;
  size_t n = strlen(word);
  if (n == SIZE_MAX) return false;
  char *copy = malloc(n + 1);
  if (!copy) return false;
  memcpy(copy, word, n + 1);
  index->slots[i] = (Word){copy, 1, LIVE};
  ++index->length;
  return true;
}

unsigned frequency(const Index *index, const char *word) {
  size_t i = find(index, word);
  return i == index->capacity ? 0 : index->slots[i].count;
}

bool erase(Index *index, const char *word) {
  size_t i = find(index, word);
  if (i == index->capacity) return false;
  free(index->slots[i].word);
  index->slots[i] = (Word){NULL, 0, DEAD};
  --index->length;
  return true;
}

bool resize(Index *index, size_t cap) {
  if (!cap || cap < index->length || cap > SIZE_MAX / sizeof(Word)) return false;
  Index next = {calloc(cap, sizeof(Word)), cap, index->length};
  if (!next.slots) return false;
  for (size_t i = 0; i < index->capacity; ++i) {
    Word s = index->slots[i];
    if (s.state != LIVE) continue;
    size_t at = available(&next, s.word);
    if (at == cap) {
      free(next.slots);
      return false;
    }
    next.slots[at] = s;
  }
  free(index->slots);
  *index = next;
  return true;
}

void destroy(Index *index) {
  for (size_t i = 0; i < index->capacity; ++i)
    if (index->slots[i].state == LIVE) free(index->slots[i].word);
  free(index->slots);
  *index = (Index){0};
}

int main(void) {
  const char *tokens[] = {"red", "blue", "red", "green", "red"};
  Index index = {0};
  if (!resize(&index, 8)) return 1;
  for (size_t i = 0; i < sizeof tokens / sizeof tokens[0]; ++i) {
    if (!increment(&index, tokens[i])) {
      destroy(&index);
      return 1;
    }
  }
  if (!resize(&index, 16)) {
    destroy(&index);
    return 1;
  }
  printf("red=%u blue=%u green=%u absent=%u distinct=%zu\n",
         frequency(&index, "red"), frequency(&index, "blue"),
         frequency(&index, "green"), frequency(&index, "black"), index.length);
  destroy(&index);
  return 0;
}
```

**Predict before running:** What will the distinct count be after the last red token becomes blue?

Output:

```text
red=3 blue=1 green=1 absent=0 distinct=3
```

Five tokens include red three times, blue once and green once. Three distinct owned strings are stored. The main program rehashes the records from eight slots to sixteen before printing their counts. Black is absent, so its frequency is zero. destroy releases the three copies and the slot array.

### Follow new and repeated words

- Line 105. Start with an empty eight-slot index. All slots start EMPTY. (Live slots (key:count) = —, Distinct = 0, Capacity = 8)
- Line 58. Store an independent copy of red. Its home bucket is 4. (Live slots (key:count) = 4=red:1, Distinct = 1, Capacity = 8)
- Line 58. Store blue at its home bucket 5. It is a distinct word. (Live slots (key:count) = 4=red:1, 5=blue:1, Distinct = 2, Capacity = 8)
- Line 47. Increment the existing red record. The equality test compares contents. (Live slots (key:count) = 4=red:2, 5=blue:1, Distinct = 2, Capacity = 8)
- Line 58. Store green. The home slot 4 is occupied, so probe to 6. (Live slots (key:count) = 4=red:2, 5=blue:1, 6=green:1, Distinct = 3, Capacity = 8)
- Line 47. Increment red again. The live record count stays three. (Live slots (key:count) = 4=red:3, 5=blue:1, 6=green:1, Distinct = 3, Capacity = 8)
- Line 91. Publish the new slot array. All live key owners and counts survive rehash. (Live slots (key:count) = 12=red:3, 13=blue:1, 14=green:1, Distinct = 3, Capacity = 16)
- Line 116. Print the observed counts. Missing black returns zero. (Live slots (key:count) = 12=red:3, 13=blue:1, 14=green:1, Distinct = 3, Capacity = 16)

**Watch for:** Borrowing words would require both valid lifetimes and immutable contents; a reused input buffer can change earlier keys. Owned copies instead retain the stored key contents until deletion.

**Check:** Why must an owned-key table copy the complete word including its terminating zero?

1. Only for visual formatting
2. To preserve a valid independent string for hashing and comparison

<details><summary>Answer</summary>

To preserve a valid independent string for hashing and comparison. A stable, terminated copy remains valid when the input buffer is reused.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/hash-tables/6). Replace the last red token with blue. Predict red, blue, green, absent and distinct before running. The two counts change while every distinct word remains represented.

**Extend the example:** Before the resize to 16, call erase(&index, "red") and increment(&index, "red"), checking both returned statuses. Predict the new red count and explain why the original red allocation is released exactly once. Test equal strings from different source buffers and a full table that can still update an existing word.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: hash tables (included in the explanation above) — Check collisions and the assumptions behind expected lookup cost.
- [Read strcmp(3)](../../manuals/strcmp.3.txt) (included) — Check the meaning of negative, zero, and positive results.

**Optional further reading (internet required):**

- [NIST DADS: hash tables](https://xlinux.nist.gov/dads/HTML/hashtab.html)

Native source: `native/examples/hash-tables-6.c`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=hash-tables-6 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

## Chapter practice

First try the independent graded transfer task on unfamiliar data, then keep extending your original workshop. Output checks and your explicit practice mark remain separate.

### Find a key past a tombstone

Edit `native/exercises/probe-lookup.c`, then run:

```sh
make exercise EXERCISE=probe-lookup
```

## Build it yourself

Verify owned-word lookup, deletion and rehash through collisions.

1. The supplied word-frequency editor owns copies and supports explicit resize, erase and destroy. With capacity eight on the course target, red and green share home bucket 4. Add them from separate mutable char arrays, alter those source arrays after insertion, and confirm the index still finds its independent copies.
2. Delete the first of the two colliding keys. Confirm the other remains reachable. Reinsert the removed word, then grow the index and check the counts against an independent small list of expected words.
3. Fill a small table, test rejection of one new word and success when incrementing an existing key. Simulate a failed key allocation or a failed slot-array allocation by returning NULL from the selected allocation expression. Confirm all live counts and capacity survive the failure.
4. Release each owned word exactly once on deletion or destroy, and every temporary slot array on a failed resize. Check that destroy resets the fields.

### Check your work

- Every stored key has exactly one live record and a positive count. The survivor remains reachable after deletion, and rehash keeps all live counts while discarding tombstones.
- A failed allocation or full-table insertion preserves the original owner, capacity, counts and keys. Each complete run ends with owned allocations released.

Baseline command (checks original output, not every extension):

```sh
make example EXAMPLE=hash-tables-6
```

Chapter workspace command: `make chapter CHAPTER=hash-tables`.

Generated from dist/part4.js by tools/sync_readings.cjs. Full reading: https://snowch.github.io/c-foundry/#/chapter/hash-tables
