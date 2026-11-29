# Struct member layout, alignment and padding (#13)

Immediate baseline: merged main `69410ca72a098f00b00e28fab42e6e067919a638`
(#68). The eighth bounded machine slice is embedded in structured-data/3
(Padding, alignment, and sizeof) and standalone at #/architecture/layout.

| Field/situation | Contextual decision |
|---|---|
| Complete valid C | Present the header, two field-read functions and driver separately. All named fields in the three array records are initialized; all indexes are in bounds. The driver uses sizeof, _Alignof and offsetof, never reading padding. |
| Actual target layout | Recorded GCC Debian 14.2.0 x86-64: row size 12, row and int alignment 4, tag offset/size 0/1, value 4/4, active 8/1; array size 36. Interior padding occupies 1–3, tail padding 9–11 within each row. Member order and padding are C rules, but exact values are target-dependent. |
| Scaled address | The actual -O2 leaq computes index times three (not bytes and not a load), then the actual movl or movzbl addresses base plus RAX times four plus member offset. The derived record offset and field address are predictions, not separate instructions. |
| Registers and load | The model distinguishes RAX helper from its low EAX result subregister; the actual 32-bit destination write zeroes its upper bits. All selected C values are nonnegative. Verify both actual four-byte int and one-byte unsigned char loads; no array or padding mutation. |
| Stable diagram | Explicit target-dependent array byte ranges, named C values (not encoded raw bytes), dashed padding without numeric values; stable record layout and highlight only a selected field, prediction vs read. Full source/listing, What/Why and opposite-edge controls, responsive keyboard/touch and textual table. |
| Transfer | Different four-row initialized array, index 3 and active field, illustrative base 8192. Predict stride 12, array offset 44, address 8236, selected named member 0. Each wrong field independently rejected; existing seven machine flags and drafts preserved. Not an arbitrary edited trace. |
| Database application | Struct layout is for in-memory rows. Store fields with an explicit format rather than dumping structs as portable on-disk bytes; layout affects locality but this slice makes no cache or hardware timing claim. |

Actual native compiler and guest checker commands are provided in the lesson.
The prior call/loop map now reflects their verified merges. The current
rendered fields and exact layout delta include repeated labels and dynamic
state; they are inventory aids rather than a count of independently reviewed
sentences or proof of novice mastery. Physical-device/hardware timing and
remaining shared/runtime, cache, VM, pipeline, OS, SIMD/performance and
learner-owned TinyDB milestones remain outstanding.
