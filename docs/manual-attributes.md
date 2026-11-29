# Course notes: attributes(7)

This is an authored offline explanation, not a copy of the original
attributes(7) manual. The included printf(3) manual is Linux man-pages 6.16;
these labels describe the documented Linux/glibc interface, not a universal
ISO C17 or every C library guarantee. Read the bundled row with
`man 3 printf` (Browser Linux) or `python3 tools/man.py 3 printf` (local
course tool); find ATTRIBUTES. The row listing printf, fprintf, sprintf,
snprintf and their v-prefixed variants shows Attribute: Thread safety and
Value: MT-Safe locale.

- **MT-Safe:** the documented interface may be called in a multithreaded
  program under its stated conditions. It does not automatically protect
  objects passed to it by the caller.
- **MT-Unsafe:** do not assume the interface is safe in a multithreaded
  program. Check the particular documented constraints; a lock around one
  call need not resolve every unsafe case.
- **locale:** the marking qualifies access to locale-dependent settings.
  Do not change the shared global locale concurrently with calls that depend
  on it. Set it before worker threads start or follow the library's documented
  constraints. It is not a concurrent global-locale-change guarantee.

Two individually safe calls are not necessarily one indivisible operation.
Two threads logging a prefix and a message with separate calls can interleave.
A library function does not allow concurrent writes to the same caller-owned
formatting buffer without coordination; use separate buffers or appropriate
synchronization. MT-Safe does not promise output ordering, async-signal safety
(calling from a signal handler), or database transaction isolation. A successful
run alone cannot establish thread safety.

In Part 1, locate the marking and explain why it does not mean two calls are
atomic. Study [Threads](https://snowch.github.io/c-foundry/#/chapter/threads/3),
[Mutexes](https://snowch.github.io/c-foundry/#/chapter/coordination/1) and
[Atomic operations](https://snowch.github.io/c-foundry/#/chapter/atomics/1)
in Part 8 before writing concurrent logging or shared-buffer code.

Source: [Linux man-pages attributes(7)](https://man7.org/linux/man-pages/man7/attributes.7.html)
(online, internet required; checked 29 November 2026). This course note
paraphrases the safety markings and locale condition. The original page is
not in the offline manual inventory.
