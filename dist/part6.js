window.PART_SIX = {
  "pages": {
    "intro": "Store variable-length records in a bounded byte area, find them through a slot directory, reclaim contiguous payload space, and model database buffer-cache requests. This Page has 64 payload bytes plus separate metadata; it is not the earlier 128-byte page-file encoding, an OS page or a CPU cache line. Integrating these models would require a specified serialization and storage protocol.",
    "outcomes": [
      "Validate offsets before accessing page bytes.",
      "Manage slotted-page insertion and deletion.",
      "Distinguish cache hits, dirty eviction, and durable storage."
    ],
    "topics": {
      "1": {
        "intro": "A page ID selects a page; a slot identifies a record within that page. This example models one Page, so no page-ID lookup occurs.",
        "explanation": "Page contains a 64-byte payload array, eight offset/length pairs, count and free_end outside the payload. A serialized page would also need encoded metadata. The slot directory records a payload location; allocation moves from the high end. validate_page checks directory count, free_end, each offset before subtracting, length and live-range nonoverlap before any indexing by callers. page_read returns a borrowed pointer and length for a live slot only. Insert expects n readable source bytes and output pointers distinct from the page; the caller checks status before using them.",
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
        "explanation": "This model stores raw bytes from the end of a 64-byte array toward the beginning. Each insertion reserves one directory entry and n contiguous bytes. Zero length is not supported because zero marks deletion. A full directory, insufficient free area or invalid metadata rejects before change. Length counts bytes, not Unicode characters. PSIZE-free_end measures allocated payload, not the directory or complete page memory. After deletions the allocated bytes may exceed live bytes.",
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
        "explanation": "Slot 0 holds Ada and slot 1 holds Ken. page_read resolves slot 1 and returns a borrowed pointer plus length. compact can relocate live payloads while retaining their directory indexes; the page validates all ranges before copying. Deleted slots are never reused in this model. A real multi-page locator includes the page ID; if slot reuse is introduced, a generation counter or lifetime policy is needed to stop an old locator naming a different record.",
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
        "explanation": "page_delete sets a live length to zero without changing count or free_end. The unused allocated bytes cause fragmentation. compact validates metadata, builds a fresh page containing only live payloads from the high end and publishes it after copying; it preserves directory count and live slot indexes. It reclaims payload bytes, not slot indexes. It does not promise secure erasure. Logical access to a deleted slot rejects, and future slot reuse would require a generation or lifetime policy.",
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
        "explanation": "The bounded model has two frames, eight integer-valued backing pages (IDs 0–7) and the most recently used frame index. A hit updates recent without a modeled read. A miss picks an unused frame or the other frame (least recently used). A dirty victim writes its modified value to the separate backing array before replacement, incrementing modeled writes; the new frame loads the backing value and increments modeled reads. Bounds and counter saturation reject before I/O-like state changes. This is an in-memory accounting model, not file I/O, durability or real failure simulation. A real cache needs checked writeback and a pinning policy; a returned Frame pointer only describes that resident record until a later fetch may replace it.",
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
        "explanation": "validate_page checks count, free_end, offset before subtraction, length, live ranges above free_end and pairwise live overlap before the inspector indexes or adds offsets. It rejects invalid metadata rather than rendering it. The inspector prints half-open slot ranges and actual allocated bytes in hex, plus allocated/live totals. A deleted interval has zero live length; old allocated bytes can remain. An on-disk inspector would also need an explicitly encoded page layout and decoder; this example does not claim one.",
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
        "Describe a possible explicit encoded page layout, including directory overhead; this model does not yet write it to disk. Explain the difference between slot stability and borrowed pointers."
      ],
      "checks": [
        "Confirm full logical state and output arguments on rejected operations; validate bounds and overlap before inspection.",
        "Confirm live payload bytes, stable slot IDs and reclaimed space after compaction. Empty/deleted and full-directory cases are distinct."
      ],
      "example": "pages-6",
      "command": "make check-examples PART=6",
      "workspace": "native/chapters/pages"
    }
  },
  "bplus-trees": {
    "intro": "Build a bounded in-memory B+ tree model: one root directory routes keys through at most eight leaf pointers into a fixed pool. Leaves hold at most four unique key/value pairs, copying values; multiple leaves require at least two entries each. Ordered leaf links support ranges. There is no disk I/O, recursive internal split or encoded page representation. The root remains a directory even with one leaf. A BTree contains pointers into its own pool: initialize it in its final location and never copy or move an initialized tree by struct assignment.",
    "outcomes": [
      "Route point lookups through separator keys.",
      "Split full leaves and maintain ordered sibling links.",
      "Restore occupancy through borrowing or merging after deletion."
    ],
    "topics": {
      "1": {
        "intro": "Internal nodes route searches; ordered leaves store keys and values or record references. Larger fanout can reduce the number of levels traversed.",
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
        "intro": "A separator identifies the next child’s inclusive lower routing boundary.",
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
        "intro": "A point lookup routes to one candidate leaf and scans its live entries. Range traversal is separate.",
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
        "intro": "A fifth distinct pair overflows a four-entry leaf. Split sorted temporary entries into two leaves and repair both directory and links.",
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
        "intro": "A range returns ordered pairs with keys at or above the lower bound and below the upper bound. Route once, then follow leaf links.",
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
        "intro": "A deletion may underfill a leaf. With multiple leaves each needs at least two entries; borrow or merge adjacent leaves to restore occupancy.",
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
    "intro": "Choose a valid access path using a simple stated cost estimate, then distinguish that estimate from actual logical execution counters. Compare equivalent ordered results and matching join pairs. This chapter contains toy models and standalone C operators, not an integrated SQL planner or measured physical disk I/O.",
    "outcomes": [
      "Distinguish estimates from actual row and page counters.",
      "Use selectivity and ordering requirements in plan choice.",
      "Expose an understandable EXPLAIN result."
    ],
    "topics": {
      "1": {
        "intro": "A scan visits table pages. An index can narrow candidates, but matching rows may still require data-page fetches.",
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
        "intro": "Cardinality means a row count; selectivity is the fraction of input rows satisfying a predicate. A planner may estimate before running.",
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
        "intro": "An access order matching the requested order can return a range without sorting and stop after enough qualifying rows.",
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
        "intro": "EXPLAIN describes an access path and the estimates behind it. Execution statistics are separate and may require actually running a query.",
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
        "intro": "Count row visits, predicate tests, index navigation, emitted rows and cache-layer events separately.",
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
        "intro": "An inner join emits every pair satisfying a relationship, excluding unmatched input rows. A nested loop tests all outer/inner combinations.",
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
        "extension": "Use the independent transaction fixture to check all logical row fields, rejected lifecycle transitions and a failed update that leaves the transaction active rather than auto-aborting.",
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
        "extension": "Restore. Use the independent fixture to verify two-handle ownership, wrong-state commit, repeated rollback and a new writer admitted after the owner finishes. There is no simultaneous thread execution.",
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
        "extension": "Restore. Replace the first combined checked begin/update/commit line with if(!begin(&tx,&db))return 1; then bool missing=!update(&tx,99,1); then printf(\"missing=%d active=%d\\n\",missing,tx.active); and then if(!update(&tx,1,95)||!commit(&tx))return 1;. Expect missing=1 active=1, followed by the original outputs. The independent fixture checks all fields.",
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
        "extension": "Run the native contract: injected write/flush/sync failures stop the sequence without successful acknowledgement; an independent named temporary fixture is closed, reopened, read and replayed. These are controlled tests, not a physical crash simulation.",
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
        "extension": "Use the independent prefix fixture with all byte prefixes of two committed transactions and an incomplete third. Invalid full records report their stopping offsets and retain only earlier committed values. This models a byte prefix, not torn sectors or reordered writes.",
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
        "extension": "Design a host adapter naming file/log owner, acknowledgement boundary, quota errors, restart and export behavior. Do not claim a guarantee until it is implemented and verified under that host’s failure contract.",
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
      "goal": "Validate in-memory transaction lifecycle and committed redo prefixes; design host persistence separately.",
      "tasks": [
        "Choose Open Browser Linux below and run make check-examples PART=6. Inspect native/chapters/recovery/tx-contract.c, native/chapters/recovery/wal-contract.c and native/chapters/recovery/sync-contract.c in the source editor. These check exclusive sequential writer admission, full row fields, independent log bytes and every prefix, POSIX call failure order and controlled named-file readback. Look for PASS transaction contract, PASS sync contract; failures=3 readback=1 and PASS WAL contract; prefixes=73.",
        "To run the WAL fixture inline below, replace only main.c with native/chapters/recovery/wal-contract.c, leaving wal.h/wal.c intact. Run code and expect WAL contract passed; prefixes=73, then Reset. Compare independently expected values/statuses at each byte boundary including two commits and partial third.",
        "Specify a proposed browser host adapter with storage owner, acknowledgement, quota/error handling, restart, crash and export limits; do not infer any of those guarantees from the portable in-memory test."
      ],
      "checks": [
        "Verify full logical state across lifecycle rejection and both row updates, distinct log invalid/incomplete statuses and earlier committed values.",
        "A successful synchronization/readback test is not certification of physical durability or a real WAL-before-data protocol."
      ],
      "example": "recovery-6",
      "command": "make check-examples PART=6",
      "workspace": "native/chapters/recovery"
    }
  },
  "ship": {
    "intro": "Turn the small database into a reproducible learning release with contract tests, failure experiments, and an explicit compatibility document.",
    "outcomes": [
      "Exercise complete query paths and generated state transitions.",
      "Test interruption boundaries and audit resource ownership.",
      "Package files and limitations with reproducible commands."
    ],
    "topics": {
      "1": {
        "intro": "End-to-end tests cross parser, validation, executor, and storage boundaries. Keep earlier unit tests to localize failures.",
        "explanation": "The fixture inserts through the implemented SQL grammar, selects by key, and rejects an invalid statement before execution. A useful suite checks output rows, status, and persistent logical state after rejected operations. Operators not yet added to the parser grammar remain separate extension exercises rather than silently supported SQL syntax.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nStatus update_score(Table *t, uint32_t id, uint32_t score) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  t->rows[i].score = score;\n  return OK;\n}\nStatus delete_row(Table *t, uint32_t id) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  for (size_t j = (size_t)i + 1; j < t->count; ++j)\n    t->rows[j - 1] = t->rows[j];\n  --t->count;\n  return OK;\n}\nvoid display(const Table *t) {\n  for (size_t i = 0; i < t->count; ++i)\n    printf(\"%u | %s | %u\\n\", (unsigned)t->rows[i].id, t->rows[i].name,\n           (unsigned)t->rows[i].score);\n}\ntypedef enum {\n  END,\n  WORD,\n  NUMBER,\n  STRING,\n  SEMI,\n  LP,\n  RP,\n  COMMA,\n  STAR,\n  EQUAL,\n  BAD\n} Token;\ntypedef struct {\n  const char *p;\n  char text[32];\n  uint32_t number;\n} Lexer;\nToken next(Lexer *l) {\n  while (*l->p == ' ' || *l->p == '\\t' || *l->p == '\\n' || *l->p == '\\r')\n    ++l->p;\n  unsigned char ch = (unsigned char)*l->p;\n  l->text[0] = 0;\n  if (!ch)\n    return END;\n  if (ch >= '0' && ch <= '9') {\n    uint32_t n = 0;\n    do {\n      unsigned digit = (unsigned)(*l->p - '0');\n      if (n > (UINT32_MAX - digit) / 10)\n        return BAD;\n      n = n * 10 + digit;\n      ++l->p;\n    } while (*l->p >= '0' && *l->p <= '9');\n    l->number = n;\n    return NUMBER;\n  }\n  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {\n    size_t n = 0;\n    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||\n           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p++;\n    }\n    l->text[n] = 0;\n    return WORD;\n  }\n  ++l->p;\n  if (ch == '\\'') {\n    size_t n = 0;\n    for (;;) {\n      if (!*l->p)\n        return BAD;\n      if (*l->p == '\\'' && l->p[1] != '\\'') {\n        ++l->p;\n        l->text[n] = 0;\n        return STRING;\n      }\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p;\n      if (*l->p == '\\'')\n        ++l->p;\n      ++l->p;\n    }\n  }\n  switch (ch) {\n  case ';':\n    return SEMI;\n  case '(':\n    return LP;\n  case ')':\n    return RP;\n  case ',':\n    return COMMA;\n  case '*':\n    return STAR;\n  case '=':\n    return EQUAL;\n  default:\n    return BAD;\n  }\n}\nbool keyword(Lexer *l, const char *word) {\n  return next(l) == WORD && strcmp(l->text, word) == 0;\n}\ntypedef enum { INSERT_STMT, SELECT_STMT } Kind;\ntypedef struct {\n  Kind kind;\n  Row row;\n  bool filtered;\n  uint32_t key;\n} Statement;\nbool parse(const char *sql, Statement *out) {\n  Lexer l = {sql, {0}, 0};\n  Statement s = {0};\n  if (next(&l) != WORD)\n    return false;\n  if (strcmp(l.text, \"INSERT\") == 0) {\n    s.kind = INSERT_STMT;\n    if (!keyword(&l, \"INTO\") || !keyword(&l, \"people\") ||\n        !keyword(&l, \"VALUES\") || next(&l) != LP || next(&l) != NUMBER)\n      return false;\n    s.row.id = l.number;\n    if (next(&l) != COMMA || next(&l) != STRING)\n      return false;\n    memcpy(s.row.name, l.text, sizeof s.row.name);\n    if (next(&l) != COMMA || next(&l) != NUMBER)\n      return false;\n    s.row.score = l.number;\n    if (next(&l) != RP || next(&l) != SEMI || next(&l) != END)\n      return false;\n  } else if (strcmp(l.text, \"SELECT\") == 0) {\n    s.kind = SELECT_STMT;\n    if (next(&l) != STAR || !keyword(&l, \"FROM\") || !keyword(&l, \"people\"))\n      return false;\n    Token t = next(&l);\n    if (t == WORD && strcmp(l.text, \"WHERE\") == 0) {\n      if (!keyword(&l, \"id\") || next(&l) != EQUAL || next(&l) != NUMBER)\n        return false;\n      s.filtered = true;\n      s.key = l.number;\n      t = next(&l);\n    }\n    if (t != SEMI || next(&l) != END)\n      return false;\n  } else\n    return false;\n  *out = s;\n  return true;\n}\nbool validate(const Statement *s) {\n  return s->kind != INSERT_STMT || (s->row.id > 0 && s->row.name[0] != 0);\n}\nbool execute(Table *t, const Statement *s) {\n  if (!validate(s))\n    return false;\n  if (s->kind == INSERT_STMT)\n    return insert_row(t, s->row) == OK;\n  for (size_t i = 0; i < t->count; ++i)\n    if (!s->filtered || t->rows[i].id == s->key)\n      printf(\"%u | %s | %u\\n\", (unsigned)t->rows[i].id, t->rows[i].name,\n             (unsigned)t->rows[i].score);\n  return true;\n}\n\nint main(void) {\n  Table t = {.count = 0};\n  Statement s = {0};\n  if (!parse(\"INSERT INTO people VALUES (7, 'Ada', 90);\", &s) ||\n      !execute(&t, &s))\n    return 1;\n  if (!parse(\"SELECT * FROM people WHERE id = 7;\", &s) || !execute(&t, &s))\n    return 1;\n  if (parse(\"DELETE nonsense\", &s) || t.count != 1)\n    return 1;\n  puts(\"SQL contract passed\");\n  return 0;\n}\n",
        "expected": "7 | Ada | 90\nSQL contract passed",
        "walkthrough": "The selected row confirms execution of the INSERT and SELECT. The final SQL contract passed line appears only after the code checks that the rejected statement left one stored row.",
        "pitfall": "A parser-only test cannot establish that the executor interprets the statement correctly.",
        "question": "Which layers does an end-to-end query test cross?",
        "choices": [
          "Parsing, validation, and execution/storage",
          "Only token classification"
        ],
        "answer": 0,
        "why": "The observed result depends on the complete request path.",
        "tryit": "In main.c, change Ada’s score from 90 to 95 in the INSERT text. Run code and compare the selected row and SQL contract passed. Which unsupported command continues to be rejected?",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run this deterministic fixture here. Use Browser Linux for compiler comparisons; optional sanitizer and hardware-timing guidance is separate from the required browser lab."
        }
      },
      "2": {
        "intro": "Property tests compare many generated operation sequences with a simpler reference model. Parser fuzzing asks whether arbitrary bounded input is handled safely.",
        "explanation": "The fixture generates bounded strings with a fixed seed and passes them to the parser. It counts parser calls that return. Normal completion alone does not establish memory safety; optional external sanitizers can detect selected invalid accesses on the paths that run. It is not exhaustive and does not prove grammatical correctness. Preserve failing seeds and minimize inputs when a crash or inconsistent result is found.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nStatus update_score(Table *t, uint32_t id, uint32_t score) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  t->rows[i].score = score;\n  return OK;\n}\nStatus delete_row(Table *t, uint32_t id) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  for (size_t j = (size_t)i + 1; j < t->count; ++j)\n    t->rows[j - 1] = t->rows[j];\n  --t->count;\n  return OK;\n}\nvoid display(const Table *t) {\n  for (size_t i = 0; i < t->count; ++i)\n    printf(\"%u | %s | %u\\n\", (unsigned)t->rows[i].id, t->rows[i].name,\n           (unsigned)t->rows[i].score);\n}\ntypedef enum {\n  END,\n  WORD,\n  NUMBER,\n  STRING,\n  SEMI,\n  LP,\n  RP,\n  COMMA,\n  STAR,\n  EQUAL,\n  BAD\n} Token;\ntypedef struct {\n  const char *p;\n  char text[32];\n  uint32_t number;\n} Lexer;\nToken next(Lexer *l) {\n  while (*l->p == ' ' || *l->p == '\\t' || *l->p == '\\n' || *l->p == '\\r')\n    ++l->p;\n  unsigned char ch = (unsigned char)*l->p;\n  l->text[0] = 0;\n  if (!ch)\n    return END;\n  if (ch >= '0' && ch <= '9') {\n    uint32_t n = 0;\n    do {\n      unsigned digit = (unsigned)(*l->p - '0');\n      if (n > (UINT32_MAX - digit) / 10)\n        return BAD;\n      n = n * 10 + digit;\n      ++l->p;\n    } while (*l->p >= '0' && *l->p <= '9');\n    l->number = n;\n    return NUMBER;\n  }\n  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {\n    size_t n = 0;\n    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||\n           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p++;\n    }\n    l->text[n] = 0;\n    return WORD;\n  }\n  ++l->p;\n  if (ch == '\\'') {\n    size_t n = 0;\n    for (;;) {\n      if (!*l->p)\n        return BAD;\n      if (*l->p == '\\'' && l->p[1] != '\\'') {\n        ++l->p;\n        l->text[n] = 0;\n        return STRING;\n      }\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p;\n      if (*l->p == '\\'')\n        ++l->p;\n      ++l->p;\n    }\n  }\n  switch (ch) {\n  case ';':\n    return SEMI;\n  case '(':\n    return LP;\n  case ')':\n    return RP;\n  case ',':\n    return COMMA;\n  case '*':\n    return STAR;\n  case '=':\n    return EQUAL;\n  default:\n    return BAD;\n  }\n}\nbool keyword(Lexer *l, const char *word) {\n  return next(l) == WORD && strcmp(l->text, word) == 0;\n}\ntypedef enum { INSERT_STMT, SELECT_STMT } Kind;\ntypedef struct {\n  Kind kind;\n  Row row;\n  bool filtered;\n  uint32_t key;\n} Statement;\nbool parse(const char *sql, Statement *out) {\n  Lexer l = {sql, {0}, 0};\n  Statement s = {0};\n  if (next(&l) != WORD)\n    return false;\n  if (strcmp(l.text, \"INSERT\") == 0) {\n    s.kind = INSERT_STMT;\n    if (!keyword(&l, \"INTO\") || !keyword(&l, \"people\") ||\n        !keyword(&l, \"VALUES\") || next(&l) != LP || next(&l) != NUMBER)\n      return false;\n    s.row.id = l.number;\n    if (next(&l) != COMMA || next(&l) != STRING)\n      return false;\n    memcpy(s.row.name, l.text, sizeof s.row.name);\n    if (next(&l) != COMMA || next(&l) != NUMBER)\n      return false;\n    s.row.score = l.number;\n    if (next(&l) != RP || next(&l) != SEMI || next(&l) != END)\n      return false;\n  } else if (strcmp(l.text, \"SELECT\") == 0) {\n    s.kind = SELECT_STMT;\n    if (next(&l) != STAR || !keyword(&l, \"FROM\") || !keyword(&l, \"people\"))\n      return false;\n    Token t = next(&l);\n    if (t == WORD && strcmp(l.text, \"WHERE\") == 0) {\n      if (!keyword(&l, \"id\") || next(&l) != EQUAL || next(&l) != NUMBER)\n        return false;\n      s.filtered = true;\n      s.key = l.number;\n      t = next(&l);\n    }\n    if (t != SEMI || next(&l) != END)\n      return false;\n  } else\n    return false;\n  *out = s;\n  return true;\n}\nbool validate(const Statement *s) {\n  return s->kind != INSERT_STMT || (s->row.id > 0 && s->row.name[0] != 0);\n}\n\nint main(void) {\n  uint32_t seed = 17;\n  char sql[33];\n  unsigned cases = 0;\n  for (unsigned n = 0; n < 256; ++n) {\n    for (size_t i = 0; i < 32; ++i) {\n      seed = seed * 1664525u + 1013904223u;\n      sql[i] = \"SELECT (),;'012xyz\"[(seed >> 24) % 17];\n    }\n    sql[n % 32] = 0;\n    Statement s = {0};\n    if (parse(sql, &s))\n      (void)validate(&s);\n    ++cases;\n  }\n  printf(\"fuzz_cases=%u completed\\n\", cases);\n  return 0;\n}\n",
        "expected": "fuzz_cases=256 completed",
        "walkthrough": "Every buffer is terminated before parsing. The bounded test is deterministic, so a failure can be reproduced using the same seed.",
        "pitfall": "Random input testing is a supplement to grammar-specific boundary cases, not a replacement.",
        "question": "Does a clean fuzz run prove the parser correct?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Only finitely many generated paths were exercised.",
        "tryit": "In main.c, change the loop limit n < 256 to n < 512. Run code and compare fuzz_cases=. What does the count establish about this deterministic fixture? Run the equivalent in Browser Linux with GCC. Optional sanitizer tooling is described separately.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run this deterministic fixture here. Use Browser Linux for compiler comparisons; optional sanitizer and hardware-timing guidance is separate from the required browser lab."
        }
      },
      "3": {
        "intro": "Fault injection makes rare failure paths repeatable. Test exactly where the protocol permits acknowledged state to survive.",
        "explanation": "For each possible byte cut in a single transaction log, the reference expectation is zero before the full COMMIT record and 42 afterward. The loop tests every prefix from zero through 24 bytes. This is an interruption model; it does not simulate all filesystem reorderings, device failures, or checksum-valid corruption.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nenum { ROW_BYTES = 40, HEADER_BYTES = 8, PAGE_BYTES = 128 };\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nenum { BEGIN_REC = 1, SET_REC = 2, COMMIT_REC = 3, LOG_BYTES = 8 };\nvoid log_record(unsigned char *out, unsigned kind, unsigned tx,\n                uint32_t value) {\n  memset(out, 0, LOG_BYTES);\n  out[0] = (unsigned char)kind;\n  out[1] = (unsigned char)tx;\n  put32(out + 4, value);\n}\nuint32_t recover(const unsigned char *log, size_t length, uint32_t base) {\n  unsigned active = 0;\n  uint32_t pending = base;\n  for (size_t at = 0; at <= length && length - at >= LOG_BYTES;\n       at += LOG_BYTES) {\n    const unsigned char *r = log + at;\n    if (!r[1] || r[2] || r[3])\n      break;\n    if (r[0] == BEGIN_REC) {\n      if (active)\n        break;\n      active = r[1];\n      pending = base;\n    } else if (r[0] == SET_REC) {\n      if (active != r[1])\n        break;\n      pending = get32(r + 4);\n    } else if (r[0] == COMMIT_REC) {\n      if (active != r[1])\n        break;\n      base = pending;\n      active = 0;\n    } else\n      break;\n  }\n  return base;\n}\n\nint main(void) {\n  unsigned char log[24];\n  log_record(log, BEGIN_REC, 1, 0);\n  log_record(log + 8, SET_REC, 1, 42);\n  log_record(log + 16, COMMIT_REC, 1, 0);\n  for (size_t cut = 0; cut <= sizeof log; ++cut) {\n    uint32_t expected = cut == sizeof log ? 42 : 0;\n    if (recover(log, cut, 0) != expected)\n      return 1;\n  }\n  puts(\"25 interruption boundaries passed\");\n  return 0;\n}\n",
        "expected": "25 interruption boundaries passed",
        "walkthrough": "The only prefix containing a complete matching COMMIT is the full 24-byte log. Every shorter prefix leaves the base unchanged.",
        "pitfall": "Killing a process at one convenient point does not cover all interruption boundaries.",
        "question": "In the original 24-byte transaction log, which prefixes may recover the committed value 42?",
        "choices": [
          "Only the prefix containing the full commit record",
          "Every prefix containing the SET value"
        ],
        "answer": 0,
        "why": "Uncommitted records cannot establish acknowledged transaction state.",
        "tryit": "In main.c, change the SET_REC value and the matching final expected value from 42 to 17. Run code and find 25 interruption boundaries passed. Which single prefix publishes the new value in this model?",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run this deterministic fixture here. Use Browser Linux for compiler comparisons; optional sanitizer and hardware-timing guidance is separate from the required browser lab."
        }
      },
      "4": {
        "intro": "Benchmark across growing data while retaining correctness checks and separating setup from the measured operation.",
        "explanation": "The deterministic fixture counts absent-key scan comparisons for two sizes. A native timing harness should create data before timing, use a monotonic clock where available, repeat sufficiently, and report distributions with compiler and machine details. The current eight-row table is a teaching bound, so larger benchmark datasets require an intentionally expanded storage implementation.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nint main(void) {\n  for (size_t n = 8; n <= 32; n *= 4) {\n    size_t comparisons = 0;\n    for (size_t i = 0; i < n; ++i)\n      ++comparisons;\n    printf(\"rows=%zu absent_scan_comparisons=%zu\\n\", n, comparisons);\n  }\n  return 0;\n}\n",
        "expected": "rows=8 absent_scan_comparisons=8\nrows=32 absent_scan_comparisons=32",
        "walkthrough": "The count grows by the same factor as the input. This is an abstract scan loop, not a timing claim about disk or cache performance.",
        "pitfall": "Printing from the measured inner loop can dominate the operation you intended to measure.",
        "question": "What should be excluded from a query-only timing region?",
        "choices": [
          "The actual query operation",
          "Dataset construction and result formatting"
        ],
        "answer": 1,
        "why": "Preparation and reporting answer different performance questions.",
        "tryit": "In main.c, change n <= 32 to n <= 128. Run code. Compare rows= against absent_scan_comparisons= on every line and explain the pattern. The program counts loop iterations.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "Run this deterministic fixture here. Use Browser Linux for compiler comparisons; optional sanitizer and hardware-timing guidance is separate from the required browser lab."
        }
      },
      "5": {
        "intro": "A resource audit assigns an owner and cleanup path to every allocation, file, lock, and borrowed pointer.",
        "explanation": "The fixture writes and reloads a table through one temporary stream and closes it on both success and failure paths. It checks close results rather than assuming earlier writes reached their destination. Sanitizers detect many executed memory errors but do not prove that all resource paths or I/O failures are handled.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nStatus update_score(Table *t, uint32_t id, uint32_t score) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  t->rows[i].score = score;\n  return OK;\n}\nStatus delete_row(Table *t, uint32_t id) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  for (size_t j = (size_t)i + 1; j < t->count; ++j)\n    t->rows[j - 1] = t->rows[j];\n  --t->count;\n  return OK;\n}\nvoid display(const Table *t) {\n  for (size_t i = 0; i < t->count; ++i)\n    printf(\"%u | %s | %u\\n\", (unsigned)t->rows[i].id, t->rows[i].name,\n           (unsigned)t->rows[i].score);\n}\nenum { ROW_BYTES = 40, HEADER_BYTES = 8, PAGE_BYTES = 128 };\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, 32);\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\nbool save(FILE *f, const Table *table) {\n  unsigned char header[HEADER_BYTES] = {0x54, 0x44,      0x42, 0x31,\n                                        1,    ROW_BYTES, 0,    0};\n  if (table->count > TABLE_CAP)\n    return false;\n  header[6] = (unsigned char)table->count;\n  if (fwrite(header, 1, sizeof header, f) != sizeof header)\n    return false;\n  for (size_t i = 0; i < table->count; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    if (!encode_row(bytes, &table->rows[i]) ||\n        fwrite(bytes, 1, sizeof bytes, f) != sizeof bytes)\n      return false;\n  }\n  return fflush(f) == 0;\n}\nbool load(FILE *f, Table *out) {\n  unsigned char header[HEADER_BYTES];\n  if (fread(header, 1, sizeof header, f) != sizeof header)\n    return false;\n  if (memcmp(header, (const unsigned char[]){0x54, 0x44, 0x42, 0x31}, 4) || header[4] != 1 || header[5] != ROW_BYTES ||\n      header[6] > TABLE_CAP || header[7] != 0)\n    return false;\n  Table table = {.count = 0};\n  for (unsigned i = 0; i < header[6]; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    Row row;\n    if (fread(bytes, 1, sizeof bytes, f) != sizeof bytes ||\n        !decode_row(bytes, sizeof bytes, &row) || insert_row(&table, row) != OK)\n      return false;\n  }\n  if (fgetc(f) != EOF || ferror(f))\n    return false;\n  *out = table;\n  return true;\n}\n\nint main(void) {\n  FILE *f = tmpfile();\n  if (!f)\n    return 1;\n  Table source = {.count = 0}, copy = {.count = 0};\n  insert_row(&source, (Row){1, \"Ada\", 90});\n  bool ok = save(f, &source) && fseek(f, 0, SEEK_SET) == 0 && load(f, &copy);\n  int closed = fclose(f);\n  if (!ok || closed != 0)\n    return 1;\n  printf(\"stream_closed=1 rows=%zu\\n\", copy.count);\n  return 0;\n}\n",
        "expected": "stream_closed=1 rows=1",
        "walkthrough": "The stream has one owner in main and is closed exactly once after the operation sequence. Embedded table rows need no heap cleanup.",
        "pitfall": "A successful allocation or fopen introduces an obligation even when a later operation fails.",
        "question": "Does an I/O error remove the caller’s close obligation?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "Ownership remains until the resource is released.",
        "tryit": "In native/examples/ship-5/main.c, add insert_row(&source, (Row){2, \"Grace\", 80}); before save. Repeat the terminal command. Which evidence shows the reopened fixture has two rows and the stream closed?",
        "input": "",
        "runtime": "native"
      },
      "6": {
        "intro": "Compatibility depends on documented bytes and behavior, not merely on retaining a source-code struct name.",
        "explanation": "The header version selects a decoder contract. This fixture deliberately changes the version byte and verifies rejection without replacing the output table. A migration tool should read the old format through its old validator, write a separate new file, and publish it only after successful verification. Never reinterpret an old layout as the new one because fields look similar.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nStatus update_score(Table *t, uint32_t id, uint32_t score) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  t->rows[i].score = score;\n  return OK;\n}\nStatus delete_row(Table *t, uint32_t id) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  for (size_t j = (size_t)i + 1; j < t->count; ++j)\n    t->rows[j - 1] = t->rows[j];\n  --t->count;\n  return OK;\n}\nvoid display(const Table *t) {\n  for (size_t i = 0; i < t->count; ++i)\n    printf(\"%u | %s | %u\\n\", (unsigned)t->rows[i].id, t->rows[i].name,\n           (unsigned)t->rows[i].score);\n}\nenum { ROW_BYTES = 40, HEADER_BYTES = 8, PAGE_BYTES = 128 };\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, 32);\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\nbool save(FILE *f, const Table *table) {\n  unsigned char header[HEADER_BYTES] = {0x54, 0x44,      0x42, 0x31,\n                                        1,    ROW_BYTES, 0,    0};\n  if (table->count > TABLE_CAP)\n    return false;\n  header[6] = (unsigned char)table->count;\n  if (fwrite(header, 1, sizeof header, f) != sizeof header)\n    return false;\n  for (size_t i = 0; i < table->count; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    if (!encode_row(bytes, &table->rows[i]) ||\n        fwrite(bytes, 1, sizeof bytes, f) != sizeof bytes)\n      return false;\n  }\n  return fflush(f) == 0;\n}\nbool load(FILE *f, Table *out) {\n  unsigned char header[HEADER_BYTES];\n  if (fread(header, 1, sizeof header, f) != sizeof header)\n    return false;\n  if (memcmp(header, (const unsigned char[]){0x54, 0x44, 0x42, 0x31}, 4) || header[4] != 1 || header[5] != ROW_BYTES ||\n      header[6] > TABLE_CAP || header[7] != 0)\n    return false;\n  Table table = {.count = 0};\n  for (unsigned i = 0; i < header[6]; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    Row row;\n    if (fread(bytes, 1, sizeof bytes, f) != sizeof bytes ||\n        !decode_row(bytes, sizeof bytes, &row) || insert_row(&table, row) != OK)\n      return false;\n  }\n  if (fgetc(f) != EOF || ferror(f))\n    return false;\n  *out = table;\n  return true;\n}\n\nint main(void) {\n  FILE *f = tmpfile();\n  if (!f)\n    return 1;\n  unsigned char header[8] = {0x54, 0x44, 0x42, 0x31, 2, 40, 0, 0};\n  if (fwrite(header, 1, 8, f) != 8 || fseek(f, 0, SEEK_SET) != 0) {\n    fclose(f);\n    return 1;\n  }\n  Table live = {.count = 0};\n  bool rejected = !load(f, &live);\n  if (fclose(f) != 0 || !rejected)\n    return 1;\n  printf(\"unknown_version_rejected=%d\\n\", rejected);\n  return 0;\n}\n",
        "expected": "unknown_version_rejected=1",
        "walkthrough": "Version two has no decoder in this format implementation. Rejection is a compatibility behavior, not a crash.",
        "pitfall": "Changing a format version without a decoder or explicit rejection policy leaves compatibility undefined.",
        "question": "What should a migration write to first?",
        "choices": [
          "The only existing file in place without recovery",
          "A separate verified new-format file"
        ],
        "answer": 1,
        "why": "The old valid state should remain available if conversion fails.",
        "tryit": "In native/examples/ship-6/main.c, change the version byte in header from 2 to 3. Repeat the terminal command. Does the fixture still reject it? Which byte identifies the version rather than record width?",
        "input": "",
        "runtime": "native"
      },
      "7": {
        "intro": "A release should make its implemented behavior and boundaries easy to reproduce. Exported files need validation on import and a way to inspect their bytes.",
        "explanation": "The sample transfer tool in the persistence chapter produces a real named file, and that page provides a downloadable two-row fixture. This release check validates the same header and record contract through a fresh stream. The course examples demonstrate components and bounded models; they are not a general SQL server, arbitrary-height persistent index, or production transaction engine assembled automatically by reading the pages.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\nenum { TABLE_CAP = 8 };\ntypedef struct {\n  uint32_t id;\n  char name[32];\n  uint32_t score;\n} Row;\ntypedef struct {\n  Row rows[TABLE_CAP];\n  size_t count;\n} Table;\ntypedef enum { OK, DUPLICATE, FULL, INVALID, MISSING } Status;\nint find_row(const Table *t, uint32_t id) {\n  for (size_t i = 0; i < t->count; ++i)\n    if (t->rows[i].id == id)\n      return (int)i;\n  return -1;\n}\nStatus insert_row(Table *t, Row row) {\n  if (row.id == 0 || !memchr(row.name, 0, sizeof row.name) || row.name[0] == 0)\n    return INVALID;\n  if (find_row(t, row.id) >= 0)\n    return DUPLICATE;\n  if (t->count == TABLE_CAP)\n    return FULL;\n  t->rows[t->count++] = row;\n  return OK;\n}\nStatus update_score(Table *t, uint32_t id, uint32_t score) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  t->rows[i].score = score;\n  return OK;\n}\nStatus delete_row(Table *t, uint32_t id) {\n  int i = find_row(t, id);\n  if (i < 0)\n    return MISSING;\n  for (size_t j = (size_t)i + 1; j < t->count; ++j)\n    t->rows[j - 1] = t->rows[j];\n  --t->count;\n  return OK;\n}\nvoid display(const Table *t) {\n  for (size_t i = 0; i < t->count; ++i)\n    printf(\"%u | %s | %u\\n\", (unsigned)t->rows[i].id, t->rows[i].name,\n           (unsigned)t->rows[i].score);\n}\nenum { ROW_BYTES = 40, HEADER_BYTES = 8, PAGE_BYTES = 128 };\nvoid put32(unsigned char *out, uint32_t value) {\n  for (unsigned i = 0; i < 4; ++i)\n    out[i] = (unsigned char)(value >> (8 * i));\n}\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool encode_row(unsigned char *out, const Row *row) {\n  if (!row->id || !memchr(row->name, 0, 32) || !row->name[0])\n    return false;\n  memset(out, 0, ROW_BYTES);\n  put32(out, row->id);\n  memcpy(out + 4, row->name, strlen(row->name));\n  put32(out + 36, row->score);\n  return true;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, 32);\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\nbool save(FILE *f, const Table *table) {\n  unsigned char header[HEADER_BYTES] = {0x54, 0x44,      0x42, 0x31,\n                                        1,    ROW_BYTES, 0,    0};\n  if (table->count > TABLE_CAP)\n    return false;\n  header[6] = (unsigned char)table->count;\n  if (fwrite(header, 1, sizeof header, f) != sizeof header)\n    return false;\n  for (size_t i = 0; i < table->count; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    if (!encode_row(bytes, &table->rows[i]) ||\n        fwrite(bytes, 1, sizeof bytes, f) != sizeof bytes)\n      return false;\n  }\n  return fflush(f) == 0;\n}\nbool load(FILE *f, Table *out) {\n  unsigned char header[HEADER_BYTES];\n  if (fread(header, 1, sizeof header, f) != sizeof header)\n    return false;\n  if (memcmp(header, (const unsigned char[]){0x54, 0x44, 0x42, 0x31}, 4) || header[4] != 1 || header[5] != ROW_BYTES ||\n      header[6] > TABLE_CAP || header[7] != 0)\n    return false;\n  Table table = {.count = 0};\n  for (unsigned i = 0; i < header[6]; ++i) {\n    unsigned char bytes[ROW_BYTES];\n    Row row;\n    if (fread(bytes, 1, sizeof bytes, f) != sizeof bytes ||\n        !decode_row(bytes, sizeof bytes, &row) || insert_row(&table, row) != OK)\n      return false;\n  }\n  if (fgetc(f) != EOF || ferror(f))\n    return false;\n  *out = table;\n  return true;\n}\n\nint main(void) {\n  Table source = {.count = 0}, copy = {.count = 0};\n  insert_row(&source, (Row){1, \"Ada\", 90});\n  insert_row(&source, (Row){2, \"Grace\", 80});\n  FILE *f = tmpfile();\n  if (!f)\n    return 1;\n  bool ok = save(f, &source) && fseek(f, 0, SEEK_SET) == 0 && load(f, &copy);\n  if (fclose(f) != 0 || !ok || copy.count != 2)\n    return 1;\n  puts(\"release fixture: two validated rows\");\n  return 0;\n}\n",
        "expected": "release fixture: two validated rows",
        "walkthrough": "The fixture can be decoded independently of struct layout. The named export command is make example EXAMPLE=persistence-5 KEEP_FILES=1.",
        "pitfall": "A browser demonstration must disclose whether its database state survives reload; inline lesson files reset for each run. The command workspace saves its own files in this browser; Browser Linux requires an exported backup before closing.",
        "question": "What belongs with an exportable database release?",
        "choices": [
          "Format documentation, validation tests, and execution limits",
          "Only a screenshot of successful output"
        ],
        "answer": 0,
        "why": "A recipient needs to reproduce and safely interpret the artifact.",
        "tryit": "In native/examples/ship-7/main.c, add a third row with ID 3, name Linus and score 70, change the response check copy.count != 2 to copy.count != 3, and update the printed line to release fixture: three validated rows. Repeat the terminal command. Why does the program check the loaded count before printing the line?",
        "input": "",
        "runtime": "native"
      },
      "8": {
        "intro": "Use GDB to explain two data-integrity failures in a deliberately broken copy of the real TinyDB CLI, then verify the repair after reopening its database file.",
        "explanation": "A database can exit successfully and still update the wrong row or lose a survivor during deletion. The repair workshop freezes a copy of the runnable C CLI and introduces two logical defects. Each launch seeds a new three-row file, so the investigation does not touch a database you want to keep. Begin with the failing contract, inspect the selected ID and array slot, and follow the candidate table through mutation and serialization. The small worked example states the neighbor-preservation contract; the separate workshop contains the full CLI to repair. Complete the <a href=\"#/chapter/files-bytes/7\">optional Part 2 GDB lab</a> first, or skip this optional workshop.",
        "code": "#include <stdbool.h>\n#include <stddef.h>\n#include <stdio.h>\n\ntypedef struct { unsigned id, score; } Row;\n\nbool update_score(Row *rows, size_t count, unsigned id, unsigned score) {\n    for (size_t i = 0; i < count; ++i) {\n        if (rows[i].id == id) {\n            rows[i].score = score;\n            return true;\n        }\n    }\n    return false;\n}\n\nint main(void) {\n    Row rows[] = {{1, 90}, {2, 80}, {3, 70}};\n    if (!update_score(rows, 3, 2, 99)) return 1;\n    for (size_t i = 0; i < 3; ++i)\n        printf(\"id=%u score=%u\\n\", rows[i].id, rows[i].score);\n    return 0;\n}\n",
        "expected": "id=1 score=90\nid=2 score=99\nid=3 score=70",
        "runtime": "native",
        "input": "",
        "walkthrough": "The lookup matches ID 2 at slot 1 and writes only that slot. IDs 1 and 3 keep their scores. In the repair lab, the update regression reopens the file after changing ID 2, and the delete regressions check that first, middle, and last deletion preserve the other rows. Passing the small worked example does not validate the separate faulty CLI.",
        "pitfall": "Do not fix the shared browser CLI to complete this exercise: edit native/debugging/tinydb/main.c. A successful exit and sanitizer-clean execution cannot establish row identity or preservation. Debug only the isolated fixtures, and check persisted results as well as live memory.",
        "question": "Why does the regression reopen the database after the mutation?",
        "choices": [
          "The in-memory table alone cannot establish that the saved rows are correct",
          "Reopening proves that the program is safe under every crash"
        ],
        "answer": 0,
        "why": "Reopening checks the persistence boundary for this completed operation. It does not prove crash durability, transaction isolation, or correctness for every input.",
        "tryit": "For the guided repair, edit native/debugging/tinydb/main.c using the optional GDB commands above. Run the four specified regression checks on the isolated copy. The separate terminal example below illustrates the correct UPDATE for ID 2.",
        "lab": {
          "id": "tinydb",
          "title": "Optional repair workshop: a broken TinyDB",
          "workspace": "native/debugging/tinydb",
          "command": "make debug-lab LAB=tinydb",
          "steps": [
            {
              "title": "Reproduce the contracts",
              "body": "The seed is Ada/90, Grace/80, and Linus/70 with IDs 1, 2, and 3. Updating ID 2 should preserve its neighbors. Deleting any one row should preserve the remaining two. All four starter checks initially fail.",
              "command": "make debug-lab LAB=tinydb\nmake debug-check LAB=tinydb"
            },
            {
              "title": "Trace the UPDATE write",
              "body": "The guided launcher opens a fresh fixture and stops in execute. Use list execute to locate the score-assignment line; break at its current source line number and continue. Before the write, statement.id is 2, at is 1, and candidate.rows[at].id is 2. The guide in the lab files includes a watchpoint on the neighboring score.",
              "command": "make debug-gdb LAB=tinydb"
            },
            {
              "title": "Trace the DELETE count",
              "body": "Quit the first GDB session. This command starts another fresh fixture using DELETE for ID 2. Locate the count-decrement line, break there, and watch candidate.count. Explain why a copied record can still be in memory while an incorrect count omits it from the saved file.",
              "command": "make debug-gdb LAB=tinydb CASE=delete"
            },
            {
              "title": "Rebuild and reopen",
              "body": "Edit native/debugging/tinydb/main.c, then repeat the regression checks. Each check uses an independent fixture and reopens the saved database. Keep both source fixes and add cases beyond the failing examples.",
              "command": "make debug-check LAB=tinydb"
            }
          ],
          "skip": {
            "href": "#/chapter/standards-evolution/1",
            "label": "Continue to Part 7: How C has evolved"
          },
          "hint": "The correct slot returned by lookup must also select the destination of an update. Each successful deletion reduces the logical count by exactly one. After trying, inspect the separate .reference/main.c or run make debug-check LAB=tinydb REFERENCE=1."
        },
        "extension": "After the four guided checks pass, add regression cases in the isolated TinyDB lab for a missing ID, sole-row deletion, and duplicate rejection."
      }
    },
    "practicePlan": {
      "goal": "Ship a documented TinyDB build with tests, benchmarks, and exportable files.",
      "tasks": [
        "Package your assembled program, its build command, acceptance tests, format specification, and an independently validated export.",
        "List implemented features, input limits, unsupported features, and untested failure conditions."
      ],
      "checks": [
        "Rebuild from that package in a fresh Browser Linux session and list implemented features, input limits, and untested failure conditions."
      ],
      "example": "ship-7"
    }
  }
};
