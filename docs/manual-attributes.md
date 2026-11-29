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

## Part 8: owned buffers and complete log records

After the threads, mutex and atomic counter lessons, run the POSIX C
example `native/demos/thread-attributes.c` in Browser Linux or a supported
native POSIX environment. Each worker writes only its own Job message array
and status. It checks the logical snprintf capacity within that array
before logging. Both writers share one temporary stream and one mutex,
which protects the prefix, message and newline as a single region.
The reader inspects the stream only after both successful joins.
Keep the global locale stable while the workers execute.

Two individually safe calls can still interleave as part of a larger
operation: A prefix, B prefix, A message is a possible order without the
application-level region. Do not execute an ordinary data race. The lock
prevents competing writers that use this gate from interleaving a record;
it does not guarantee successful I/O, crash durability, transaction isolation
or async-signal safety. The small CHECK macro exits the demonstration on
a pthread failure; a long-running service needs a separate recovery policy.

Open Browser Linux and wait for Linux is ready. Enter the commands below.
Use your browser’s Back action to return to the course note.

```sh
cd ~/work/c-foundry
work=$(mktemp -d)
gcc -std=c17 -Wall -Wextra -Wpedantic -pthread native/demos/thread-attributes.c -o "$work/demo"
"$work/demo"
```

Predict the two full records, `log id=1 value=42` and `log id=2 value=90`,
in either order, followed by `accepted=2 records=2`. Do not infer scheduler
order from one run. Predict the first value changed from 42 to 17, and
separately the original values with logical capacity 8 instead of 32.
Both messages exceed that limit, so neither worker attempts a write;
expect `accepted=0 records=0` and exit status 1. Each original message
contains 13 characters, so capacity 14 fits those characters plus the
terminating zero byte, and capacity 13 rejects both records. The checker
compiles the isolated literal edits and checks the complete lock region:

```sh
python3 tools/check_thread_attributes.py --compiler gcc
python3 tools/check_thread_attributes.py --compiler clang
```

For a TinyDB logging operation, identify which fields belong to one worker
and which resource needs the shared mutex. Neither whole log lines nor
an atomic count establish the database transaction or durability contract.
