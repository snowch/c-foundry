window.PART_SIX = {
  "pages": {
    "intro": "Store variable-length records in a bounded byte area, find them through a slot directory, reclaim contiguous payload space, and model database buffer-cache requests. This Page has 64 payload bytes plus separate metadata; it is not the earlier 128-byte page-file encoding, an OS page or a CPU cache line. Integrating these models would require a specified serialization and storage protocol. Apply these ideas to your own TinyDB checkpoint 4: a separate bounded packed snapshot that uses 64 total bytes per page, including the directory.",
    "outcomes": [
      "Validate offsets before accessing page bytes.",
      "Manage slotted-page insertion and deletion.",
      "Distinguish cache hits, dirty eviction, and durable storage.",
      "Pack loaded logical rows into your learner-owned pages and recover them through page/slot locators."
    ],
    "topics": {
      "1": {
        "intro": "A page ID selects a page; a slot identifies a record within that page. This example models one Page, so no page-ID lookup occurs.",
        "explanation": "Page contains a 64-byte payload array, eight offset/length pairs, count and free_end outside the payload. A serialized page would also need encoded metadata. The slot directory records a payload location; allocation moves from the high end. validate_page checks directory count, free_end, each offset before subtracting, length and live-range nonoverlap before any indexing by callers. page_read returns a borrowed pointer and length for a live slot only. Insert expects n readable source bytes and output pointers distinct from the page; the caller checks status before using them. In checkpoint 4, page IDs index a bounded array of encoded pages and slots index their validated directories. A locator belongs to this packed snapshot; a lookup copies a logical row and reports page ID times 64 plus the payload start.",
        "code": "#include \"page.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n  Page p; page_init(&p);\n  size_t slot,n;\n  const unsigned char *data;\n  const unsigned char name[]=\"Ada\";\n  if (!page_insert(&p,name,sizeof name-1,&slot) || !page_read(&p,slot,&data,&n)) return 1;\n  printf(\"slot=%zu offset=%zu length=%zu text=%.*s\\n\",\n         slot,p.offset[slot],n,(int)n,(const char *)data);\n  return 0;\n}\n",
        "expected": "slot=0 offset=61 length=3 text=Ada",
        "walkthrough": "Empty free_end starts at 64. Three bytes of Ada occupy [61,64), so offset=61 and slot=0. %.*s limits the print to n bytes without requiring a stored terminator, though an embedded zero would still stop it early. This is not a general binary dump.",
        "pitfall": "The external metadata arrays in this model are not free space in a real 64-byte serialized page.",
        "question": "Which bound avoids an unchecked offset+length addition?",
        "choices": [
          "length ≤ page_size - offset after validating offset",
          "offset + length may wrap safely"
        ],
        "answer": 0,
        "why": "Subtraction is safe only after offset is known to be within the page.",
        "tryit": "Change name[] from \"Ada\" to \"Grace\"; sizeof name-1 updates the byte length. Predict and run: slot=0 offset=59 length=5 text=Grace. Explain why the page-relative offset, not the slot number, changes.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter and test an empty name, an exactly 64-byte payload and a too-long payload in the independent contract. Rejected insertion must preserve the page and slot output; never read an uninitialized slot after rejection.",
        "prediction": "What is the first occupied offset after storing a three-byte payload?",
        "exampleTable": {
          "caption": "Payload and directory for the original insert",
          "headings": [
            "Range or entry",
            "Meaning"
          ],
          "rows": [
            [
              "[0,61)",
              "Contiguous free area"
            ],
            [
              "[61,64)",
              "Ada, 3 live bytes"
            ],
            [
              "slot 0",
              "offset 61, length 3"
            ]
          ]
        },
        "files": {
          "main.c": "#include \"page.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n  Page p; page_init(&p);\n  size_t slot,n;\n  const unsigned char *data;\n  const unsigned char name[]=\"Ada\";\n  if (!page_insert(&p,name,sizeof name-1,&slot) || !page_read(&p,slot,&data,&n)) return 1;\n  printf(\"slot=%zu offset=%zu length=%zu text=%.*s\\n\",\n         slot,p.offset[slot],n,(int)n,(const char *)data);\n  return 0;\n}\n",
          "page.h": "#ifndef PAGE_H\n#define PAGE_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { PSIZE = 64, MAX_SLOTS = 8 };\ntypedef struct {\n  unsigned char bytes[PSIZE];\n  size_t offset[MAX_SLOTS], length[MAX_SLOTS], count, free_end;\n} Page;\nvoid page_init(Page *p);\nbool validate_page(const Page *p);\nbool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot);\nbool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length);\nbool page_delete(Page *p, size_t slot);\nbool compact(Page *p);\nsize_t live_bytes(const Page *p);\n#endif\n",
          "page.c": "#include \"page.h\"\n#include <string.h>\n\nvoid page_init(Page *p) {\n  *p = (Page){.free_end=PSIZE};\n}\nbool validate_page(const Page *p) {\n  if (p->count>MAX_SLOTS || p->free_end>PSIZE) return false;\n  for (size_t i=0; i<p->count; ++i) {\n    size_t off=p->offset[i],len=p->length[i];\n    if (off>PSIZE || len>PSIZE-off) return false;\n    if (!len) continue;\n    if (off<p->free_end) return false;\n    for (size_t j=0; j<i; ++j) {\n      if (!p->length[j]) continue;\n      // Earlier ranges already passed validation.\n      if (off<p->offset[j]+p->length[j] && p->offset[j]<off+len) return false;\n    }\n  }\n  return true;\n}\nbool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot) {\n  if (!validate_page(p) || !n || p->count==MAX_SLOTS || n>p->free_end) return false;\n  size_t i=p->count;\n  p->free_end-=n;\n  memmove(p->bytes+p->free_end,data,n);\n  p->offset[i]=p->free_end;\n  p->length[i]=n;\n  ++p->count;\n  *slot=i;\n  return true;\n}\nbool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length) {\n  if (!validate_page(p) || slot>=p->count || !p->length[slot]) return false;\n  *data=p->bytes+p->offset[slot];\n  *length=p->length[slot];\n  return true;\n}\nbool page_delete(Page *p, size_t slot) {\n  if (!validate_page(p) || slot>=p->count || !p->length[slot]) return false;\n  p->length[slot]=0;\n  return true;\n}\nbool compact(Page *p) {\n  if (!validate_page(p)) return false;\n  Page next;\n  page_init(&next);\n  next.count=p->count;\n  for (size_t i=0; i<p->count; ++i) if (p->length[i]) {\n    if (p->length[i]>next.free_end) return false;\n    next.free_end-=p->length[i];\n    next.offset[i]=next.free_end;\n    next.length[i]=p->length[i];\n    memcpy(next.bytes+next.free_end,p->bytes+p->offset[i],p->length[i]);\n  }\n  *p=next;\n  return true;\n}\n/* Caller supplies an already validated page. */\nsize_t live_bytes(const Page *p) {\n  size_t n=0;\n  for (size_t i=0; i<p->count; ++i) n+=p->length[i];\n  return n;\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true
      },
      "2": {
        "intro": "A fixed-width record reserves the same payload width each time. Variable length requires offsets and lengths.",
        "explanation": "This model stores raw bytes from the end of a 64-byte array toward the beginning. Each insertion reserves one directory entry and n contiguous bytes. Zero length is not supported because zero marks deletion. A full directory, insufficient free area or invalid metadata rejects before change. Length counts bytes, not Unicode characters. PSIZE-free_end measures allocated payload, not the directory or complete page memory. After deletions the allocated bytes may exceed live bytes. Unlike this example, the capstone page includes its count and two bytes per slot in the 64-byte budget. An ID, score and name length need six fixed payload bytes before the name. Check capacity including directory growth before writing.",
        "code": "#include \"page.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n  Page p; page_init(&p);\n  size_t a,b;\n  const unsigned char first[]=\"A\",second[]=\"Grace\";\n  if (!page_insert(&p,first,sizeof first-1,&a) ||\n      !page_insert(&p,second,sizeof second-1,&b)) return 1;\n  printf(\"lengths=%zu,%zu used=%zu free_end=%zu\\n\",\n         p.length[a],p.length[b],PSIZE-p.free_end,p.free_end);\n  return 0;\n}\n",
        "expected": "lengths=1,5 used=6 free_end=58",
        "walkthrough": "A occupies [63,64); Grace occupies [58,63). The payload uses six allocated bytes and leaves 58 contiguous free bytes. Two hypothetical fixed-width five-byte fields would reserve ten payload bytes; this comparison excludes separate metadata and does not claim total serialized storage savings.",
        "pitfall": "A byte length is not a guarantee that an arbitrary string is valid UTF-8 or terminated.",
        "question": "Why store a length with each variable payload?",
        "choices": [
          "All byte arrays have hidden terminators",
          "Its size cannot be inferred from a fixed row width"
        ],
        "answer": 1,
        "why": "The reader needs an explicit bounded region to interpret.",
        "tryit": "Change second[] from \"Grace\" to \"Go\" (derived length becomes two). Predict lengths=1,2 used=3 free_end=61, then run. Explain why the directory overhead is not included.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter and run the contract fixture for zero length, full directory, exact fit and insufficient contiguous space. Compare every page field and the output slot after rejection.",
        "prediction": "How many payload bytes are used by the two original names?",
        "exampleTable": {
          "caption": "Payload-only comparison (metadata excluded for both)",
          "headings": [
            "Representation",
            "First payload allocation",
            "Second allocation",
            "Total"
          ],
          "rows": [
            [
              "Fixed width of 5 bytes",
              "5",
              "5",
              "10"
            ],
            [
              "Variable width",
              "1",
              "5",
              "6"
            ]
          ]
        },
        "files": {
          "main.c": "#include \"page.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n  Page p; page_init(&p);\n  size_t a,b;\n  const unsigned char first[]=\"A\",second[]=\"Grace\";\n  if (!page_insert(&p,first,sizeof first-1,&a) ||\n      !page_insert(&p,second,sizeof second-1,&b)) return 1;\n  printf(\"lengths=%zu,%zu used=%zu free_end=%zu\\n\",\n         p.length[a],p.length[b],PSIZE-p.free_end,p.free_end);\n  return 0;\n}\n",
          "page.h": "#ifndef PAGE_H\n#define PAGE_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { PSIZE = 64, MAX_SLOTS = 8 };\ntypedef struct {\n  unsigned char bytes[PSIZE];\n  size_t offset[MAX_SLOTS], length[MAX_SLOTS], count, free_end;\n} Page;\nvoid page_init(Page *p);\nbool validate_page(const Page *p);\nbool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot);\nbool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length);\nbool page_delete(Page *p, size_t slot);\nbool compact(Page *p);\nsize_t live_bytes(const Page *p);\n#endif\n",
          "page.c": "#include \"page.h\"\n#include <string.h>\n\nvoid page_init(Page *p) {\n  *p = (Page){.free_end=PSIZE};\n}\nbool validate_page(const Page *p) {\n  if (p->count>MAX_SLOTS || p->free_end>PSIZE) return false;\n  for (size_t i=0; i<p->count; ++i) {\n    size_t off=p->offset[i],len=p->length[i];\n    if (off>PSIZE || len>PSIZE-off) return false;\n    if (!len) continue;\n    if (off<p->free_end) return false;\n    for (size_t j=0; j<i; ++j) {\n      if (!p->length[j]) continue;\n      // Earlier ranges already passed validation.\n      if (off<p->offset[j]+p->length[j] && p->offset[j]<off+len) return false;\n    }\n  }\n  return true;\n}\nbool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot) {\n  if (!validate_page(p) || !n || p->count==MAX_SLOTS || n>p->free_end) return false;\n  size_t i=p->count;\n  p->free_end-=n;\n  memmove(p->bytes+p->free_end,data,n);\n  p->offset[i]=p->free_end;\n  p->length[i]=n;\n  ++p->count;\n  *slot=i;\n  return true;\n}\nbool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length) {\n  if (!validate_page(p) || slot>=p->count || !p->length[slot]) return false;\n  *data=p->bytes+p->offset[slot];\n  *length=p->length[slot];\n  return true;\n}\nbool page_delete(Page *p, size_t slot) {\n  if (!validate_page(p) || slot>=p->count || !p->length[slot]) return false;\n  p->length[slot]=0;\n  return true;\n}\nbool compact(Page *p) {\n  if (!validate_page(p)) return false;\n  Page next;\n  page_init(&next);\n  next.count=p->count;\n  for (size_t i=0; i<p->count; ++i) if (p->length[i]) {\n    if (p->length[i]>next.free_end) return false;\n    next.free_end-=p->length[i];\n    next.offset[i]=next.free_end;\n    next.length[i]=p->length[i];\n    memcpy(next.bytes+next.free_end,p->bytes+p->offset[i],p->length[i]);\n  }\n  *p=next;\n  return true;\n}\n/* Caller supplies an already validated page. */\nsize_t live_bytes(const Page *p) {\n  size_t n=0;\n  for (size_t i=0; i<p->count; ++i) n+=p->length[i];\n  return n;\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true
      },
      "3": {
        "intro": "A slot directory maps a slot number to the current offset and length; it can change when payload moves.",
        "explanation": "Slot 0 holds Ada and slot 1 holds Ken. page_read resolves slot 1 and returns a borrowed pointer plus length. compact can relocate live payloads while retaining their directory indexes; the page validates all ranges before copying. Deleted slots are never reused in this model. A real multi-page locator includes the page ID; if slot reuse is introduced, a generation counter or lifetime policy is needed to stop an old locator naming a different record. A capstone append never moves an earlier record. The packed snapshot preserves insertion order and returns caller-owned copies. Repacking creates a new snapshot, so old locators must not be used as permanent row handles.",
        "code": "#include \"page.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n  Page p; page_init(&p);\n  size_t a,b,n;\n  const unsigned char *data;\n  const unsigned char first[]=\"Ada\",second[]=\"Ken\";\n  if (!page_insert(&p,first,sizeof first-1,&a) ||\n      !page_insert(&p,second,sizeof second-1,&b)) return 1;\n  size_t before=p.offset[b];\n  if (!page_read(&p,b,&data,&n)) return 1;\n  printf(\"slot=%zu before=%zu offset=%zu text=%.*s\\n\",\n         b,before,p.offset[b],(int)n,(const char *)data);\n  return 0;\n}\n",
        "expected": "slot=1 before=58 offset=58 text=Ken",
        "walkthrough": "Ada occupies [61,64), Ken [58,61). Reading slot 1 returns Ken at offset 58. Deleting Ada and compacting can relocate Ken to [61,64) while slot 1 still resolves to the same three bytes.",
        "pitfall": "A borrowed pointer into the Page array is not a stable logical locator across compaction. The object may remain at the same address while the bytes at that offset change. Resolve the slot again.",
        "question": "Which should a long-lived locator retain?",
        "choices": [
          "A slot identity under a documented reuse policy",
          "An unchecked payload address"
        ],
        "answer": 0,
        "why": "Relocation can change offsets even when the logical record survives.",
        "tryit": "Immediately after size_t before=p.offset[b]; insert if (!page_delete(&p,a) || !compact(&p)) return 1;. Then run. Expect slot=1 before=58 offset=61 text=Ken. The earlier offset remains recorded while the actual read resolves the new one.",
        "input": "",
        "runtime": "native",
        "extension": "Keep that changed run. Before return, add const unsigned char *kept=second; size_t kept_n=99; then bool rejected=!page_read(&p,a,&kept,&kept_n); then printf(\"deleted_rejected=%d preserved=%d\\n\",rejected,kept==second&&kept_n==99);. Expect both indicators 1. The native contract also checks this; restore afterward.",
        "prediction": "Which value should remain stable after deleting Ada and compacting?",
        "files": {
          "main.c": "#include \"page.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n  Page p; page_init(&p);\n  size_t a,b,n;\n  const unsigned char *data;\n  const unsigned char first[]=\"Ada\",second[]=\"Ken\";\n  if (!page_insert(&p,first,sizeof first-1,&a) ||\n      !page_insert(&p,second,sizeof second-1,&b)) return 1;\n  size_t before=p.offset[b];\n  if (!page_read(&p,b,&data,&n)) return 1;\n  printf(\"slot=%zu before=%zu offset=%zu text=%.*s\\n\",\n         b,before,p.offset[b],(int)n,(const char *)data);\n  return 0;\n}\n",
          "page.h": "#ifndef PAGE_H\n#define PAGE_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { PSIZE = 64, MAX_SLOTS = 8 };\ntypedef struct {\n  unsigned char bytes[PSIZE];\n  size_t offset[MAX_SLOTS], length[MAX_SLOTS], count, free_end;\n} Page;\nvoid page_init(Page *p);\nbool validate_page(const Page *p);\nbool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot);\nbool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length);\nbool page_delete(Page *p, size_t slot);\nbool compact(Page *p);\nsize_t live_bytes(const Page *p);\n#endif\n",
          "page.c": "#include \"page.h\"\n#include <string.h>\n\nvoid page_init(Page *p) {\n  *p = (Page){.free_end=PSIZE};\n}\nbool validate_page(const Page *p) {\n  if (p->count>MAX_SLOTS || p->free_end>PSIZE) return false;\n  for (size_t i=0; i<p->count; ++i) {\n    size_t off=p->offset[i],len=p->length[i];\n    if (off>PSIZE || len>PSIZE-off) return false;\n    if (!len) continue;\n    if (off<p->free_end) return false;\n    for (size_t j=0; j<i; ++j) {\n      if (!p->length[j]) continue;\n      // Earlier ranges already passed validation.\n      if (off<p->offset[j]+p->length[j] && p->offset[j]<off+len) return false;\n    }\n  }\n  return true;\n}\nbool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot) {\n  if (!validate_page(p) || !n || p->count==MAX_SLOTS || n>p->free_end) return false;\n  size_t i=p->count;\n  p->free_end-=n;\n  memmove(p->bytes+p->free_end,data,n);\n  p->offset[i]=p->free_end;\n  p->length[i]=n;\n  ++p->count;\n  *slot=i;\n  return true;\n}\nbool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length) {\n  if (!validate_page(p) || slot>=p->count || !p->length[slot]) return false;\n  *data=p->bytes+p->offset[slot];\n  *length=p->length[slot];\n  return true;\n}\nbool page_delete(Page *p, size_t slot) {\n  if (!validate_page(p) || slot>=p->count || !p->length[slot]) return false;\n  p->length[slot]=0;\n  return true;\n}\nbool compact(Page *p) {\n  if (!validate_page(p)) return false;\n  Page next;\n  page_init(&next);\n  next.count=p->count;\n  for (size_t i=0; i<p->count; ++i) if (p->length[i]) {\n    if (p->length[i]>next.free_end) return false;\n    next.free_end-=p->length[i];\n    next.offset[i]=next.free_end;\n    next.length[i]=p->length[i];\n    memcpy(next.bytes+next.free_end,p->bytes+p->offset[i],p->length[i]);\n  }\n  *p=next;\n  return true;\n}\n/* Caller supplies an already validated page. */\nsize_t live_bytes(const Page *p) {\n  size_t n=0;\n  for (size_t i=0; i<p->count; ++i) n+=p->length[i];\n  return n;\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true
      },
      "4": {
        "intro": "Logical deletion removes a record but its former bytes may remain allocated. Compaction reclaims contiguous payload space.",
        "explanation": "page_delete sets a live length to zero without changing count or free_end. The unused allocated bytes cause fragmentation. compact validates metadata, builds a fresh page containing only live payloads from the high end and publishes it after copying; it preserves directory count and live slot indexes. It reclaims payload bytes, not slot indexes. It does not promise secure erasure. Logical access to a deleted slot rejects, and future slot reuse would require a generation or lifetime policy. The separate checkpoint 4 packer does not implement deletion or compaction. Here the mutable original example preserves live slots while moving bytes; those offsets are resolved again before access.",
        "code": "#include \"page.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n  Page p; page_init(&p);\n  size_t a,b,n;\n  const unsigned char *data;\n  const unsigned char first[]=\"Ada\",second[]=\"Grace\";\n  if (!page_insert(&p,first,sizeof first-1,&a) ||\n      !page_insert(&p,second,sizeof second-1,&b) || !page_delete(&p,a)) return 1;\n  printf(\"before allocated=%zu live=%zu free=%zu\\n\",PSIZE-p.free_end,live_bytes(&p),p.free_end);\n  if (!compact(&p) || !page_read(&p,b,&data,&n)) return 1;\n  printf(\"live_bytes=%zu surviving_slot=%zu offset=%zu free=%zu text=%.*s slots=%zu\\n\",\n         live_bytes(&p),b,p.offset[b],p.free_end,(int)n,(const char *)data,p.count);\n  return 0;\n}\n",
        "expected": "before allocated=8 live=5 free=56\nlive_bytes=5 surviving_slot=1 offset=59 free=59 text=Grace slots=2",
        "walkthrough": "Ada3 and Grace5 allocate [56,64). After deletion, five bytes remain live and three dead bytes stay allocated; free_end is still 56. Compaction copies Grace to [59,64) while slot 1 remains, and restores three contiguous free payload bytes.",
        "pitfall": "A deleted slot is not automatically reusable without considering stale locators.",
        "question": "Does marking a slot deleted immediately increase contiguous free space?",
        "choices": [
          "No; free_end stays unchanged until compaction",
          "Yes; every deleted byte becomes available immediately"
        ],
        "answer": 0,
        "why": "Deletion only clears the logical length. Compaction reclaims the contiguous payload region.",
        "tryit": "Change second[] from \"Grace\" to \"Ken\". Predict and run: before allocated=6 live=3 free=58; afterward live_bytes=3 surviving_slot=1 offset=61 free=61 text=Ken slots=2. Explain why the directory count stays two.",
        "input": "",
        "runtime": "native",
        "extension": "Restore. Test all-deleted and directory-full pages in the independent fixture. Compaction of all-deleted records frees all payload bytes but does not recover directory entries. A later design could reuse slots with (page ID, slot, generation) locators, but this model does not.",
        "prediction": "How many allocated and live bytes remain immediately after deleting Ada?",
        "exampleTable": {
          "caption": "Actual original payload allocation and live state",
          "headings": [
            "Stage",
            "Allocated bytes",
            "Live bytes",
            "Free prefix",
            "Directory count"
          ],
          "rows": [
            [
              "After both inserts",
              "8",
              "8",
              "[0,56)",
              "2"
            ],
            [
              "After deleting Ada",
              "8",
              "5",
              "[0,56)",
              "2"
            ],
            [
              "After compaction",
              "5",
              "5",
              "[0,59)",
              "2"
            ]
          ]
        },
        "files": {
          "main.c": "#include \"page.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n  Page p; page_init(&p);\n  size_t a,b,n;\n  const unsigned char *data;\n  const unsigned char first[]=\"Ada\",second[]=\"Grace\";\n  if (!page_insert(&p,first,sizeof first-1,&a) ||\n      !page_insert(&p,second,sizeof second-1,&b) || !page_delete(&p,a)) return 1;\n  printf(\"before allocated=%zu live=%zu free=%zu\\n\",PSIZE-p.free_end,live_bytes(&p),p.free_end);\n  if (!compact(&p) || !page_read(&p,b,&data,&n)) return 1;\n  printf(\"live_bytes=%zu surviving_slot=%zu offset=%zu free=%zu text=%.*s slots=%zu\\n\",\n         live_bytes(&p),b,p.offset[b],p.free_end,(int)n,(const char *)data,p.count);\n  return 0;\n}\n",
          "page.h": "#ifndef PAGE_H\n#define PAGE_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { PSIZE = 64, MAX_SLOTS = 8 };\ntypedef struct {\n  unsigned char bytes[PSIZE];\n  size_t offset[MAX_SLOTS], length[MAX_SLOTS], count, free_end;\n} Page;\nvoid page_init(Page *p);\nbool validate_page(const Page *p);\nbool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot);\nbool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length);\nbool page_delete(Page *p, size_t slot);\nbool compact(Page *p);\nsize_t live_bytes(const Page *p);\n#endif\n",
          "page.c": "#include \"page.h\"\n#include <string.h>\n\nvoid page_init(Page *p) {\n  *p = (Page){.free_end=PSIZE};\n}\nbool validate_page(const Page *p) {\n  if (p->count>MAX_SLOTS || p->free_end>PSIZE) return false;\n  for (size_t i=0; i<p->count; ++i) {\n    size_t off=p->offset[i],len=p->length[i];\n    if (off>PSIZE || len>PSIZE-off) return false;\n    if (!len) continue;\n    if (off<p->free_end) return false;\n    for (size_t j=0; j<i; ++j) {\n      if (!p->length[j]) continue;\n      // Earlier ranges already passed validation.\n      if (off<p->offset[j]+p->length[j] && p->offset[j]<off+len) return false;\n    }\n  }\n  return true;\n}\nbool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot) {\n  if (!validate_page(p) || !n || p->count==MAX_SLOTS || n>p->free_end) return false;\n  size_t i=p->count;\n  p->free_end-=n;\n  memmove(p->bytes+p->free_end,data,n);\n  p->offset[i]=p->free_end;\n  p->length[i]=n;\n  ++p->count;\n  *slot=i;\n  return true;\n}\nbool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length) {\n  if (!validate_page(p) || slot>=p->count || !p->length[slot]) return false;\n  *data=p->bytes+p->offset[slot];\n  *length=p->length[slot];\n  return true;\n}\nbool page_delete(Page *p, size_t slot) {\n  if (!validate_page(p) || slot>=p->count || !p->length[slot]) return false;\n  p->length[slot]=0;\n  return true;\n}\nbool compact(Page *p) {\n  if (!validate_page(p)) return false;\n  Page next;\n  page_init(&next);\n  next.count=p->count;\n  for (size_t i=0; i<p->count; ++i) if (p->length[i]) {\n    if (p->length[i]>next.free_end) return false;\n    next.free_end-=p->length[i];\n    next.offset[i]=next.free_end;\n    next.length[i]=p->length[i];\n    memcpy(next.bytes+next.free_end,p->bytes+p->offset[i],p->length[i]);\n  }\n  *p=next;\n  return true;\n}\n/* Caller supplies an already validated page. */\nsize_t live_bytes(const Page *p) {\n  size_t n=0;\n  for (size_t i=0; i<p->count; ++i) n+=p->length[i];\n  return n;\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true
      },
      "5": {
        "intro": "A database buffer cache retains requested pages in memory. A hit reuses a resident frame; a miss may evict one. Dirty means modified relative to backing storage.",
        "explanation": "The bounded model has two frames, eight integer-valued backing pages (IDs 0–7) and the most recently used frame index. A hit updates recent without a modeled read. A miss picks an unused frame or the other frame (least recently used). A dirty victim writes its modified value to the separate backing array before replacement, incrementing modeled writes; the new frame loads the backing value and increments modeled reads. Bounds and counter saturation reject before I/O-like state changes. This is an in-memory accounting model, not file I/O, durability or real failure simulation. A real cache needs checked writeback and a pinning policy; a returned Frame pointer only describes that resident record until a later fetch may replace it. The capstone uses an owned in-memory page array without eviction or a backing file. This original deterministic cache model explains why a frame can be reused and why a borrowed pointer into such a frame cannot be a long-lived row handle.",
        "code": "#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n\nenum { PAGES=8, FRAMES=2 };\ntypedef struct { unsigned id; int value; bool valid,dirty; } Frame;\ntypedef struct {\n  Frame frames[FRAMES];\n  int backing[PAGES];\n  size_t recent,reads,writes;\n} Cache;\nvoid cache_init(Cache *c) {\n  *c=(Cache){.recent=0};\n  for (unsigned id=0;id<PAGES;++id) c->backing[id]=(int)id*10;\n}\nFrame *fetch(Cache *c,unsigned id) {\n  if (id>=PAGES) return NULL;\n  for (size_t i=0;i<FRAMES;++i) if (c->frames[i].valid && c->frames[i].id==id) {\n    c->recent=i; return &c->frames[i];\n  }\n  size_t victim=!c->frames[0].valid?0:!c->frames[1].valid?1:1-c->recent;\n  Frame *f=&c->frames[victim];\n  if (c->reads==SIZE_MAX || (f->valid && f->dirty && c->writes==SIZE_MAX)) return NULL;\n  if (f->valid && f->dirty) {\n    c->backing[f->id]=f->value;\n    ++c->writes;\n  }\n  *f=(Frame){id,c->backing[id],true,false};\n  ++c->reads;c->recent=victim;\n  return f;\n}\nbool cache_write(Cache *c,unsigned id,int value) {\n  Frame *f=fetch(c,id);\n  if (!f) return false;\n  f->value=value;f->dirty=true;\n  return true;\n}\nbool cached(const Cache *c,unsigned id) {\n  for (size_t i=0;i<FRAMES;++i) if (c->frames[i].valid&&c->frames[i].id==id) return true;\n  return false;\n}\n\nint main(void) {\n  Cache c; cache_init(&c);\n  if (!fetch(&c,1)) return 1;\n  if (!fetch(&c,2)) return 1;\n  if (!fetch(&c,1)) return 1;\n  if (!fetch(&c,3)) return 1;\n  printf(\"modeled_reads=%zu modeled_writes=%zu cached1=%d\\n\",c.reads,c.writes,cached(&c,1));\n  return 0;\n}\n",
        "expected": "modeled_reads=3 modeled_writes=0 cached1=1",
        "walkthrough": "Requests 1,2 fill two frames; request 1 hits and makes page 2 least recently used. Request 3 misses and evicts clean page 2. Three backing-array loads and no writeback occur; page 1 remains resident.",
        "pitfall": "This bounded trace does not address counter wraparound or pinned-frame exhaustion; those need production policies.",
        "question": "Can a dirty frame be discarded before successful write-back?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "Doing so loses the only modified page contents.",
        "tryit": "Change only the final fetch(&c,3) to fetch(&c,2). Predict and run: modeled_reads=2 modeled_writes=0 cached1=1. Explain why the repeated request needs no modeled read.",
        "input": "",
        "runtime": "browser",
        "extension": "Restore. Immediately after the checked fetch(&c,2), add if (!cache_write(&c,2,77)) return 1;. Keep the next request 1 and final request 3. Expect modeled_reads=3 modeled_writes=1 cached1=1. Before return, add Frame *reload=fetch(&c,2); if (!reload) return 1; then printf(\"reloaded=%d\\n\",reload->value);. Expect reloaded=77. The modified value survived modeled eviction/reload in the separate array, not physical storage.",
        "prediction": "Which page is least recently used after the third request, and is it dirty?",
        "exampleTable": {
          "caption": "Original two-frame cache sequence; backing counts are modeled",
          "headings": [
            "Request",
            "Outcome",
            "Frame 0",
            "Frame 1",
            "Most recent",
            "Reads/writes"
          ],
          "rows": [
            [
              "1",
              "Miss",
              "1 clean",
              "unused",
              "1",
              "1/0"
            ],
            [
              "2",
              "Miss",
              "1 clean",
              "2 clean",
              "2",
              "2/0"
            ],
            [
              "1",
              "Hit",
              "1 clean",
              "2 clean",
              "1",
              "2/0"
            ],
            [
              "3",
              "Miss, evict 2",
              "1 clean",
              "3 clean",
              "3",
              "3/0"
            ]
          ]
        }
      },
      "6": {
        "intro": "An inspector explains which byte ranges belong to logical records without trusting invalid metadata. This example displays an in-memory Page, not a serialized file.",
        "explanation": "validate_page checks count, free_end, offset before subtraction, length, live ranges above free_end and pairwise live overlap before the inspector indexes or adds offsets. It rejects invalid metadata rather than rendering it. The inspector prints half-open slot ranges and actual allocated bytes in hex, plus allocated/live totals. A deleted interval has zero live length; old allocated bytes can remain. An on-disk inspector would also need an explicitly encoded page layout and decoder; this example does not claim one. Verify actual bytes in the checkpoint 4 independent caller: the two records of lengths 37 and 22 fit with five directory bytes. Decode only after validating count, offsets, lengths and overlap. A database page grouping is distinct from an OS page or CPU cache line.",
        "code": "#include \"page.h\"\n#include <stdio.h>\n#include <string.h>\n\nbool inspect(const Page *p) {\n  if (!validate_page(p)) { puts(\"invalid page\"); return false; }\n  for (size_t i=0;i<p->count;++i)\n    printf(\"slot%zu %s [%zu,%zu)\\n\",i,p->length[i]?\"live\":\"deleted\",\n           p->offset[i],p->offset[i]+p->length[i]);\n  printf(\"free=[0,%zu) allocated=%zu live=%zu\\n\",p->free_end,PSIZE-p->free_end,live_bytes(p));\n  printf(\"allocated bytes:\");\n  for (size_t i=p->free_end;i<PSIZE;++i) printf(\" %02x\",(unsigned)p->bytes[i]);\n  puts(\"\");\n  return true;\n}\n\nint main(void) {\n  Page p; page_init(&p);\n  size_t a,b;\n  const unsigned char first[]=\"Ada\",second[]=\"Ken\";\n  if (!page_insert(&p,first,sizeof first-1,&a) ||\n      !page_insert(&p,second,sizeof second-1,&b) || !page_delete(&p,a)) return 1;\n  return !inspect(&p);\n}\n",
        "expected": "slot0 deleted [61,61)\nslot1 live [58,61)\nfree=[0,58) allocated=6 live=3\nallocated bytes: 4b 65 6e 41 64 61",
        "walkthrough": "Ada and Ken are adjacent in the payload. Deletion leaves slot 0 logically dead, but the allocated hex bytes still include 41 64 61 for Ada. Ken occupies [58,61), with 4b 65 6e. The two totals distinguish logical live bytes from allocated space.",
        "pitfall": "An inspector can contain the same out-of-bounds bugs as a loader if it follows offsets before validating them.",
        "question": "Should diagnostic tools validate imported offsets?",
        "choices": [
          "No, because they only display data",
          "Yes"
        ],
        "answer": 1,
        "why": "Displaying bytes still requires safe, bounded reads.",
        "tryit": "Remove only the deletion check: delete the text || !page_delete(&p,a) from the last checked expression. Predict both slot ranges, live=6, and unchanged allocated hex bytes. Adjacent half-open intervals share endpoint 61 without overlap.",
        "input": "",
        "runtime": "native",
        "extension": "Restore, then use the independent contract to check validator rejection of out-of-range offsets/lengths, overlapping live slots and count beyond capacity. Do not read invalid ranges; validate before rendering. Structural validation is not an integrity checksum.",
        "prediction": "Will deleting slot 0 erase the allocated bytes or only remove its live length?",
        "files": {
          "main.c": "#include \"page.h\"\n#include <stdio.h>\n#include <string.h>\n\nbool inspect(const Page *p) {\n  if (!validate_page(p)) { puts(\"invalid page\"); return false; }\n  for (size_t i=0;i<p->count;++i)\n    printf(\"slot%zu %s [%zu,%zu)\\n\",i,p->length[i]?\"live\":\"deleted\",\n           p->offset[i],p->offset[i]+p->length[i]);\n  printf(\"free=[0,%zu) allocated=%zu live=%zu\\n\",p->free_end,PSIZE-p->free_end,live_bytes(p));\n  printf(\"allocated bytes:\");\n  for (size_t i=p->free_end;i<PSIZE;++i) printf(\" %02x\",(unsigned)p->bytes[i]);\n  puts(\"\");\n  return true;\n}\n\nint main(void) {\n  Page p; page_init(&p);\n  size_t a,b;\n  const unsigned char first[]=\"Ada\",second[]=\"Ken\";\n  if (!page_insert(&p,first,sizeof first-1,&a) ||\n      !page_insert(&p,second,sizeof second-1,&b) || !page_delete(&p,a)) return 1;\n  return !inspect(&p);\n}\n",
          "page.h": "#ifndef PAGE_H\n#define PAGE_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { PSIZE = 64, MAX_SLOTS = 8 };\ntypedef struct {\n  unsigned char bytes[PSIZE];\n  size_t offset[MAX_SLOTS], length[MAX_SLOTS], count, free_end;\n} Page;\nvoid page_init(Page *p);\nbool validate_page(const Page *p);\nbool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot);\nbool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length);\nbool page_delete(Page *p, size_t slot);\nbool compact(Page *p);\nsize_t live_bytes(const Page *p);\n#endif\n",
          "page.c": "#include \"page.h\"\n#include <string.h>\n\nvoid page_init(Page *p) {\n  *p = (Page){.free_end=PSIZE};\n}\nbool validate_page(const Page *p) {\n  if (p->count>MAX_SLOTS || p->free_end>PSIZE) return false;\n  for (size_t i=0; i<p->count; ++i) {\n    size_t off=p->offset[i],len=p->length[i];\n    if (off>PSIZE || len>PSIZE-off) return false;\n    if (!len) continue;\n    if (off<p->free_end) return false;\n    for (size_t j=0; j<i; ++j) {\n      if (!p->length[j]) continue;\n      // Earlier ranges already passed validation.\n      if (off<p->offset[j]+p->length[j] && p->offset[j]<off+len) return false;\n    }\n  }\n  return true;\n}\nbool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot) {\n  if (!validate_page(p) || !n || p->count==MAX_SLOTS || n>p->free_end) return false;\n  size_t i=p->count;\n  p->free_end-=n;\n  memmove(p->bytes+p->free_end,data,n);\n  p->offset[i]=p->free_end;\n  p->length[i]=n;\n  ++p->count;\n  *slot=i;\n  return true;\n}\nbool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length) {\n  if (!validate_page(p) || slot>=p->count || !p->length[slot]) return false;\n  *data=p->bytes+p->offset[slot];\n  *length=p->length[slot];\n  return true;\n}\nbool page_delete(Page *p, size_t slot) {\n  if (!validate_page(p) || slot>=p->count || !p->length[slot]) return false;\n  p->length[slot]=0;\n  return true;\n}\nbool compact(Page *p) {\n  if (!validate_page(p)) return false;\n  Page next;\n  page_init(&next);\n  next.count=p->count;\n  for (size_t i=0; i<p->count; ++i) if (p->length[i]) {\n    if (p->length[i]>next.free_end) return false;\n    next.free_end-=p->length[i];\n    next.offset[i]=next.free_end;\n    next.length[i]=p->length[i];\n    memcpy(next.bytes+next.free_end,p->bytes+p->offset[i],p->length[i]);\n  }\n  *p=next;\n  return true;\n}\n/* Caller supplies an already validated page. */\nsize_t live_bytes(const Page *p) {\n  size_t n=0;\n  for (size_t i=0; i<p->count; ++i) n+=p->length[i];\n  return n;\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true
      }
    },
    "practicePlan": {
      "goal": "Locate, validate and manage records inside slotted storage pages.",
      "tasks": [
        "Run the current in-memory inspector and compare its half-open ranges, live/allocated totals and actual hex bytes.",
        "Choose Open Browser Linux below and run make check-examples PART=6. Inspect native/chapters/pages/contract.c in the source editor; it verifies independent payload, directory, boundary, rejection and compaction cases. To use the same page fixture inline, replace main.c with its contents while leaving page.h/page.c intact, Run code and expect page contract passed; operations=4096, then Reset. The native test command also prints PASS cache contract; sequences=4096 for the independent cache request/dirty-write fixture native/chapters/pages/cache-contract.c.",
        "Describe a possible explicit encoded page layout, including directory overhead; this model does not yet write it to disk. Explain the difference between slot stability and borrowed pointers.",
        "Open the continuing TinyDB project from Part 6. Use the independent page fixture to predict space and locators. Implement pager.c after the three prior checks and run make project PROJECT=tinydb-pager. Export all four edited modules and the whole-work archive before stopping or migrating."
      ],
      "checks": [
        "Confirm full logical state and output arguments on rejected operations; validate bounds and overlap before inspection.",
        "Confirm live payload bytes, stable slot IDs and reclaimed space after compaction. Empty/deleted and full-directory cases are distinct.",
        "Explain why the exact-fit page uses 59 payload and five directory bytes, why the second-page locator has offset 121, and how every failed pack/read/unpack preserves its destination. Keep the existing TDB3 disk format separate."
      ],
      "example": "pages-6",
      "command": "make check-examples PART=6",
      "workspace": "native/chapters/pages"
    }
  },
  "bplus-trees": {
    "intro": "Build a bounded in-memory B+ tree model: one root directory routes keys through at most eight leaf pointers into a fixed pool. Leaves hold at most four unique key/value pairs, copying values; multiple leaves require at least two entries each. Ordered leaf links support ranges. There is no disk I/O, recursive internal split or encoded page representation. The root remains a directory even with one leaf. A BTree contains pointers into its own pool: initialize it in its final location and never copy or move an initialized tree by struct assignment. In TinyDB checkpoint 5, use integer IDs for leaves and store locators into an owned packed snapshot.",
    "outcomes": [
      "Route point lookups through separator keys.",
      "Split full leaves and maintain ordered sibling links.",
      "Restore occupancy through borrowing or merging after deletion."
    ],
    "topics": {
      "1": {
        "intro": "Internal nodes route searches; ordered leaves store keys and values or record references. Larger fanout can reduce the number of levels traversed. The checkpoint directory stores minima and leaf IDs in memory.",
        "explanation": "In a general balanced B+ tree, normal occupancy and branching bounds make height logarithmic in entry count. A storage page can hold many routing separators; comparisons still happen within nodes. Here child is a single root directory over up to eight in-memory leaves, each holding four entries. It never creates another internal level and rejects splits when the directory or pool is full. Insertion order may exhaust leaves before all 32 entry slots are occupied; these objects are not disk pages or measured page reads.",
        "code": "#include \"btree.h\"\n#include <stdio.h>\n\nint main(void) {\n  BTree t; tree_init(&t);\n  for (int key=1; key<=7; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;\n  if (!tree_valid(&t)) return 1;\n  printf(\"root_children=%zu leaf_capacity=%d splits=%zu\\n\",t.n,LEAF_MAX,t.n-1);\n  print_leaves(&t);\n  return 0;\n}\n",
        "expected": "root_children=3 leaf_capacity=4 splits=2\nleaf0: 1 2\nleaf1: 3 4\nleaf2: 5 6 7",
        "walkthrough": "Keys 1–4 fill the first leaf; key 5 splits it into [1,2] and [3,4,5]. Key 6 fits in the right leaf. Key 7 splits that leaf into [3,4] and [5,6,7]. The root now has three children. For this insertion-only run there were two splits; leaf capacity stays four.",
        "pitfall": "This in-memory pointer model is not a serialized index; disk pages need stable page IDs and checked encoding.",
        "question": "Why does a large fanout help storage lookup?",
        "choices": [
          "It reduces the number of page levels visited",
          "It eliminates all comparisons"
        ],
        "answer": 0,
        "why": "Many routing choices fit within each fetched page.",
        "tryit": "Change key<=7 to key<=5. Predict root_children=2 leaf_capacity=4 splits=1 and the two leaves. Run and draw their ordered contents; the capacity is a fixed parameter.",
        "input": "",
        "runtime": "native",
        "extension": "Restore the starter; key<=18 fills all eight directory entries with this ascending sequence. The next split is rejected even though not all leaf entry arrays are full. Use the independent fixture to verify unchanged state on rejection rather than assuming capacity 32.",
        "prediction": "How many children and splits are present after the seven ascending inserts?",
        "exampleTable": {
          "caption": "Original directory order and linked leaves",
          "headings": [
            "Directory entry",
            "Live keys",
            "Next leaf"
          ],
          "rows": [
            [
              "0",
              "1, 2",
              "1"
            ],
            [
              "1",
              "3, 4",
              "2"
            ],
            [
              "2",
              "5, 6, 7",
              "none"
            ]
          ]
        },
        "files": {
          "main.c": "#include \"btree.h\"\n#include <stdio.h>\n\nint main(void) {\n  BTree t; tree_init(&t);\n  for (int key=1; key<=7; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;\n  if (!tree_valid(&t)) return 1;\n  printf(\"root_children=%zu leaf_capacity=%d splits=%zu\\n\",t.n,LEAF_MAX,t.n-1);\n  print_leaves(&t);\n  return 0;\n}\n",
          "btree.h": "#ifndef BTREE_H\n#define BTREE_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { LEAF_MAX = 4, LEAF_POOL = 8 };\ntypedef struct Leaf {\n  int key[LEAF_MAX], value[LEAF_MAX];\n  size_t n;\n  bool used;\n  struct Leaf *next;\n} Leaf;\ntypedef struct {\n  Leaf pages[LEAF_POOL];\n  Leaf *child[LEAF_POOL];\n  size_t n;\n} BTree;\n\ntypedef struct { int key,value; } Pair;\ntypedef struct { Pair pairs[LEAF_POOL*LEAF_MAX]; size_t count; } TreeResult;\nvoid tree_init(BTree *t);\nsize_t route(const BTree *t,int key);\nbool tree_find(const BTree *t,int key,int *out);\nbool tree_put(BTree *t,int key,int value);\nbool tree_erase(BTree *t,int key);\nTreeResult tree_range(const BTree *t,int lo,int hi);\nbool tree_valid(const BTree *t);\nvoid print_leaves(const BTree *t);\nvoid print_keys(const BTree *t);\n#endif\n",
          "insert.c": "#include \"btree.h\"\n\nvoid tree_init(BTree *t) {\n  *t = (BTree){.n = 1};\n  t->pages[0].used = true;\n  t->child[0] = &t->pages[0];\n}\nbool tree_put(BTree *t, int key, int value) {\n  size_t at = route(t, key);\n  Leaf *p = t->child[at];\n  int old;\n  if (tree_find(t, key, &old))\n    return false;\n  if (p->n < LEAF_MAX) {\n    size_t i = p->n++;\n    while (i && p->key[i - 1] > key) {\n      p->key[i] = p->key[i - 1];\n      p->value[i] = p->value[i - 1];\n      --i;\n    }\n    p->key[i] = key;\n    p->value[i] = value;\n    return true;\n  }\n  if (t->n == LEAF_POOL)\n    return false;\n  Leaf *right = NULL;\n  for (size_t i = 0; i < LEAF_POOL; ++i)\n    if (!t->pages[i].used) {\n      right = &t->pages[i];\n      break;\n    }\n  if (!right)\n    return false;\n  int keys[5], values[5];\n  size_t j = 0;\n  bool added = false;\n  for (size_t i = 0; i < 5; ++i) {\n    if (!added && (j == p->n || key < p->key[j])) {\n      keys[i] = key;\n      values[i] = value;\n      added = true;\n    } else {\n      keys[i] = p->key[j];\n      values[i] = p->value[j++];\n    }\n  }\n  *right = (Leaf){0};\n  right->used = true;\n  p->n = 2;\n  right->n = 3;\n  for (size_t i = 0; i < 2; ++i) {\n    p->key[i] = keys[i];\n    p->value[i] = values[i];\n  }\n  for (size_t i = 0; i < 3; ++i) {\n    right->key[i] = keys[i + 2];\n    right->value[i] = values[i + 2];\n  }\n  right->next = p->next;\n  p->next = right;\n  for (size_t i = t->n; i > at + 1; --i)\n    t->child[i] = t->child[i - 1];\n  t->child[at + 1] = right;\n  ++t->n;\n  return true;\n}\n",
          "erase.c": "#include \"btree.h\"\n\nbool tree_erase(BTree *t, int key) {\n  size_t at = route(t, key);\n  Leaf *p = t->child[at];\n  size_t pos = 0;\n  while (pos < p->n && p->key[pos] != key)\n    ++pos;\n  if (pos == p->n)\n    return false;\n  for (size_t i = pos + 1; i < p->n; ++i) {\n    p->key[i - 1] = p->key[i];\n    p->value[i - 1] = p->value[i];\n  }\n  --p->n;\n  if (t->n == 1 || p->n >= 2)\n    return true;\n  Leaf *left = at ? t->child[at - 1] : NULL,\n       *right = at + 1 < t->n ? t->child[at + 1] : NULL;\n  if (left && left->n > 2) {\n    for (size_t i = p->n; i > 0; --i) {\n      p->key[i] = p->key[i - 1];\n      p->value[i] = p->value[i - 1];\n    }\n    --left->n;\n    p->key[0] = left->key[left->n];\n    p->value[0] = left->value[left->n];\n    ++p->n;\n    return true;\n  }\n  if (right && right->n > 2) {\n    p->key[p->n] = right->key[0];\n    p->value[p->n++] = right->value[0];\n    for (size_t i = 1; i < right->n; ++i) {\n      right->key[i - 1] = right->key[i];\n      right->value[i - 1] = right->value[i];\n    }\n    --right->n;\n    return true;\n  }\n  size_t removed;\n  if (left) {\n    for (size_t i = 0; i < p->n; ++i) {\n      left->key[left->n] = p->key[i];\n      left->value[left->n++] = p->value[i];\n    }\n    left->next = p->next;\n    p->used = false;\n    removed = at;\n  } else {\n    for (size_t i = 0; i < right->n; ++i) {\n      p->key[p->n] = right->key[i];\n      p->value[p->n++] = right->value[i];\n    }\n    p->next = right->next;\n    right->used = false;\n    removed = at + 1;\n  }\n  for (size_t i = removed + 1; i < t->n; ++i)\n    t->child[i - 1] = t->child[i];\n  --t->n;\n  t->child[t->n] = NULL;\n  return true;\n}\n",
          "lookup.c": "#include \"btree.h\"\n\nsize_t route(const BTree *t, int key) {\n  size_t i = 0;\n  while (i + 1 < t->n && t->child[i + 1]->key[0] <= key)\n    ++i;\n  return i;\n}\nbool tree_find(const BTree *t, int key, int *out) {\n  const Leaf *p = t->child[route(t, key)];\n  for (size_t i = 0; i < p->n; ++i)\n    if (p->key[i] == key) {\n      *out = p->value[i];\n      return true;\n    }\n  return false;\n}\n\nTreeResult tree_range(const BTree *t,int lo,int hi) {\n  TreeResult result={.count=0};\n  if (lo>=hi) return result;\n  const Leaf *p=t->child[route(t,lo)];\n  for (;p;p=p->next)\n    for (size_t i=0;i<p->n;++i) {\n      if (p->key[i]>=hi) return result;\n      if (p->key[i]>=lo)\n        result.pairs[result.count++]=(Pair){p->key[i],p->value[i]};\n    }\n  return result;\n}\n",
          "inspect.c": "#include \"btree.h\"\n#include <stdio.h>\n\n/* Validate an initialized object; never dereference a child before membership check. */\nbool tree_valid(const BTree *t) {\n  if (!t->n || t->n>LEAF_POOL) return false;\n  bool seen[LEAF_POOL]={false};\n  for (size_t i=0;i<t->n;++i) {\n    size_t id=LEAF_POOL;\n    for (size_t j=0;j<LEAF_POOL;++j)\n      if (t->child[i]==&t->pages[j]) {id=j;break;}\n    if (id==LEAF_POOL || seen[id]) return false;\n    seen[id]=true;\n    const Leaf *p=&t->pages[id];\n    if (!p->used || p->n>LEAF_MAX || (t->n>1 && p->n<2)) return false;\n    for (size_t j=1;j<p->n;++j)\n      if (p->key[j-1]>=p->key[j]) return false;\n    if (i && t->child[i-1]->key[t->child[i-1]->n-1]>=p->key[0]) return false;\n    if (p->next!=(i+1<t->n?t->child[i+1]:NULL)) return false;\n  }\n  for (size_t i=0;i<LEAF_POOL;++i) if(t->pages[i].used!=seen[i]) return false;\n  return true;\n}\nvoid print_leaves(const BTree *t) {\n  for (size_t i=0;i<t->n;++i) {\n    printf(\"leaf%zu:\",i);\n    for (size_t j=0;j<t->child[i]->n;++j) printf(\" %d\",t->child[i]->key[j]);\n    puts(\"\");\n  }\n}\nvoid print_keys(const BTree *t) {\n  bool first=true;\n  for (size_t i=0;i<t->n;++i)\n    for (size_t j=0;j<t->child[i]->n;++j) {\n      printf(\"%s%d\",first?\"\":\" \",t->child[i]->key[j]);\n      first=false;\n    }\n  puts(\"\");\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true
      },
      "2": {
        "intro": "A separator identifies the next child’s inclusive lower routing boundary. In checkpoint 5, the independent fixture tests equality at separators 30 and 45.",
        "explanation": "route starts at directory index zero. While the next child exists and its first key is <= the search key, advance. The result is the rightmost eligible child; if the key is below every stored key, child 0 is the candidate. Separators are derived from minima of children after the first. With multiple leaves each is sorted/nonempty and ranges increase without overlap. The sole leaf may be empty; route never reads its first entry to find another child. inspect.c has an independent membership/occupancy/link validator; lookup.c has the routing code.",
        "code": "#include \"btree.h\"\n#include <stdio.h>\n\nint main(void) {\n  BTree t; tree_init(&t);\n  for (int key=1; key<=7; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;\n  if (!tree_valid(&t)) return 1;\n  for (size_t i=0;i<t.n;++i) {\n    const Leaf *p=t.child[i];\n    if (p->n) printf(\"leaf%zu min=%d count=%zu\\n\",i,p->key[0],p->n);\n    else printf(\"leaf%zu empty\\n\",i);\n  }\n  printf(\"route5=%zu route4=%zu route0=%zu\\n\",route(&t,5),route(&t,4),route(&t,0));\n  return 0;\n}\n",
        "expected": "leaf0 min=1 count=2\nleaf1 min=3 count=2\nleaf2 min=5 count=3\nroute5=2 route4=1 route0=0",
        "walkthrough": "Children contain [1,2], [3,4], [5,6,7]. Minima are 1,3,5; only 3 and 5 divide the directory ranges. Equality at 5 moves to child 2; 4 stops at child 1; 0 falls back to child 0 but is absent.",
        "pitfall": "Mixing left-inclusive and right-inclusive separator rules can lose keys exactly at boundaries.",
        "question": "When each separator is the next child’s minimum, where must a search for that exact key go?",
        "choices": [
          "Always to the preceding child",
          "To that next child"
        ],
        "answer": 1,
        "why": "This model uses the child’s minimum as an inclusive lower boundary.",
        "tryit": "Change key<=7 to key<=6. Predict both minima/counts and route fields. The second leaf is full [3,4,5,6]; no third child is allocated. route5 and route4 are both 1, route0 stays 0.",
        "input": "",
        "runtime": "native",
        "extension": "Restore; change route5= and route(&t,5) to route3= and route(&t,3). It routes to child 1. Then change the loop to key<=0 in a separate run; leaf0 is explicitly empty and every key routes to candidate child 0 without a meaningful minimum.",
        "prediction": "At key 5, which comparisons advance the route and which child wins?",
        "files": {
          "main.c": "#include \"btree.h\"\n#include <stdio.h>\n\nint main(void) {\n  BTree t; tree_init(&t);\n  for (int key=1; key<=7; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;\n  if (!tree_valid(&t)) return 1;\n  for (size_t i=0;i<t.n;++i) {\n    const Leaf *p=t.child[i];\n    if (p->n) printf(\"leaf%zu min=%d count=%zu\\n\",i,p->key[0],p->n);\n    else printf(\"leaf%zu empty\\n\",i);\n  }\n  printf(\"route5=%zu route4=%zu route0=%zu\\n\",route(&t,5),route(&t,4),route(&t,0));\n  return 0;\n}\n",
          "btree.h": "#ifndef BTREE_H\n#define BTREE_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { LEAF_MAX = 4, LEAF_POOL = 8 };\ntypedef struct Leaf {\n  int key[LEAF_MAX], value[LEAF_MAX];\n  size_t n;\n  bool used;\n  struct Leaf *next;\n} Leaf;\ntypedef struct {\n  Leaf pages[LEAF_POOL];\n  Leaf *child[LEAF_POOL];\n  size_t n;\n} BTree;\n\ntypedef struct { int key,value; } Pair;\ntypedef struct { Pair pairs[LEAF_POOL*LEAF_MAX]; size_t count; } TreeResult;\nvoid tree_init(BTree *t);\nsize_t route(const BTree *t,int key);\nbool tree_find(const BTree *t,int key,int *out);\nbool tree_put(BTree *t,int key,int value);\nbool tree_erase(BTree *t,int key);\nTreeResult tree_range(const BTree *t,int lo,int hi);\nbool tree_valid(const BTree *t);\nvoid print_leaves(const BTree *t);\nvoid print_keys(const BTree *t);\n#endif\n",
          "insert.c": "#include \"btree.h\"\n\nvoid tree_init(BTree *t) {\n  *t = (BTree){.n = 1};\n  t->pages[0].used = true;\n  t->child[0] = &t->pages[0];\n}\nbool tree_put(BTree *t, int key, int value) {\n  size_t at = route(t, key);\n  Leaf *p = t->child[at];\n  int old;\n  if (tree_find(t, key, &old))\n    return false;\n  if (p->n < LEAF_MAX) {\n    size_t i = p->n++;\n    while (i && p->key[i - 1] > key) {\n      p->key[i] = p->key[i - 1];\n      p->value[i] = p->value[i - 1];\n      --i;\n    }\n    p->key[i] = key;\n    p->value[i] = value;\n    return true;\n  }\n  if (t->n == LEAF_POOL)\n    return false;\n  Leaf *right = NULL;\n  for (size_t i = 0; i < LEAF_POOL; ++i)\n    if (!t->pages[i].used) {\n      right = &t->pages[i];\n      break;\n    }\n  if (!right)\n    return false;\n  int keys[5], values[5];\n  size_t j = 0;\n  bool added = false;\n  for (size_t i = 0; i < 5; ++i) {\n    if (!added && (j == p->n || key < p->key[j])) {\n      keys[i] = key;\n      values[i] = value;\n      added = true;\n    } else {\n      keys[i] = p->key[j];\n      values[i] = p->value[j++];\n    }\n  }\n  *right = (Leaf){0};\n  right->used = true;\n  p->n = 2;\n  right->n = 3;\n  for (size_t i = 0; i < 2; ++i) {\n    p->key[i] = keys[i];\n    p->value[i] = values[i];\n  }\n  for (size_t i = 0; i < 3; ++i) {\n    right->key[i] = keys[i + 2];\n    right->value[i] = values[i + 2];\n  }\n  right->next = p->next;\n  p->next = right;\n  for (size_t i = t->n; i > at + 1; --i)\n    t->child[i] = t->child[i - 1];\n  t->child[at + 1] = right;\n  ++t->n;\n  return true;\n}\n",
          "erase.c": "#include \"btree.h\"\n\nbool tree_erase(BTree *t, int key) {\n  size_t at = route(t, key);\n  Leaf *p = t->child[at];\n  size_t pos = 0;\n  while (pos < p->n && p->key[pos] != key)\n    ++pos;\n  if (pos == p->n)\n    return false;\n  for (size_t i = pos + 1; i < p->n; ++i) {\n    p->key[i - 1] = p->key[i];\n    p->value[i - 1] = p->value[i];\n  }\n  --p->n;\n  if (t->n == 1 || p->n >= 2)\n    return true;\n  Leaf *left = at ? t->child[at - 1] : NULL,\n       *right = at + 1 < t->n ? t->child[at + 1] : NULL;\n  if (left && left->n > 2) {\n    for (size_t i = p->n; i > 0; --i) {\n      p->key[i] = p->key[i - 1];\n      p->value[i] = p->value[i - 1];\n    }\n    --left->n;\n    p->key[0] = left->key[left->n];\n    p->value[0] = left->value[left->n];\n    ++p->n;\n    return true;\n  }\n  if (right && right->n > 2) {\n    p->key[p->n] = right->key[0];\n    p->value[p->n++] = right->value[0];\n    for (size_t i = 1; i < right->n; ++i) {\n      right->key[i - 1] = right->key[i];\n      right->value[i - 1] = right->value[i];\n    }\n    --right->n;\n    return true;\n  }\n  size_t removed;\n  if (left) {\n    for (size_t i = 0; i < p->n; ++i) {\n      left->key[left->n] = p->key[i];\n      left->value[left->n++] = p->value[i];\n    }\n    left->next = p->next;\n    p->used = false;\n    removed = at;\n  } else {\n    for (size_t i = 0; i < right->n; ++i) {\n      p->key[p->n] = right->key[i];\n      p->value[p->n++] = right->value[i];\n    }\n    p->next = right->next;\n    right->used = false;\n    removed = at + 1;\n  }\n  for (size_t i = removed + 1; i < t->n; ++i)\n    t->child[i - 1] = t->child[i];\n  --t->n;\n  t->child[t->n] = NULL;\n  return true;\n}\n",
          "lookup.c": "#include \"btree.h\"\n\nsize_t route(const BTree *t, int key) {\n  size_t i = 0;\n  while (i + 1 < t->n && t->child[i + 1]->key[0] <= key)\n    ++i;\n  return i;\n}\nbool tree_find(const BTree *t, int key, int *out) {\n  const Leaf *p = t->child[route(t, key)];\n  for (size_t i = 0; i < p->n; ++i)\n    if (p->key[i] == key) {\n      *out = p->value[i];\n      return true;\n    }\n  return false;\n}\n\nTreeResult tree_range(const BTree *t,int lo,int hi) {\n  TreeResult result={.count=0};\n  if (lo>=hi) return result;\n  const Leaf *p=t->child[route(t,lo)];\n  for (;p;p=p->next)\n    for (size_t i=0;i<p->n;++i) {\n      if (p->key[i]>=hi) return result;\n      if (p->key[i]>=lo)\n        result.pairs[result.count++]=(Pair){p->key[i],p->value[i]};\n    }\n  return result;\n}\n",
          "inspect.c": "#include \"btree.h\"\n#include <stdio.h>\n\n/* Validate an initialized object; never dereference a child before membership check. */\nbool tree_valid(const BTree *t) {\n  if (!t->n || t->n>LEAF_POOL) return false;\n  bool seen[LEAF_POOL]={false};\n  for (size_t i=0;i<t->n;++i) {\n    size_t id=LEAF_POOL;\n    for (size_t j=0;j<LEAF_POOL;++j)\n      if (t->child[i]==&t->pages[j]) {id=j;break;}\n    if (id==LEAF_POOL || seen[id]) return false;\n    seen[id]=true;\n    const Leaf *p=&t->pages[id];\n    if (!p->used || p->n>LEAF_MAX || (t->n>1 && p->n<2)) return false;\n    for (size_t j=1;j<p->n;++j)\n      if (p->key[j-1]>=p->key[j]) return false;\n    if (i && t->child[i-1]->key[t->child[i-1]->n-1]>=p->key[0]) return false;\n    if (p->next!=(i+1<t->n?t->child[i+1]:NULL)) return false;\n  }\n  for (size_t i=0;i<LEAF_POOL;++i) if(t->pages[i].used!=seen[i]) return false;\n  return true;\n}\nvoid print_leaves(const BTree *t) {\n  for (size_t i=0;i<t->n;++i) {\n    printf(\"leaf%zu:\",i);\n    for (size_t j=0;j<t->child[i]->n;++j) printf(\" %d\",t->child[i]->key[j]);\n    puts(\"\");\n  }\n}\nvoid print_keys(const BTree *t) {\n  bool first=true;\n  for (size_t i=0;i<t->n;++i)\n    for (size_t j=0;j<t->child[i]->n;++j) {\n      printf(\"%s%d\",first?\"\":\" \",t->child[i]->key[j]);\n      first=false;\n    }\n  puts(\"\");\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true
      },
      "3": {
        "intro": "A point lookup routes to one candidate leaf and scans its live entries. Range traversal is separate. A checkpoint entry stores a page/slot locator; the pager verifies and copies the actual row.",
        "explanation": "route checks at most eight ordered children in this fixed model; tree_find scans up to four live entries. A match copies the int value through a valid writable output pointer and returns true. A miss returns false without writing. The tree must be initialized and valid. A general B+ tree may traverse multiple internal levels and use searches within large nodes; this bounded model does not measure logarithmic height or actual page reads.",
        "code": "#include \"btree.h\"\n#include <stdio.h>\n\nint main(void) {\n  BTree t; tree_init(&t);\n  for (int key=1; key<=7; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;\n  if (!tree_valid(&t)) return 1;\n  int value=-1;\n  bool found=tree_find(&t,6,&value);\n  int before=value;\n  bool missing=!tree_find(&t,99,&value);\n  printf(\"found=%d value=%d missing=%d retained=%d\\n\",found,before,missing,value==before);\n  return 0;\n}\n",
        "expected": "found=1 value=60 missing=1 retained=1",
        "walkthrough": "Key 6 routes to leaf 2, which stores value 60. The separate lookup of 99 routes to the last leaf and fails; the saved value remains 60. The two operations and output are separate statements, making preservation explicit.",
        "pitfall": "A pointer to a leaf entry may be invalidated by a split, merge, or compaction; copied results simplify the caller’s lifetime contract.",
        "question": "If tree_find returns false, may the caller treat its output value as a found result?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "A false return reports no match. Check that Boolean before interpreting the output value; a value left from an earlier successful lookup is not a new match.",
        "tryit": "Change tree_find(&t,6,&value) to tree_find(&t,3,&value). Predict found=1 value=30 missing=1 retained=1. Equality at separator 3 routes to the second leaf.",
        "input": "",
        "runtime": "native",
        "extension": "Restore; test first query keys 0, 1, 7 and 99 in separate runs. Value starts at -1 and stays there on a miss. Change key<=7 to key<=0 in a separate run and check the empty sole leaf. The independent fixture compares every key/value after mutations.",
        "prediction": "Which output value must remain unchanged after the missing second query?",
        "files": {
          "main.c": "#include \"btree.h\"\n#include <stdio.h>\n\nint main(void) {\n  BTree t; tree_init(&t);\n  for (int key=1; key<=7; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;\n  if (!tree_valid(&t)) return 1;\n  int value=-1;\n  bool found=tree_find(&t,6,&value);\n  int before=value;\n  bool missing=!tree_find(&t,99,&value);\n  printf(\"found=%d value=%d missing=%d retained=%d\\n\",found,before,missing,value==before);\n  return 0;\n}\n",
          "btree.h": "#ifndef BTREE_H\n#define BTREE_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { LEAF_MAX = 4, LEAF_POOL = 8 };\ntypedef struct Leaf {\n  int key[LEAF_MAX], value[LEAF_MAX];\n  size_t n;\n  bool used;\n  struct Leaf *next;\n} Leaf;\ntypedef struct {\n  Leaf pages[LEAF_POOL];\n  Leaf *child[LEAF_POOL];\n  size_t n;\n} BTree;\n\ntypedef struct { int key,value; } Pair;\ntypedef struct { Pair pairs[LEAF_POOL*LEAF_MAX]; size_t count; } TreeResult;\nvoid tree_init(BTree *t);\nsize_t route(const BTree *t,int key);\nbool tree_find(const BTree *t,int key,int *out);\nbool tree_put(BTree *t,int key,int value);\nbool tree_erase(BTree *t,int key);\nTreeResult tree_range(const BTree *t,int lo,int hi);\nbool tree_valid(const BTree *t);\nvoid print_leaves(const BTree *t);\nvoid print_keys(const BTree *t);\n#endif\n",
          "insert.c": "#include \"btree.h\"\n\nvoid tree_init(BTree *t) {\n  *t = (BTree){.n = 1};\n  t->pages[0].used = true;\n  t->child[0] = &t->pages[0];\n}\nbool tree_put(BTree *t, int key, int value) {\n  size_t at = route(t, key);\n  Leaf *p = t->child[at];\n  int old;\n  if (tree_find(t, key, &old))\n    return false;\n  if (p->n < LEAF_MAX) {\n    size_t i = p->n++;\n    while (i && p->key[i - 1] > key) {\n      p->key[i] = p->key[i - 1];\n      p->value[i] = p->value[i - 1];\n      --i;\n    }\n    p->key[i] = key;\n    p->value[i] = value;\n    return true;\n  }\n  if (t->n == LEAF_POOL)\n    return false;\n  Leaf *right = NULL;\n  for (size_t i = 0; i < LEAF_POOL; ++i)\n    if (!t->pages[i].used) {\n      right = &t->pages[i];\n      break;\n    }\n  if (!right)\n    return false;\n  int keys[5], values[5];\n  size_t j = 0;\n  bool added = false;\n  for (size_t i = 0; i < 5; ++i) {\n    if (!added && (j == p->n || key < p->key[j])) {\n      keys[i] = key;\n      values[i] = value;\n      added = true;\n    } else {\n      keys[i] = p->key[j];\n      values[i] = p->value[j++];\n    }\n  }\n  *right = (Leaf){0};\n  right->used = true;\n  p->n = 2;\n  right->n = 3;\n  for (size_t i = 0; i < 2; ++i) {\n    p->key[i] = keys[i];\n    p->value[i] = values[i];\n  }\n  for (size_t i = 0; i < 3; ++i) {\n    right->key[i] = keys[i + 2];\n    right->value[i] = values[i + 2];\n  }\n  right->next = p->next;\n  p->next = right;\n  for (size_t i = t->n; i > at + 1; --i)\n    t->child[i] = t->child[i - 1];\n  t->child[at + 1] = right;\n  ++t->n;\n  return true;\n}\n",
          "erase.c": "#include \"btree.h\"\n\nbool tree_erase(BTree *t, int key) {\n  size_t at = route(t, key);\n  Leaf *p = t->child[at];\n  size_t pos = 0;\n  while (pos < p->n && p->key[pos] != key)\n    ++pos;\n  if (pos == p->n)\n    return false;\n  for (size_t i = pos + 1; i < p->n; ++i) {\n    p->key[i - 1] = p->key[i];\n    p->value[i - 1] = p->value[i];\n  }\n  --p->n;\n  if (t->n == 1 || p->n >= 2)\n    return true;\n  Leaf *left = at ? t->child[at - 1] : NULL,\n       *right = at + 1 < t->n ? t->child[at + 1] : NULL;\n  if (left && left->n > 2) {\n    for (size_t i = p->n; i > 0; --i) {\n      p->key[i] = p->key[i - 1];\n      p->value[i] = p->value[i - 1];\n    }\n    --left->n;\n    p->key[0] = left->key[left->n];\n    p->value[0] = left->value[left->n];\n    ++p->n;\n    return true;\n  }\n  if (right && right->n > 2) {\n    p->key[p->n] = right->key[0];\n    p->value[p->n++] = right->value[0];\n    for (size_t i = 1; i < right->n; ++i) {\n      right->key[i - 1] = right->key[i];\n      right->value[i - 1] = right->value[i];\n    }\n    --right->n;\n    return true;\n  }\n  size_t removed;\n  if (left) {\n    for (size_t i = 0; i < p->n; ++i) {\n      left->key[left->n] = p->key[i];\n      left->value[left->n++] = p->value[i];\n    }\n    left->next = p->next;\n    p->used = false;\n    removed = at;\n  } else {\n    for (size_t i = 0; i < right->n; ++i) {\n      p->key[p->n] = right->key[i];\n      p->value[p->n++] = right->value[i];\n    }\n    p->next = right->next;\n    right->used = false;\n    removed = at + 1;\n  }\n  for (size_t i = removed + 1; i < t->n; ++i)\n    t->child[i - 1] = t->child[i];\n  --t->n;\n  t->child[t->n] = NULL;\n  return true;\n}\n",
          "lookup.c": "#include \"btree.h\"\n\nsize_t route(const BTree *t, int key) {\n  size_t i = 0;\n  while (i + 1 < t->n && t->child[i + 1]->key[0] <= key)\n    ++i;\n  return i;\n}\nbool tree_find(const BTree *t, int key, int *out) {\n  const Leaf *p = t->child[route(t, key)];\n  for (size_t i = 0; i < p->n; ++i)\n    if (p->key[i] == key) {\n      *out = p->value[i];\n      return true;\n    }\n  return false;\n}\n\nTreeResult tree_range(const BTree *t,int lo,int hi) {\n  TreeResult result={.count=0};\n  if (lo>=hi) return result;\n  const Leaf *p=t->child[route(t,lo)];\n  for (;p;p=p->next)\n    for (size_t i=0;i<p->n;++i) {\n      if (p->key[i]>=hi) return result;\n      if (p->key[i]>=lo)\n        result.pairs[result.count++]=(Pair){p->key[i],p->value[i]};\n    }\n  return result;\n}\n",
          "inspect.c": "#include \"btree.h\"\n#include <stdio.h>\n\n/* Validate an initialized object; never dereference a child before membership check. */\nbool tree_valid(const BTree *t) {\n  if (!t->n || t->n>LEAF_POOL) return false;\n  bool seen[LEAF_POOL]={false};\n  for (size_t i=0;i<t->n;++i) {\n    size_t id=LEAF_POOL;\n    for (size_t j=0;j<LEAF_POOL;++j)\n      if (t->child[i]==&t->pages[j]) {id=j;break;}\n    if (id==LEAF_POOL || seen[id]) return false;\n    seen[id]=true;\n    const Leaf *p=&t->pages[id];\n    if (!p->used || p->n>LEAF_MAX || (t->n>1 && p->n<2)) return false;\n    for (size_t j=1;j<p->n;++j)\n      if (p->key[j-1]>=p->key[j]) return false;\n    if (i && t->child[i-1]->key[t->child[i-1]->n-1]>=p->key[0]) return false;\n    if (p->next!=(i+1<t->n?t->child[i+1]:NULL)) return false;\n  }\n  for (size_t i=0;i<LEAF_POOL;++i) if(t->pages[i].used!=seen[i]) return false;\n  return true;\n}\nvoid print_leaves(const BTree *t) {\n  for (size_t i=0;i<t->n;++i) {\n    printf(\"leaf%zu:\",i);\n    for (size_t j=0;j<t->child[i]->n;++j) printf(\" %d\",t->child[i]->key[j]);\n    puts(\"\");\n  }\n}\nvoid print_keys(const BTree *t) {\n  bool first=true;\n  for (size_t i=0;i<t->n;++i)\n    for (size_t j=0;j<t->child[i]->n;++j) {\n      printf(\"%s%d\",first?\"\":\" \",t->child[i]->key[j]);\n      first=false;\n    }\n  puts(\"\");\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true
      },
      "4": {
        "intro": "A fifth distinct pair overflows a four-entry leaf. Split sorted temporary entries into two leaves and repair both directory and links. Checkpoint 5 uses the same two-and-three split while constructing its snapshot.",
        "explanation": "tree_put first rejects duplicate keys. If the target leaf has room, insert in order. Otherwise check directory capacity and an unused pool leaf before changing entries. Merge old four and new pair into temporary arrays of five; first two stay left, last three go right. Link right to the old successor, left to right, and shift later directory entries before inserting right. The new right minimum is the inclusive separator. Both leaves meet occupancy; capacity/duplicate rejection preserves the valid tree. Inspect insert.c for the split implementation.",
        "code": "#include \"btree.h\"\n#include <stdio.h>\n\nint main(void) {\n  BTree t; tree_init(&t);\n  for (int key=1; key<=5; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;\n  if (!tree_valid(&t)) return 1;\n  if (t.n<2) { puts(\"no split\"); return 0; }\n  printf(\"leaves=%zu left=%zu right=%zu boundary=%d\\n\",\n         t.n,t.child[0]->n,t.child[1]->n,t.child[1]->key[0]);\n  print_leaves(&t);\n  return 0;\n}\n",
        "expected": "leaves=2 left=2 right=3 boundary=3\nleaf0: 1 2\nleaf1: 3 4 5",
        "walkthrough": "The full original leaf [1,2,3,4] plus key 5 creates sorted temporary [1,2,3,4,5]. Left becomes [1,2], right [3,4,5] and boundary 3; left.next names right. Directory order follows leaf links.",
        "pitfall": "A real multi-level implementation must propagate an internal-page overflow upward, including root growth.",
        "question": "Before splitting a leaf in the bounded two-level tree, which resources must be available?",
        "choices": [
          "Only whether the new key is positive",
          "Root-child capacity and a free leaf page"
        ],
        "answer": 1,
        "why": "A split needs both a new leaf and a new routing entry.",
        "tryit": "Change key<=5 to key<=6. Predict leaves=2 left=2 right=4 boundary=3 and both key sequences; the extra key fits the right leaf.",
        "input": "",
        "runtime": "native",
        "extension": "Restore. Replace the for loop with int keys[]={1,3,4,5,2}; then for (size_t i=0;i<5;++i) if (!tree_put(&t,keys[i],keys[i]*10)) return 1;. The overflowing key belongs in the middle; predict the same sorted leaves. Try key<=4 in a separate restored run to see no split. The independent fixture verifies duplicate and exhausted split preservation.",
        "prediction": "After the fifth insert, which two keys stay in the original leaf?",
        "files": {
          "main.c": "#include \"btree.h\"\n#include <stdio.h>\n\nint main(void) {\n  BTree t; tree_init(&t);\n  for (int key=1; key<=5; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;\n  if (!tree_valid(&t)) return 1;\n  if (t.n<2) { puts(\"no split\"); return 0; }\n  printf(\"leaves=%zu left=%zu right=%zu boundary=%d\\n\",\n         t.n,t.child[0]->n,t.child[1]->n,t.child[1]->key[0]);\n  print_leaves(&t);\n  return 0;\n}\n",
          "btree.h": "#ifndef BTREE_H\n#define BTREE_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { LEAF_MAX = 4, LEAF_POOL = 8 };\ntypedef struct Leaf {\n  int key[LEAF_MAX], value[LEAF_MAX];\n  size_t n;\n  bool used;\n  struct Leaf *next;\n} Leaf;\ntypedef struct {\n  Leaf pages[LEAF_POOL];\n  Leaf *child[LEAF_POOL];\n  size_t n;\n} BTree;\n\ntypedef struct { int key,value; } Pair;\ntypedef struct { Pair pairs[LEAF_POOL*LEAF_MAX]; size_t count; } TreeResult;\nvoid tree_init(BTree *t);\nsize_t route(const BTree *t,int key);\nbool tree_find(const BTree *t,int key,int *out);\nbool tree_put(BTree *t,int key,int value);\nbool tree_erase(BTree *t,int key);\nTreeResult tree_range(const BTree *t,int lo,int hi);\nbool tree_valid(const BTree *t);\nvoid print_leaves(const BTree *t);\nvoid print_keys(const BTree *t);\n#endif\n",
          "insert.c": "#include \"btree.h\"\n\nvoid tree_init(BTree *t) {\n  *t = (BTree){.n = 1};\n  t->pages[0].used = true;\n  t->child[0] = &t->pages[0];\n}\nbool tree_put(BTree *t, int key, int value) {\n  size_t at = route(t, key);\n  Leaf *p = t->child[at];\n  int old;\n  if (tree_find(t, key, &old))\n    return false;\n  if (p->n < LEAF_MAX) {\n    size_t i = p->n++;\n    while (i && p->key[i - 1] > key) {\n      p->key[i] = p->key[i - 1];\n      p->value[i] = p->value[i - 1];\n      --i;\n    }\n    p->key[i] = key;\n    p->value[i] = value;\n    return true;\n  }\n  if (t->n == LEAF_POOL)\n    return false;\n  Leaf *right = NULL;\n  for (size_t i = 0; i < LEAF_POOL; ++i)\n    if (!t->pages[i].used) {\n      right = &t->pages[i];\n      break;\n    }\n  if (!right)\n    return false;\n  int keys[5], values[5];\n  size_t j = 0;\n  bool added = false;\n  for (size_t i = 0; i < 5; ++i) {\n    if (!added && (j == p->n || key < p->key[j])) {\n      keys[i] = key;\n      values[i] = value;\n      added = true;\n    } else {\n      keys[i] = p->key[j];\n      values[i] = p->value[j++];\n    }\n  }\n  *right = (Leaf){0};\n  right->used = true;\n  p->n = 2;\n  right->n = 3;\n  for (size_t i = 0; i < 2; ++i) {\n    p->key[i] = keys[i];\n    p->value[i] = values[i];\n  }\n  for (size_t i = 0; i < 3; ++i) {\n    right->key[i] = keys[i + 2];\n    right->value[i] = values[i + 2];\n  }\n  right->next = p->next;\n  p->next = right;\n  for (size_t i = t->n; i > at + 1; --i)\n    t->child[i] = t->child[i - 1];\n  t->child[at + 1] = right;\n  ++t->n;\n  return true;\n}\n",
          "erase.c": "#include \"btree.h\"\n\nbool tree_erase(BTree *t, int key) {\n  size_t at = route(t, key);\n  Leaf *p = t->child[at];\n  size_t pos = 0;\n  while (pos < p->n && p->key[pos] != key)\n    ++pos;\n  if (pos == p->n)\n    return false;\n  for (size_t i = pos + 1; i < p->n; ++i) {\n    p->key[i - 1] = p->key[i];\n    p->value[i - 1] = p->value[i];\n  }\n  --p->n;\n  if (t->n == 1 || p->n >= 2)\n    return true;\n  Leaf *left = at ? t->child[at - 1] : NULL,\n       *right = at + 1 < t->n ? t->child[at + 1] : NULL;\n  if (left && left->n > 2) {\n    for (size_t i = p->n; i > 0; --i) {\n      p->key[i] = p->key[i - 1];\n      p->value[i] = p->value[i - 1];\n    }\n    --left->n;\n    p->key[0] = left->key[left->n];\n    p->value[0] = left->value[left->n];\n    ++p->n;\n    return true;\n  }\n  if (right && right->n > 2) {\n    p->key[p->n] = right->key[0];\n    p->value[p->n++] = right->value[0];\n    for (size_t i = 1; i < right->n; ++i) {\n      right->key[i - 1] = right->key[i];\n      right->value[i - 1] = right->value[i];\n    }\n    --right->n;\n    return true;\n  }\n  size_t removed;\n  if (left) {\n    for (size_t i = 0; i < p->n; ++i) {\n      left->key[left->n] = p->key[i];\n      left->value[left->n++] = p->value[i];\n    }\n    left->next = p->next;\n    p->used = false;\n    removed = at;\n  } else {\n    for (size_t i = 0; i < right->n; ++i) {\n      p->key[p->n] = right->key[i];\n      p->value[p->n++] = right->value[i];\n    }\n    p->next = right->next;\n    right->used = false;\n    removed = at + 1;\n  }\n  for (size_t i = removed + 1; i < t->n; ++i)\n    t->child[i - 1] = t->child[i];\n  --t->n;\n  t->child[t->n] = NULL;\n  return true;\n}\n",
          "lookup.c": "#include \"btree.h\"\n\nsize_t route(const BTree *t, int key) {\n  size_t i = 0;\n  while (i + 1 < t->n && t->child[i + 1]->key[0] <= key)\n    ++i;\n  return i;\n}\nbool tree_find(const BTree *t, int key, int *out) {\n  const Leaf *p = t->child[route(t, key)];\n  for (size_t i = 0; i < p->n; ++i)\n    if (p->key[i] == key) {\n      *out = p->value[i];\n      return true;\n    }\n  return false;\n}\n\nTreeResult tree_range(const BTree *t,int lo,int hi) {\n  TreeResult result={.count=0};\n  if (lo>=hi) return result;\n  const Leaf *p=t->child[route(t,lo)];\n  for (;p;p=p->next)\n    for (size_t i=0;i<p->n;++i) {\n      if (p->key[i]>=hi) return result;\n      if (p->key[i]>=lo)\n        result.pairs[result.count++]=(Pair){p->key[i],p->value[i]};\n    }\n  return result;\n}\n",
          "inspect.c": "#include \"btree.h\"\n#include <stdio.h>\n\n/* Validate an initialized object; never dereference a child before membership check. */\nbool tree_valid(const BTree *t) {\n  if (!t->n || t->n>LEAF_POOL) return false;\n  bool seen[LEAF_POOL]={false};\n  for (size_t i=0;i<t->n;++i) {\n    size_t id=LEAF_POOL;\n    for (size_t j=0;j<LEAF_POOL;++j)\n      if (t->child[i]==&t->pages[j]) {id=j;break;}\n    if (id==LEAF_POOL || seen[id]) return false;\n    seen[id]=true;\n    const Leaf *p=&t->pages[id];\n    if (!p->used || p->n>LEAF_MAX || (t->n>1 && p->n<2)) return false;\n    for (size_t j=1;j<p->n;++j)\n      if (p->key[j-1]>=p->key[j]) return false;\n    if (i && t->child[i-1]->key[t->child[i-1]->n-1]>=p->key[0]) return false;\n    if (p->next!=(i+1<t->n?t->child[i+1]:NULL)) return false;\n  }\n  for (size_t i=0;i<LEAF_POOL;++i) if(t->pages[i].used!=seen[i]) return false;\n  return true;\n}\nvoid print_leaves(const BTree *t) {\n  for (size_t i=0;i<t->n;++i) {\n    printf(\"leaf%zu:\",i);\n    for (size_t j=0;j<t->child[i]->n;++j) printf(\" %d\",t->child[i]->key[j]);\n    puts(\"\");\n  }\n}\nvoid print_keys(const BTree *t) {\n  bool first=true;\n  for (size_t i=0;i<t->n;++i)\n    for (size_t j=0;j<t->child[i]->n;++j) {\n      printf(\"%s%d\",first?\"\":\" \",t->child[i]->key[j]);\n      first=false;\n    }\n  puts(\"\");\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true
      },
      "5": {
        "intro": "A range returns ordered pairs with keys at or above the lower bound and below the upper bound. Route once, then follow leaf links. The original exercise uses [lo, hi); the TinyDB checkpoint caller instead checks [lo, hi], including the ending key.",
        "explanation": "tree_range uses [lo,hi); empty or inverted bounds return an empty result. From the candidate leaf for lo, skip smaller keys, copy matching key/value pairs into a bounded result, and stop at the first key >= hi. Ordered nonoverlapping leaves make later keys too large. The typed result is separate from output and always prints complete lines. A general balanced tree with node search and links can provide logical O(log n+k) work for k entries; physical I/O depends on storage/cache and is not modeled here.",
        "code": "#include \"btree.h\"\n#include <stdio.h>\n\nint main(void) {\n  BTree t; tree_init(&t);\n  for (int key=1; key<=7; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;\n  if (!tree_valid(&t)) return 1;\n  TreeResult result=tree_range(&t,2,8);\n  printf(\"keys=\");\n  for (size_t i=0;i<result.count;++i) printf(\"%s%d\",i?\" \":\"\",result.pairs[i].key);\n  printf(\"\\nvalues=\");\n  for (size_t i=0;i<result.count;++i) printf(\"%s%d\",i?\" \":\"\",result.pairs[i].value);\n  printf(\"\\ncount=%zu\\n\",result.count);\n  return 0;\n}\n",
        "expected": "keys=2 3 4 5 6 7\nvalues=20 30 40 50 60 70\ncount=6",
        "walkthrough": "Route 2 to leaf 0 and skip 1; copy 2, then 3,4 and 5,6,7 across links. Upper bound 8 is excluded. The output includes the copied values and exact count, not just keys.",
        "pitfall": "A range ending exactly at a separator must not duplicate or skip boundary keys.",
        "question": "For the range-query contract [lo,hi), is the upper endpoint hi included?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "The API uses a half-open [lo,hi) range.",
        "tryit": "Change tree_range(&t,2,8) to tree_range(&t,3,6). Predict keys 3 4 5, corresponding values 30 40 50, count 3. Explain why 6 is excluded.",
        "input": "",
        "runtime": "native",
        "extension": "Restore between runs and try [5,5), [8,2), [−2,0) by using -2 in C, and [8,10). Expect empty keys/values lines and count=0. The independent fixture compares complete ordered pairs, not merely displayed endpoints.",
        "prediction": "How many key/value pairs are returned by [2,8)?",
        "files": {
          "main.c": "#include \"btree.h\"\n#include <stdio.h>\n\nint main(void) {\n  BTree t; tree_init(&t);\n  for (int key=1; key<=7; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;\n  if (!tree_valid(&t)) return 1;\n  TreeResult result=tree_range(&t,2,8);\n  printf(\"keys=\");\n  for (size_t i=0;i<result.count;++i) printf(\"%s%d\",i?\" \":\"\",result.pairs[i].key);\n  printf(\"\\nvalues=\");\n  for (size_t i=0;i<result.count;++i) printf(\"%s%d\",i?\" \":\"\",result.pairs[i].value);\n  printf(\"\\ncount=%zu\\n\",result.count);\n  return 0;\n}\n",
          "btree.h": "#ifndef BTREE_H\n#define BTREE_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { LEAF_MAX = 4, LEAF_POOL = 8 };\ntypedef struct Leaf {\n  int key[LEAF_MAX], value[LEAF_MAX];\n  size_t n;\n  bool used;\n  struct Leaf *next;\n} Leaf;\ntypedef struct {\n  Leaf pages[LEAF_POOL];\n  Leaf *child[LEAF_POOL];\n  size_t n;\n} BTree;\n\ntypedef struct { int key,value; } Pair;\ntypedef struct { Pair pairs[LEAF_POOL*LEAF_MAX]; size_t count; } TreeResult;\nvoid tree_init(BTree *t);\nsize_t route(const BTree *t,int key);\nbool tree_find(const BTree *t,int key,int *out);\nbool tree_put(BTree *t,int key,int value);\nbool tree_erase(BTree *t,int key);\nTreeResult tree_range(const BTree *t,int lo,int hi);\nbool tree_valid(const BTree *t);\nvoid print_leaves(const BTree *t);\nvoid print_keys(const BTree *t);\n#endif\n",
          "insert.c": "#include \"btree.h\"\n\nvoid tree_init(BTree *t) {\n  *t = (BTree){.n = 1};\n  t->pages[0].used = true;\n  t->child[0] = &t->pages[0];\n}\nbool tree_put(BTree *t, int key, int value) {\n  size_t at = route(t, key);\n  Leaf *p = t->child[at];\n  int old;\n  if (tree_find(t, key, &old))\n    return false;\n  if (p->n < LEAF_MAX) {\n    size_t i = p->n++;\n    while (i && p->key[i - 1] > key) {\n      p->key[i] = p->key[i - 1];\n      p->value[i] = p->value[i - 1];\n      --i;\n    }\n    p->key[i] = key;\n    p->value[i] = value;\n    return true;\n  }\n  if (t->n == LEAF_POOL)\n    return false;\n  Leaf *right = NULL;\n  for (size_t i = 0; i < LEAF_POOL; ++i)\n    if (!t->pages[i].used) {\n      right = &t->pages[i];\n      break;\n    }\n  if (!right)\n    return false;\n  int keys[5], values[5];\n  size_t j = 0;\n  bool added = false;\n  for (size_t i = 0; i < 5; ++i) {\n    if (!added && (j == p->n || key < p->key[j])) {\n      keys[i] = key;\n      values[i] = value;\n      added = true;\n    } else {\n      keys[i] = p->key[j];\n      values[i] = p->value[j++];\n    }\n  }\n  *right = (Leaf){0};\n  right->used = true;\n  p->n = 2;\n  right->n = 3;\n  for (size_t i = 0; i < 2; ++i) {\n    p->key[i] = keys[i];\n    p->value[i] = values[i];\n  }\n  for (size_t i = 0; i < 3; ++i) {\n    right->key[i] = keys[i + 2];\n    right->value[i] = values[i + 2];\n  }\n  right->next = p->next;\n  p->next = right;\n  for (size_t i = t->n; i > at + 1; --i)\n    t->child[i] = t->child[i - 1];\n  t->child[at + 1] = right;\n  ++t->n;\n  return true;\n}\n",
          "erase.c": "#include \"btree.h\"\n\nbool tree_erase(BTree *t, int key) {\n  size_t at = route(t, key);\n  Leaf *p = t->child[at];\n  size_t pos = 0;\n  while (pos < p->n && p->key[pos] != key)\n    ++pos;\n  if (pos == p->n)\n    return false;\n  for (size_t i = pos + 1; i < p->n; ++i) {\n    p->key[i - 1] = p->key[i];\n    p->value[i - 1] = p->value[i];\n  }\n  --p->n;\n  if (t->n == 1 || p->n >= 2)\n    return true;\n  Leaf *left = at ? t->child[at - 1] : NULL,\n       *right = at + 1 < t->n ? t->child[at + 1] : NULL;\n  if (left && left->n > 2) {\n    for (size_t i = p->n; i > 0; --i) {\n      p->key[i] = p->key[i - 1];\n      p->value[i] = p->value[i - 1];\n    }\n    --left->n;\n    p->key[0] = left->key[left->n];\n    p->value[0] = left->value[left->n];\n    ++p->n;\n    return true;\n  }\n  if (right && right->n > 2) {\n    p->key[p->n] = right->key[0];\n    p->value[p->n++] = right->value[0];\n    for (size_t i = 1; i < right->n; ++i) {\n      right->key[i - 1] = right->key[i];\n      right->value[i - 1] = right->value[i];\n    }\n    --right->n;\n    return true;\n  }\n  size_t removed;\n  if (left) {\n    for (size_t i = 0; i < p->n; ++i) {\n      left->key[left->n] = p->key[i];\n      left->value[left->n++] = p->value[i];\n    }\n    left->next = p->next;\n    p->used = false;\n    removed = at;\n  } else {\n    for (size_t i = 0; i < right->n; ++i) {\n      p->key[p->n] = right->key[i];\n      p->value[p->n++] = right->value[i];\n    }\n    p->next = right->next;\n    right->used = false;\n    removed = at + 1;\n  }\n  for (size_t i = removed + 1; i < t->n; ++i)\n    t->child[i - 1] = t->child[i];\n  --t->n;\n  t->child[t->n] = NULL;\n  return true;\n}\n",
          "lookup.c": "#include \"btree.h\"\n\nsize_t route(const BTree *t, int key) {\n  size_t i = 0;\n  while (i + 1 < t->n && t->child[i + 1]->key[0] <= key)\n    ++i;\n  return i;\n}\nbool tree_find(const BTree *t, int key, int *out) {\n  const Leaf *p = t->child[route(t, key)];\n  for (size_t i = 0; i < p->n; ++i)\n    if (p->key[i] == key) {\n      *out = p->value[i];\n      return true;\n    }\n  return false;\n}\n\nTreeResult tree_range(const BTree *t,int lo,int hi) {\n  TreeResult result={.count=0};\n  if (lo>=hi) return result;\n  const Leaf *p=t->child[route(t,lo)];\n  for (;p;p=p->next)\n    for (size_t i=0;i<p->n;++i) {\n      if (p->key[i]>=hi) return result;\n      if (p->key[i]>=lo)\n        result.pairs[result.count++]=(Pair){p->key[i],p->value[i]};\n    }\n  return result;\n}\n",
          "inspect.c": "#include \"btree.h\"\n#include <stdio.h>\n\n/* Validate an initialized object; never dereference a child before membership check. */\nbool tree_valid(const BTree *t) {\n  if (!t->n || t->n>LEAF_POOL) return false;\n  bool seen[LEAF_POOL]={false};\n  for (size_t i=0;i<t->n;++i) {\n    size_t id=LEAF_POOL;\n    for (size_t j=0;j<LEAF_POOL;++j)\n      if (t->child[i]==&t->pages[j]) {id=j;break;}\n    if (id==LEAF_POOL || seen[id]) return false;\n    seen[id]=true;\n    const Leaf *p=&t->pages[id];\n    if (!p->used || p->n>LEAF_MAX || (t->n>1 && p->n<2)) return false;\n    for (size_t j=1;j<p->n;++j)\n      if (p->key[j-1]>=p->key[j]) return false;\n    if (i && t->child[i-1]->key[t->child[i-1]->n-1]>=p->key[0]) return false;\n    if (p->next!=(i+1<t->n?t->child[i+1]:NULL)) return false;\n  }\n  for (size_t i=0;i<LEAF_POOL;++i) if(t->pages[i].used!=seen[i]) return false;\n  return true;\n}\nvoid print_leaves(const BTree *t) {\n  for (size_t i=0;i<t->n;++i) {\n    printf(\"leaf%zu:\",i);\n    for (size_t j=0;j<t->child[i]->n;++j) printf(\" %d\",t->child[i]->key[j]);\n    puts(\"\");\n  }\n}\nvoid print_keys(const BTree *t) {\n  bool first=true;\n  for (size_t i=0;i<t->n;++i)\n    for (size_t j=0;j<t->child[i]->n;++j) {\n      printf(\"%s%d\",first?\"\":\" \",t->child[i]->key[j]);\n      first=false;\n    }\n  puts(\"\");\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true,
        "exampleTable": {
          "caption": "Original range traversal across the leaf chain",
          "headings": [
            "Leaf",
            "Live keys",
            "Returned pairs (key:value)"
          ],
          "rows": [
            [
              "0",
              "1 2",
              "2:20; skip 1"
            ],
            [
              "1",
              "3 4",
              "3:30, 4:40"
            ],
            [
              "2",
              "5 6 7",
              "5:50, 6:60, 7:70"
            ]
          ]
        }
      },
      "6": {
        "intro": "A deletion may underfill a leaf. With multiple leaves each needs at least two entries; borrow or merge adjacent leaves to restore occupancy. In checkpoint 5 the finished index is immutable, so use a new packed snapshot to reflect changed rows.",
        "explanation": "tree_erase routes and locates the key, then shifts later entries. Missing keys reject unchanged. If the only leaf remains or occupancy is at least two, stop. Otherwise prefer a left sibling with more than two pairs (move its largest pair to the front), else a right sibling with more than two (move its smallest pair to the end). If neither lends, merge with left if present, otherwise merge right into current. The underfilled one plus minimum two pairs fits four. Repair next links, mark the released pool leaf unused, shift root directory pointers and clear the unused last entry. Minima derive separators; reuse initializes released leaves. The sole leaf may be empty, but the root directory remains separate.",
        "code": "#include \"btree.h\"\n#include <stdio.h>\n\nint main(void) {\n  BTree t; tree_init(&t);\n  for (int key=1; key<=5; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;\n  if (!tree_valid(&t)) return 1;\n  puts(\"start:\"); print_leaves(&t);\n  if (!tree_erase(&t,1) || !tree_valid(&t)) return 1;\n  puts(\"after delete 1:\"); print_leaves(&t);\n  if (!tree_erase(&t,2) || !tree_valid(&t)) return 1;\n  puts(\"after delete 2:\"); print_leaves(&t);\n  printf(\"leaves=%zu remaining=\",t.n);\n  print_keys(&t);\n  return 0;\n}\n",
        "expected": "start:\nleaf0: 1 2\nleaf1: 3 4 5\nafter delete 1:\nleaf0: 2 3\nleaf1: 4 5\nafter delete 2:\nleaf0: 3 4 5\nleaves=1 remaining=3 4 5",
        "walkthrough": "Delete 1 from [1,2] makes [2]. Right [3,4,5] can lend 3, leaving [2,3] and [4,5], separator 4. Delete 2 makes [3]; right has only two, so merge right into left [3,4,5]. Root still contains one directory entry and next is NULL. This fixture exercises right borrowing and merging; the independent contract also covers left cases.",
        "pitfall": "Deleting a key without repairing separators or sibling links can leave point queries passing while ranges fail.",
        "question": "When may this model retain an empty leaf?",
        "choices": [
          "Any leaf after deletion",
          "Only when it is the sole leaf in the root directory"
        ],
        "answer": 1,
        "why": "The two-entry minimum is waived for the only remaining leaf.",
        "tryit": "Remove both the checked tree_erase(&t,2) line and the following puts(\"after delete 2:\"); print_leaves(&t); line. Predict the retained two leaves and remaining 2 3 4 5. Run, then Reset to observe the later merge again.",
        "input": "",
        "runtime": "native",
        "extension": "Use the independent fixture to check left borrow/merge, non-underfull deletion, missing keys, final deletion and pool reuse. After every operation compare all key/value pairs, occupancy, reachability, next links and used flags. A pointer to a released pool leaf is no longer a valid logical locator.",
        "prediction": "After deleting 1, what pair is borrowed and what is the new separator?",
        "files": {
          "main.c": "#include \"btree.h\"\n#include <stdio.h>\n\nint main(void) {\n  BTree t; tree_init(&t);\n  for (int key=1; key<=5; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;\n  if (!tree_valid(&t)) return 1;\n  puts(\"start:\"); print_leaves(&t);\n  if (!tree_erase(&t,1) || !tree_valid(&t)) return 1;\n  puts(\"after delete 1:\"); print_leaves(&t);\n  if (!tree_erase(&t,2) || !tree_valid(&t)) return 1;\n  puts(\"after delete 2:\"); print_leaves(&t);\n  printf(\"leaves=%zu remaining=\",t.n);\n  print_keys(&t);\n  return 0;\n}\n",
          "btree.h": "#ifndef BTREE_H\n#define BTREE_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { LEAF_MAX = 4, LEAF_POOL = 8 };\ntypedef struct Leaf {\n  int key[LEAF_MAX], value[LEAF_MAX];\n  size_t n;\n  bool used;\n  struct Leaf *next;\n} Leaf;\ntypedef struct {\n  Leaf pages[LEAF_POOL];\n  Leaf *child[LEAF_POOL];\n  size_t n;\n} BTree;\n\ntypedef struct { int key,value; } Pair;\ntypedef struct { Pair pairs[LEAF_POOL*LEAF_MAX]; size_t count; } TreeResult;\nvoid tree_init(BTree *t);\nsize_t route(const BTree *t,int key);\nbool tree_find(const BTree *t,int key,int *out);\nbool tree_put(BTree *t,int key,int value);\nbool tree_erase(BTree *t,int key);\nTreeResult tree_range(const BTree *t,int lo,int hi);\nbool tree_valid(const BTree *t);\nvoid print_leaves(const BTree *t);\nvoid print_keys(const BTree *t);\n#endif\n",
          "insert.c": "#include \"btree.h\"\n\nvoid tree_init(BTree *t) {\n  *t = (BTree){.n = 1};\n  t->pages[0].used = true;\n  t->child[0] = &t->pages[0];\n}\nbool tree_put(BTree *t, int key, int value) {\n  size_t at = route(t, key);\n  Leaf *p = t->child[at];\n  int old;\n  if (tree_find(t, key, &old))\n    return false;\n  if (p->n < LEAF_MAX) {\n    size_t i = p->n++;\n    while (i && p->key[i - 1] > key) {\n      p->key[i] = p->key[i - 1];\n      p->value[i] = p->value[i - 1];\n      --i;\n    }\n    p->key[i] = key;\n    p->value[i] = value;\n    return true;\n  }\n  if (t->n == LEAF_POOL)\n    return false;\n  Leaf *right = NULL;\n  for (size_t i = 0; i < LEAF_POOL; ++i)\n    if (!t->pages[i].used) {\n      right = &t->pages[i];\n      break;\n    }\n  if (!right)\n    return false;\n  int keys[5], values[5];\n  size_t j = 0;\n  bool added = false;\n  for (size_t i = 0; i < 5; ++i) {\n    if (!added && (j == p->n || key < p->key[j])) {\n      keys[i] = key;\n      values[i] = value;\n      added = true;\n    } else {\n      keys[i] = p->key[j];\n      values[i] = p->value[j++];\n    }\n  }\n  *right = (Leaf){0};\n  right->used = true;\n  p->n = 2;\n  right->n = 3;\n  for (size_t i = 0; i < 2; ++i) {\n    p->key[i] = keys[i];\n    p->value[i] = values[i];\n  }\n  for (size_t i = 0; i < 3; ++i) {\n    right->key[i] = keys[i + 2];\n    right->value[i] = values[i + 2];\n  }\n  right->next = p->next;\n  p->next = right;\n  for (size_t i = t->n; i > at + 1; --i)\n    t->child[i] = t->child[i - 1];\n  t->child[at + 1] = right;\n  ++t->n;\n  return true;\n}\n",
          "erase.c": "#include \"btree.h\"\n\nbool tree_erase(BTree *t, int key) {\n  size_t at = route(t, key);\n  Leaf *p = t->child[at];\n  size_t pos = 0;\n  while (pos < p->n && p->key[pos] != key)\n    ++pos;\n  if (pos == p->n)\n    return false;\n  for (size_t i = pos + 1; i < p->n; ++i) {\n    p->key[i - 1] = p->key[i];\n    p->value[i - 1] = p->value[i];\n  }\n  --p->n;\n  if (t->n == 1 || p->n >= 2)\n    return true;\n  Leaf *left = at ? t->child[at - 1] : NULL,\n       *right = at + 1 < t->n ? t->child[at + 1] : NULL;\n  if (left && left->n > 2) {\n    for (size_t i = p->n; i > 0; --i) {\n      p->key[i] = p->key[i - 1];\n      p->value[i] = p->value[i - 1];\n    }\n    --left->n;\n    p->key[0] = left->key[left->n];\n    p->value[0] = left->value[left->n];\n    ++p->n;\n    return true;\n  }\n  if (right && right->n > 2) {\n    p->key[p->n] = right->key[0];\n    p->value[p->n++] = right->value[0];\n    for (size_t i = 1; i < right->n; ++i) {\n      right->key[i - 1] = right->key[i];\n      right->value[i - 1] = right->value[i];\n    }\n    --right->n;\n    return true;\n  }\n  size_t removed;\n  if (left) {\n    for (size_t i = 0; i < p->n; ++i) {\n      left->key[left->n] = p->key[i];\n      left->value[left->n++] = p->value[i];\n    }\n    left->next = p->next;\n    p->used = false;\n    removed = at;\n  } else {\n    for (size_t i = 0; i < right->n; ++i) {\n      p->key[p->n] = right->key[i];\n      p->value[p->n++] = right->value[i];\n    }\n    p->next = right->next;\n    right->used = false;\n    removed = at + 1;\n  }\n  for (size_t i = removed + 1; i < t->n; ++i)\n    t->child[i - 1] = t->child[i];\n  --t->n;\n  t->child[t->n] = NULL;\n  return true;\n}\n",
          "lookup.c": "#include \"btree.h\"\n\nsize_t route(const BTree *t, int key) {\n  size_t i = 0;\n  while (i + 1 < t->n && t->child[i + 1]->key[0] <= key)\n    ++i;\n  return i;\n}\nbool tree_find(const BTree *t, int key, int *out) {\n  const Leaf *p = t->child[route(t, key)];\n  for (size_t i = 0; i < p->n; ++i)\n    if (p->key[i] == key) {\n      *out = p->value[i];\n      return true;\n    }\n  return false;\n}\n\nTreeResult tree_range(const BTree *t,int lo,int hi) {\n  TreeResult result={.count=0};\n  if (lo>=hi) return result;\n  const Leaf *p=t->child[route(t,lo)];\n  for (;p;p=p->next)\n    for (size_t i=0;i<p->n;++i) {\n      if (p->key[i]>=hi) return result;\n      if (p->key[i]>=lo)\n        result.pairs[result.count++]=(Pair){p->key[i],p->value[i]};\n    }\n  return result;\n}\n",
          "inspect.c": "#include \"btree.h\"\n#include <stdio.h>\n\n/* Validate an initialized object; never dereference a child before membership check. */\nbool tree_valid(const BTree *t) {\n  if (!t->n || t->n>LEAF_POOL) return false;\n  bool seen[LEAF_POOL]={false};\n  for (size_t i=0;i<t->n;++i) {\n    size_t id=LEAF_POOL;\n    for (size_t j=0;j<LEAF_POOL;++j)\n      if (t->child[i]==&t->pages[j]) {id=j;break;}\n    if (id==LEAF_POOL || seen[id]) return false;\n    seen[id]=true;\n    const Leaf *p=&t->pages[id];\n    if (!p->used || p->n>LEAF_MAX || (t->n>1 && p->n<2)) return false;\n    for (size_t j=1;j<p->n;++j)\n      if (p->key[j-1]>=p->key[j]) return false;\n    if (i && t->child[i-1]->key[t->child[i-1]->n-1]>=p->key[0]) return false;\n    if (p->next!=(i+1<t->n?t->child[i+1]:NULL)) return false;\n  }\n  for (size_t i=0;i<LEAF_POOL;++i) if(t->pages[i].used!=seen[i]) return false;\n  return true;\n}\nvoid print_leaves(const BTree *t) {\n  for (size_t i=0;i<t->n;++i) {\n    printf(\"leaf%zu:\",i);\n    for (size_t j=0;j<t->child[i]->n;++j) printf(\" %d\",t->child[i]->key[j]);\n    puts(\"\");\n  }\n}\nvoid print_keys(const BTree *t) {\n  bool first=true;\n  for (size_t i=0;i<t->n;++i)\n    for (size_t j=0;j<t->child[i]->n;++j) {\n      printf(\"%s%d\",first?\"\":\" \",t->child[i]->key[j]);\n      first=false;\n    }\n  puts(\"\");\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true
      }
    },
    "practicePlan": {
      "goal": "Test the bounded ordered index against a separate key/value reference and structural oracle.",
      "tasks": [
        "Choose Open Browser Linux below and run make check-examples PART=6. Inspect native/chapters/bplus-trees/contract.c in the source editor: it independently compares child membership, occupancy, ordering, leaf links, pool ownership and actual key/value pairs. Look for PASS B+ tree contract; operations=10240.",
        "To run the same fixture inline below, replace main.c with the contents of that file, leave all helper tabs intact, Run code and expect B+ tree contract passed; operations=10240, then Reset. The fixture tests both borrow/merge directions, duplicates, missing keys, capacity and pool reuse plus deterministic generated sequences.",
        "Extend the sequence tests or change the leaf capacities deliberately; maintain the documented root directory and occupancy contract. Do not copy an initialized BTree by ordinary struct assignment."
      ],
      "checks": [
        "Compare complete pairs and all directory/pool states, not just successful lookups. Rejected duplicate, capacity and missing-key operations preserve the original logical state.",
        "Compare typed ordered ranges against an independent sorted reference; test empty/inverted bounds."
      ],
      "example": "bplus-trees-6",
      "command": "make check-examples PART=6",
      "workspace": "native/chapters/bplus-trees"
    }
  },
  "planning": {
    "intro": "Choose a valid access path using a simple stated cost estimate, then distinguish that estimate from actual logical execution counters. Compare equivalent ordered results and matching join pairs. This chapter contains toy models and standalone C operators, not a general SQL planner or measured physical disk I/O. Continue your learner-owned TinyDB at checkpoint 6: plan and execute an inclusive key interval using the previous modules.",
    "outcomes": [
      "Distinguish estimates from actual row and page counters.",
      "Use selectivity and ordering requirements in plan choice.",
      "Expose an understandable EXPLAIN result."
    ],
    "topics": {
      "1": {
        "intro": "A scan visits table pages. An index can narrow candidates, but matching rows may still require data-page fetches. In checkpoint 6 your planner chooses between scanning decoded rows and applying the checkpoint 5 index to the same packed snapshot.",
        "explanation": "The toy estimate counts one unit per page fetch: scan costs table_pages, index costs index_levels + data_pages. The original assumes a cold cache, one descent, a distinct data page per matched row, and no extra index-leaf traversal. The separate data_pages field allows a clustered alternative. Real caches, repeated access, random/sequential cost and CPU work are omitted. The code checks range and unsigned addition, chooses index only when strictly less than scan, and chooses scan on a tie. Both paths must produce the same query result; this example does not execute them. In this non-covering model, positive matches require at least one distinct data page; zero matches requires zero matched data pages.",
        "code": "#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n\ntypedef struct {\n  size_t table_pages,index_levels,matches,data_pages;\n} Estimate;\nbool index_cost(Estimate e,size_t *out) {\n  if ((e.matches>0 && e.data_pages==0) ||\n      e.data_pages>e.table_pages || e.data_pages>e.matches ||\n      e.data_pages>SIZE_MAX-e.index_levels) return false;\n  *out=e.index_levels+e.data_pages;\n  return true;\n}\nconst char *choose(Estimate e,size_t cost) {\n  return cost<e.table_pages?\"index\":\"scan\";\n}\n\nint main(void) {\n  size_t wide_matches=98;\n  Estimate narrow={.table_pages=100,.index_levels=3,.matches=1,.data_pages=1};\n  Estimate wide={.table_pages=100,.index_levels=3,.matches=wide_matches,.data_pages=wide_matches};\n  size_t a,b;\n  if (!index_cost(narrow,&a)||!index_cost(wide,&b)) { puts(\"invalid estimate\"); return 0; }\n  printf(\"narrow=%s narrow_index_pages=%zu wide=%s wide_index_pages=%zu scan_pages=%zu\\n\",\n         choose(narrow,a),a,choose(wide,b),b,wide.table_pages);\n  return 0;\n}\n",
        "expected": "narrow=index narrow_index_pages=4 wide=scan wide_index_pages=101 scan_pages=100",
        "walkthrough": "For 100 scan pages, three index levels and one distinct data page, the index estimate is 4. For 98 data pages it is 101, so the scan estimate 100 wins. These are estimated units, not observed reads or time.",
        "pitfall": "Treating index lookup as free after O(log n) navigation ignores row fetches.",
        "question": "Can an index be slower than a scan?",
        "choices": [
          "Yes, especially for many scattered matches",
          "No, indexes always win"
        ],
        "answer": 0,
        "why": "Lookup and row-fetch costs can exceed a sequential scan.",
        "tryit": "Change wide_matches from 98 to 20. Predict index cost 23 and wide=index. Repeat for 96, 97 and 98 to find the tie at 97 where cost 100 chooses scan.",
        "input": "",
        "runtime": "browser",
        "extension": "Restore. Keep wide_matches=98 but replace .data_pages=wide_matches with .data_pages=10. Predict cost 13 and index. Clustering can change the page estimate without changing matching row count. In real indexes leaf traversal and repeated pages may also matter. In a separate restored run, setting .data_pages=0 with 98 matches reports invalid estimate; a covering-index path would need a different stated model.",
        "prediction": "Which path wins at exactly 97 distinct matched data pages?",
        "exampleTable": {
          "caption": "Crossover for 100 scan pages and three index levels",
          "headings": [
            "Distinct data pages",
            "Index estimate",
            "Choice"
          ],
          "rows": [
            [
              "1",
              "4",
              "index"
            ],
            [
              "96",
              "99",
              "index"
            ],
            [
              "97",
              "100",
              "scan (tie)"
            ],
            [
              "98",
              "101",
              "scan"
            ]
          ]
        }
      },
      "2": {
        "intro": "Cardinality means a row count; selectivity is the fraction of input rows satisfying a predicate. A planner may estimate before running. The project uses a conservative possible-key count min(row count, inclusive interval width), not observed selectivity; compare its estimates for a point, a tie and a wider interval.",
        "explanation": "For 1,000 input rows and an estimated ten matches, the selectivity is 10/1000=0.01 (1%) and expected cardinality is ten. This count is supplied, not observed. The separate eight-score fixture has five distinct values and four occurrences of 90: a uniform estimate of 8/5 differs from the actual count. Uneven frequencies (skew) and dependent conditions (correlation) can make estimates wrong. The first calculation rejects matches greater than rows and chooses fraction zero for empty input with zero matches; that is a model convention, not a mathematical ratio 0/0.",
        "code": "#include <stdbool.h>\n#include <stddef.h>\n#include <stdio.h>\n\nint main(void) {\n  size_t rows=1000,matches=10;\n  if (matches>rows) { puts(\"invalid estimate\"); return 0; }\n  double fraction=rows?(double)matches/(double)rows:0.0;\n  printf(\"selectivity=%.2f percentage=%.2f expected_rows=%zu\\n\",fraction,100*fraction,matches);\n  int scores[]={90,90,90,90,80,70,60,50};\n  size_t n=sizeof scores/sizeof scores[0],observed=0,high=0,tagged=0,joint=0,distinct=0;\n  for (size_t i=0;i<n;++i) {\n    bool a=scores[i]>=80,b=i<4,new_value=true;\n    for (size_t j=0;j<i;++j) if (scores[j]==scores[i]) new_value=false;\n    if (new_value) ++distinct;\n    if (scores[i]==90) ++observed;\n    if (a) ++high;\n    if (b) ++tagged;\n    if (a&&b) ++joint;\n  }\n  printf(\"uniform_estimate=%.2f observed=%zu\\n\",(double)n/(double)distinct,observed);\n  printf(\"joint_independent=%.4f joint_actual=%.4f\\n\",\n         (double)high/n*((double)tagged/n),(double)joint/n);\n  return 0;\n}\n",
        "expected": "selectivity=0.01 percentage=1.00 expected_rows=10\nuniform_estimate=1.60 observed=4\njoint_independent=0.3125 joint_actual=0.5000",
        "walkthrough": "Casting before division keeps fractions. The estimated count ten was not measured. In the actual score fixture four of eight scores are 90, not 1.6. The conditions score>=80 (five rows) and tagged (first four rows) jointly match four rows: the independence product 5/8×4/8=0.3125 underestimates actual 4/8=0.5.",
        "pitfall": "Do not multiply predicate selectivities without a justified independence assumption. Correlation can make the product too high or too low.",
        "question": "What does selectivity describe?",
        "choices": [
          "Fraction of input rows matching a predicate",
          "Absolute number of matching rows"
        ],
        "answer": 0,
        "why": "It is a fraction relative to input cardinality; a planner can estimate it before execution.",
        "tryit": "Change matches=10 to matches=100. Predict selectivity=0.10 percentage=10.00 expected_rows=100; the separate observed fixture remains unchanged. Explain why 0.10 is 10%.",
        "input": "",
        "runtime": "browser",
        "extension": "Restore. Set rows=0 and matches=0 to test the explicit empty policy; then try matches greater than rows and observe invalid estimate. Inspect the eight-score fixture and the exact correlated-condition table.",
        "prediction": "What fraction and percentage correspond to the estimated ten of 1,000 rows?",
        "exampleTable": {
          "caption": "Actual joint-condition counts in the eight-score fixture",
          "headings": [
            "Condition",
            "Tagged",
            "Not tagged"
          ],
          "rows": [
            [
              "Score ≥ 80",
              "4",
              "1"
            ],
            [
              "Score < 80",
              "0",
              "3"
            ]
          ]
        }
      },
      "3": {
        "intro": "An access order matching the requested order can return a range without sorting and stop after enough qualifying rows. The project returns copied rows in increasing key order with either path. The scan orders its candidates; the index reads its ordered leaves. Both include the upper endpoint.",
        "explanation": "The sorted array models index keys, not parsed SQL or a complete index. Lower-bound search counts key comparisons to find the first key >= lower. The output loop checks limit before reading a candidate key, counts inspected keys (including a boundary check when encountered), stops at upper, then applies a residual predicate reject_key. Increment emitted only for passing keys. Matching index direction, collation and all requested sort fields is necessary; a different order may require another path.",
        "code": "#include <stddef.h>\n#include <stdio.h>\n\nint main(void) {\n  int keys[]={1,2,4,6,8,10};\n  size_t n=sizeof keys/sizeof keys[0],limit=2,probes=0,inspected=0,emitted=0;\n  int lower=4,upper=9,reject_key=-1;\n  size_t lo=0,hi=n;\n  while (lo<hi) {\n    size_t mid=lo+(hi-lo)/2;\n    ++probes;\n    if (keys[mid]<lower) lo=mid+1; else hi=mid;\n  }\n  size_t start=lo;\n  printf(\"keys=\");\n  for (size_t i=start;lower<upper&&emitted<limit&&i<n;++i) {\n    ++inspected;\n    int key=keys[i];\n    if (key>=upper) break;\n    if (key==reject_key) continue;\n    printf(\"%s%d\",emitted?\" \":\"\",key);\n    ++emitted;\n  }\n  printf(\"\\nstart=%zu search_comparisons=%zu inspected=%zu emitted=%zu\\n\",\n         start,probes,inspected,emitted);\n  return 0;\n}\n",
        "expected": "keys=4 6\nstart=2 search_comparisons=3 inspected=2 emitted=2",
        "walkthrough": "Lower bound for 4 is index 2. The loop reads 4 and 6, both pass, and stops once two results are emitted without inspecting 8. The three search comparisons belong to index navigation, separate from the two candidate inspections.",
        "pitfall": "An index ordered by ID cannot automatically satisfy ORDER BY name.",
        "question": "When may an ordered scan stop for a limit?",
        "choices": [
          "After enough qualifying rows are emitted in the requested order",
          "After merely examining that many candidates"
        ],
        "answer": 0,
        "why": "Residual predicates can reject candidates before they count toward the limit.",
        "tryit": "Change lower=4 to lower=5. Predict keys=6 8, start=3, and counts. Then set limit=1 and limit=0 in separate runs after restoring the original. No extra candidate is inspected after reaching the result limit.",
        "input": "",
        "runtime": "browser",
        "extension": "Restore. Change reject_key=-1 to reject_key=4. The residual predicate rejects the first candidate; the two results become 6 and 8, inspected=3. Then set upper=lower in a separate restored run and observe no candidate inspections or emitted keys.",
        "prediction": "Which two keys are emitted and which original candidate is not inspected?"
      },
      "4": {
        "intro": "EXPLAIN describes an access path and the estimates behind it. Execution statistics are separate and may require actually running a query. The project plan records both estimates and the chosen path before execution; a changed packed snapshot requires a new plan.",
        "explanation": "The toy planner compares index_levels + data_pages with table_pages and prints the chosen plan, supplied matches, selected estimate and both alternatives. It assumes a cold cache and distinct data page per match in this fixture. It never accesses rows or measures time. Real EXPLAIN and EXPLAIN ANALYZE behavior depends on the product; an executing mode for mutating statements can change data unless an explicit policy prevents it. A plain plan inspection should not execute the change. This code implements no SQL EXPLAIN grammar. In this non-covering model, positive matches require at least one distinct data page; zero matches requires zero matched data pages.",
        "code": "#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n\ntypedef struct {\n  size_t table_pages,index_levels,matches,data_pages;\n} Estimate;\nbool index_cost(Estimate e,size_t *out) {\n  if ((e.matches>0 && e.data_pages==0) ||\n      e.data_pages>e.table_pages || e.data_pages>e.matches ||\n      e.data_pages>SIZE_MAX-e.index_levels) return false;\n  *out=e.index_levels+e.data_pages;\n  return true;\n}\nconst char *choose(Estimate e,size_t cost) {\n  return cost<e.table_pages?\"index\":\"scan\";\n}\n\nint main(void) {\n  size_t matches=2;\n  Estimate e={.table_pages=100,.index_levels=3,.matches=matches,.data_pages=matches};\n  size_t cost;\n  if (!index_cost(e,&cost)) { puts(\"invalid estimate\"); return 0; }\n  const char *plan=choose(e,cost);\n  size_t selected=cost<e.table_pages?cost:e.table_pages;\n  printf(\"PLAN %s estimated_matches=%zu estimated_pages=%zu scan_estimate=%zu index_estimate=%zu\\n\",\n         plan,e.matches,selected,e.table_pages,cost);\n  return 0;\n}\n",
        "expected": "PLAN index estimated_matches=2 estimated_pages=5 scan_estimate=100 index_estimate=5",
        "walkthrough": "Two distinct matched data pages and three levels estimate five units versus scan 100. The chosen index cost is five. The actual match count is unknown because no query has executed.",
        "pitfall": "A plan label without its important assumptions makes unexpected choices difficult to diagnose.",
        "question": "Does this EXPLAIN fixture execute the query?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "It reports the selected model; actual execution needs a separate explicit path.",
        "tryit": "Change matches=2 to matches=99. Predict PLAN scan estimated_matches=99 estimated_pages=100 scan_estimate=100 index_estimate=102. Explain why selected cost is 100, not 102.",
        "input": "",
        "runtime": "browser",
        "extension": "Restore and try matches=97: both alternatives equal 100 and the strict comparison chooses scan. Use lesson 5 for a separate actual counter model; estimate values are not measured costs.",
        "prediction": "Which of the two displayed estimates is selected for two distinct matches?"
      },
      "5": {
        "intro": "Count row visits, predicate tests, index navigation, emitted rows and cache-layer events separately. The project counts outer decoded rows scanned, index API calls and emitted rows. An index call may validate the entire pager and visit multiple leaves; these counters do not count that internal work, sorting, disk I/O or time.",
        "explanation": "Both methods produce identical ordered keys from this sorted table, with at most eight rows. The scan touches all rows and tests each threshold. The index models sorted key metadata at the same positions as table rows, counts lower-bound comparisons separately, then fetches only matching data rows. Each row visit requests its logical page (four rows per page); a one-frame model counts a hit if that page is resident, else a modeled backing read. Index metadata access is not charged as data-page fetches. This is an executed deterministic C model, not actual file I/O or physical disk timing. The helpers require n<=MAX_ROWS, sorted keys for indexed access and valid input storage.",
        "code": "#include \"access.h\"\n#include <stdio.h>\n\nvoid report(const char *name,Access a) {\n  printf(\"%s keys=\",name);\n  for(size_t i=0;i<a.count;++i)printf(\"%s%d\",i?\" \":\"\",a.keys[i]);\n  printf(\"\\nrows=%zu predicate_tests=%zu index_comparisons=%zu emitted=%zu requests=%zu hits=%zu modeled_reads=%zu\\n\",\n         a.row_visits,a.predicate_tests,a.index_comparisons,a.count,\n         a.pages.requests,a.pages.hits,a.pages.reads);\n}\nint main(void) {\n  int ids[]={1,2,3,4,5,6,7,8},threshold=7;\n  size_t n=sizeof ids/sizeof ids[0];\n  if (n>MAX_ROWS) { puts(\"too many rows\"); return 1; }\n  Access a=scan(ids,n,threshold),b=indexed(ids,n,threshold);\n  report(\"scan\",a);report(\"index\",b);\n  printf(\"same=%d\\n\",same_access(&a,&b));\n  return !same_access(&a,&b);\n}\n",
        "expected": "scan keys=7 8\nrows=8 predicate_tests=8 index_comparisons=0 emitted=2 requests=8 hits=6 modeled_reads=2\nindex keys=7 8\nrows=2 predicate_tests=0 index_comparisons=3 emitted=2 requests=2 hits=1 modeled_reads=1\nsame=1",
        "walkthrough": "The scan tests all eight IDs and emits 7,8; its row requests hit six times and read two modeled pages. The index performs three metadata comparisons and visits only rows 7,8 in the second logical page: two requests, one hit, one backing read. Both complete ordered result arrays match.",
        "pitfall": "Do not count every cache lookup as a backing read or every backing read as a physical disk operation. Name the layer and event being counted.",
        "question": "Should emitted rows and inspected rows share one counter?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "They measure different work and may differ greatly under selective filters.",
        "tryit": "Change threshold=7 to threshold=5. Predict both complete results and counters, then run. The scan still performs eight predicate tests; index accesses four rows in one page. Restore and try threshold 9 and 1 in separate runs, observing none and all matches.",
        "input": "",
        "runtime": "native",
        "extension": "Use the independent access fixture to compare every sorted row result and independently predicted scan/index counters for many thresholds and arrays. Real index navigation, page layout and cache behavior need explicit additional accounting.",
        "prediction": "How many rows does each path visit, and do their actual returned keys agree?",
        "exampleTable": {
          "caption": "Original compared logical work; reads are modeled",
          "headings": [
            "Path",
            "Row visits",
            "Metadata comparisons",
            "Modeled reads"
          ],
          "rows": [
            [
              "Scan",
              "8",
              "0",
              "2"
            ],
            [
              "Index",
              "2",
              "3",
              "1"
            ]
          ]
        },
        "files": {
          "main.c": "#include \"access.h\"\n#include <stdio.h>\n\nvoid report(const char *name,Access a) {\n  printf(\"%s keys=\",name);\n  for(size_t i=0;i<a.count;++i)printf(\"%s%d\",i?\" \":\"\",a.keys[i]);\n  printf(\"\\nrows=%zu predicate_tests=%zu index_comparisons=%zu emitted=%zu requests=%zu hits=%zu modeled_reads=%zu\\n\",\n         a.row_visits,a.predicate_tests,a.index_comparisons,a.count,\n         a.pages.requests,a.pages.hits,a.pages.reads);\n}\nint main(void) {\n  int ids[]={1,2,3,4,5,6,7,8},threshold=7;\n  size_t n=sizeof ids/sizeof ids[0];\n  if (n>MAX_ROWS) { puts(\"too many rows\"); return 1; }\n  Access a=scan(ids,n,threshold),b=indexed(ids,n,threshold);\n  report(\"scan\",a);report(\"index\",b);\n  printf(\"same=%d\\n\",same_access(&a,&b));\n  return !same_access(&a,&b);\n}\n",
          "access.h": "#ifndef ACCESS_H\n#define ACCESS_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { MAX_ROWS=8, ROWS_PER_PAGE=4 };\ntypedef struct { size_t requests,hits,reads,last; bool valid; } PageModel;\ntypedef struct {\n  int keys[MAX_ROWS];size_t count,row_visits,predicate_tests,index_comparisons;\n  PageModel pages;\n} Access;\nAccess scan(const int *rows,size_t n,int threshold);\nAccess indexed(const int *rows,size_t n,int threshold);\nbool same_access(const Access *a,const Access *b);\n#endif\n",
          "access.c": "#include \"access.h\"\n\nstatic void touch(PageModel *p,size_t row) {\n  size_t page=row/ROWS_PER_PAGE;\n  ++p->requests;\n  if (p->valid && p->last==page) ++p->hits;\n  else {++p->reads;p->last=page;p->valid=true;}\n}\nAccess scan(const int *rows,size_t n,int threshold) {\n  Access a={.count=0};\n  for(size_t i=0;i<n;++i){\n    ++a.row_visits;touch(&a.pages,i);\n    ++a.predicate_tests;\n    if(rows[i]>=threshold)a.keys[a.count++]=rows[i];\n  }\n  return a;\n}\nAccess indexed(const int *rows,size_t n,int threshold) {\n  Access a={.count=0};\n  // Sorted index metadata models keys with the same positions as sorted table rows.\n  size_t lo=0,hi=n;\n  while(lo<hi){\n    size_t mid=lo+(hi-lo)/2;++a.index_comparisons;\n    if(rows[mid]<threshold)lo=mid+1;else hi=mid;\n  }\n  for(size_t i=lo;i<n;++i){\n    ++a.row_visits;touch(&a.pages,i);\n    a.keys[a.count++]=rows[i];\n  }\n  return a;\n}\nbool same_access(const Access *a,const Access *b){\n  if(a->count!=b->count)return false;\n  for(size_t i=0;i<a->count;++i)if(a->keys[i]!=b->keys[i])return false;\n  return true;\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true
      },
      "6": {
        "intro": "An inner join emits every pair satisfying a relationship, excluding unmatched input rows. A nested loop tests all outer/inner combinations. Checkpoint 6 implements a key interval over one table only. This separate join example is not a new TinyDB SQL feature.",
        "explanation": "For each person and order, nested tests equal person ID and records matching input pair indexes. Outer and inner describe loop roles, not outer-join semantics. The full nested loop compares N×M pairs plus output. indexed_join builds a stable one-to-many index of order row indexes sorted by person ID, then lower-bounds each outer ID and scans all equal inner keys. Ties preserve original input order for identical output ordering in this fixture. Build comparisons are separate from probe comparisons. Duplicate matching pairs are legitimate without DISTINCT; this model has no nullable keys, SQL parsing or page I/O. Bounds require at most eight people and sixteen orders with valid arrays.",
        "code": "#include \"join.h\"\n#include <stdio.h>\n\nint main(void) {\n  Person people[]={{1,\"Ada\"},{2,\"Grace\"}};\n  Order orders[]={{2,50},{1,20},{1,30}};\n  size_t n=sizeof people/sizeof people[0],m=sizeof orders/sizeof orders[0];\n  Join a,b;\n  if(!nested(people,n,orders,m,&a)||!indexed_join(people,n,orders,m,&b))return 1;\n  for(size_t i=0;i<a.count;++i){\n    Match q=a.rows[i];\n    printf(\"%s %d\\n\",people[q.person].name,orders[q.order].total);\n  }\n  printf(\"pairs=%zu matches=%zu index_probes=%zu build_comparisons=%zu equal=%d\\n\",\n         a.probes,a.count,b.probes,b.build_comparisons,same_join(&a,&b));\n  return !same_join(&a,&b);\n}\n",
        "expected": "Ada 20\nAda 30\nGrace 50\npairs=6 matches=3 index_probes=8 build_comparisons=3 equal=1",
        "walkthrough": "Ada ID1 matches order totals 20 and 30; Grace ID2 matches 50. Six candidate pairs produce three matches. The tiny index model needs eight probe comparisons and three build comparisons, not automatically a benefit. Both ordered pair-index results are exactly equal.",
        "pitfall": "Returning only the first matching inner row changes a join into a lookup and loses duplicate matches.",
        "question": "For N outer rows and M inner rows, how many candidate pairs does the plain nested-loop join examine?",
        "choices": [
          "Always N plus M",
          "N times M"
        ],
        "answer": 1,
        "why": "Every outer row scans all inner rows.",
        "tryit": "Change the last order from {1,30} to {2,30}. Predict Ada20, Grace50, Grace30 and six nested pairs. Run; compare both result sets, separate index probes and build comparisons.",
        "input": "",
        "runtime": "native",
        "extension": "Restore. Add {99,40} to orders and a person {3,\"Ken\"} to people in separate runs; lengths derive from arrays. Unmatched records do not emit pairs. Add a duplicate order {1,20} and observe both identical projected values remain because they have distinct pair indexes. Test complete pairs against the independent join oracle.",
        "prediction": "How many of the six possible pairs qualify?",
        "exampleTable": {
          "caption": "Original candidate-pair predicate matrix",
          "headings": [
            "Person",
            "Order 2:50",
            "Order 1:20",
            "Order 1:30"
          ],
          "rows": [
            [
              "Ada (ID1)",
              "false",
              "true",
              "true"
            ],
            [
              "Grace (ID2)",
              "true",
              "false",
              "false"
            ]
          ]
        },
        "files": {
          "main.c": "#include \"join.h\"\n#include <stdio.h>\n\nint main(void) {\n  Person people[]={{1,\"Ada\"},{2,\"Grace\"}};\n  Order orders[]={{2,50},{1,20},{1,30}};\n  size_t n=sizeof people/sizeof people[0],m=sizeof orders/sizeof orders[0];\n  Join a,b;\n  if(!nested(people,n,orders,m,&a)||!indexed_join(people,n,orders,m,&b))return 1;\n  for(size_t i=0;i<a.count;++i){\n    Match q=a.rows[i];\n    printf(\"%s %d\\n\",people[q.person].name,orders[q.order].total);\n  }\n  printf(\"pairs=%zu matches=%zu index_probes=%zu build_comparisons=%zu equal=%d\\n\",\n         a.probes,a.count,b.probes,b.build_comparisons,same_join(&a,&b));\n  return !same_join(&a,&b);\n}\n",
          "join.h": "#ifndef JOIN_H\n#define JOIN_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { PEOPLE_MAX=8,ORDERS_MAX=16,JOIN_MAX=PEOPLE_MAX*ORDERS_MAX };\ntypedef struct { int id; const char *name; } Person;\ntypedef struct { int person,total; } Order;\ntypedef struct { size_t person,order; } Match;\ntypedef struct { Match rows[JOIN_MAX];size_t count,probes,build_comparisons; } Join;\nbool nested(const Person *people,size_t n,const Order *orders,size_t m,Join *out);\nbool indexed_join(const Person *people,size_t n,const Order *orders,size_t m,Join *out);\nbool same_join(const Join *a,const Join *b);\n#endif\n",
          "join.c": "#include \"join.h\"\n\nbool nested(const Person *people,size_t n,const Order *orders,size_t m,Join *out){\n  if(n>PEOPLE_MAX||m>ORDERS_MAX)return false;\n  Join r={.count=0};\n  for(size_t i=0;i<n;++i)for(size_t j=0;j<m;++j){\n    ++r.probes;\n    if(people[i].id==orders[j].person)r.rows[r.count++]=(Match){i,j};\n  }\n  *out=r;return true;\n}\nbool indexed_join(const Person *people,size_t n,const Order *orders,size_t m,Join *out){\n  if(n>PEOPLE_MAX||m>ORDERS_MAX)return false;\n  Join r={.count=0};\n  size_t idx[ORDERS_MAX];\n  // Stable insertion sort by inner key, preserving original row order for ties.\n  for(size_t i=0;i<m;++i){\n    size_t j=i;\n    while(j){\n      ++r.build_comparisons;\n      if(orders[idx[j-1]].person<=orders[i].person)break;\n      idx[j]=idx[j-1];--j;\n    }\n    idx[j]=i;\n  }\n  for(size_t i=0;i<n;++i){\n    size_t lo=0,hi=m;\n    while(lo<hi){\n      size_t mid=lo+(hi-lo)/2;++r.probes;\n      if(orders[idx[mid]].person<people[i].id)lo=mid+1;else hi=mid;\n    }\n    for(size_t j=lo;j<m;++j){\n      ++r.probes;\n      if(orders[idx[j]].person!=people[i].id)break;\n      r.rows[r.count++]=(Match){i,idx[j]};\n    }\n  }\n  *out=r;return true;\n}\nbool same_join(const Join *a,const Join *b){\n  if(a->count!=b->count)return false;\n  for(size_t i=0;i<a->count;++i)\n    if(a->rows[i].person!=b->rows[i].person||a->rows[i].order!=b->rows[i].order)return false;\n  return true;\n}\n"
        },
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "legacySingleFile": true
      }
    },
    "practicePlan": {
      "goal": "Compare equivalent access results and complete join pairs, separating estimated and observed logical work.",
      "tasks": [
        "Choose Open Browser Linux below and run make check-examples PART=6. Read native/chapters/planning/access-contract.c and native/chapters/planning/join-contract.c in the source editor. The first compares scan/index result keys and modeled page events, the second independently enumerates all matching input pairs including duplicates. Expect PASS access contract; cases=21504 and PASS join contract; cases=4096.",
        "To run the join fixture inline, replace only main.c on this workshop with native/chapters/planning/join-contract.c contents, leave join helpers unchanged, Run code and expect join contract passed; cases=4096, then Reset. From the restored original main, add {1,20} as a fourth Order (expect four matches, including two Ada 20 lines). Reset; add {99,40} as a fourth Order instead (expect three matches and no emitted 99 row). Reset; keep both valid array declarations but replace only size_t n=sizeof people/sizeof people[0] with size_t n=0 (pairs=0 matches=0 equal=1, although the index still builds). Reset; set m=0 in the same declaration (pairs=0 matches=0 equal=1, no index build). Restore after each independent scenario.",
        "Return to lesson 5, Measuring page reads and comparisons. Reset its starter, change threshold=7 to threshold=5 and run. Both complete ordered key lists must be 5 6 7 8 with same=1. Compare scan predicate_tests=8, index rows=4, modeled_reads=2 versus 1, and their separate metadata comparisons. Explain why these actual logical counters differ from the cold-page estimates in lesson 1. Reset before trying another threshold."
      ],
      "checks": [
        "Compare ordered key arrays and all pair identities, not just counts. Separate actual logical comparisons, modeled backing reads and toy estimates.",
        "An indexed one-to-many lookup must return every matching inner row, not just the first."
      ],
      "example": "planning-6",
      "command": "make check-examples PART=6",
      "workspace": "native/chapters/planning"
    }
  },
  "recovery": {
    "intro": "Separate a transaction’s private working state from logical publication, enforce single-writer admission in a sequential model, then replay complete matching log commits. ACID names distinct guarantees; struct copies are not thread-safe atomic operations or durable commits. The native POSIX sync/readback demonstration and portable in-memory prefix model do not certify crash or power-loss durability.",
    "outcomes": [
      "Apply transaction changes atomically to a single-writer in-memory state.",
      "Explain write-ahead ordering and durable commit records.",
      "Replay committed records while ignoring an incomplete tail."
    ],
    "topics": {
      "1": {
        "intro": "ACID distinguishes atomicity, consistency, isolation and durability; each has its own contract.",
        "explanation": "Atomicity means changes take effect together or not at all; consistency means correct transactions preserve required invariants; isolation constrains concurrent observations/interference; durability means acknowledged committed changes survive failures covered by the storage contract. Here begin copies the live table to working, update edits only working, commit publishes both rows, and rollback makes the private copy inactive. The database tracks one borrowed writer handle. Schema operations are checked; callers must use the API, keep both objects alive and unmoved during admission, and serialize all access. No threads, SQL transaction syntax or persistence is implemented. Struct assignment is a single logical publication in this sequential model, not a C atomic or durable operation.",
        "code": "#include \"tx.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n  Database db={.live={.count=0}};\n  if(!insert_row(&db.live,(Row){1,\"Ada\",90})||!insert_row(&db.live,(Row){2,\"Grace\",80}))return 1;\n  Transaction tx={.active=false};\n  if(!begin(&tx,&db)||!update(&tx,1,1)||!update(&tx,2,2))return 1;\n  printf(\"working=%\" PRIu32 \",%\" PRIu32 \" live=%\" PRIu32 \",%\" PRIu32 \"\\n\",\n         tx.working.rows[0].score,tx.working.rows[1].score,db.live.rows[0].score,db.live.rows[1].score);\n  rollback(&tx);\n  printf(\"after_rollback=%\" PRIu32 \",%\" PRIu32 \"\\n\",db.live.rows[0].score,db.live.rows[1].score);\n  if(!begin(&tx,&db)||!update(&tx,1,95)||!update(&tx,2,85)||!commit(&tx))return 1;\n  printf(\"after_commit=%\" PRIu32 \",%\" PRIu32 \"\\n\",db.live.rows[0].score,db.live.rows[1].score);\n  return 0;\n}\n",
        "expected": "working=1,2 live=90,80\nafter_rollback=90,80\nafter_commit=95,85",
        "walkthrough": "Two tentative updates change working scores to 1 and 2 while live stays 90 and 80. Rollback clears ownership without publishing or promising erased bytes. A second transaction changes both scores to 95 and 85 and commits; the live rows now contain both changes.",
        "pitfall": "Passing a rollback test does not establish the other ACID properties.",
        "question": "Does this memory-only rollback guarantee durability?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "Process memory can disappear without a persistent recovery protocol.",
        "tryit": "Change update(&tx,1,1) to update(&tx,1,50). Predict working=50,2 live=90,80 and unchanged rollback/second commit. Restore; replace the first rollback(&tx); with if(!commit(&tx))return 1; and rename after_rollback= to after_first_commit=. Both tentative scores become visible together; the later transaction still commits 95,85.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "extension": "Use the independent transaction fixture to check all logical row fields, rejected lifecycle transitions and a failed update that leaves the transaction active rather than auto-aborting. In checkpoint 7, distinguish a transaction's working rows from the durable bytes supplied to replay. At prefix 31, name the two edited working rows and the two unchanged visible base rows.",
        "prediction": "Which two working values change before rollback, and which two live values stay visible?",
        "exampleTable": {
          "caption": "Original two-row transaction boundaries",
          "headings": [
            "Boundary",
            "Working scores",
            "Live scores"
          ],
          "rows": [
            [
              "First tentative edit",
              "1, 2",
              "90, 80"
            ],
            [
              "Rollback",
              "inactive copy",
              "90, 80"
            ],
            [
              "Second commit",
              "inactive copy",
              "95, 85"
            ]
          ]
        },
        "files": {
          "main.c": "#include \"tx.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n  Database db={.live={.count=0}};\n  if(!insert_row(&db.live,(Row){1,\"Ada\",90})||!insert_row(&db.live,(Row){2,\"Grace\",80}))return 1;\n  Transaction tx={.active=false};\n  if(!begin(&tx,&db)||!update(&tx,1,1)||!update(&tx,2,2))return 1;\n  printf(\"working=%\" PRIu32 \",%\" PRIu32 \" live=%\" PRIu32 \",%\" PRIu32 \"\\n\",\n         tx.working.rows[0].score,tx.working.rows[1].score,db.live.rows[0].score,db.live.rows[1].score);\n  rollback(&tx);\n  printf(\"after_rollback=%\" PRIu32 \",%\" PRIu32 \"\\n\",db.live.rows[0].score,db.live.rows[1].score);\n  if(!begin(&tx,&db)||!update(&tx,1,95)||!update(&tx,2,85)||!commit(&tx))return 1;\n  printf(\"after_commit=%\" PRIu32 \",%\" PRIu32 \"\\n\",db.live.rows[0].score,db.live.rows[1].score);\n  return 0;\n}\n",
          "tx.h": "#ifndef TX_H\n#define TX_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\nenum { TABLE_CAP=8 };\ntypedef struct { uint32_t id;char name[32];uint32_t score; } Row;\ntypedef struct { Row rows[TABLE_CAP];size_t count; } Table;\ntypedef struct Transaction Transaction;\ntypedef struct { Table live;Transaction *writer; } Database;\nstruct Transaction { Table working;Database *db;bool active; };\nbool insert_row(Table *t,Row row);\nbool begin(Transaction *tx,Database *db);\nbool update(Transaction *tx,uint32_t id,uint32_t score);\nbool commit(Transaction *tx);\nvoid rollback(Transaction *tx);\n#endif\n",
          "tx.c": "#include \"tx.h\"\n#include <string.h>\n\nbool insert_row(Table *t,Row row) {\n  if(!row.id||!row.name[0]||!memchr(row.name,0,sizeof row.name)||t->count>=TABLE_CAP)return false;\n  for(size_t i=0;i<t->count;++i)if(t->rows[i].id==row.id)return false;\n  t->rows[t->count++]=row;return true;\n}\nbool begin(Transaction *tx,Database *db) {\n  if(tx->active||db->writer)return false;\n  tx->working=db->live;tx->db=db;tx->active=true;\n  db->writer=tx;return true;\n}\nstatic bool owns(const Transaction *tx) {\n  return tx->active&&tx->db&&tx->db->writer==tx;\n}\nbool update(Transaction *tx,uint32_t id,uint32_t score) {\n  if(!owns(tx))return false;\n  for(size_t i=0;i<tx->working.count;++i)if(tx->working.rows[i].id==id){\n    tx->working.rows[i].score=score;return true;\n  }\n  return false;\n}\nbool commit(Transaction *tx) {\n  if(!owns(tx))return false;\n  tx->db->live=tx->working;\n  tx->db->writer=NULL;tx->db=NULL;tx->active=false;\n  return true;\n}\nvoid rollback(Transaction *tx) {\n  if(owns(tx))tx->db->writer=NULL;\n  tx->db=NULL;tx->active=false;\n}\n"
        },
        "legacySingleFile": true
      },
      "2": {
        "intro": "A single-writer policy admits at most one active mutation owner per database, across the entire transaction lifecycle.",
        "explanation": "begin rejects an already active handle and rejects another handle while db.writer is occupied. The pointer identifies the admitted writer. commit and rollback release it; rollback of an inactive nonowner cannot release another writer. This is sequential admission, not a mutex or thread-safe global registry. A real concurrent service needs synchronization over all accesses and a reader-visibility policy. Without database-level admission, two separate handles could copy the same old live state and later publish competing copies even if individual calls were sequential.",
        "code": "#include \"tx.h\"\n#include <stdio.h>\n\nint main(void) {\n  Database db={.live={.count=0}};\n  Transaction first={.active=false},second={.active=false};\n  bool admitted=begin(&first,&db);\n  bool nested=begin(&first,&db);\n  bool overlap=begin(&second,&db);\n  printf(\"first=%d nested=%d competing=%d live_rows=%zu\\n\",\n         admitted,nested,overlap,db.live.count);\n  rollback(&first);\n  bool next=begin(&second,&db);\n  printf(\"after_release=%d\\n\",next);\n  rollback(&second);\n  return 0;\n}\n",
        "expected": "first=1 nested=0 competing=0 live_rows=0\nafter_release=1",
        "walkthrough": "First begin admits the first handle. Nested begin on that same handle and begin from the second handle both reject. Rollback of the owner releases the database and the next begin succeeds.",
        "pitfall": "A comment saying single writer does not synchronize multiple clients.",
        "question": "What must the surrounding service enforce?",
        "choices": [
          "Only a per-thread local variable name",
          "Exclusive mutation ownership"
        ],
        "answer": 1,
        "why": "The same live state must not be concurrently mutated through independent handles.",
        "tryit": "Insert rollback(&first); immediately before bool overlap=begin(&second,&db);. Rename competing= to after_early_release=. Predict that the second handle starts now (1); the later begin on already active second returns 0. Explain why the subsequent rollback of inactive first cannot release second.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "extension": "Restore. Use the independent fixture to verify two-handle ownership, wrong-state commit, repeated rollback and a new writer admitted after the owner finishes. There is no simultaneous thread execution. In the checkpoint 7 byte stream, the active transaction owns the staged table. Predict what a second BEGIN before COMMIT must do to the requested replay and the caller's prior destination.",
        "prediction": "Can a different handle begin while the first owns the database?",
        "files": {
          "main.c": "#include \"tx.h\"\n#include <stdio.h>\n\nint main(void) {\n  Database db={.live={.count=0}};\n  Transaction first={.active=false},second={.active=false};\n  bool admitted=begin(&first,&db);\n  bool nested=begin(&first,&db);\n  bool overlap=begin(&second,&db);\n  printf(\"first=%d nested=%d competing=%d live_rows=%zu\\n\",\n         admitted,nested,overlap,db.live.count);\n  rollback(&first);\n  bool next=begin(&second,&db);\n  printf(\"after_release=%d\\n\",next);\n  rollback(&second);\n  return 0;\n}\n",
          "tx.h": "#ifndef TX_H\n#define TX_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\nenum { TABLE_CAP=8 };\ntypedef struct { uint32_t id;char name[32];uint32_t score; } Row;\ntypedef struct { Row rows[TABLE_CAP];size_t count; } Table;\ntypedef struct Transaction Transaction;\ntypedef struct { Table live;Transaction *writer; } Database;\nstruct Transaction { Table working;Database *db;bool active; };\nbool insert_row(Table *t,Row row);\nbool begin(Transaction *tx,Database *db);\nbool update(Transaction *tx,uint32_t id,uint32_t score);\nbool commit(Transaction *tx);\nvoid rollback(Transaction *tx);\n#endif\n",
          "tx.c": "#include \"tx.h\"\n#include <string.h>\n\nbool insert_row(Table *t,Row row) {\n  if(!row.id||!row.name[0]||!memchr(row.name,0,sizeof row.name)||t->count>=TABLE_CAP)return false;\n  for(size_t i=0;i<t->count;++i)if(t->rows[i].id==row.id)return false;\n  t->rows[t->count++]=row;return true;\n}\nbool begin(Transaction *tx,Database *db) {\n  if(tx->active||db->writer)return false;\n  tx->working=db->live;tx->db=db;tx->active=true;\n  db->writer=tx;return true;\n}\nstatic bool owns(const Transaction *tx) {\n  return tx->active&&tx->db&&tx->db->writer==tx;\n}\nbool update(Transaction *tx,uint32_t id,uint32_t score) {\n  if(!owns(tx))return false;\n  for(size_t i=0;i<tx->working.count;++i)if(tx->working.rows[i].id==id){\n    tx->working.rows[i].score=score;return true;\n  }\n  return false;\n}\nbool commit(Transaction *tx) {\n  if(!owns(tx))return false;\n  tx->db->live=tx->working;\n  tx->db->writer=NULL;tx->db=NULL;tx->active=false;\n  return true;\n}\nvoid rollback(Transaction *tx) {\n  if(owns(tx))tx->db->writer=NULL;\n  tx->db=NULL;tx->active=false;\n}\n"
        },
        "legacySingleFile": true,
        "exampleTable": {
          "caption": "Original sequential writer admission",
          "headings": [
            "Operation",
            "Result",
            "Database owner"
          ],
          "rows": [
            [
              "First begin",
              "true",
              "first"
            ],
            [
              "Repeated begin",
              "false",
              "first"
            ],
            [
              "Competing second",
              "false",
              "first"
            ],
            [
              "Rollback first",
              "released",
              "none"
            ],
            [
              "Begin second",
              "true",
              "second"
            ]
          ]
        }
      },
      "3": {
        "intro": "Begin admits a working transaction; commit publishes it; rollback ends it without publication. Specify wrong-state behavior.",
        "explanation": "An initialized inactive handle can begin only if the database has no writer. commit succeeds only for the active owner, publishes working, releases ownership and clears its database pointer. rollback is an idempotent inactive reset, not a failure status. update rejects missing IDs or nonowners without changing working; a failed update does not automatically abort. The example checks each transition and shows live vs working sequentially. No log write, durable acknowledgement or concurrent isolation is implemented.",
        "code": "#include \"tx.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n  Database db={.live={.count=0}};\n  if(!insert_row(&db.live,(Row){1,\"Ada\",90})||!insert_row(&db.live,(Row){2,\"Grace\",80}))return 1;\n  Transaction tx={.active=false};\n  bool idle_commit=!commit(&tx);\n  if(!begin(&tx,&db)||!update(&tx,1,95)||!commit(&tx))return 1;\n  printf(\"after_commit=%\" PRIu32 \"\\n\",db.live.rows[0].score);\n  if(!begin(&tx,&db)||!update(&tx,1,0))return 1;\n  printf(\"working=%\" PRIu32 \" live=%\" PRIu32 \"\\n\",tx.working.rows[0].score,db.live.rows[0].score);\n  rollback(&tx);rollback(&tx);\n  bool invalid=!commit(&tx);\n  printf(\"committed_score=%\" PRIu32 \" invalid_commit=%d idle_commit=%d\\n\",db.live.rows[0].score,invalid,idle_commit);\n  return 0;\n}\n",
        "expected": "after_commit=95\nworking=0 live=95\ncommitted_score=95 invalid_commit=1 idle_commit=1",
        "walkthrough": "A commit before begin is rejected. First transaction publishes 95. A second working score becomes 0 while live remains 95; two rollbacks are harmless and a subsequent commit rejects. Prints are separate from the lifecycle calls.",
        "pitfall": "A failed durable commit must not be reported as successful merely because the working copy is valid.",
        "question": "In the original program, a score of 95 is committed and a later tentative zero is rolled back. Which score remains live?",
        "choices": [
          "The earlier committed 95",
          "The later tentative zero"
        ],
        "answer": 0,
        "why": "Rollback never publishes its private working table.",
        "tryit": "Change update(&tx,1,95) to update(&tx,1,50). Predict after_commit=50, working=0 live=50 and final committed_score=50 with both invalid indicators 1.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "extension": "Restore. Replace the first combined checked begin/update/commit line with if(!begin(&tx,&db))return 1; then bool missing=!update(&tx,99,1); then printf(\"missing=%d active=%d\\n\",missing,tx.active); and then if(!update(&tx,1,95)||!commit(&tx))return 1;. Expect missing=1 active=1, followed by the original outputs. The independent fixture checks all fields. Before writing recovery.c, mark the exact commit boundary in the checkpoint 7 fixture. Describe what an open transaction leaves visible and why malformed input leaves both caller outputs unchanged.",
        "prediction": "Which value remains visible after the second transaction rolls back?",
        "files": {
          "main.c": "#include \"tx.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n  Database db={.live={.count=0}};\n  if(!insert_row(&db.live,(Row){1,\"Ada\",90})||!insert_row(&db.live,(Row){2,\"Grace\",80}))return 1;\n  Transaction tx={.active=false};\n  bool idle_commit=!commit(&tx);\n  if(!begin(&tx,&db)||!update(&tx,1,95)||!commit(&tx))return 1;\n  printf(\"after_commit=%\" PRIu32 \"\\n\",db.live.rows[0].score);\n  if(!begin(&tx,&db)||!update(&tx,1,0))return 1;\n  printf(\"working=%\" PRIu32 \" live=%\" PRIu32 \"\\n\",tx.working.rows[0].score,db.live.rows[0].score);\n  rollback(&tx);rollback(&tx);\n  bool invalid=!commit(&tx);\n  printf(\"committed_score=%\" PRIu32 \" invalid_commit=%d idle_commit=%d\\n\",db.live.rows[0].score,invalid,idle_commit);\n  return 0;\n}\n",
          "tx.h": "#ifndef TX_H\n#define TX_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\nenum { TABLE_CAP=8 };\ntypedef struct { uint32_t id;char name[32];uint32_t score; } Row;\ntypedef struct { Row rows[TABLE_CAP];size_t count; } Table;\ntypedef struct Transaction Transaction;\ntypedef struct { Table live;Transaction *writer; } Database;\nstruct Transaction { Table working;Database *db;bool active; };\nbool insert_row(Table *t,Row row);\nbool begin(Transaction *tx,Database *db);\nbool update(Transaction *tx,uint32_t id,uint32_t score);\nbool commit(Transaction *tx);\nvoid rollback(Transaction *tx);\n#endif\n",
          "tx.c": "#include \"tx.h\"\n#include <string.h>\n\nbool insert_row(Table *t,Row row) {\n  if(!row.id||!row.name[0]||!memchr(row.name,0,sizeof row.name)||t->count>=TABLE_CAP)return false;\n  for(size_t i=0;i<t->count;++i)if(t->rows[i].id==row.id)return false;\n  t->rows[t->count++]=row;return true;\n}\nbool begin(Transaction *tx,Database *db) {\n  if(tx->active||db->writer)return false;\n  tx->working=db->live;tx->db=db;tx->active=true;\n  db->writer=tx;return true;\n}\nstatic bool owns(const Transaction *tx) {\n  return tx->active&&tx->db&&tx->db->writer==tx;\n}\nbool update(Transaction *tx,uint32_t id,uint32_t score) {\n  if(!owns(tx))return false;\n  for(size_t i=0;i<tx->working.count;++i)if(tx->working.rows[i].id==id){\n    tx->working.rows[i].score=score;return true;\n  }\n  return false;\n}\nbool commit(Transaction *tx) {\n  if(!owns(tx))return false;\n  tx->db->live=tx->working;\n  tx->db->writer=NULL;tx->db=NULL;tx->active=false;\n  return true;\n}\nvoid rollback(Transaction *tx) {\n  if(owns(tx))tx->db->writer=NULL;\n  tx->db=NULL;tx->active=false;\n}\n"
        },
        "legacySingleFile": true,
        "exampleTable": {
          "caption": "Original publication and lifecycle",
          "headings": [
            "Stage",
            "Working Ada score",
            "Live Ada score"
          ],
          "rows": [
            [
              "First commit",
              "inactive copy",
              "95"
            ],
            [
              "Second tentative update",
              "0",
              "95"
            ],
            [
              "Repeated rollback",
              "inactive copy",
              "95"
            ]
          ]
        }
      },
      "4": {
        "intro": "A write-ahead protocol requires dependent log records to be durable before dependent data pages, and synchronization of the matching commit before durable acknowledgement.",
        "explanation": "The redo record is eight bytes: kind at 0, nonzero ID at 1, reserved zero bytes 2–3, and little-endian uint32_t at 4–7. BEGIN/COMMIT have zero payload; encoder checks kind/ID and field policy. POSIX sync_log calls fwrite, fflush (C buffered output to host) and fsync(fileno(f)) in that order; fileno obtains the stream’s descriptor. Failure short-circuits later calls. The starter writes 24 bytes to a temporary stream and checks exact readback, EOF, replay and fclose before its success line. This checks actual readback bytes on the supported host/guest, not persistent named recovery after a crash or physical durability. A real protocol must specify persistent path, log/data ordering, failures and acknowledgements; no data page is written here.",
        "code": "#include \"wal.h\"\n#include \"sync.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n  FILE *f=tmpfile();\n  if(!f)return 1;\n  unsigned char bytes[24],readback[24];\n  if(!log_record(bytes,BEGIN_REC,1,0)||!log_record(bytes+8,SET_REC,1,42)||\n     !log_record(bytes+16,COMMIT_REC,1,0)||\n     !sync_log(f,bytes,sizeof bytes,&posix_ops)||\n     fseek(f,0,SEEK_SET)!=0||\n     fread(readback,1,sizeof readback,f)!=sizeof readback||\n     fgetc(f)!=EOF||ferror(f)) {fclose(f);return 1;}\n  Replay r=recover(readback,sizeof readback,0);\n  bool equal=memcmp(bytes,readback,sizeof bytes)==0;\n  if(fclose(f)!=0||!equal||r.status!=REPLAY_OK)return 1;\n  printf(\"sync_calls_succeeded readback=%d value=%\" PRIu32 \"\\n\",equal,r.value);\n  return 0;\n}\n",
        "expected": "sync_calls_succeeded readback=1 value=42",
        "walkthrough": "BEGIN, SET42, COMMIT encode 24 bytes. All write/flush/sync calls must succeed before seeking back and reading those same bytes. Recovery receives the readback array, not the original encoding buffer; successful close and equal bytes precede the success line.",
        "pitfall": "fflush alone moves bytes to the operating-system interface; it is not equivalent to a platform durable-sync operation.",
        "question": "When may a durable commit be acknowledged under this protocol?",
        "choices": [
          "Immediately after writing a private memory copy",
          "After its required log synchronization succeeds"
        ],
        "answer": 1,
        "why": "Recovery must be able to find a durable commit record before success is promised.",
        "tryit": "Open native/examples/recovery-4/main.c in Browser Linux, change SET_REC,1,42 to SET_REC,1,17, and Run edited source in Linux. Predict sync_calls_succeeded readback=1 value=17, conditional on successful calls.",
        "input": "",
        "runtime": "native",
        "extension": "Run the native contract: injected write/flush/sync failures stop the sequence without successful acknowledgement; an independent named temporary fixture is closed, reopened, read and replayed. These are controlled tests, not a physical crash simulation. For checkpoint 7, list what enters db_load and what bytes enter replay. Identify which operation checks a real stream and which one checks a prepared in-memory prefix.",
        "prediction": "Which buffer does recover receive after the stream checks?",
        "files": {
          "main.c": "#include \"wal.h\"\n#include \"sync.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n  FILE *f=tmpfile();\n  if(!f)return 1;\n  unsigned char bytes[24],readback[24];\n  if(!log_record(bytes,BEGIN_REC,1,0)||!log_record(bytes+8,SET_REC,1,42)||\n     !log_record(bytes+16,COMMIT_REC,1,0)||\n     !sync_log(f,bytes,sizeof bytes,&posix_ops)||\n     fseek(f,0,SEEK_SET)!=0||\n     fread(readback,1,sizeof readback,f)!=sizeof readback||\n     fgetc(f)!=EOF||ferror(f)) {fclose(f);return 1;}\n  Replay r=recover(readback,sizeof readback,0);\n  bool equal=memcmp(bytes,readback,sizeof bytes)==0;\n  if(fclose(f)!=0||!equal||r.status!=REPLAY_OK)return 1;\n  printf(\"sync_calls_succeeded readback=%d value=%\" PRIu32 \"\\n\",equal,r.value);\n  return 0;\n}\n",
          "wal.h": "#ifndef WAL_H\n#define WAL_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <limits.h>\n_Static_assert(CHAR_BIT==8,\"log requires eight-bit bytes\");\nenum { BEGIN_REC=1,SET_REC=2,COMMIT_REC=3,LOG_BYTES=8 };\ntypedef enum { REPLAY_OK,SHORT_TAIL,OPEN_TX,INVALID_RECORD } ReplayStatus;\ntypedef struct { uint32_t value;size_t stop;ReplayStatus status; } Replay;\nbool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value);\nReplay recover(const unsigned char *log,size_t length,uint32_t base);\nconst char *replay_name(ReplayStatus status);\n#endif\n",
          "wal.c": "#include \"wal.h\"\n#include <string.h>\n\nstatic void put32(unsigned char *out,uint32_t value) {\n  for(unsigned i=0;i<4;++i)out[i]=(unsigned char)(value>>(8*i));\n}\nstatic uint32_t get32(const unsigned char *in) {\n  uint32_t value=0;\n  for(unsigned i=0;i<4;++i)value|=(uint32_t)in[i]<<(8*i);\n  return value;\n}\nbool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value) {\n  if(kind<BEGIN_REC||kind>COMMIT_REC||!tx||tx>255||\n     (kind!=SET_REC&&value!=0))return false;\n  unsigned char bytes[LOG_BYTES]={0};\n  bytes[0]=(unsigned char)kind;bytes[1]=(unsigned char)tx;put32(bytes+4,value);\n  memcpy(out,bytes,LOG_BYTES);\n  return true;\n}\nReplay recover(const unsigned char *log,size_t length,uint32_t base) {\n  unsigned active=0;uint32_t pending=base;\n  size_t at=0;\n  while(length-at>=LOG_BYTES){\n    const unsigned char *r=log+at;\n    uint32_t value=get32(r+4);\n    if(!r[1]||r[2]||r[3]||(r[0]!=SET_REC&&value!=0))\n      return (Replay){base,at,INVALID_RECORD};\n    if(r[0]==BEGIN_REC){\n      if(active)return (Replay){base,at,INVALID_RECORD};\n      active=r[1];pending=base;\n    }else if(r[0]==SET_REC){\n      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};\n      pending=value;\n    }else if(r[0]==COMMIT_REC){\n      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};\n      base=pending;active=0;\n    }else return (Replay){base,at,INVALID_RECORD};\n    at+=LOG_BYTES;\n  }\n  return (Replay){base,at,at!=length?SHORT_TAIL:active?OPEN_TX:REPLAY_OK};\n}\nconst char *replay_name(ReplayStatus status) {\n  const char *names[]={\"ok\",\"short tail\",\"open transaction\",\"invalid record\"};\n  return names[status];\n}\n",
          "sync.h": "#ifndef SYNC_H\n#define SYNC_H\n#include <stdbool.h>\n#include <stdio.h>\n#include <stddef.h>\ntypedef struct {\n  bool (*write)(FILE*,const unsigned char*,size_t);\n  bool (*flush)(FILE*);\n  bool (*sync)(FILE*);\n} SyncOps;\nextern const SyncOps posix_ops;\nbool sync_log(FILE *f,const unsigned char *bytes,size_t n,const SyncOps *ops);\n#endif\n",
          "sync.c": "#define _POSIX_C_SOURCE 200809L\n#include \"sync.h\"\n#include <unistd.h>\n\nstatic bool write_all(FILE *f,const unsigned char *data,size_t n) {return fwrite(data,1,n,f)==n;}\nstatic bool flush_all(FILE *f) {return fflush(f)==0;}\nstatic bool sync_file(FILE *f) {return fsync(fileno(f))==0;}\nconst SyncOps posix_ops={write_all,flush_all,sync_file};\nbool sync_log(FILE *f,const unsigned char *bytes,size_t n,const SyncOps *ops) {\n  return ops->write(f,bytes,n)&&ops->flush(f)&&ops->sync(f);\n}\n"
        },
        "exampleTable": {
          "caption": "Actual checked temporary-stream path",
          "headings": [
            "Stage",
            "Bytes or state",
            "Check"
          ],
          "rows": [
            [
              "Encode",
              "24 bytes",
              "three valid records"
            ],
            [
              "Write / flush / sync",
              "temporary stream",
              "all return success"
            ],
            [
              "Seek / read",
              "readback array",
              "24 equal bytes and EOF"
            ],
            [
              "Replay / close",
              "value 42",
              "status ok and successful close"
            ]
          ]
        }
      },
      "5": {
        "intro": "Replay only complete valid transactions. A short final record or unfinished transaction does not publish tentative changes in this model.",
        "explanation": "recover reads complete eight-byte records from a valid initialized input range. BEGIN opens one transaction, SET replaces pending, matching COMMIT publishes to base. Invalid kind, ID, reserved bytes, illegal BEGIN/COMMIT payload or mismatched lifecycle stops at that record with invalid status. A partial final record reports short tail; exact end with active transaction reports open transaction; a complete committed end reports ok. stop is the start of the unprocessed record or the processed length at exact end. Replay of absolute SET history against the same base is deterministic/idempotent for this bounded model, not general increment/interleaving recovery. There is no checksum or physical crash simulation.",
        "code": "#include \"wal.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n  unsigned char log[40];\n  if(!log_record(log,BEGIN_REC,1,0)||!log_record(log+8,SET_REC,1,10)||\n     !log_record(log+16,COMMIT_REC,1,0)||!log_record(log+24,BEGIN_REC,2,0)||\n     !log_record(log+32,SET_REC,2,99))return 1;\n  Replay all=recover(log,sizeof log,0);\n  size_t prefix=19;\n  if(prefix>sizeof log){puts(\"invalid prefix\");return 0;}\n  Replay r=recover(log,prefix,0);\n  printf(\"committed=%\" PRIu32 \" status=%s stop=%zu\\n\",all.value,replay_name(all.status),all.stop);\n  printf(\"prefix=%zu value=%\" PRIu32 \" status=%s stop=%zu\\n\",prefix,r.value,replay_name(r.status),r.stop);\n  return 0;\n}\n",
        "expected": "committed=10 status=open transaction stop=40\nprefix=19 value=0 status=short tail stop=16",
        "walkthrough": "Bytes [0,24) contain BEGIN1, SET10, COMMIT1. The next sixteen contain BEGIN2 and SET99 with no COMMIT, so value remains 10 and status open transaction. Prefix length 19 ends after only three bytes of the first COMMIT; no commit was applied, value 0, stop16.",
        "pitfall": "Ignoring a torn tail is not a general policy for silently skipping corruption in the middle of a log.",
        "question": "In the redo-log model, is a SET record alone enough to publish a transaction?",
        "choices": [
          "No, a valid matching COMMIT is required",
          "Yes"
        ],
        "answer": 0,
        "why": "Tentative state remains separate until the commit boundary.",
        "tryit": "Change prefix=19 to prefix=24. Predict value=10 status=ok stop=24. Identify COMMIT occupying offsets 16–23. Repeat independently for 23,25 and40; inspect status as well as value.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "extension": "Use the independent prefix fixture with all byte prefixes of two committed transactions and an incomplete third. Invalid full records report their stopping offsets and retain only earlier committed values. This models a byte prefix, not torn sectors or reordered writes. Trace checkpoint 7 at lengths 30, 34, 44 and 46. Use the declared record boundaries and predict named rows, tail status, commit count and stop offset before revealing the independent answers.",
        "prediction": "What first prefix length publishes value 10?",
        "exampleTable": {
          "caption": "Original first transaction’s visibility boundary",
          "headings": [
            "Prefix bytes",
            "Recover value",
            "Status"
          ],
          "rows": [
            [
              "19",
              "0",
              "short tail"
            ],
            [
              "23",
              "0",
              "short tail"
            ],
            [
              "24",
              "10",
              "ok"
            ],
            [
              "25",
              "10",
              "short tail"
            ],
            [
              "40",
              "10",
              "open transaction"
            ]
          ]
        },
        "files": {
          "main.c": "#include \"wal.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n  unsigned char log[40];\n  if(!log_record(log,BEGIN_REC,1,0)||!log_record(log+8,SET_REC,1,10)||\n     !log_record(log+16,COMMIT_REC,1,0)||!log_record(log+24,BEGIN_REC,2,0)||\n     !log_record(log+32,SET_REC,2,99))return 1;\n  Replay all=recover(log,sizeof log,0);\n  size_t prefix=19;\n  if(prefix>sizeof log){puts(\"invalid prefix\");return 0;}\n  Replay r=recover(log,prefix,0);\n  printf(\"committed=%\" PRIu32 \" status=%s stop=%zu\\n\",all.value,replay_name(all.status),all.stop);\n  printf(\"prefix=%zu value=%\" PRIu32 \" status=%s stop=%zu\\n\",prefix,r.value,replay_name(r.status),r.stop);\n  return 0;\n}\n",
          "wal.h": "#ifndef WAL_H\n#define WAL_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <limits.h>\n_Static_assert(CHAR_BIT==8,\"log requires eight-bit bytes\");\nenum { BEGIN_REC=1,SET_REC=2,COMMIT_REC=3,LOG_BYTES=8 };\ntypedef enum { REPLAY_OK,SHORT_TAIL,OPEN_TX,INVALID_RECORD } ReplayStatus;\ntypedef struct { uint32_t value;size_t stop;ReplayStatus status; } Replay;\nbool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value);\nReplay recover(const unsigned char *log,size_t length,uint32_t base);\nconst char *replay_name(ReplayStatus status);\n#endif\n",
          "wal.c": "#include \"wal.h\"\n#include <string.h>\n\nstatic void put32(unsigned char *out,uint32_t value) {\n  for(unsigned i=0;i<4;++i)out[i]=(unsigned char)(value>>(8*i));\n}\nstatic uint32_t get32(const unsigned char *in) {\n  uint32_t value=0;\n  for(unsigned i=0;i<4;++i)value|=(uint32_t)in[i]<<(8*i);\n  return value;\n}\nbool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value) {\n  if(kind<BEGIN_REC||kind>COMMIT_REC||!tx||tx>255||\n     (kind!=SET_REC&&value!=0))return false;\n  unsigned char bytes[LOG_BYTES]={0};\n  bytes[0]=(unsigned char)kind;bytes[1]=(unsigned char)tx;put32(bytes+4,value);\n  memcpy(out,bytes,LOG_BYTES);\n  return true;\n}\nReplay recover(const unsigned char *log,size_t length,uint32_t base) {\n  unsigned active=0;uint32_t pending=base;\n  size_t at=0;\n  while(length-at>=LOG_BYTES){\n    const unsigned char *r=log+at;\n    uint32_t value=get32(r+4);\n    if(!r[1]||r[2]||r[3]||(r[0]!=SET_REC&&value!=0))\n      return (Replay){base,at,INVALID_RECORD};\n    if(r[0]==BEGIN_REC){\n      if(active)return (Replay){base,at,INVALID_RECORD};\n      active=r[1];pending=base;\n    }else if(r[0]==SET_REC){\n      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};\n      pending=value;\n    }else if(r[0]==COMMIT_REC){\n      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};\n      base=pending;active=0;\n    }else return (Replay){base,at,INVALID_RECORD};\n    at+=LOG_BYTES;\n  }\n  return (Replay){base,at,at!=length?SHORT_TAIL:active?OPEN_TX:REPLAY_OK};\n}\nconst char *replay_name(ReplayStatus status) {\n  const char *names[]={\"ok\",\"short tail\",\"open transaction\",\"invalid record\"};\n  return names[status];\n}\n"
        },
        "legacySingleFile": true
      },
      "6": {
        "intro": "A portable log replay algorithm is distinct from a browser host’s storage, completion and failure rules.",
        "explanation": "This program replays a prepared in-memory byte array with and without its COMMIT; it makes no file write or IndexedDB/OPFS call. A host adapter must define storage ownership, successful completion, quota/error handling, restart recovery and acknowledgement before claiming durability. Lesson marks, editor drafts, inline temporary files, the browser-backed command workspace, Browser Linux guest files and exported copies are separate product data/lifetimes. Prior workspace transfer does not implement a C WAL or prove physical power-loss recovery.",
        "code": "#include \"wal.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n  unsigned char log[24];\n  if(!log_record(log,BEGIN_REC,1,0)||!log_record(log+8,SET_REC,1,7)||\n     !log_record(log+16,COMMIT_REC,1,0))return 1;\n  size_t prefix=16;\n  if(prefix>sizeof log){puts(\"invalid prefix\");return 0;}\n  Replay before=recover(log,prefix,0),after=recover(log,sizeof log,0);\n  printf(\"prefix=%zu value=%\" PRIu32 \" status=%s after_commit=%\" PRIu32 \" status=%s\\n\",\n         prefix,before.value,replay_name(before.status),after.value,replay_name(after.status));\n  return 0;\n}\n",
        "expected": "prefix=16 value=0 status=open transaction after_commit=7 status=ok",
        "walkthrough": "BEGIN and SET7 fill the first sixteen bytes but do not publish; all 24 bytes include COMMIT and publish 7. Both replays use only memory. No browser storage is tested.",
        "pitfall": "Do not label a successful browser download or a saved editor draft as an atomic database transaction.",
        "question": "Does saving lesson progress in localStorage make a C program’s log durable?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Lesson progress is unrelated to the C log and its host persistence protocol.",
        "tryit": "Change SET_REC,1,7 to SET_REC,1,12. Predict prefix value 0 and after_commit=12. Restore and choose prefix 15,16,23,24 in separate runs; only the complete commit publishes.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run the named source files together. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "extension": "Design a host adapter naming file/log owner, acknowledgement boundary, quota errors, restart and export behavior. Do not claim a guarantee until it is implemented and verified under that host’s failure contract. Save your seven current guest modules and restore them in a separate fresh guest. Run the recovery contract again. A restored work archive verifies this course's exchange path. Actual database crash guarantees require separate storage tests.",
        "prediction": "Before the COMMIT record is complete, can a changed tentative value become visible?",
        "files": {
          "main.c": "#include \"wal.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n  unsigned char log[24];\n  if(!log_record(log,BEGIN_REC,1,0)||!log_record(log+8,SET_REC,1,7)||\n     !log_record(log+16,COMMIT_REC,1,0))return 1;\n  size_t prefix=16;\n  if(prefix>sizeof log){puts(\"invalid prefix\");return 0;}\n  Replay before=recover(log,prefix,0),after=recover(log,sizeof log,0);\n  printf(\"prefix=%zu value=%\" PRIu32 \" status=%s after_commit=%\" PRIu32 \" status=%s\\n\",\n         prefix,before.value,replay_name(before.status),after.value,replay_name(after.status));\n  return 0;\n}\n",
          "wal.h": "#ifndef WAL_H\n#define WAL_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <limits.h>\n_Static_assert(CHAR_BIT==8,\"log requires eight-bit bytes\");\nenum { BEGIN_REC=1,SET_REC=2,COMMIT_REC=3,LOG_BYTES=8 };\ntypedef enum { REPLAY_OK,SHORT_TAIL,OPEN_TX,INVALID_RECORD } ReplayStatus;\ntypedef struct { uint32_t value;size_t stop;ReplayStatus status; } Replay;\nbool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value);\nReplay recover(const unsigned char *log,size_t length,uint32_t base);\nconst char *replay_name(ReplayStatus status);\n#endif\n",
          "wal.c": "#include \"wal.h\"\n#include <string.h>\n\nstatic void put32(unsigned char *out,uint32_t value) {\n  for(unsigned i=0;i<4;++i)out[i]=(unsigned char)(value>>(8*i));\n}\nstatic uint32_t get32(const unsigned char *in) {\n  uint32_t value=0;\n  for(unsigned i=0;i<4;++i)value|=(uint32_t)in[i]<<(8*i);\n  return value;\n}\nbool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value) {\n  if(kind<BEGIN_REC||kind>COMMIT_REC||!tx||tx>255||\n     (kind!=SET_REC&&value!=0))return false;\n  unsigned char bytes[LOG_BYTES]={0};\n  bytes[0]=(unsigned char)kind;bytes[1]=(unsigned char)tx;put32(bytes+4,value);\n  memcpy(out,bytes,LOG_BYTES);\n  return true;\n}\nReplay recover(const unsigned char *log,size_t length,uint32_t base) {\n  unsigned active=0;uint32_t pending=base;\n  size_t at=0;\n  while(length-at>=LOG_BYTES){\n    const unsigned char *r=log+at;\n    uint32_t value=get32(r+4);\n    if(!r[1]||r[2]||r[3]||(r[0]!=SET_REC&&value!=0))\n      return (Replay){base,at,INVALID_RECORD};\n    if(r[0]==BEGIN_REC){\n      if(active)return (Replay){base,at,INVALID_RECORD};\n      active=r[1];pending=base;\n    }else if(r[0]==SET_REC){\n      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};\n      pending=value;\n    }else if(r[0]==COMMIT_REC){\n      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};\n      base=pending;active=0;\n    }else return (Replay){base,at,INVALID_RECORD};\n    at+=LOG_BYTES;\n  }\n  return (Replay){base,at,at!=length?SHORT_TAIL:active?OPEN_TX:REPLAY_OK};\n}\nconst char *replay_name(ReplayStatus status) {\n  const char *names[]={\"ok\",\"short tail\",\"open transaction\",\"invalid record\"};\n  return names[status];\n}\n"
        },
        "legacySingleFile": true
      }
    },
    "practicePlan": {
      "goal": "Validate in-memory transaction lifecycle and committed redo prefixes; design host persistence separately, and integrate replay into your TinyDB project.",
      "tasks": [
        "Choose Open Browser Linux below and run make check-examples PART=6. Inspect native/chapters/recovery/tx-contract.c, native/chapters/recovery/wal-contract.c and native/chapters/recovery/sync-contract.c in the source editor. These check exclusive sequential writer admission, full row fields, independent log bytes and every prefix, POSIX call failure order and controlled named-file readback. Look for PASS transaction contract, PASS sync contract; failures=3 readback=1 and PASS WAL contract; prefixes=73.",
        "To run the WAL fixture inline below, replace only main.c with native/chapters/recovery/wal-contract.c, leaving wal.h/wal.c intact. Run code and expect WAL contract passed; prefixes=73, then Reset. Compare independently expected values/statuses at each byte boundary including two commits and partial third.",
        "Specify a proposed browser host adapter with storage owner, acknowledgement, quota/error handling, restart, crash and export limits; do not infer any of those guarantees from the portable in-memory test.",
        "At the TinyDB capstone, predict four checkpoint 7 prefixes and one independent DELETE/UPDATE transaction. Use your existing table and persistence modules to publish only complete commits. Run make project PROJECT=tinydb-recovery with all seven learner modules, then verify a fresh restore of those edited files."
      ],
      "checks": [
        "Verify full logical state across lifecycle rejection and both row updates, distinct log invalid/incomplete statuses and earlier committed values.",
        "A successful synchronization/readback test is not certification of physical durability or a real WAL-before-data protocol.",
        "After successful replay, rebuild pages and the index, then create and run a fresh plan. Check the ordered recovered rows and the old plan rejection with both old outputs intact."
      ],
      "example": "recovery-6",
      "command": "make check-examples PART=6",
      "workspace": "native/chapters/recovery"
    }
  },
  "ship": {
    "intro": "Test the supported in-memory SQL path, generated grammar properties, committed log prefixes, actual operation counts, resource ownership and a flat-file release fixture. Package reproducible source, feature limits, test commands and independently specified artifact bytes. These separate bounded teaching components do not automatically form an integrated SQL server, disk B+ tree or durable concurrent transaction engine. Prior parser, execution, persistence and recovery lessons are prerequisites; the GDB repair is optional. At the capstone, assemble your eight learner-owned modules into a bounded application and verify the complete current-version archive.",
    "outcomes": [
      "Exercise complete query paths and generated state transitions.",
      "Test interruption boundaries and audit resource ownership.",
      "Package files and limitations with reproducible commands."
    ],
    "topics": {
      "1": {
        "intro": "An end-to-end test starts with supported SQL text and checks its logical table or result effects, while smaller component tests locate failures. Use the independent assembled application caller to check the real student parser and executor, not only this separate fixture.",
        "explanation": "query passes text through parse and execute; execute checks schema and collects typed results before formatting. The fixture inserts ID7, reads it with SELECT, and independently compares the complete expected Row against both stored and returned values. Four rejected inputs exercise unsupported grammar, schema, duplicate execution and incomplete syntax; every rejection must leave table and prior result fields unchanged. A missing SELECT returns an empty result without changing storage. This is retained in-memory state, not disk persistence or general SQL support. The prior helpers are in named tabs.",
        "code": "#include \"executor.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n\nbool same(Row a,Row b){\n  return a.id==b.id&&a.score==b.score&&!strcmp(a.name,b.name);\n}\nint main(void) {\n  Table t={.count=0};Result result={.count=0};\n  const Row expected={7,\"Ada\",90};\n  Error e=query(&t,\"INSERT INTO people VALUES (7, 'Ada', 90);\",&result);\n  if(e.stage!=ACCEPTED||t.count!=1||result.count!=0){puts(\"FAIL insert\");return 1;}\n  e=query(&t,\"SELECT * FROM people WHERE id = 7;\",&result);\n  if(e.stage!=ACCEPTED||result.count!=1){puts(\"FAIL select count\");return 1;}\n  printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",result.rows[0].id,result.rows[0].name,result.rows[0].score);\n  if(!same(result.rows[0],expected)||!same(t.rows[0],expected)){puts(\"FAIL selected row\");return 1;}\n  const char *bad[]={\"DELETE nonsense\",\"INSERT INTO people VALUES (0, 'Ada', 90);\",\n                     \"INSERT INTO people VALUES (7, 'Other', 0);\",\"INSERT INTO people VALUES (8, 'Ada', 90;\"};\n  Stage stages[]={GRAMMAR,SCHEMA,EXECUTION,GRAMMAR};\n  for(size_t i=0;i<sizeof bad/sizeof bad[0];++i){\n    e=query(&t,bad[i],&result);\n    if(e.stage!=stages[i]||t.count!=1||result.count!=1||\n       !same(t.rows[0],expected)||!same(result.rows[0],expected)){\n      printf(\"FAIL rejection %zu\\n\",i);return 1;\n    }\n  }\n  e=query(&t,\"SELECT * FROM people WHERE id = 99;\",&result);\n  if(e.stage!=ACCEPTED||result.count!=0||t.count!=1||!same(t.rows[0],expected))return 1;\n  puts(\"SQL contract passed\");\n  return 0;\n}\n",
        "expected": "7 | Ada | 90\nSQL contract passed",
        "walkthrough": "INSERT accepts, SELECT returns one copied Row 7/Ada/90. The independent expected record is compared before checking four rejected stages and a valid no-match SELECT. The pass line requires the exact statuses and full logical fields, not merely count one.",
        "pitfall": "A parser-only test cannot establish that the executor interprets the statement correctly.",
        "question": "Which layers does an end-to-end query test cross?",
        "choices": [
          "Parsing, validation, and execution/storage",
          "Only token classification"
        ],
        "answer": 0,
        "why": "The observed result depends on the complete request path.",
        "tryit": "Change only the score in the INSERT SQL string from 90 to 95; leave const Row expected unchanged. Predict the actual selected row and named FAIL selected row. Run. Then independently specify the new expected Row score 95, change its initializer and rerun for the pass line. Unsupported syntax and rejected operations must still preserve the specified row.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run the deterministic fixture here or with native GCC. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "extension": "Use the earlier execution contract fixture for a full table and duplicate/invalid rejection, including complete logical result preservation. Distinguish in-memory query testing from the later file fixture.",
        "prediction": "What must remain unchanged after each of the four rejected input strings?",
        "files": {
          "main.c": "#include \"executor.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n\nbool same(Row a,Row b){\n  return a.id==b.id&&a.score==b.score&&!strcmp(a.name,b.name);\n}\nint main(void) {\n  Table t={.count=0};Result result={.count=0};\n  const Row expected={7,\"Ada\",90};\n  Error e=query(&t,\"INSERT INTO people VALUES (7, 'Ada', 90);\",&result);\n  if(e.stage!=ACCEPTED||t.count!=1||result.count!=0){puts(\"FAIL insert\");return 1;}\n  e=query(&t,\"SELECT * FROM people WHERE id = 7;\",&result);\n  if(e.stage!=ACCEPTED||result.count!=1){puts(\"FAIL select count\");return 1;}\n  printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",result.rows[0].id,result.rows[0].name,result.rows[0].score);\n  if(!same(result.rows[0],expected)||!same(t.rows[0],expected)){puts(\"FAIL selected row\");return 1;}\n  const char *bad[]={\"DELETE nonsense\",\"INSERT INTO people VALUES (0, 'Ada', 90);\",\n                     \"INSERT INTO people VALUES (7, 'Other', 0);\",\"INSERT INTO people VALUES (8, 'Ada', 90;\"};\n  Stage stages[]={GRAMMAR,SCHEMA,EXECUTION,GRAMMAR};\n  for(size_t i=0;i<sizeof bad/sizeof bad[0];++i){\n    e=query(&t,bad[i],&result);\n    if(e.stage!=stages[i]||t.count!=1||result.count!=1||\n       !same(t.rows[0],expected)||!same(result.rows[0],expected)){\n      printf(\"FAIL rejection %zu\\n\",i);return 1;\n    }\n  }\n  e=query(&t,\"SELECT * FROM people WHERE id = 99;\",&result);\n  if(e.stage!=ACCEPTED||result.count!=0||t.count!=1||!same(t.rows[0],expected))return 1;\n  puts(\"SQL contract passed\");\n  return 0;\n}\n",
          "lexer.c": "#include \"lexer.h\"\n#include <stddef.h>\n\nToken next(Lexer *l) {\n  while (*l->p == ' ' || *l->p == '\\t' || *l->p == '\\n' || *l->p == '\\r')\n    ++l->p;\n  l->start = l->p;\n  unsigned char ch = (unsigned char)*l->p;\n  l->text[0] = 0;\n  if (!ch)\n    return END;\n  if (ch >= '0' && ch <= '9') {\n    uint32_t n = 0;\n    do {\n      unsigned digit = (unsigned)(*l->p - '0');\n      if (n > (UINT32_MAX - digit) / 10)\n        return BAD;\n      n = n * 10 + digit;\n      ++l->p;\n    } while (*l->p >= '0' && *l->p <= '9');\n    l->number = n;\n    return NUMBER;\n  }\n  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {\n    size_t n = 0;\n    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||\n           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p++;\n    }\n    l->text[n] = 0;\n    return WORD;\n  }\n  ++l->p;\n  if (ch == '\\'') {\n    size_t n = 0;\n    for (;;) {\n      if (!*l->p)\n        return BAD;\n      if (*l->p == '\\'' && l->p[1] != '\\'') {\n        ++l->p;\n        l->text[n] = 0;\n        return STRING;\n      }\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p;\n      if (*l->p == '\\'')\n        ++l->p;\n      ++l->p;\n    }\n  }\n  switch (ch) {\n  case ';':\n    return SEMI;\n  case '(':\n    return LP;\n  case ')':\n    return RP;\n  case ',':\n    return COMMA;\n  case '*':\n    return STAR;\n  case '=':\n    return EQUAL;\n  default:\n    return BAD;\n  }\n}\nconst char *token_name(Token t) {\n  const char *names[] = {\"END\", \"WORD\", \"NUMBER\", \"STRING\", \"SEMI\", \"LP\",\n                         \"RP\", \"COMMA\", \"STAR\", \"EQUAL\", \"BAD\"};\n  return names[t];\n}\n",
          "parser.h": "#ifndef PARSER_H\n#define PARSER_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include \"table.h\"\ntypedef enum { INSERT_STMT, SELECT_STMT } Kind;\ntypedef struct {\n  Kind kind;\n  Row row;\n  bool filtered;\n  uint32_t key;\n} Statement;\n\ntypedef enum { ACCEPTED, LEXICAL, GRAMMAR, SCHEMA, EXECUTION } Stage;\ntypedef struct { Stage stage; size_t offset; const char *expected; } Error;\nconst char *stage_name(Stage stage);\nbool parse(const char *sql, Statement *out, Error *error);\nbool validate(const Statement *s, Error *error);\nError check_or_insert(Table *t, const char *sql);\n\n#endif\n",
          "executor.h": "#ifndef EXECUTOR_H\n#define EXECUTOR_H\n#include \"parser.h\"\ntypedef struct { Row rows[TABLE_CAP]; size_t count; } Result;\nError execute(Table *t, const Statement *s, Result *out);\nError query(Table *t, const char *sql, Result *out);\nvoid order_limit(Result *result, size_t limit);\n#endif\n",
          "executor.c": "#include \"executor.h\"\n#include <stdlib.h>\n\nError execute(Table *t, const Statement *s, Result *out) {\n  Error error;\n  if (!validate(s, &error)) return error;\n  Result result = {.count = 0};\n  if (s->kind == INSERT_STMT) {\n    Status status = insert_row(t, s->row);\n    if (status == DUPLICATE) return (Error){EXECUTION, 0, \"new key\"};\n    if (status == FULL) return (Error){EXECUTION, 0, \"available capacity\"};\n    if (status != OK) return (Error){EXECUTION, 0, \"valid row\"};\n  } else {\n    for (size_t i=0; i<t->count; ++i)\n      if (!s->filtered || t->rows[i].id == s->key)\n        result.rows[result.count++] = t->rows[i];\n  }\n  *out = result;\n  return error;\n}\n\nError query(Table *t, const char *sql, Result *out) {\n  Statement s;\n  Error error;\n  if (!parse(sql, &s, &error)) return error;\n  return execute(t, &s, out);\n}\n\nint by_score(const void *pa, const void *pb) {\n  const Row *a = pa, *b = pb;\n  if (a->score != b->score)\n    return (a->score > b->score) - (a->score < b->score);\n  return (a->id > b->id) - (a->id < b->id);\n}\n\n/* Workshop helper: the supported SQL parser does not call this yet. */\nvoid order_limit(Result *result, size_t limit) {\n  qsort(result->rows, result->count, sizeof result->rows[0], by_score);\n  if (limit < result->count) result->count = limit;\n}\n",
          "table.h": "#ifndef TABLE_H\n#define TABLE_H\n#include <stdint.h>\n#include <stddef.h>\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nStatus insert_row(Table *t, Row row);\n\nvoid display(const Table *t);\n#endif\n",
          "parser.c": "#include \"parser.h\"\n#include \"lexer.h\"\n#include <string.h>\n\nconst char *stage_name(Stage stage) {\n  const char *names[] = {\"accepted\", \"lexical\", \"grammar\", \"schema\", \"execution\"};\n  return names[stage];\n}\nbool match(Lexer *l, Token got, Token want, const char *word,\n           const char *sql, Error *error) {\n  if (got == want && (!word || strcmp(l->text, word) == 0)) return true;\n  *error = (Error){got == BAD ? LEXICAL : GRAMMAR,\n                   (size_t)(l->start - sql), word ? word : token_name(want)};\n  return false;\n}\nbool take(Lexer *l, Token want, const char *word, const char *sql, Error *error) {\n  return match(l, next(l), want, word, sql, error);\n}\n\nbool parse(const char *sql, Statement *out, Error *error) {\n  Lexer l = {.p = sql};\n  Statement s = {0};\n  *error = (Error){ACCEPTED, 0, \"\"};\n  Token first = next(&l);\n  if (first == WORD && strcmp(l.text, \"INSERT\") == 0) {\n    s.kind = INSERT_STMT;\n    if (!take(&l, WORD, \"INTO\", sql, error) ||\n        !take(&l, WORD, \"people\", sql, error) ||\n        !take(&l, WORD, \"VALUES\", sql, error) ||\n        !take(&l, LP, NULL, sql, error) || !take(&l, NUMBER, NULL, sql, error)) return false;\n    s.row.id = l.number;\n    if (!take(&l, COMMA, NULL, sql, error) || !take(&l, STRING, NULL, sql, error)) return false;\n    memcpy(s.row.name, l.text, strlen(l.text) + 1);\n    if (!take(&l, COMMA, NULL, sql, error) || !take(&l, NUMBER, NULL, sql, error)) return false;\n    s.row.score = l.number;\n    if (!take(&l, RP, NULL, sql, error) || !take(&l, SEMI, NULL, sql, error)) return false;\n  } else if (first == WORD && strcmp(l.text, \"SELECT\") == 0) {\n    s.kind = SELECT_STMT;\n    if (!take(&l, STAR, NULL, sql, error) || !take(&l, WORD, \"FROM\", sql, error) ||\n        !take(&l, WORD, \"people\", sql, error)) return false;\n    Token t = next(&l);\n    if (t == WORD && strcmp(l.text, \"WHERE\") == 0) {\n      if (!take(&l, WORD, \"id\", sql, error) || !take(&l, EQUAL, NULL, sql, error) ||\n          !take(&l, NUMBER, NULL, sql, error)) return false;\n      s.filtered = true;\n      s.key = l.number;\n      t = next(&l);\n    }\n    if (!match(&l, t, SEMI, NULL, sql, error)) return false;\n  } else {\n    *error = (Error){first == BAD ? LEXICAL : GRAMMAR,\n                     (size_t)(l.start - sql), \"INSERT or SELECT\"};\n    return false;\n  }\n  if (!take(&l, END, NULL, sql, error)) return false;\n  *out = s;\n  return true;\n}\nbool validate(const Statement *s, Error *error) {\n  *error = (Error){ACCEPTED, 0, \"\"};\n  if (s->kind == SELECT_STMT) return true;\n  if (s->kind == INSERT_STMT && s->row.id && s->row.name[0] &&\n      memchr(s->row.name, 0, sizeof s->row.name)) return true;\n  *error = (Error){SCHEMA, 0, \"valid kind, positive inserted ID and terminated nonempty name\"};\n  return false;\n}\n\nError check_or_insert(Table *t, const char *sql) {\n  Statement s = {0};\n  Error error;\n  if (!parse(sql, &s, &error) || !validate(&s, &error)) return error;\n  if (s.kind == INSERT_STMT) {\n    Status status = insert_row(t, s.row);\n    if (status == DUPLICATE) error = (Error){EXECUTION, 0, \"new key\"};\n    else if (status == FULL) error = (Error){EXECUTION, 0, \"available capacity\"};\n    else if (status != OK) error = (Error){EXECUTION, 0, \"valid row\"};\n  }\n  return error;\n}\n",
          "lexer.h": "#ifndef LEXER_H\n#define LEXER_H\n#include <stdint.h>\ntypedef enum {\n  END,\n  WORD,\n  NUMBER,\n  STRING,\n  SEMI,\n  LP,\n  RP,\n  COMMA,\n  STAR,\n  EQUAL,\n  BAD\n} Token;\ntypedef struct {\n  const char *p;\n  char text[32];\n  uint32_t number;\n  const char *start;\n} Lexer;\nToken next(Lexer *l);\nconst char *token_name(Token t);\n\n#endif\n",
          "table.c": "#include \"table.h\"\n#include <string.h>\n#include <inttypes.h>\n#include <stdio.h>\n\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\n\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\n"
        },
        "legacySingleFile": true
      },
      "2": {
        "intro": "Property tests check stated invariants across varied inputs. This bounded deterministic generator tests known valid and incomplete grammar shapes with independent expectations. Retain explicit independent expected statuses and rows when integrating the application; varied input tests do not establish correctness for every possible string.",
        "explanation": "With seed 17, uint32_t arithmetic intentionally wraps. Each iteration chooses a bounded positive ID, score and one of three fixed names. Four shapes alternate: valid INSERT, valid filtered SELECT, missing semicolon, and unsupported explicit projection. snprintf is checked within 96 bytes. Shape determines expected acceptance independently of parse. Accepted statements must match typed fields and validate; rejected statements must report grammar status and preserve a fully initialized sentinel. Counters distinguish accepted, rejected, preserved and verified cases. This is a defensive correctness fixture for the supplied parser, not exhaustive input coverage or evidence of absence of all memory errors. Native sanitizer checks cover selected executions; separate earlier state-machine tests check table mutations.",
        "code": "#include \"parser.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n\nbool same_statement(Statement a,Statement b){\n  return a.kind==b.kind&&a.filtered==b.filtered&&a.key==b.key&&\n    a.row.id==b.row.id&&a.row.score==b.row.score&&!strcmp(a.row.name,b.row.name);\n}\nint main(void) {\n  uint32_t rng=17;\n  size_t accepted=0,rejected=0,preserved=0,verified=0;\n  const char *names[]={\"Ada\",\"Grace\",\"Ken\"};\n  for(unsigned n=0;n<256;++n){\n    rng=rng*UINT32_C(1664525)+UINT32_C(1013904223);\n    uint32_t id=1+rng%100,score=(rng>>16)%1000;\n    const char *name=names[(rng>>8)%3];\n    unsigned shape=n%4;\n    char text[96];\n    int len;\n    if(shape==0||shape==2)\n      len=snprintf(text,sizeof text,\"INSERT INTO people VALUES (%\" PRIu32 \", '%s', %\" PRIu32 \")%s\",\n                   id,name,score,shape==0?\";\":\"\");\n    else len=snprintf(text,sizeof text,\"SELECT %s FROM people WHERE id = %\" PRIu32 \";\",\n                      shape==1?\"*\":\"name\",id);\n    if(len<0||(size_t)len>=sizeof text)return 1;\n    Statement sentinel={SELECT_STMT,{77,\"Keep\",88},true,99},out=sentinel;\n    Error error;\n    bool parsed=parse(text,&out,&error);\n    bool should_accept=shape<2;\n    if(parsed!=should_accept || (!parsed&&(!same_statement(out,sentinel)||error.stage!=GRAMMAR))){\n      printf(\"FAIL seed=17 case=%u input=[%s]\\n\",n,text);return 1;\n    }\n    if(parsed){\n      ++accepted;\n      bool typed=shape==0?(out.kind==INSERT_STMT&&out.row.id==id&&out.row.score==score&&!strcmp(out.row.name,name)):\n                 (out.kind==SELECT_STMT&&out.filtered&&out.key==id);\n      if(!typed||!validate(&out,&error)){printf(\"FAIL typed case=%u\\n\",n);return 1;}\n    }else {++rejected;++preserved;}\n    ++verified;\n  }\n  printf(\"generated_cases=%zu accepted=%zu rejected=%zu preserved=%zu verified=%zu\\n\",\n         accepted+rejected,accepted,rejected,preserved,verified);\n  return 0;\n}\n",
        "expected": "generated_cases=256 accepted=128 rejected=128 preserved=128 verified=256",
        "walkthrough": "Four known shapes are exercised equally across 256 deterministic cases. Exactly 128 are valid and 128 intentionally incomplete/unsupported; each rejection retains the sentinel and each acceptance is checked against the generated values. A mismatch prints the case index and seed or typed failure. The pass count is evidence for these checks only.",
        "pitfall": "Random input testing is a supplement to grammar-specific boundary cases, not a replacement.",
        "question": "Does a clean fuzz run prove the parser correct?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Only finitely many generated paths were exercised.",
        "tryit": "Change n<256 to n<512. Predict 512 generated/verified cases and 256 accepted, rejected and preserved. Run and explain why the count is not a proof of all possible parser behavior.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run the deterministic fixture here or with native GCC. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "extension": "Add a new normal supported grammar fixture with its own expected typed fields and a separate rejected incomplete grammar case. Specify the expected stage first. Use the earlier parsing and execution contract tests for numeric boundaries and logical table results.",
        "prediction": "How many of the four generated grammar shapes are expected to be accepted?",
        "files": {
          "main.c": "#include \"parser.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n\nbool same_statement(Statement a,Statement b){\n  return a.kind==b.kind&&a.filtered==b.filtered&&a.key==b.key&&\n    a.row.id==b.row.id&&a.row.score==b.row.score&&!strcmp(a.row.name,b.row.name);\n}\nint main(void) {\n  uint32_t rng=17;\n  size_t accepted=0,rejected=0,preserved=0,verified=0;\n  const char *names[]={\"Ada\",\"Grace\",\"Ken\"};\n  for(unsigned n=0;n<256;++n){\n    rng=rng*UINT32_C(1664525)+UINT32_C(1013904223);\n    uint32_t id=1+rng%100,score=(rng>>16)%1000;\n    const char *name=names[(rng>>8)%3];\n    unsigned shape=n%4;\n    char text[96];\n    int len;\n    if(shape==0||shape==2)\n      len=snprintf(text,sizeof text,\"INSERT INTO people VALUES (%\" PRIu32 \", '%s', %\" PRIu32 \")%s\",\n                   id,name,score,shape==0?\";\":\"\");\n    else len=snprintf(text,sizeof text,\"SELECT %s FROM people WHERE id = %\" PRIu32 \";\",\n                      shape==1?\"*\":\"name\",id);\n    if(len<0||(size_t)len>=sizeof text)return 1;\n    Statement sentinel={SELECT_STMT,{77,\"Keep\",88},true,99},out=sentinel;\n    Error error;\n    bool parsed=parse(text,&out,&error);\n    bool should_accept=shape<2;\n    if(parsed!=should_accept || (!parsed&&(!same_statement(out,sentinel)||error.stage!=GRAMMAR))){\n      printf(\"FAIL seed=17 case=%u input=[%s]\\n\",n,text);return 1;\n    }\n    if(parsed){\n      ++accepted;\n      bool typed=shape==0?(out.kind==INSERT_STMT&&out.row.id==id&&out.row.score==score&&!strcmp(out.row.name,name)):\n                 (out.kind==SELECT_STMT&&out.filtered&&out.key==id);\n      if(!typed||!validate(&out,&error)){printf(\"FAIL typed case=%u\\n\",n);return 1;}\n    }else {++rejected;++preserved;}\n    ++verified;\n  }\n  printf(\"generated_cases=%zu accepted=%zu rejected=%zu preserved=%zu verified=%zu\\n\",\n         accepted+rejected,accepted,rejected,preserved,verified);\n  return 0;\n}\n",
          "lexer.c": "#include \"lexer.h\"\n#include <stddef.h>\n\nToken next(Lexer *l) {\n  while (*l->p == ' ' || *l->p == '\\t' || *l->p == '\\n' || *l->p == '\\r')\n    ++l->p;\n  l->start = l->p;\n  unsigned char ch = (unsigned char)*l->p;\n  l->text[0] = 0;\n  if (!ch)\n    return END;\n  if (ch >= '0' && ch <= '9') {\n    uint32_t n = 0;\n    do {\n      unsigned digit = (unsigned)(*l->p - '0');\n      if (n > (UINT32_MAX - digit) / 10)\n        return BAD;\n      n = n * 10 + digit;\n      ++l->p;\n    } while (*l->p >= '0' && *l->p <= '9');\n    l->number = n;\n    return NUMBER;\n  }\n  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {\n    size_t n = 0;\n    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||\n           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p++;\n    }\n    l->text[n] = 0;\n    return WORD;\n  }\n  ++l->p;\n  if (ch == '\\'') {\n    size_t n = 0;\n    for (;;) {\n      if (!*l->p)\n        return BAD;\n      if (*l->p == '\\'' && l->p[1] != '\\'') {\n        ++l->p;\n        l->text[n] = 0;\n        return STRING;\n      }\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p;\n      if (*l->p == '\\'')\n        ++l->p;\n      ++l->p;\n    }\n  }\n  switch (ch) {\n  case ';':\n    return SEMI;\n  case '(':\n    return LP;\n  case ')':\n    return RP;\n  case ',':\n    return COMMA;\n  case '*':\n    return STAR;\n  case '=':\n    return EQUAL;\n  default:\n    return BAD;\n  }\n}\nconst char *token_name(Token t) {\n  const char *names[] = {\"END\", \"WORD\", \"NUMBER\", \"STRING\", \"SEMI\", \"LP\",\n                         \"RP\", \"COMMA\", \"STAR\", \"EQUAL\", \"BAD\"};\n  return names[t];\n}\n",
          "parser.h": "#ifndef PARSER_H\n#define PARSER_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include \"table.h\"\ntypedef enum { INSERT_STMT, SELECT_STMT } Kind;\ntypedef struct {\n  Kind kind;\n  Row row;\n  bool filtered;\n  uint32_t key;\n} Statement;\n\ntypedef enum { ACCEPTED, LEXICAL, GRAMMAR, SCHEMA, EXECUTION } Stage;\ntypedef struct { Stage stage; size_t offset; const char *expected; } Error;\nconst char *stage_name(Stage stage);\nbool parse(const char *sql, Statement *out, Error *error);\nbool validate(const Statement *s, Error *error);\nError check_or_insert(Table *t, const char *sql);\n\n#endif\n",
          "table.h": "#ifndef TABLE_H\n#define TABLE_H\n#include <stdint.h>\n#include <stddef.h>\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nStatus insert_row(Table *t, Row row);\n\n#endif\n",
          "parser.c": "#include \"parser.h\"\n#include \"lexer.h\"\n#include <string.h>\n\nconst char *stage_name(Stage stage) {\n  const char *names[] = {\"accepted\", \"lexical\", \"grammar\", \"schema\", \"execution\"};\n  return names[stage];\n}\nbool match(Lexer *l, Token got, Token want, const char *word,\n           const char *sql, Error *error) {\n  if (got == want && (!word || strcmp(l->text, word) == 0)) return true;\n  *error = (Error){got == BAD ? LEXICAL : GRAMMAR,\n                   (size_t)(l->start - sql), word ? word : token_name(want)};\n  return false;\n}\nbool take(Lexer *l, Token want, const char *word, const char *sql, Error *error) {\n  return match(l, next(l), want, word, sql, error);\n}\n\nbool parse(const char *sql, Statement *out, Error *error) {\n  Lexer l = {.p = sql};\n  Statement s = {0};\n  *error = (Error){ACCEPTED, 0, \"\"};\n  Token first = next(&l);\n  if (first == WORD && strcmp(l.text, \"INSERT\") == 0) {\n    s.kind = INSERT_STMT;\n    if (!take(&l, WORD, \"INTO\", sql, error) ||\n        !take(&l, WORD, \"people\", sql, error) ||\n        !take(&l, WORD, \"VALUES\", sql, error) ||\n        !take(&l, LP, NULL, sql, error) || !take(&l, NUMBER, NULL, sql, error)) return false;\n    s.row.id = l.number;\n    if (!take(&l, COMMA, NULL, sql, error) || !take(&l, STRING, NULL, sql, error)) return false;\n    memcpy(s.row.name, l.text, strlen(l.text) + 1);\n    if (!take(&l, COMMA, NULL, sql, error) || !take(&l, NUMBER, NULL, sql, error)) return false;\n    s.row.score = l.number;\n    if (!take(&l, RP, NULL, sql, error) || !take(&l, SEMI, NULL, sql, error)) return false;\n  } else if (first == WORD && strcmp(l.text, \"SELECT\") == 0) {\n    s.kind = SELECT_STMT;\n    if (!take(&l, STAR, NULL, sql, error) || !take(&l, WORD, \"FROM\", sql, error) ||\n        !take(&l, WORD, \"people\", sql, error)) return false;\n    Token t = next(&l);\n    if (t == WORD && strcmp(l.text, \"WHERE\") == 0) {\n      if (!take(&l, WORD, \"id\", sql, error) || !take(&l, EQUAL, NULL, sql, error) ||\n          !take(&l, NUMBER, NULL, sql, error)) return false;\n      s.filtered = true;\n      s.key = l.number;\n      t = next(&l);\n    }\n    if (!match(&l, t, SEMI, NULL, sql, error)) return false;\n  } else {\n    *error = (Error){first == BAD ? LEXICAL : GRAMMAR,\n                     (size_t)(l.start - sql), \"INSERT or SELECT\"};\n    return false;\n  }\n  if (!take(&l, END, NULL, sql, error)) return false;\n  *out = s;\n  return true;\n}\nbool validate(const Statement *s, Error *error) {\n  *error = (Error){ACCEPTED, 0, \"\"};\n  if (s->kind == SELECT_STMT) return true;\n  if (s->kind == INSERT_STMT && s->row.id && s->row.name[0] &&\n      memchr(s->row.name, 0, sizeof s->row.name)) return true;\n  *error = (Error){SCHEMA, 0, \"valid kind, positive inserted ID and terminated nonempty name\"};\n  return false;\n}\n\nError check_or_insert(Table *t, const char *sql) {\n  Statement s = {0};\n  Error error;\n  if (!parse(sql, &s, &error) || !validate(&s, &error)) return error;\n  if (s.kind == INSERT_STMT) {\n    Status status = insert_row(t, s.row);\n    if (status == DUPLICATE) error = (Error){EXECUTION, 0, \"new key\"};\n    else if (status == FULL) error = (Error){EXECUTION, 0, \"available capacity\"};\n    else if (status != OK) error = (Error){EXECUTION, 0, \"valid row\"};\n  }\n  return error;\n}\n",
          "lexer.h": "#ifndef LEXER_H\n#define LEXER_H\n#include <stdint.h>\ntypedef enum {\n  END,\n  WORD,\n  NUMBER,\n  STRING,\n  SEMI,\n  LP,\n  RP,\n  COMMA,\n  STAR,\n  EQUAL,\n  BAD\n} Token;\ntypedef struct {\n  const char *p;\n  char text[32];\n  uint32_t number;\n  const char *start;\n} Lexer;\nToken next(Lexer *l);\nconst char *token_name(Token t);\n\n#endif\n",
          "table.c": "#include \"table.h\"\n#include <string.h>\n\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\n"
        },
        "legacySingleFile": true
      },
      "3": {
        "intro": "A deterministic interruption test checks which byte prefixes contain a complete commit. This models prefixes, not actual crashes. The assembled application delegates recovery to your accepted replay module and rebuilds access snapshots after committed changes.",
        "explanation": "The independent 24-byte fixture uses BEGIN1, SET42, COMMIT1. At every prefix 0 through 24, compare recovered value, explicit status and processed offset with the independently stated contract: zero before length24, committed score at 24; incomplete record versus open transaction versus complete boundary. It does not simulate reordered writes, device faults, complete-record corruption, physical power loss or acknowledgement delivery. A complete recoverable commit can exist without a client receiving acknowledgement.",
        "code": "#include \"wal.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n  const unsigned char log[24]={[0]=1,[1]=1,[8]=2,[9]=1,[12]=42,[16]=3,[17]=1};\n  const uint32_t expected_commit=42;\n  for(size_t n=0;n<=sizeof log;++n){\n    uint32_t expected=n<24?0:expected_commit;\n    ReplayStatus status=n%8?SHORT_TAIL:n%24?OPEN_TX:REPLAY_OK;\n    Replay got=recover(log,n,0);\n    if(got.value!=expected||got.status!=status||got.stop!=n-n%8){\n      printf(\"FAIL prefix=%zu expected=%\" PRIu32 \" actual=%\" PRIu32 \" status=%s\\n\",\n             n,expected,got.value,replay_name(got.status));return 1;\n    }\n  }\n  puts(\"25 interruption boundaries passed\");\n  return 0;\n}\n",
        "expected": "25 interruption boundaries passed",
        "walkthrough": "Offsets 0–7 contain BEGIN, 8–15 SET, 16–23 COMMIT. Prefix length23 is missing one COMMIT byte, so cannot publish. The pass line follows all 25 independent status/value/offset assertions.",
        "pitfall": "Killing a process at one convenient point does not cover all interruption boundaries.",
        "question": "In the original 24-byte transaction log, which prefixes may recover the committed value 42?",
        "choices": [
          "Only the prefix containing the full commit record",
          "Every prefix containing the SET value"
        ],
        "answer": 0,
        "why": "Uncommitted records cannot establish acknowledged transaction state.",
        "tryit": "Change only byte initializer [12]=42 to [12]=17. Predict and run the named failure at prefix 24 because the separate expected_commit remains 42. Then independently specify the new expected value 17 and update expected_commit; rerun. Keep a baseline test for 42 in a separate case.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run the deterministic fixture here or with native GCC. Reset loads the current tabs; Undo replacement restores an earlier runnable single-file draft."
        },
        "extension": "Use the previous recovery workshop’s native/chapters/recovery/wal-contract.c for two committed transactions and an incomplete third, all byte prefixes and invalid full-record statuses. These are controlled in-memory tests, not durable failure certification.",
        "prediction": "Which prefix first contains the complete COMMIT?",
        "files": {
          "main.c": "#include \"wal.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n  const unsigned char log[24]={[0]=1,[1]=1,[8]=2,[9]=1,[12]=42,[16]=3,[17]=1};\n  const uint32_t expected_commit=42;\n  for(size_t n=0;n<=sizeof log;++n){\n    uint32_t expected=n<24?0:expected_commit;\n    ReplayStatus status=n%8?SHORT_TAIL:n%24?OPEN_TX:REPLAY_OK;\n    Replay got=recover(log,n,0);\n    if(got.value!=expected||got.status!=status||got.stop!=n-n%8){\n      printf(\"FAIL prefix=%zu expected=%\" PRIu32 \" actual=%\" PRIu32 \" status=%s\\n\",\n             n,expected,got.value,replay_name(got.status));return 1;\n    }\n  }\n  puts(\"25 interruption boundaries passed\");\n  return 0;\n}\n",
          "wal.h": "#ifndef WAL_H\n#define WAL_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <limits.h>\n_Static_assert(CHAR_BIT==8,\"log requires eight-bit bytes\");\nenum { BEGIN_REC=1,SET_REC=2,COMMIT_REC=3,LOG_BYTES=8 };\ntypedef enum { REPLAY_OK,SHORT_TAIL,OPEN_TX,INVALID_RECORD } ReplayStatus;\ntypedef struct { uint32_t value;size_t stop;ReplayStatus status; } Replay;\nbool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value);\nReplay recover(const unsigned char *log,size_t length,uint32_t base);\nconst char *replay_name(ReplayStatus status);\n#endif\n",
          "wal.c": "#include \"wal.h\"\n#include <string.h>\n\nstatic void put32(unsigned char *out,uint32_t value) {\n  for(unsigned i=0;i<4;++i)out[i]=(unsigned char)(value>>(8*i));\n}\nstatic uint32_t get32(const unsigned char *in) {\n  uint32_t value=0;\n  for(unsigned i=0;i<4;++i)value|=(uint32_t)in[i]<<(8*i);\n  return value;\n}\nbool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value) {\n  if(kind<BEGIN_REC||kind>COMMIT_REC||!tx||tx>255||\n     (kind!=SET_REC&&value!=0))return false;\n  unsigned char bytes[LOG_BYTES]={0};\n  bytes[0]=(unsigned char)kind;bytes[1]=(unsigned char)tx;put32(bytes+4,value);\n  memcpy(out,bytes,LOG_BYTES);\n  return true;\n}\nReplay recover(const unsigned char *log,size_t length,uint32_t base) {\n  unsigned active=0;uint32_t pending=base;\n  size_t at=0;\n  while(length-at>=LOG_BYTES){\n    const unsigned char *r=log+at;\n    uint32_t value=get32(r+4);\n    if(!r[1]||r[2]||r[3]||(r[0]!=SET_REC&&value!=0))\n      return (Replay){base,at,INVALID_RECORD};\n    if(r[0]==BEGIN_REC){\n      if(active)return (Replay){base,at,INVALID_RECORD};\n      active=r[1];pending=base;\n    }else if(r[0]==SET_REC){\n      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};\n      pending=value;\n    }else if(r[0]==COMMIT_REC){\n      if(active!=r[1])return (Replay){base,at,INVALID_RECORD};\n      base=pending;active=0;\n    }else return (Replay){base,at,INVALID_RECORD};\n    at+=LOG_BYTES;\n  }\n  return (Replay){base,at,at!=length?SHORT_TAIL:active?OPEN_TX:REPLAY_OK};\n}\nconst char *replay_name(ReplayStatus status) {\n  const char *names[]={\"ok\",\"short tail\",\"open transaction\",\"invalid record\"};\n  return names[status];\n}\n"
        },
        "legacySingleFile": true,
        "exampleTable": {
          "caption": "Original committed transaction’s prefix boundaries",
          "headings": [
            "Prefix length",
            "Last complete record(s)",
            "Value",
            "Status"
          ],
          "rows": [
            [
              "0",
              "none",
              "0",
              "ok"
            ],
            [
              "8",
              "BEGIN",
              "0",
              "open transaction"
            ],
            [
              "16",
              "SET",
              "0",
              "open transaction"
            ],
            [
              "23",
              "partial COMMIT not processed",
              "0",
              "short tail"
            ],
            [
              "24",
              "COMMIT",
              "42",
              "ok"
            ]
          ]
        }
      },
      "4": {
        "intro": "Count actual search comparisons on growing datasets before measuring time. A benchmark needs a valid workload, correctness, a defined measured region and repeats. The capstone returns counted proxy work and copied rows from a fresh plan; it does not measure native execution speed.",
        "explanation": "The fixture initializes arrays of eight and 32 distinct positive IDs, then performs an actual absent-key scan. find increments comparisons immediately before each equality test and returns false only after all entries. The independent expectation is not found and comparisons==n. These are algorithm-level observed comparisons, not hardware instruction counts, cache reads or timings; compilers may optimize the implementation. The 128-row local dataset is separate from the eight-row teaching database.",
        "code": "#include <stdbool.h>\n#include <stddef.h>\n#include <stdio.h>\nenum { MAX_ROWS=128 };\nbool find(const int *rows,size_t n,int key,size_t *comparisons) {\n  *comparisons=0;\n  for(size_t i=0;i<n;++i){\n    ++*comparisons;\n    if(rows[i]==key)return true;\n  }\n  return false;\n}\nint main(void) {\n  size_t limit=32;\n  int ids[MAX_ROWS];\n  for(size_t n=8;n<=limit&&n<=MAX_ROWS;n*=4){\n    for(size_t i=0;i<n;++i)ids[i]=(int)i+1;\n    size_t comparisons;\n    bool found=find(ids,n,-1,&comparisons);\n    if(found||comparisons!=n)return 1;\n    printf(\"rows=%zu absent_scan_comparisons=%zu found=%d\\n\",n,comparisons,found);\n  }\n  return 0;\n}\n",
        "expected": "rows=8 absent_scan_comparisons=8 found=0\nrows=32 absent_scan_comparisons=32 found=0",
        "walkthrough": "The absent key -1 requires eight and then 32 comparisons; the larger array has four times the elements and comparisons. Dataset construction and printing are outside the counted search. No wall-clock time is measured.",
        "pitfall": "Printing from the measured inner loop can dominate the operation you intended to measure.",
        "question": "What should be excluded from a query-only timing region?",
        "choices": [
          "The actual query operation",
          "Dataset construction and result formatting"
        ],
        "answer": 1,
        "why": "Preparation and reporting answer different performance questions.",
        "tryit": "Change limit=32 to limit=128. Predict the additional rows=128 absent_scan_comparisons=128 found=0 line. Run and explain why the result remains absent.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run this deterministic fixture here. Use Browser Linux for compiler comparisons; optional sanitizer and hardware-timing guidance is separate from the required browser lab."
        },
        "extension": "For a separate native timing experiment, first validate results on an appropriately larger workload, use a monotonic timer around only the search operations, repeat and warm up, prevent elimination through consumed results, and report compiler flags, machine/environment and distribution. Do not present browser/guest timing as native cache performance.",
        "prediction": "How many comparisons does an absent search of 128 initialized IDs need?",
        "files": {
          "main.c": "#include <stdbool.h>\n#include <stddef.h>\n#include <stdio.h>\nenum { MAX_ROWS=128 };\nbool find(const int *rows,size_t n,int key,size_t *comparisons) {\n  *comparisons=0;\n  for(size_t i=0;i<n;++i){\n    ++*comparisons;\n    if(rows[i]==key)return true;\n  }\n  return false;\n}\nint main(void) {\n  size_t limit=32;\n  int ids[MAX_ROWS];\n  for(size_t n=8;n<=limit&&n<=MAX_ROWS;n*=4){\n    for(size_t i=0;i<n;++i)ids[i]=(int)i+1;\n    size_t comparisons;\n    bool found=find(ids,n,-1,&comparisons);\n    if(found||comparisons!=n)return 1;\n    printf(\"rows=%zu absent_scan_comparisons=%zu found=%d\\n\",n,comparisons,found);\n  }\n  return 0;\n}\n"
        }
      },
      "5": {
        "intro": "Identify which code owns each resource, who borrows it and how success/failure paths release it. Keep tentative outputs local until success and retain actual file and recovery status domains in the assembled application.",
        "explanation": "roundtrip obtains one temporary FILE from open; failure means no close is owed. Its save, seek and load operations borrow that stream and short-circuit on failure. After a successful open, close is attempted exactly once regardless of earlier status; only the successful complete sequence publishes the candidate table. Failed fclose may report delivery error, but the pointer is not retried. Embedded rows need no heap cleanup. The single-file main is near the top and established codec helpers follow it. Native injected failure tests verify cleanup attempts; successful close and equality are not physical durability.",
        "code": "#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <stdbool.h>\n_Static_assert(CHAR_BIT == 8, \"TDB1 requires eight-bit bytes\");\nenum { ROW_BYTES = 40, HEADER_BYTES = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\nbool encode_row(unsigned char *out, const Row *row);\nbool decode_row(const unsigned char *in, size_t n, Row *out);\n#include <stdio.h>\nenum { TABLE_CAP = 8 };\ntypedef struct { Row rows[TABLE_CAP]; size_t count; } Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID } Status;\ntypedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,\n               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;\nStatus insert_row(Table *t, Row row);\nbool same_rows(const Table *a, const Table *b);\nvoid display(const Table *t);\nbool save(FILE *f, const Table *table);\nLoadStatus load(FILE *f, Table *out);\nconst char *load_name(LoadStatus status);\n#include <inttypes.h>\n#include <string.h>\n\ntypedef struct {\n  FILE *(*open)(void);\n  bool (*save)(FILE*,const Table*);\n  bool (*seek)(FILE*);\n  bool (*load)(FILE*,Table*);\n  bool (*close)(FILE*);\n} ResourceOps;\nbool roundtrip(const Table *source,Table *out,const ResourceOps *ops);\nextern const ResourceOps actual_ops;\n\nint main(void) {\n  Table source={.count=0},copy={.count=0};\n  if(insert_row(&source,(Row){1,\"Ada\",90})!=OK)return 1;\n  if(!roundtrip(&source,&copy,&actual_ops)||!same_rows(&source,&copy))return 1;\n  printf(\"stream_closed=1 rows=%zu equal=1\\n\",copy.count);\n  return 0;\n}\n\n#include <string.h>\n\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\n#include <inttypes.h>\n#include <string.h>\n\nStatus insert_row(Table *t, Row row) {\n  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;\n  for (size_t i=0; i<t->count; ++i)\n    if (t->rows[i].id == row.id) return DUPLICATE;\n  if (t->count == TABLE_CAP) return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nbool same_rows(const Table *a, const Table *b) {\n  if (a->count != b->count) return false;\n  for (size_t i=0; i<a->count; ++i)\n    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||\n        strcmp(a->rows[i].name,b->rows[i].name)) return false;\n  return true;\n}\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\nbool save(FILE *f, const Table *table) {\n  if (table->count > TABLE_CAP) return false;\n  unsigned char bytes[TABLE_CAP][ROW_BYTES];\n  for (size_t i=0; i<table->count; ++i) {\n    if (!encode_row(bytes[i],&table->rows[i])) return false;\n    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n  }\n  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};\n  header[6]=(unsigned char)table->count;\n  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;\n  for (size_t i=0; i<table->count; ++i)\n    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;\n  return fflush(f)==0;\n}\nLoadStatus load(FILE *f, Table *out) {\n  unsigned char header[HEADER_BYTES];\n  if (fread(header,1,sizeof header,f)!=sizeof header)\n    return ferror(f)?IO_ERROR:SHORT_HEADER;\n  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||\n      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)\n    return BAD_HEADER;\n  Table table={.count=0};\n  for (size_t i=0; i<header[6]; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    Row row;\n    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;\n    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;\n    Status status=insert_row(&table,row);\n    if (status==DUPLICATE) return DUPLICATE_ROW;\n    if (status!=OK) return BAD_ROW;\n  }\n  if (fgetc(f)!=EOF) return TRAILING;\n  if (ferror(f)) return IO_ERROR;\n  *out=table;\n  return LOAD_OK;\n}\nconst char *load_name(LoadStatus status) {\n  const char *names[]={\"ok\",\"short header\",\"bad header\",\"short row\",\"bad row\",\"duplicate row\",\"trailing byte\",\"I/O error\"};\n  return names[status];\n}\n\nstatic bool seek_start(FILE *f){return fseek(f,0,SEEK_SET)==0;}\nstatic bool load_table(FILE *f,Table *out){return load(f,out)==LOAD_OK;}\nstatic bool close_stream(FILE *f){return fclose(f)==0;}\nconst ResourceOps actual_ops={tmpfile,save,seek_start,load_table,close_stream};\nbool roundtrip(const Table *source,Table *out,const ResourceOps *ops){\n  FILE *f=ops->open();\n  if(!f)return false;\n  Table candidate={.count=0};\n  bool ok=ops->save(f,source)&&ops->seek(f)&&ops->load(f,&candidate);\n  bool closed=ops->close(f);\n  if(!ok||!closed)return false;\n  *out=candidate;return true;\n}\n",
        "expected": "stream_closed=1 rows=1 equal=1",
        "walkthrough": "The checked insertion stores Ada. The sequence writes and seeks back on the same stream, then decodes, closes and compares all logical row fields. Only success prints stream_closed=1 rows=1 equal=1.",
        "pitfall": "A successful allocation or fopen introduces an obligation even when a later operation fails.",
        "question": "Does an I/O error remove the caller’s close obligation?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "Ownership remains until the resource is released.",
        "tryit": "Open native/examples/ship-5/main.c in Browser Linux. Add if(insert_row(&source,(Row){2,\"Grace\",80})!=OK)return 1; immediately before roundtrip. Predict stream_closed=1 rows=2 equal=1, then Run edited source in Linux. The stream is still closed once.",
        "input": "",
        "runtime": "native",
        "extension": "Run make check-examples PART=6 in Browser Linux. Inspect native/chapters/ship/resource-contract.c in the source editor. The independent native fixture injects open/save/seek/load/close failures and checks exact close-attempt counts plus preserved caller output; expect PASS resource contract; failure stages=5. It does not destructively fail real storage.",
        "prediction": "How many close attempts are owed after a successful open even if the save fails?",
        "files": {
          "main.c": "#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <stdbool.h>\n_Static_assert(CHAR_BIT == 8, \"TDB1 requires eight-bit bytes\");\nenum { ROW_BYTES = 40, HEADER_BYTES = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\nbool encode_row(unsigned char *out, const Row *row);\nbool decode_row(const unsigned char *in, size_t n, Row *out);\n#include <stdio.h>\nenum { TABLE_CAP = 8 };\ntypedef struct { Row rows[TABLE_CAP]; size_t count; } Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID } Status;\ntypedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,\n               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;\nStatus insert_row(Table *t, Row row);\nbool same_rows(const Table *a, const Table *b);\nvoid display(const Table *t);\nbool save(FILE *f, const Table *table);\nLoadStatus load(FILE *f, Table *out);\nconst char *load_name(LoadStatus status);\n#include <inttypes.h>\n#include <string.h>\n\ntypedef struct {\n  FILE *(*open)(void);\n  bool (*save)(FILE*,const Table*);\n  bool (*seek)(FILE*);\n  bool (*load)(FILE*,Table*);\n  bool (*close)(FILE*);\n} ResourceOps;\nbool roundtrip(const Table *source,Table *out,const ResourceOps *ops);\nextern const ResourceOps actual_ops;\n\nint main(void) {\n  Table source={.count=0},copy={.count=0};\n  if(insert_row(&source,(Row){1,\"Ada\",90})!=OK)return 1;\n  if(!roundtrip(&source,&copy,&actual_ops)||!same_rows(&source,&copy))return 1;\n  printf(\"stream_closed=1 rows=%zu equal=1\\n\",copy.count);\n  return 0;\n}\n\n#include <string.h>\n\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\n#include <inttypes.h>\n#include <string.h>\n\nStatus insert_row(Table *t, Row row) {\n  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;\n  for (size_t i=0; i<t->count; ++i)\n    if (t->rows[i].id == row.id) return DUPLICATE;\n  if (t->count == TABLE_CAP) return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nbool same_rows(const Table *a, const Table *b) {\n  if (a->count != b->count) return false;\n  for (size_t i=0; i<a->count; ++i)\n    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||\n        strcmp(a->rows[i].name,b->rows[i].name)) return false;\n  return true;\n}\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\nbool save(FILE *f, const Table *table) {\n  if (table->count > TABLE_CAP) return false;\n  unsigned char bytes[TABLE_CAP][ROW_BYTES];\n  for (size_t i=0; i<table->count; ++i) {\n    if (!encode_row(bytes[i],&table->rows[i])) return false;\n    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n  }\n  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};\n  header[6]=(unsigned char)table->count;\n  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;\n  for (size_t i=0; i<table->count; ++i)\n    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;\n  return fflush(f)==0;\n}\nLoadStatus load(FILE *f, Table *out) {\n  unsigned char header[HEADER_BYTES];\n  if (fread(header,1,sizeof header,f)!=sizeof header)\n    return ferror(f)?IO_ERROR:SHORT_HEADER;\n  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||\n      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)\n    return BAD_HEADER;\n  Table table={.count=0};\n  for (size_t i=0; i<header[6]; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    Row row;\n    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;\n    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;\n    Status status=insert_row(&table,row);\n    if (status==DUPLICATE) return DUPLICATE_ROW;\n    if (status!=OK) return BAD_ROW;\n  }\n  if (fgetc(f)!=EOF) return TRAILING;\n  if (ferror(f)) return IO_ERROR;\n  *out=table;\n  return LOAD_OK;\n}\nconst char *load_name(LoadStatus status) {\n  const char *names[]={\"ok\",\"short header\",\"bad header\",\"short row\",\"bad row\",\"duplicate row\",\"trailing byte\",\"I/O error\"};\n  return names[status];\n}\n\nstatic bool seek_start(FILE *f){return fseek(f,0,SEEK_SET)==0;}\nstatic bool load_table(FILE *f,Table *out){return load(f,out)==LOAD_OK;}\nstatic bool close_stream(FILE *f){return fclose(f)==0;}\nconst ResourceOps actual_ops={tmpfile,save,seek_start,load_table,close_stream};\nbool roundtrip(const Table *source,Table *out,const ResourceOps *ops){\n  FILE *f=ops->open();\n  if(!f)return false;\n  Table candidate={.count=0};\n  bool ok=ops->save(f,source)&&ops->seek(f)&&ops->load(f,&candidate);\n  bool closed=ops->close(f);\n  if(!ok||!closed)return false;\n  *out=candidate;return true;\n}\n"
        }
      },
      "6": {
        "intro": "A stable byte format has an explicit version contract independent of C struct declaration or compiler layout. The assembled app uses the explicit TDB3 and TDL1 contracts from its earlier modules; do not write raw struct bytes.",
        "explanation": "The current flat-file loader accepts version 1; a version2 header is unsupported. The fixture begins with a known nonempty live table, calls load and independently compares full logical fields after rejection. A version1 header with matching width/count/reserved and no rows is a valid empty file. A migration needs the correct old decoder, separate new output, verification and a specified publication protocol; this example implements no migration or atomic replacement.",
        "code": "#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <stdbool.h>\n_Static_assert(CHAR_BIT == 8, \"TDB1 requires eight-bit bytes\");\nenum { ROW_BYTES = 40, HEADER_BYTES = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\nbool encode_row(unsigned char *out, const Row *row);\nbool decode_row(const unsigned char *in, size_t n, Row *out);\n#include <stdio.h>\nenum { TABLE_CAP = 8 };\ntypedef struct { Row rows[TABLE_CAP]; size_t count; } Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID } Status;\ntypedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,\n               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;\nStatus insert_row(Table *t, Row row);\nbool same_rows(const Table *a, const Table *b);\nvoid display(const Table *t);\nbool save(FILE *f, const Table *table);\nLoadStatus load(FILE *f, Table *out);\nconst char *load_name(LoadStatus status);\n#include <inttypes.h>\n#include <string.h>\n\nint main(void) {\n  unsigned char header[8]={0x54,0x44,0x42,0x31,2,40,0,0};\n  FILE *f=tmpfile();\n  if(!f)return 1;\n  if(fwrite(header,1,sizeof header,f)!=sizeof header||fseek(f,0,SEEK_SET)!=0){fclose(f);return 1;}\n  Table live={.count=0};\n  if(insert_row(&live,(Row){9,\"Keep\",1})!=OK){fclose(f);return 1;}\n  Table before=live;\n  LoadStatus status=load(f,&live);\n  if(fclose(f)!=0)return 1;\n  bool kept=same_rows(&live,&before);\n  printf(\"version=%u rejected=%d status=%s retained=%d rows=%zu\\n\",\n         (unsigned)header[4],status!=LOAD_OK,load_name(status),kept,live.count);\n  if(header[4]==1)return !(status==LOAD_OK&&live.count==0);\n  return !(status==BAD_HEADER&&kept);\n}\n\n#include <string.h>\n\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\n#include <inttypes.h>\n#include <string.h>\n\nStatus insert_row(Table *t, Row row) {\n  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;\n  for (size_t i=0; i<t->count; ++i)\n    if (t->rows[i].id == row.id) return DUPLICATE;\n  if (t->count == TABLE_CAP) return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nbool same_rows(const Table *a, const Table *b) {\n  if (a->count != b->count) return false;\n  for (size_t i=0; i<a->count; ++i)\n    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||\n        strcmp(a->rows[i].name,b->rows[i].name)) return false;\n  return true;\n}\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\nbool save(FILE *f, const Table *table) {\n  if (table->count > TABLE_CAP) return false;\n  unsigned char bytes[TABLE_CAP][ROW_BYTES];\n  for (size_t i=0; i<table->count; ++i) {\n    if (!encode_row(bytes[i],&table->rows[i])) return false;\n    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n  }\n  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};\n  header[6]=(unsigned char)table->count;\n  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;\n  for (size_t i=0; i<table->count; ++i)\n    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;\n  return fflush(f)==0;\n}\nLoadStatus load(FILE *f, Table *out) {\n  unsigned char header[HEADER_BYTES];\n  if (fread(header,1,sizeof header,f)!=sizeof header)\n    return ferror(f)?IO_ERROR:SHORT_HEADER;\n  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||\n      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)\n    return BAD_HEADER;\n  Table table={.count=0};\n  for (size_t i=0; i<header[6]; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    Row row;\n    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;\n    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;\n    Status status=insert_row(&table,row);\n    if (status==DUPLICATE) return DUPLICATE_ROW;\n    if (status!=OK) return BAD_ROW;\n  }\n  if (fgetc(f)!=EOF) return TRAILING;\n  if (ferror(f)) return IO_ERROR;\n  *out=table;\n  return LOAD_OK;\n}\nconst char *load_name(LoadStatus status) {\n  const char *names[]={\"ok\",\"short header\",\"bad header\",\"short row\",\"bad row\",\"duplicate row\",\"trailing byte\",\"I/O error\"};\n  return names[status];\n}\n",
        "expected": "version=2 rejected=1 status=bad header retained=1 rows=1",
        "walkthrough": "Magic and width are valid; version2 is rejected before any table publication. ID9 Keep score1 remains intact. Version1 with count0 would instead be accepted and replace the live table with zero rows.",
        "pitfall": "Changing a format version without a decoder or explicit rejection policy leaves compatibility undefined.",
        "question": "What should a migration write to first?",
        "choices": [
          "The only existing file in place without recovery",
          "A separate verified new-format file"
        ],
        "answer": 1,
        "why": "The old valid state should remain available if conversion fails.",
        "tryit": "In native/examples/ship-6/main.c change header[4] (the fifth initializer) from 2 to 3 and run: rejection and retained sentinel stay true. Restore; change to 1 for a separate valid empty file and expect rejected=0 status=ok retained=0 rows=0.",
        "input": "",
        "runtime": "native",
        "extension": "Compare the independent persistence fixture’s wrong width, reserved, count and complete valid file checks. A real migration must preserve the original file until the new artifact is independently verified.",
        "prediction": "What is the difference between the version2 and version1 interpretations of this otherwise identical eight-byte header?",
        "files": {
          "main.c": "#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <stdbool.h>\n_Static_assert(CHAR_BIT == 8, \"TDB1 requires eight-bit bytes\");\nenum { ROW_BYTES = 40, HEADER_BYTES = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\nbool encode_row(unsigned char *out, const Row *row);\nbool decode_row(const unsigned char *in, size_t n, Row *out);\n#include <stdio.h>\nenum { TABLE_CAP = 8 };\ntypedef struct { Row rows[TABLE_CAP]; size_t count; } Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID } Status;\ntypedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,\n               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;\nStatus insert_row(Table *t, Row row);\nbool same_rows(const Table *a, const Table *b);\nvoid display(const Table *t);\nbool save(FILE *f, const Table *table);\nLoadStatus load(FILE *f, Table *out);\nconst char *load_name(LoadStatus status);\n#include <inttypes.h>\n#include <string.h>\n\nint main(void) {\n  unsigned char header[8]={0x54,0x44,0x42,0x31,2,40,0,0};\n  FILE *f=tmpfile();\n  if(!f)return 1;\n  if(fwrite(header,1,sizeof header,f)!=sizeof header||fseek(f,0,SEEK_SET)!=0){fclose(f);return 1;}\n  Table live={.count=0};\n  if(insert_row(&live,(Row){9,\"Keep\",1})!=OK){fclose(f);return 1;}\n  Table before=live;\n  LoadStatus status=load(f,&live);\n  if(fclose(f)!=0)return 1;\n  bool kept=same_rows(&live,&before);\n  printf(\"version=%u rejected=%d status=%s retained=%d rows=%zu\\n\",\n         (unsigned)header[4],status!=LOAD_OK,load_name(status),kept,live.count);\n  if(header[4]==1)return !(status==LOAD_OK&&live.count==0);\n  return !(status==BAD_HEADER&&kept);\n}\n\n#include <string.h>\n\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\n#include <inttypes.h>\n#include <string.h>\n\nStatus insert_row(Table *t, Row row) {\n  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;\n  for (size_t i=0; i<t->count; ++i)\n    if (t->rows[i].id == row.id) return DUPLICATE;\n  if (t->count == TABLE_CAP) return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nbool same_rows(const Table *a, const Table *b) {\n  if (a->count != b->count) return false;\n  for (size_t i=0; i<a->count; ++i)\n    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||\n        strcmp(a->rows[i].name,b->rows[i].name)) return false;\n  return true;\n}\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\nbool save(FILE *f, const Table *table) {\n  if (table->count > TABLE_CAP) return false;\n  unsigned char bytes[TABLE_CAP][ROW_BYTES];\n  for (size_t i=0; i<table->count; ++i) {\n    if (!encode_row(bytes[i],&table->rows[i])) return false;\n    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n  }\n  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};\n  header[6]=(unsigned char)table->count;\n  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;\n  for (size_t i=0; i<table->count; ++i)\n    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;\n  return fflush(f)==0;\n}\nLoadStatus load(FILE *f, Table *out) {\n  unsigned char header[HEADER_BYTES];\n  if (fread(header,1,sizeof header,f)!=sizeof header)\n    return ferror(f)?IO_ERROR:SHORT_HEADER;\n  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||\n      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)\n    return BAD_HEADER;\n  Table table={.count=0};\n  for (size_t i=0; i<header[6]; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    Row row;\n    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;\n    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;\n    Status status=insert_row(&table,row);\n    if (status==DUPLICATE) return DUPLICATE_ROW;\n    if (status!=OK) return BAD_ROW;\n  }\n  if (fgetc(f)!=EOF) return TRAILING;\n  if (ferror(f)) return IO_ERROR;\n  *out=table;\n  return LOAD_OK;\n}\nconst char *load_name(LoadStatus status) {\n  const char *names[]={\"ok\",\"short header\",\"bad header\",\"short row\",\"bad row\",\"duplicate row\",\"trailing byte\",\"I/O error\"};\n  return names[status];\n}\n"
        }
      },
      "7": {
        "intro": "Package source, reproducible build/check instructions, supported behavior, format specification and an independently verifiable export. Export all eight edited learner modules and verify the assembled journey in a separate restored current-version workspace.",
        "explanation": "This fixture uses the bounded flat TDB1 codec and a temporary stream: it independently specifies both rows and all 88 file bytes, checks exact bytes and EOF, reloads the table and verifies all logical fields after close. It is not a named export or assembled database. The named export from persistence-5 and the separately bundled TinyDB CLI have distinct contracts; do not claim general SQL, disk B+ trees, WAL or concurrency from these fixtures. The release checklist names the precise artifact, independent validator and environment/feature limits.",
        "code": "#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <stdbool.h>\n_Static_assert(CHAR_BIT == 8, \"TDB1 requires eight-bit bytes\");\nenum { ROW_BYTES = 40, HEADER_BYTES = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\nbool encode_row(unsigned char *out, const Row *row);\nbool decode_row(const unsigned char *in, size_t n, Row *out);\n#include <stdio.h>\nenum { TABLE_CAP = 8 };\ntypedef struct { Row rows[TABLE_CAP]; size_t count; } Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID } Status;\ntypedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,\n               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;\nStatus insert_row(Table *t, Row row);\nbool same_rows(const Table *a, const Table *b);\nvoid display(const Table *t);\nbool save(FILE *f, const Table *table);\nLoadStatus load(FILE *f, Table *out);\nconst char *load_name(LoadStatus status);\n#include <inttypes.h>\n#include <string.h>\n\nint main(void) {\n  Table source={.count=0},copy={.count=0};\n  if(insert_row(&source,(Row){1,\"Ada\",90})!=OK||insert_row(&source,(Row){2,\"Grace\",80})!=OK)return 1;\n  const Table expected={.rows={{1,\"Ada\",90},{2,\"Grace\",80}},.count=2};\n  const unsigned char expected_bytes[88]={\n    [0]=0x54,[1]=0x44,[2]=0x42,[3]=0x31,[4]=1,[5]=40,[6]=2,\n    [8]=1,[12]=0x41,[13]=0x64,[14]=0x61,[44]=90,\n    [48]=2,[52]=0x47,[53]=0x72,[54]=0x61,[55]=0x63,[56]=0x65,[84]=80\n  };\n  FILE *f=tmpfile();\n  if(!f)return 1;\n  unsigned char got[sizeof expected_bytes];\n  bool ok=save(f,&source)&&fseek(f,0,SEEK_SET)==0&&\n    fread(got,1,sizeof got,f)==sizeof got&&fgetc(f)==EOF&&!ferror(f)&&\n    !memcmp(got,expected_bytes,sizeof got)&&fseek(f,0,SEEK_SET)==0&&load(f,&copy)==LOAD_OK;\n  bool closed=fclose(f)==0;\n  if(!ok||!closed||!same_rows(&copy,&expected)||!same_rows(&source,&expected))return 1;\n  printf(\"release fixture rows=%zu bytes=%zu equal=1 exact=1\\n\",copy.count,sizeof expected_bytes);\n  return 0;\n}\n\n#include <string.h>\n\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\n#include <inttypes.h>\n#include <string.h>\n\nStatus insert_row(Table *t, Row row) {\n  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;\n  for (size_t i=0; i<t->count; ++i)\n    if (t->rows[i].id == row.id) return DUPLICATE;\n  if (t->count == TABLE_CAP) return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nbool same_rows(const Table *a, const Table *b) {\n  if (a->count != b->count) return false;\n  for (size_t i=0; i<a->count; ++i)\n    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||\n        strcmp(a->rows[i].name,b->rows[i].name)) return false;\n  return true;\n}\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\nbool save(FILE *f, const Table *table) {\n  if (table->count > TABLE_CAP) return false;\n  unsigned char bytes[TABLE_CAP][ROW_BYTES];\n  for (size_t i=0; i<table->count; ++i) {\n    if (!encode_row(bytes[i],&table->rows[i])) return false;\n    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n  }\n  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};\n  header[6]=(unsigned char)table->count;\n  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;\n  for (size_t i=0; i<table->count; ++i)\n    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;\n  return fflush(f)==0;\n}\nLoadStatus load(FILE *f, Table *out) {\n  unsigned char header[HEADER_BYTES];\n  if (fread(header,1,sizeof header,f)!=sizeof header)\n    return ferror(f)?IO_ERROR:SHORT_HEADER;\n  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||\n      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)\n    return BAD_HEADER;\n  Table table={.count=0};\n  for (size_t i=0; i<header[6]; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    Row row;\n    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;\n    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;\n    Status status=insert_row(&table,row);\n    if (status==DUPLICATE) return DUPLICATE_ROW;\n    if (status!=OK) return BAD_ROW;\n  }\n  if (fgetc(f)!=EOF) return TRAILING;\n  if (ferror(f)) return IO_ERROR;\n  *out=table;\n  return LOAD_OK;\n}\nconst char *load_name(LoadStatus status) {\n  const char *names[]={\"ok\",\"short header\",\"bad header\",\"short row\",\"bad row\",\"duplicate row\",\"trailing byte\",\"I/O error\"};\n  return names[status];\n}\n",
        "expected": "release fixture rows=2 bytes=88 equal=1 exact=1",
        "walkthrough": "Ada90 and Grace80 occupy two 40-byte records after the eight-byte header. The exact independent byte array and logical Row expectations are checked separately from the encoder/decoder. The pass line reports 88 verified bytes, two rows and equality. The temporary stream is closed, so this fixture does not retain a named file.",
        "pitfall": "A browser demonstration must disclose whether its database state survives reload; inline lesson files reset for each run. The command workspace saves its own files in this browser; Browser Linux requires an exported backup before closing.",
        "question": "What belongs with an exportable database release?",
        "choices": [
          "Format documentation, validation tests, and execution limits",
          "Only a screenshot of successful output"
        ],
        "answer": 0,
        "why": "A recipient needs to reproduce and safely interpret the artifact.",
        "tryit": "Open native/examples/ship-7/main.c in Browser Linux. Predict the three-row file length 128 and fields for ID3 Ken70. Immediately after the two checked source inserts, add if(insert_row(&source,(Row){3,\"Ken\",70})!=OK)return 1;, update the independent expected table with {3,\"Ken\",70} and count=3, and use expected_bytes[128], header [6]=3, and new independent byte entries [88]=3,[92]=0x4b,[93]=0x65,[94]=0x6e,[124]=70. Run edited source in Linux. Expect release fixture rows=3 bytes=128 equal=1 exact=1.",
        "input": "",
        "runtime": "native",
        "extension": "Restore. In a fresh workspace follow native/chapters/ship/RELEASE-CHECKLIST.md: run make example EXAMPLE=persistence-5 KEEP_FILES=1 only when people.tdb is safe to replace, verify .build/files/persistence-5/people.tdb with python3 tools/check_release_fixture.py and download/retain a separate copy. Record actual revision, compiler/flags, commands and unsupported/untested conditions.",
        "prediction": "What independent evidence is needed beyond a successful round-trip count?",
        "files": {
          "main.c": "#include <limits.h>\n#include <stdint.h>\n#include <stddef.h>\n#include <stdbool.h>\n_Static_assert(CHAR_BIT == 8, \"TDB1 requires eight-bit bytes\");\nenum { ROW_BYTES = 40, HEADER_BYTES = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\nbool encode_row(unsigned char *out, const Row *row);\nbool decode_row(const unsigned char *in, size_t n, Row *out);\n#include <stdio.h>\nenum { TABLE_CAP = 8 };\ntypedef struct { Row rows[TABLE_CAP]; size_t count; } Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID } Status;\ntypedef enum { LOAD_OK, SHORT_HEADER, BAD_HEADER, SHORT_ROW, BAD_ROW,\n               DUPLICATE_ROW, TRAILING, IO_ERROR } LoadStatus;\nStatus insert_row(Table *t, Row row);\nbool same_rows(const Table *a, const Table *b);\nvoid display(const Table *t);\nbool save(FILE *f, const Table *table);\nLoadStatus load(FILE *f, Table *out);\nconst char *load_name(LoadStatus status);\n#include <inttypes.h>\n#include <string.h>\n\nint main(void) {\n  Table source={.count=0},copy={.count=0};\n  if(insert_row(&source,(Row){1,\"Ada\",90})!=OK||insert_row(&source,(Row){2,\"Grace\",80})!=OK)return 1;\n  const Table expected={.rows={{1,\"Ada\",90},{2,\"Grace\",80}},.count=2};\n  const unsigned char expected_bytes[88]={\n    [0]=0x54,[1]=0x44,[2]=0x42,[3]=0x31,[4]=1,[5]=40,[6]=2,\n    [8]=1,[12]=0x41,[13]=0x64,[14]=0x61,[44]=90,\n    [48]=2,[52]=0x47,[53]=0x72,[54]=0x61,[55]=0x63,[56]=0x65,[84]=80\n  };\n  FILE *f=tmpfile();\n  if(!f)return 1;\n  unsigned char got[sizeof expected_bytes];\n  bool ok=save(f,&source)&&fseek(f,0,SEEK_SET)==0&&\n    fread(got,1,sizeof got,f)==sizeof got&&fgetc(f)==EOF&&!ferror(f)&&\n    !memcmp(got,expected_bytes,sizeof got)&&fseek(f,0,SEEK_SET)==0&&load(f,&copy)==LOAD_OK;\n  bool closed=fclose(f)==0;\n  if(!ok||!closed||!same_rows(&copy,&expected)||!same_rows(&source,&expected))return 1;\n  printf(\"release fixture rows=%zu bytes=%zu equal=1 exact=1\\n\",copy.count,sizeof expected_bytes);\n  return 0;\n}\n\n#include <string.h>\n\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, strlen((const char *)(in + 4)));\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\n#include <inttypes.h>\n#include <string.h>\n\nStatus insert_row(Table *t, Row row) {\n  if (!row.id || !row.name[0] || !memchr(row.name, 0, sizeof row.name)) return INVALID;\n  for (size_t i=0; i<t->count; ++i)\n    if (t->rows[i].id == row.id) return DUPLICATE;\n  if (t->count == TABLE_CAP) return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nbool same_rows(const Table *a, const Table *b) {\n  if (a->count != b->count) return false;\n  for (size_t i=0; i<a->count; ++i)\n    if (a->rows[i].id != b->rows[i].id || a->rows[i].score != b->rows[i].score ||\n        strcmp(a->rows[i].name,b->rows[i].name)) return false;\n  return true;\n}\nvoid display(const Table *t) {\n  for (size_t i=0; i<t->count; ++i)\n    printf(\"%\" PRIu32 \" | %s | %\" PRIu32 \"\\n\",\n           t->rows[i].id,t->rows[i].name,t->rows[i].score);\n}\nbool save(FILE *f, const Table *table) {\n  if (table->count > TABLE_CAP) return false;\n  unsigned char bytes[TABLE_CAP][ROW_BYTES];\n  for (size_t i=0; i<table->count; ++i) {\n    if (!encode_row(bytes[i],&table->rows[i])) return false;\n    for (size_t j=0; j<i; ++j) if (table->rows[j].id == table->rows[i].id) return false;\n  }\n  unsigned char header[HEADER_BYTES]={0x54,0x44,0x42,0x31,1,ROW_BYTES,0,0};\n  header[6]=(unsigned char)table->count;\n  if (fwrite(header,1,sizeof header,f)!=sizeof header) return false;\n  for (size_t i=0; i<table->count; ++i)\n    if (fwrite(bytes[i],1,ROW_BYTES,f)!=ROW_BYTES) return false;\n  return fflush(f)==0;\n}\nLoadStatus load(FILE *f, Table *out) {\n  unsigned char header[HEADER_BYTES];\n  if (fread(header,1,sizeof header,f)!=sizeof header)\n    return ferror(f)?IO_ERROR:SHORT_HEADER;\n  if (memcmp(header,(const unsigned char[]){0x54,0x44,0x42,0x31},4) ||\n      header[4]!=1 || header[5]!=ROW_BYTES || header[6]>TABLE_CAP || header[7]!=0)\n    return BAD_HEADER;\n  Table table={.count=0};\n  for (size_t i=0; i<header[6]; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    Row row;\n    if (fread(bytes,1,sizeof bytes,f)!=sizeof bytes) return ferror(f)?IO_ERROR:SHORT_ROW;\n    if (!decode_row(bytes,sizeof bytes,&row)) return BAD_ROW;\n    Status status=insert_row(&table,row);\n    if (status==DUPLICATE) return DUPLICATE_ROW;\n    if (status!=OK) return BAD_ROW;\n  }\n  if (fgetc(f)!=EOF) return TRAILING;\n  if (ferror(f)) return IO_ERROR;\n  *out=table;\n  return LOAD_OK;\n}\nconst char *load_name(LoadStatus status) {\n  const char *names[]={\"ok\",\"short header\",\"bad header\",\"short row\",\"bad row\",\"duplicate row\",\"trailing byte\",\"I/O error\"};\n  return names[status];\n}\n"
        }
      },
      "8": {
        "intro": "Investigate two logical defects in an isolated TinyDB CLI repair workshop: an update changes the wrong row and a deletion loses an unrelated row. Inspect the mutation with GDB, then verify reopened data. The optional repair fixture is separate from the learner application; keep your verified working archive before experimenting.",
        "explanation": "An application may exit successfully while violating row identity. The isolated workshop seeds a fresh three-row fixture for each launch, not a database you want to keep. Reproduce failures, state expected retained rows, inspect selection and mutation, repair the student copy and check complete reopened logical rows. The small correct UPDATE example here is separate from that deliberately faulty CLI. Complete the earlier optional GDB lessons first or skip the workshop.",
        "code": "#include <stdbool.h>\n#include <stddef.h>\n#include <stdio.h>\n\ntypedef struct { unsigned id, score; } Row;\n\nbool update_score(Row *rows, size_t count, unsigned id, unsigned score) {\n    for (size_t i = 0; i < count; ++i) {\n        if (rows[i].id == id) {\n            rows[i].score = score;\n            return true;\n        }\n    }\n    return false;\n}\n\nint main(void) {\n    Row rows[] = {{1, 90}, {2, 80}, {3, 70}};\n    if (!update_score(rows, 3, 2, 99)) return 1;\n    for (size_t i = 0; i < 3; ++i)\n        printf(\"id=%u score=%u\\n\", rows[i].id, rows[i].score);\n    return 0;\n}\n",
        "expected": "id=1 score=90\nid=2 score=99\nid=3 score=70",
        "runtime": "native",
        "input": "",
        "walkthrough": "The correct illustrative update finds ID2, changes only its score to99 and preserves ID1 score90 and ID3 score70. It does not persist a file or test the faulty CLI. The isolated repair checks reopen saved files after the update and three deletion cases.",
        "pitfall": "Do not fix the shared browser CLI to complete this exercise: edit native/debugging/tinydb/main.c. A successful exit and sanitizer-clean execution cannot establish row identity or preservation. Debug only the isolated fixtures, and check persisted results as well as live memory.",
        "question": "Why does the regression reopen the database after the mutation?",
        "choices": [
          "The in-memory table alone cannot establish that the saved rows are correct",
          "Reopening proves that the program is safe under every crash"
        ],
        "answer": 0,
        "why": "Reopening checks the persistence boundary for this completed operation. It does not prove crash durability, transaction isolation, or correctness for every input.",
        "tryit": "Open the isolated native/debugging/tinydb/main.c workshop in Browser Linux. Follow the UPDATE and DELETE investigations separately, repair that student source, then run make debug-check LAB=tinydb from the course root. Confirm the four independent reopened-row regressions pass. The separate terminal example here is the correct in-memory UPDATE demonstration, not the faulty CLI.",
        "lab": {
          "id": "tinydb",
          "title": "Optional repair workshop: a broken TinyDB",
          "workspace": "native/debugging/tinydb",
          "command": "make debug-lab LAB=tinydb",
          "steps": [
            {
              "title": "Reproduce the contracts",
              "body": "The fresh seed contains IDs 1,2,3: Ada90, Grace80, Linus70. Updating ID2 must preserve the other rows, and deleting one row must preserve the other two. Run the reproduction and then the four starter checks; all four intentionally fail. Record observed and expected row fields before repairing.",
              "command": "make debug-lab LAB=tinydb\nmake debug-check LAB=tinydb"
            },
            {
              "title": "Trace the UPDATE write",
              "body": "The guided launcher stops in execute. At (gdb), use list execute to locate the current UPDATE score-assignment line; break native/debugging/tinydb/main.c:LINE (replace LINE with the actual number) and continue. Before writing, print statement.id, at and candidate.rows[at].id; compare requested and selected IDs. Choose an unchanged neighbor from the contract and inspect its score, set can-use-hw-watchpoints 0, then watch that field and continue. Record observations before opening the hint. GDB_STATIC=1 is the Browser Linux launcher mode; native Linux can use the default build.",
              "command": "make debug-gdb LAB=tinydb GDB_STATIC=1"
            },
            {
              "title": "Trace the DELETE count",
              "body": "Quit the UPDATE session. Launch the fresh DELETE case below. Use list execute to locate the statement that changes candidate.count; break at that actual line and continue. Inspect candidate.rows[0]@3, candidate.count and table->count. Set a software watchpoint with set can-use-hw-watchpoints 0 and watch candidate.count; continue. Compare before/after count with the expected two surviving rows. A row may still be copied in memory but omitted by an incorrect serialized count.",
              "command": "make debug-gdb LAB=tinydb CASE=delete GDB_STATIC=1"
            },
            {
              "title": "Rebuild and reopen",
              "body": "Quit GDB. Edit the isolated student source native/debugging/tinydb/main.c in Browser Linux’s source editor (Apply edited source), then run the command below to rebuild and verify all four reopened-file checks. Retain both fixes and specify another full expected table independently. The separate reference is a hint, not evidence that your student source passes.",
              "command": "make debug-check LAB=tinydb"
            }
          ],
          "skip": {
            "href": "#/chapter/standards-evolution/1",
            "label": "Continue to Part 7: How C has evolved"
          },
          "hint": "The correct slot returned by lookup must also select the destination of an update. Each successful deletion reduces the logical count by exactly one. After trying, inspect the separate .reference/main.c or run make debug-check LAB=tinydb REFERENCE=1."
        },
        "extension": "Follow the concrete extension instructions in native/debugging/tinydb/README.md: retain all four original tests in tools/debug_lab.py, add independently expected mutation status and complete reopened rows for a missing ID or duplicate, or seed a separate one-row fixture and test sole-row deletion. Keep all fixtures isolated."
      }
    },
    "practicePlan": {
      "goal": "Package and verify the bounded flat-file release checkpoint; list unsupported integration features.",
      "tasks": [
        "Choose Open Browser Linux below, run make check-examples PART=6, and read the included checklist in the terminal with cat native/chapters/ship/RELEASE-CHECKLIST.md. This checkpoint is the flat TDB1 export program and independent artifact validator, not an automatically assembled database.",
        "From a fresh safe workspace run make example EXAMPLE=persistence-5 KEEP_FILES=1 and python3 tools/check_release_fixture.py .build/files/persistence-5/people.tdb. Verify the 88-byte artifact and actual original two rows before exporting a separate copy. The run can replace that named demonstration file; protect any needed existing data.",
        "Fill in the checklist with source revision or bundle ID, actual compiler/flags, build and native tests, supported features, format/limits and untested failure conditions. Import the artifact in a fresh session with the supported single-file export program; check complete logical rows."
      ],
      "checks": [
        "Rebuild from the source package, confirm independent byte and full-row checks, and keep the released artifact separate from learner-edited data.",
        "Record observed logical search counts, not unmeasured performance or durability guarantees. List unsupported SQL, index/recovery/concurrency integration explicitly."
      ],
      "example": "ship-7",
      "command": "make check-examples PART=6",
      "workspace": "native/chapters/ship"
    }
  }
};
