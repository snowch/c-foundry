window.PART_EIGHT = {
  "os-processes": {
    "intro": "A process is a running program with its own virtual address space and operating-system resources. Explore the POSIX user/kernel boundary using a bounded child, a pipe and a collected termination status. Unlike the earlier visual memory models, these examples run actual POSIX calls in Browser Linux or a supported native POSIX system. The inline ISO C runner cannot execute them. No scheduling order or physical hardware measurement is implied.",
    "outcomes": [
      "Distinguish a C executable from a running process and the kernel services it requests.",
      "Collect child data through a pipe without treating ordinary process variables as shared state.",
      "Observe replacement of a child program and collect its termination status, including failure."
    ],
    "practicePlan": {
      "goal": "Explain and check a bounded process lifecycle without assuming a schedule.",
      "tasks": [
        "Predict the parent variable, four pipe bytes and child status before running the first example.",
        "Edit the child payload and status, run only the edited example and compare with a separately written expected line.",
        "Run the self-exec example, then use the independent checker to verify controlled failure and successful child collection."
      ],
      "checks": [
        "The parent variable stays 3 even after the child assigns 8.",
        "The four message bytes and exit status are checked separately.",
        "An exec failure cannot count as a successful replacement; the child exits and the parent reaps it."
      ],
      "example": "os-processes-1",
      "command": "python3 tools/check_os_processes.py --compiler gcc"
    },
    "topics": {
      "1": {
        "intro": "fork creates a child process; ordinary automatic objects are not a shared communication channel.",
        "explanation": "Read <a href=\"#/manual/fork.2\">fork(2)</a> and <a href=\"#/manual/pipe.2\">pipe(2)</a> in the bundled manuals. On a supported POSIX system, pipe requests two file descriptors from the operating system and fork creates a child. The child receives copies of the process state and descriptor references. Each process has its own virtual address space; changing an ordinary local variable in the child does not change the parent variable. A kernel-managed pipe carries bytes between the two processes. The child closes its unused read descriptor and the parent closes its unused write descriptor; EOF is possible after all write descriptors close. The bounded reader accepts short reads, retries EINTR and checks the total before using the data. waitpid collects the specific child; only after WIFEXITED succeeds may WEXITSTATUS be used. The output order follows the parent program, not an inferred scheduler order.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <errno.h>\n#include <stdio.h>\n#include <string.h>\n#include <sys/wait.h>\n#include <unistd.h>\n\nstatic int write_frame(int fd, const char *data, size_t size) {\n    size_t done = 0;\n    while (done < size) {\n        ssize_t n = write(fd, data + done, size - done);\n        if (n < 0 && errno == EINTR) continue;\n        if (n <= 0) return 0;\n        done += (size_t)n;\n    }\n    return 1;\n}\nint main(void) {\n    int ends[2], private_value = 3, status;\n    const char payload[] = \"C17!\";\n    if (pipe(ends) == -1) return 1;\n    pid_t child = fork();\n    if (child == -1) {\n        close(ends[0]); close(ends[1]);\n        return 2;\n    }\n    if (child == 0) {\n        close(ends[0]);\n        private_value = 8;\n        int ok = write_frame(ends[1], payload, sizeof payload - 1);\n        close(ends[1]);\n        _exit(ok && private_value == 8 ? 7 : 4);\n    }\n    close(ends[1]);\n    char received[5] = {0};\n    size_t done = 0;\n    int ok = 1;\n    while (done < sizeof received) {\n        ssize_t n = read(ends[0], received + done, sizeof received - done);\n        if (n < 0 && errno == EINTR) continue;\n        if (n < 0) { ok = 0; break; }\n        if (n == 0) break;\n        done += (size_t)n;\n    }\n    close(ends[0]);\n    pid_t waited;\n    do { waited = waitpid(child, &status, 0); } while (waited == -1 && errno == EINTR);\n    if (waited != child || !WIFEXITED(status)) return 3;\n    if (!ok || done != 4 || memcmp(received, payload, 4) != 0) return 4;\n    printf(\"parent=%d bytes=%zu message=%.4s child_status=%d\\n\",\n           private_value, done, received, WEXITSTATUS(status));\n    return 0;\n}\n",
        "expected": "parent=3 bytes=4 message=C17! child_status=7",
        "walkthrough": "The child sets its copy of private_value to 8, transfers four initialized bytes and closes the write descriptor. The parent receives the four bytes and observes EOF, closes the read descriptor, then waits for that child and prints its own unchanged variable and the collected status. The checked exit status is separate from the pipe bytes.",
        "pitfall": "Do not expect ordinary heap or stack writes in a child to appear in its parent. Do not keep an unused pipe write descriptor open while waiting for EOF. A read does not have to deliver the entire message. Native POSIX APIs are not ISO C or guaranteed on every C host.",
        "prediction": "Predict the parent value, four bytes and exit status independently.",
        "question": "What communicates the four bytes to the parent?",
        "choices": [
          "The child assignment to private_value",
          "The kernel-managed pipe",
          "A promised child-first schedule"
        ],
        "answer": 1,
        "why": "The processes have separate ordinary objects; file descriptors reference a pipe that carries the bytes.",
        "tryit": "Change \"C17!\" to \"C23?\" and the success status from 7 to 9. Predict parent=3 bytes=4 message=C23? child_status=9. In Browser Linux edit native/examples/os-processes-1/main.c, then run make example EXAMPLE=os-processes-1 RUN_ONLY=1.",
        "input": "",
        "runtime": "native",
        "exampleTable": {
          "caption": "Three independent observations",
          "headings": [
            "Observation",
            "Source",
            "Expected"
          ],
          "rows": [
            [
              "Parent value",
              "Parent local object",
              "3"
            ],
            [
              "Message",
              "Pipe bytes",
              "C17!"
            ],
            [
              "Status",
              "waitpid and WEXITSTATUS",
              "7"
            ]
          ]
        }
      },
      "2": {
        "intro": "exec replaces the calling process image on success; waitpid observes termination, not successful replacement by itself.",
        "explanation": "The child calls execl with the exact executable path supplied by the local test invocation and one fixed argument. That argument selects the bounded child-demo branch of the same program, so no shell command or external target is involved. A successful exec never returns to the old child code. If exec returns, the child uses _exit(127); it does not accidentally continue the parent path or flush inherited stdio buffers. The parent retries an interrupted wait, checks normal termination and compares the resulting code to the expected child-demo result. A collected status alone does not prove that arbitrary programs ran successfully: 127 is a convention for this particular failure path, not a universal proof about an unknown program. Run the compiled executable by its path, as the documented example command does.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <errno.h>\n#include <stdio.h>\n#include <string.h>\n#include <sys/wait.h>\n#include <unistd.h>\n\nint main(int argc, char **argv) {\n    if (argc == 2 && strcmp(argv[1], \"child-demo\") == 0)\n        return 9;\n    if (argc != 1) return 2;\n    pid_t child = fork();\n    if (child == -1) return 3;\n    if (child == 0) {\n        execl(argv[0], argv[0], \"child-demo\", (char *)0);\n        _exit(127);\n    }\n    int status;\n    pid_t waited;\n    do { waited = waitpid(child, &status, 0); } while (waited == -1 && errno == EINTR);\n    if (waited != child || !WIFEXITED(status)) return 4;\n    int result = WEXITSTATUS(status);\n    printf(\"child_status=%d exec_demo_ok=%d\\n\", result, result == 9);\n    return result == 9 ? 0 : 5;\n}\n",
        "expected": "child_status=9 exec_demo_ok=1",
        "walkthrough": "fork creates a child which replaces its image with the same bounded executable and argument. The new program returns 9. The parent verifies the child exited normally, extracts 9 and returns success only for that expected code. The failure adapter in the checker uses the directory / as the exec pathname, which cannot be executed as a regular program; the parent reports 127 and returns failure.",
        "pitfall": "Do not pass arbitrary strings through a shell or treat a successful fork as a successful exec. The success branch of execl does not return. A failed wait or signal termination must not be decoded as a normal exit.",
        "prediction": "Which status will the parent print, and does the old child continue after successful exec?",
        "question": "Why is _exit(127) immediately after execl in the child?",
        "choices": [
          "The line runs only when the exec call returns with failure",
          "It runs after the new image exits",
          "It restarts the parent"
        ],
        "answer": 0,
        "why": "On success exec replaces the process image and does not return. A returning exec indicates failure, so the child terminates explicitly.",
        "tryit": "Change the child-demo return from 9 to 6 and both result == 9 comparisons to result == 6. Predict child_status=6 exec_demo_ok=1, then run only the edited example in Browser Linux.",
        "input": "",
        "runtime": "native"
      }
    }
  },
  "os-fd-io": {
    "intro": "POSIX descriptors are integer handles for open resources; C stdio streams are library objects that may buffer I/O. A successful read or write can transfer fewer bytes than requested. Learn to count progress, distinguish EOF from error, and preserve partial results. The first example uses a real local pipe; the second uses an explicitly scripted write adapter to exercise results that ordinary small writes may not reliably produce. Both use POSIX types and run in Browser Linux or a supported native POSIX host.",
    "outcomes": [
      "Track descriptor ownership and distinguish EOF, errors and short reads.",
      "Use actual bounded reads and count bytes before interpreting the result.",
      "Retry interruption without losing progress; report partial transfer and stop on zero write."
    ],
    "practicePlan": {
      "goal": "Defend a bounded byte-transfer contract with independent output and failure checks.",
      "tasks": [
        "Predict the real pipe output, including the minimum number of positive reads.",
        "Edit the four message bytes and compare the actual result with your independently written line.",
        "Run the scripted write example and explain every return, including the interrupted call, partial error and zero progress.",
        "Use the independent checker for actual short reads, EOF/error and scripted failure cases."
      ],
      "checks": [
        "A zero read is EOF for this nonempty request, not a successful byte transfer.",
        "Only positive counts advance the offset; the first error preserves the number already transferred.",
        "The scripted write adapter models outcomes; it does not demonstrate an actual OS interrupt."
      ],
      "example": "os-fd-io-1",
      "command": "python3 tools/check_os_fd_io.py --compiler gcc"
    },
    "topics": {
      "1": {
        "intro": "A descriptor identifies an open resource; a short positive read is not EOF.",
        "explanation": "Read <a href=\"#/manual/read.2\">read(2)</a> in the bundled manual. POSIX read returns a signed count: positive bytes transferred, zero for EOF on this nonempty pipe request, or -1 on error with errno set. The requested count here is at most two; four bytes therefore require at least two positive reads. A smaller positive result advances by that count, not the requested count. The write end is closed after transferring the four bytes; with no other writer, the reader can observe EOF. Each descriptor has a clear owner; the program attempts to close acquired descriptors on success and failure, reporting close failure on the normal completion path. An ISO C FILE stream is a library object with its own buffering and state; successful POSIX fdopen associates a descriptor with a stream, and fclose closes its associated descriptor on success. Do not mix stream and descriptor I/O without handling their coordination rules.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <errno.h>\n#include <stdio.h>\n#include <string.h>\n#include <unistd.h>\n\nstatic int write_frame(int fd, const char *data, size_t size) {\n    size_t done = 0;\n    while (done < size) {\n        ssize_t n = write(fd, data + done, size - done);\n        if (n < 0 && errno == EINTR) continue;\n        if (n <= 0) return 0;\n        done += (size_t)n;\n    }\n    return 1;\n}\nint main(void) {\n    int ends[2];\n    const char payload[] = \"C17!\";\n    if (pipe(ends) == -1) return 1;\n    int ok = write_frame(ends[1], payload, sizeof payload - 1);\n    if (close(ends[1]) == -1 || !ok) {\n        close(ends[0]);\n        return 2;\n    }\n    char received[4], extra;\n    size_t done = 0, calls = 0;\n    while (done < sizeof received) {\n        size_t remaining = sizeof received - done;\n        size_t request = remaining < 2 ? remaining : 2;\n        ssize_t n = read(ends[0], received + done, request);\n        if (n < 0 && errno == EINTR) continue;\n        if (n < 0) { close(ends[0]); return 3; }\n        if (n == 0) { close(ends[0]); return 4; }\n        done += (size_t)n;\n        ++calls;\n    }\n    ssize_t end;\n    do { end = read(ends[0], &extra, 1); } while (end < 0 && errno == EINTR);\n    if (close(ends[0]) == -1 || end != 0) return 5;\n    if (memcmp(received, payload, sizeof received) != 0) return 6;\n    printf(\"bytes=%zu message=%.4s at_least_two_reads=%d eof=%d\\n\",\n           done, received, calls >= 2, end == 0);\n    return 0;\n}\n",
        "expected": "bytes=4 message=C17! at_least_two_reads=1 eof=1",
        "walkthrough": "The small bounded write finishes before the first read. The reader requests no more than two bytes per call, retries EINTR and checks each positive count. EOF before all four bytes is a truncated frame; EOF after the four bytes confirms the exact length. This four-byte run demonstrates bounded multiple reads, not necessarily a positive result shorter than its request. The printed boolean is stable even if actual positive reads split differently. The independent checker also uses a three-byte truncated frame with two-byte requests, observes a short positive return and requires rejection at EOF.",
        "pitfall": "Do not assume one read fills a buffer or that zero means a temporary error. Do not interpret a negative ssize_t as size_t before checking it. Do not use an uninitialized or closed descriptor. The small pipe fixture does not imply every large blocking write can finish before a reader starts.",
        "prediction": "Predict the four bytes and whether at least two positive reads and final EOF will be observed.",
        "question": "What should happen after a positive read smaller than the requested count?",
        "choices": [
          "Advance by the actual count and continue",
          "Treat it as EOF",
          "Advance by the requested size"
        ],
        "answer": 0,
        "why": "The returned number is the count actually transferred. Only zero on this nonempty request indicates EOF.",
        "tryit": "Change \"C17!\" to \"C23?\" and predict bytes=4 message=C23? at_least_two_reads=1 eof=1. Edit native/examples/os-fd-io-1/main.c in Browser Linux and run make example EXAMPLE=os-fd-io-1 RUN_ONLY=1.",
        "runtime": "native",
        "input": "",
        "exampleTable": {
          "caption": "Read outcomes for a nonempty pipe request",
          "headings": [
            "Return",
            "Meaning",
            "Action"
          ],
          "rows": [
            [
              "Positive",
              "Bytes transferred",
              "Advance by actual count"
            ],
            [
              "0",
              "EOF",
              "Stop; reject an incomplete frame"
            ],
            [
              "-1, EINTR",
              "Interrupted before transfer",
              "Retry with unchanged offset"
            ],
            [
              "-1, other error",
              "Failure",
              "Close owned descriptor and report failure"
            ]
          ]
        }
      },
      "2": {
        "intro": "A partial write accepts some bytes even if a later call fails.",
        "explanation": "A real POSIX write may return a positive short count, or -1 with errno such as EINTR before transferring bytes. Retry interruption at the same offset; advance only after a positive count. Return the completed count on other failures so callers do not blindly repeat bytes that were already transferred. A zero result for a nonempty request cannot advance this loop, so the wrapper reports EIO rather than spinning. The example uses a finite scripted sink, not an observed physical I/O device: -1 in its script means return -1 with EINTR, -2 means return -1 with EIO, and nonnegative steps are positive byte counts or zero. A real sink could call write with its owned descriptor; this adapter copies only the accepted bytes into a bounded array and records call counts. The script is finite and rejects excess requests. An interrupted call may be retried; indefinite interruption or nonblocking EAGAIN needs a caller policy, not a busy retry loop.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <errno.h>\n#include <stdio.h>\n#include <string.h>\n#include <sys/types.h>\n\ntypedef ssize_t (*Sink)(void *, const char *, size_t);\nstruct Result { size_t done; int error; };\n\nstatic struct Result write_all(Sink sink, void *context,\n                               const char *data, size_t size) {\n    size_t done = 0;\n    while (done < size) {\n        ssize_t n = sink(context, data + done, size - done);\n        if (n < 0) {\n            int error = errno;\n            if (error == EINTR) continue;\n            return (struct Result){done, error};\n        }\n        if (n == 0 || (size_t)n > size - done)\n            return (struct Result){done, EIO};\n        done += (size_t)n;\n    }\n    return (struct Result){done, 0};\n}\n\nstruct Script {\n    const int *steps;\n    size_t length, calls, used;\n    char observed[4];\n};\nstatic ssize_t scripted_write(void *context, const char *data, size_t size) {\n    struct Script *s = context;\n    size_t i = s->calls++;\n    if (i >= s->length) { errno = EIO; return -1; }\n    int step = s->steps[i];\n    if (step < 0) {\n        errno = step == -1 ? EINTR : EIO;\n        return -1;\n    }\n    if ((size_t)step > size || (size_t)step > sizeof s->observed - s->used) {\n        errno = EIO;\n        return -1;\n    }\n    memcpy(s->observed + s->used, data, (size_t)step);\n    s->used += (size_t)step;\n    return step;\n}\nstatic void example(const char *label, const int *steps, size_t count) {\n    struct Script s = {.steps = steps, .length = count};\n    const char payload[] = \"C17!\";\n    struct Result r = write_all(scripted_write, &s, payload, sizeof payload - 1);\n    printf(\"%s done=%zu bytes=%.*s failed=%d calls=%zu\\n\",\n           label, r.done, (int)s.used, s.observed, r.error != 0, s.calls);\n}\nint main(void) {\n    const int interrupted[] = {1, -1, 2, 1};\n    const int partial[] = {2, -2};\n    const int zero[] = {0};\n    example(\"interrupted\", interrupted, sizeof interrupted / sizeof interrupted[0]);\n    example(\"partial\", partial, sizeof partial / sizeof partial[0]);\n    example(\"zero\", zero, sizeof zero / sizeof zero[0]);\n    return 0;\n}\n",
        "expected": "interrupted done=4 bytes=C17! failed=0 calls=4\npartial done=2 bytes=C1 failed=1 calls=2\nzero done=0 bytes= failed=1 calls=1",
        "walkthrough": "The first script accepts one byte, reports EINTR without copying anything, then accepts two and one. The second accepts two bytes before reporting EIO; the returned offset stays two. The third returns zero on its first call, so the result reports zero progress and failure. The printed bytes come from the independent bounded sink, not the input pointer or the requested size. The failed boolean reports failure, not the exact error identity; the checker separately compares Result.error to symbolic error constants including a distinct non-EINTR error.",
        "pitfall": "Do not restart a partial write from byte zero or count an interrupted or zero-progress call as success. Do not mistake this finite scripted adapter for an actual kernel interrupt, storage durability or proof of a device performance property.",
        "prediction": "Predict completed bytes, calls and failure for all three scripts. Which case leaves two bytes accepted?",
        "question": "What does a later EIO after two accepted bytes mean to the caller?",
        "choices": [
          "No bytes could have been transferred",
          "Two bytes were accepted; report partial progress and failure",
          "The entire buffer was written"
        ],
        "answer": 1,
        "why": "A later failure does not undo positive counts already returned by earlier calls.",
        "tryit": "Edit the example payload from \"C17!\" to \"C23?\". Predict the complete message and partial bytes C2, with the same done/failure/call counts. Run only the edited example and compare the three lines.",
        "runtime": "native",
        "input": ""
      }
    }
  },
  "threads": {
    "intro": "Start POSIX workers using live argument objects, join before reading results, and distinguish concurrency, parallelism and a logical lost update. Threads in one process share its address space; this chapter exercises threads, not process creation or interprocess communication. These native Linux examples verify completed work without claiming simultaneous scheduling or deliberately executing an ordinary C data race.",
    "outcomes": [
      "Keep worker arguments alive until joined.",
      "Use synchronization for shared mutable state.",
      "Reproduce an interleaving without deliberately executing a C data race."
    ],
    "topics": {
      "1": {
        "intro": "Concurrency means multiple activities may be in progress. Parallelism means work actually executes simultaneously; a concurrent program may run on one CPU.",
        "explanation": "Each worker receives the address of a different initialized Job, with input 1, 2, 3 or 4. Workers write only their own result; main does not read it until pthread_join for that worker succeeds. The order in which main prints rows is the loop order, not worker scheduling order. These bounded products and the total fit int. The CHECK macro reports a nonzero pthread return code and terminates this small demonstration process; production code needs a partial-start cleanup policy. Compare the hardware-context model below: the same logical results can finish in different invented schedules, but neither the model nor the joined C output measures physical parallelism.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\ntypedef struct { int input, result; } Job;\n\nvoid *twice_job(void *arg) {\n    Job *job = arg;\n    job->result = job->input * 2;\n    return NULL;\n}\n\nint main(void) {\n    pthread_t threads[4];\n    Job jobs[4];\n    for (int i = 0; i < 4; ++i) {\n        jobs[i] = (Job){i + 1, 0};\n        CHECK(pthread_create(&threads[i], NULL, twice_job, &jobs[i]));\n    }\n    int joined = 0, sum = 0;\n    for (int i = 0; i < 4; ++i) {\n        CHECK(pthread_join(threads[i], NULL));\n        ++joined;\n        sum += jobs[i].result;\n        printf(\"job=%d input=%d result=%d\\n\", i, jobs[i].input, jobs[i].result);\n    }\n    printf(\"joined=%d sum=%d\\n\", joined, sum);\n    return 0;\n}\n",
        "expected": "job=0 input=1 result=2\njob=1 input=2 result=4\njob=2 input=3 result=6\njob=3 input=4 result=8\njoined=4 sum=20",
        "walkthrough": "Create the four Job objects and start their workers, then join in array index order. The actual printed job rows show inputs and results 1→2, 2→4, 3→6 and 4→8. The running sum reaches 20 regardless of worker scheduling.",
        "pitfall": "The creation and join operations have overhead. Four completed worker results do not establish four CPUs, simultaneous execution, worker completion order or speedup. Benchmark a stated workload separately.",
        "question": "Do joined= and sum= establish that the worker threads executed simultaneously?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "Joined results establish completed work, not simultaneous scheduling.",
        "tryit": "In Browser Linux select native/examples/threads-1/main.c. Change (Job){i + 1, 0} to (Job){i + 2, 0}. Run edited source in Linux; the four inputs become 2,3,4,5, results 4,6,8,10 and sum=28. joined stays 4. Explain why print order stays the same even if scheduling differs.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "exampleTable": {
          "caption": "Starter rows printed after each corresponding join; running sum derived from the source, not printed per row",
          "headings": [
            "Job index",
            "Input",
            "Result",
            "Running sum"
          ],
          "rows": [
            [
              "0",
              "1",
              "2",
              "2"
            ],
            [
              "1",
              "2",
              "4",
              "6"
            ],
            [
              "2",
              "3",
              "6",
              "12"
            ],
            [
              "3",
              "4",
              "8",
              "20"
            ]
          ]
        }
      },
      "2": {
        "intro": "Worker arguments and result storage must outlive every access. Returning from a scope can invalidate pointers even when the thread still runs.",
        "explanation": "job has automatic storage in main and remains alive during creation, worker access and join. pthread_create receives &job, not a copy of the object. The worker borrows that pointer, reads stable input and writes result; successful pthread_join synchronizes its completed writes with main's subsequent read. No heap allocation or transfer occurs. Passing an address to a thread never extends the object's lifetime.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\ntypedef struct { int input, result; } Job;\n\nvoid *twice_job(void *arg) {\n    Job *job = arg;\n    job->result = job->input * 2;\n    return NULL;\n}\n\nint main(void) {\n    Job job = {21, 0};\n    pthread_t thread;\n    CHECK(pthread_create(&thread, NULL, twice_job, &job));\n    CHECK(pthread_join(thread, NULL));\n    printf(\"input=%d result=%d\\n\", job.input, job.result);\n    return 0;\n}\n",
        "expected": "input=21 result=42",
        "walkthrough": "main initializes {21,0}, creates one worker, joins it, then reads the completed result 42. The dependency diagram is an ordering model, not a recording of time spent waiting.",
        "pitfall": "Detaching a worker does not extend the lifetime of its borrowed argument. If a worker can outlive main's scope, design a longer-lived owner and a completion or ownership-transfer protocol. Never use a pointer after its object lifetime ends.",
        "question": "A caller passes an automatic Job with input 13 to the same doubling worker. Creation succeeds. When is reading its completed result 26 justified?",
        "choices": [
          "After a successful join while the object remains alive",
          "As soon as pthread_create returns",
          "As soon as the pointer is copied to the worker argument"
        ],
        "answer": 0,
        "why": "Creation does not establish worker completion or extend the object lifetime. Successful join orders the completed writes before main reads result, so the doubled value is 26.",
        "tryit": "Select native/examples/threads-2/main.c in Browser Linux. Change Job job = {21, 0} to {12, 0}; run edited source. Expect input=12 result=24. Point to the statement that establishes completed worker access before main reads result.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "prediction": "Revisit the worker lifetime before a coordinator task: if an initialized Job has input 13 and result 0, what result can main read after a successful join? Why is creation alone not enough?",
        "delayedRetrieval": true
      },
      "3": {
        "intro": "Conflicting accesses target the same memory location and at least one modifies it. A C data race occurs when conflicting accesses are in different threads, at least one is non-atomic, and neither happens before the other. A logical lost update can occur even when every access is synchronized.",
        "explanation": "Happens-before is an ordering guarantee: the initialization before a successful pthread_create is visible to the worker, its completed accesses precede a successful join return, and an unlock synchronizes protected work with a later acquisition of the same mutex. The mutex permits one holder of the protected region at a time. The two-party barrier waits for both workers; it is a rendezvous, not mutual exclusion. Both runs begin with independently initialized Experiment objects. In the split run each worker reads value under gate, unlocks and reaches the barrier. Both therefore hold the local copy zero before either writes. The first locked write stores the increment using the still-current zero; the second stores the same increment using a stale zero, losing the first update. In the whole run both reach the barrier before the protected read-modify-write; the lock serializes complete increments. Every worker access to the shared value uses the same mutex. main reads only after both joins, then destroys the synchronization objects. The immutable policy and increment are initialized before creation. The included <a href=\"#/manual/printf.3\">printf(3)</a> ATTRIBUTES row says MT-Safe locale for the listed formatting interfaces; it describes a Linux library contract, not every C library. That does not order writes to the same caller-owned character array, guarantee the ordering of output, or make two separate calls one application operation. Keep locale settings stable during worker execution. In the <a href=\"#/reference/manual-attributes\">offline attributes(7) note</a>, open the Part 8 exercise: each worker formats into its own Job message array, then shares one mutex across the complete log record.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\ntypedef struct {\n    pthread_mutex_t gate;\n    pthread_barrier_t barrier;\n    int value, increment;\n    bool whole;\n} Experiment;\n\nvoid *update(void *arg) {\n    Experiment *e = arg;\n    int copy = 0;\n    if (!e->whole) {\n        CHECK(pthread_mutex_lock(&e->gate));\n        copy = e->value;\n        CHECK(pthread_mutex_unlock(&e->gate));\n    }\n    int result = pthread_barrier_wait(&e->barrier);\n    if (result != 0 && result != PTHREAD_BARRIER_SERIAL_THREAD) exit(1);\n    CHECK(pthread_mutex_lock(&e->gate));\n    if (e->whole) e->value += e->increment;\n    else e->value = copy + e->increment;\n    CHECK(pthread_mutex_unlock(&e->gate));\n    return NULL;\n}\n\nint run_updates(bool whole, int increment) {\n    Experiment e;\n    e.value = 0; e.increment = increment; e.whole = whole;\n    CHECK(pthread_mutex_init(&e.gate, NULL));\n    CHECK(pthread_barrier_init(&e.barrier, NULL, 2));\n    pthread_t a, b;\n    CHECK(pthread_create(&a, NULL, update, &e));\n    CHECK(pthread_create(&b, NULL, update, &e));\n    CHECK(pthread_join(a, NULL));\n    CHECK(pthread_join(b, NULL));\n    int final = e.value;\n    CHECK(pthread_barrier_destroy(&e.barrier));\n    CHECK(pthread_mutex_destroy(&e.gate));\n    return final;\n}\n\nint main(void) {\n    int increment = 1;\n    int split = run_updates(false, increment);\n    int whole = run_updates(true, increment);\n    printf(\"separate=%d whole=%d expected=%d\\n\", split, whole, 2 * increment);\n    return 0;\n}\n",
        "expected": "separate=1 whole=2 expected=2",
        "walkthrough": "The split run prints 1 for two attempts of +1; whole prints 2. The barrier schedules the dependency (both initial snapshots complete) but not the order in which the workers later acquire the lock. The displayed table is one permitted ordering with equivalent final value if A and B are interchanged.",
        "pitfall": "Race-free individual reads and writes do not guarantee the application operation is indivisible. Do not remove locks: ordinary C conflicting unsynchronized non-atomic access can have undefined behavior. Do not try an ordinary unsynchronized shared-array write to demonstrate a problem. Output that looks correct cannot prove thread safety.",
        "question": "Both mutex-protected split reads see zero before either writes; each worker adds 3. Which results follow?",
        "choices": [
          "Split 6, whole 6",
          "Split 3, whole 6",
          "Split 0, whole 3"
        ],
        "answer": 1,
        "why": "Each split write stores the same stale zero plus 3. The whole lock serializes the read-modify-write and therefore reaches 6. All shared accesses remain synchronized; this is a logical lost update, not evidence of an ordinary C data race.",
        "tryit": "In Browser Linux select native/examples/threads-3/main.c. Change increment from 1 to 2 (keep all locks and the barrier). Run edited source: separate=2 whole=4 expected=4. Then restore 1. Explain why both runs are synchronized, yet only whole reaches the expected sum.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "exampleTable": {
          "caption": "One valid ordering in the split run, not a runtime trace",
          "headings": [
            "Stage",
            "Worker A",
            "Worker B",
            "Shared value"
          ],
          "rows": [
            [
              "Before barrier",
              "reads 0 under gate",
              "reads 0 under gate",
              "0"
            ],
            [
              "After both snapshots",
              "writes 1 under gate",
              "waiting for gate / not yet written",
              "1"
            ],
            [
              "Final",
              "done",
              "writes stale 1 under gate",
              "1"
            ],
            [
              "Whole increment run",
              "increments under gate",
              "increments under gate (either order)",
              "2"
            ]
          ]
        },
        "prediction": "Use the existing rendezvous and locks with both increments changed to 3. Predict split and whole totals before looking at the comparison. Why is neither a measurement of scheduling time?",
        "delayedRetrieval": true
      }
    },
    "practicePlan": {
      "goal": "Compare joined results with a deterministic synchronized lost-update demonstration.",
      "tasks": [
        "Run the supplied threads-1 and threads-2 examples in Browser Linux and explain which argument objects remain alive until the corresponding successful joins.",
        "Run make example EXAMPLE=threads-3 CC=gcc. The same program executes both split and whole increment paths; repeat with CC=clang. Explain the output, not the scheduler order.",
        "Edit increment from 1 to 2 using Run edited source in Linux; expect separate=2 whole=4 expected=4. Restore the starter.",
        "Run make check-examples PART=8 in Browser Linux. Keep all synchronization; the logical lost-update model must never rely on an ordinary data race."
      ],
      "checks": [
        "Every worker uses its live argument; main reads result only after successful join.",
        "Both barrier and mutex objects are initialized before thread creation and destroyed only after both joins.",
        "Compare the split and whole results and distinguish a possible displayed ordering, actual joined output, and unmeasured parallel speedup."
      ],
      "example": "threads-3",
      "command": "make check-examples PART=8"
    }
  },
  "coordination": {
    "intro": "Learn a minimal condition-variable handoff before a bounded queue. Check predicates under one mutex, wait and reacquire before rechecking, then deliberately close and drain the queue. Use a consistent lock order without executing a deadlock. The examples use native POSIX synchronization.",
    "outcomes": [
      "Wait in predicate loops and recheck after waking.",
      "Apply backpressure without losing FIFO data.",
      "Adopt a consistent lock order and an explicit fairness policy."
    ],
    "topics": {
      "1": {
        "intro": "Start with one item and one condition variable instead of a full queue. The protected ready flag, not a notification itself, says when the item is available.",
        "explanation": "The worker holds gate and checks ready in a while loop. When false, it sets waiting under the same lock, broadcasts changed to release main's handshake wait, then pthread_cond_wait atomically releases gate while waiting and reacquires it before returning. main waits for waiting to become true; because main must acquire gate, the worker has entered its wait before main can publish payload=21 and ready=true. main signals and unlocks, the worker rechecks ready under gate and computes result=42. A wake alone cannot replace either predicate. Successful join orders the result read and permits destruction. In <a href=\"#/reference/manual-attributes\">the Part 8 logging exercise</a>, the same ownership rule applies to a different invariant: a shared log record consists of prefix, message and newline, so every writer holds the same mutex across all three calls. The mutex controls interleaving, not whether a write succeeds or is durable. The reader inspects the log only after joining both writers.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\npthread_mutex_t gate = PTHREAD_MUTEX_INITIALIZER;\npthread_cond_t changed = PTHREAD_COND_INITIALIZER;\nbool waiting, ready;\nint payload, result;\n\nvoid *consume_one(void *unused) {\n    (void)unused;\n    CHECK(pthread_mutex_lock(&gate));\n    while (!ready) {\n        waiting = true;\n        CHECK(pthread_cond_broadcast(&changed));\n        CHECK(pthread_cond_wait(&changed, &gate));\n    }\n    result = payload * 2;\n    CHECK(pthread_mutex_unlock(&gate));\n    return NULL;\n}\n\nint main(void) {\n    pthread_t consumer;\n    CHECK(pthread_create(&consumer, NULL, consume_one, NULL));\n    CHECK(pthread_mutex_lock(&gate));\n    while (!waiting) CHECK(pthread_cond_wait(&changed, &gate));\n    payload = 21;\n    ready = true;\n    CHECK(pthread_cond_signal(&changed));\n    CHECK(pthread_mutex_unlock(&gate));\n    CHECK(pthread_join(consumer, NULL));\n    printf(\"wait_entered=%d result=%d\\n\", waiting, result);\n    CHECK(pthread_cond_destroy(&changed));\n    CHECK(pthread_mutex_destroy(&gate));\n    return 0;\n}\n",
        "expected": "wait_entered=1 result=42",
        "walkthrough": "waiting is a small demonstration handshake, separate from the ready predicate that protects the actual payload. Both threads use while, not if, because a wait may return without the predicate becoming true. The output proves the worker entered the waiting path and computed the supplied result; it does not measure wait time, wake count or fairness.",
        "pitfall": "Do not hold the mutex and busy-wait for a flag that another thread needs that mutex to change. Do not rely on a notification as a stored item. A nonzero pthread result terminates this small demonstration process; a production owner needs cleanup and cancellation policies.",
        "question": "A consumer wakes, reacquires gate, and sees ready is false. The producer has not published payload 9. What is correct?",
        "choices": [
          "Double the current payload and publish 18",
          "Assume a signal means the predicate is true",
          "Wait again in the while loop; only consume after ready is true"
        ],
        "answer": 2,
        "why": "A wakeup is not publication. The worker rechecks the protected predicate while holding gate. Once payload 9 and ready are published and observed, the result is 18; no schedule is inferred.",
        "tryit": "In Browser Linux select native/examples/coordination-1/main.c. Change payload = 21 to payload = 12; run edited source: wait_entered=1 result=24. Keep both while loops and all synchronization. Explain why the ready flag, not waiting, permits the worker to consume.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "exampleTable": {
          "caption": "One permitted handoff; ordering constraints, not a scheduler trace",
          "headings": [
            "Stage",
            "Consumer",
            "main"
          ],
          "rows": [
            [
              "Initial",
              "ready=false, holds gate",
              "waiting=false"
            ],
            [
              "Handshake",
              "waiting=true; enters wait and releases gate",
              "acquires gate, observes waiting"
            ],
            [
              "Publication",
              "may wake, reacquires gate",
              "payload=21; ready=true; signal; unlock"
            ],
            [
              "Completion",
              "rechecks ready; result=42; returns",
              "joins; reads result"
            ]
          ]
        },
        "prediction": "Repeat the publication example in your head with payload 9. Predict the result after ready becomes true under the lock. If changed signals while ready is still false, what must the worker do?",
        "delayedRetrieval": true
      },
      "2": {
        "intro": "Add a bounded ring queue now that the single item handoff is understood. A producer may wait for space; a consumer may wait for an item. Closing changes both predicates.",
        "explanation": "queue.h defines the four slots, live head/count, closed flag, mutex and two conditions. queue.c contains the actual enqueue, dequeue, close and lifetime operations. Under lock, offer waits while full and open, rejects every closed queue, and signals ready after adding. take waits while empty and open, returns false without writing output if empty and closed, otherwise removes the head and signals space. Close marks closed and broadcasts both conditions even if close is repeated. Already queued items remain available. Initialize before use and destroy after all users join. main.c uses one producer and one consumer, checks every actual received ID against 1 through 8, not merely count and sum. A separate closed-nonempty fixture tests rejection, draining, and output retention. Compare the NUMA placement model below: the same queue contract can be correct with different modeled page homes and remote access counts; actual placement is not observed by this C program.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nenum { WORK_ITEMS = 8 };\ntypedef struct {\n    WorkQueue *queue;\n    int ids[WORK_ITEMS];\n    size_t count;\n    long sum;\n} Work;\n\nvoid *produce(void *arg) {\n    Work *w = arg;\n    for (int i = 1; i <= WORK_ITEMS; ++i)\n        if (!offer_work(w->queue, i)) return NULL;\n    close_work(w->queue);\n    return NULL;\n}\nvoid *consume(void *arg) {\n    Work *w = arg;\n    int value;\n    while (take_work(w->queue, &value)) {\n        if (w->count == WORK_ITEMS) exit(1);\n        w->ids[w->count++] = value;\n        w->sum += value;\n    }\n    return NULL;\n}\nint main(void) {\n    WorkQueue q; init_work(&q);\n    Work work = {.queue = &q};\n    pthread_t producer, consumer;\n    CHECK(pthread_create(&consumer, NULL, consume, &work));\n    CHECK(pthread_create(&producer, NULL, produce, &work));\n    CHECK(pthread_join(producer, NULL));\n    CHECK(pthread_join(consumer, NULL));\n    bool fifo = work.count == WORK_ITEMS;\n    printf(\"ids=\");\n    for (size_t i = 0; i < work.count; ++i) {\n        printf(\"%s%d\", i ? \",\" : \"\", work.ids[i]);\n        if (work.ids[i] != (int)i + 1) fifo = false;\n    }\n    printf(\"\\ncapacity=%d received=%zu fifo=%d sum=%ld\\n\", WORK_CAP, work.count, fifo, work.sum);\n    destroy_work(&q);\n\n    init_work(&q);\n    if (!offer_work(&q, 11)) return 1;\n    close_work(&q); close_work(&q);\n    bool rejected = !offer_work(&q, 22);\n    int out = 77;\n    bool drained = take_work(&q, &out) && out == 11;\n    out = 77;\n    bool empty_preserved = !take_work(&q, &out) && out == 77;\n    printf(\"closed_offer_rejected=%d drained=%d empty_preserved=%d\\n\", rejected, drained, empty_preserved);\n    destroy_work(&q);\n    return 0;\n}\n",
        "expected": "ids=1,2,3,4,5,6,7,8\ncapacity=4 received=8 fifo=1 sum=36\nclosed_offer_rejected=1 drained=1 empty_preserved=1",
        "walkthrough": "The producer admits eight values in order and closes. The consumer records each value until closed-and-empty. Main joins both, prints all eight IDs and verifies FIFO, then tests an independently initialized one-item queue: close twice, reject another offer, drain 11 and reject an empty take while retaining 77. Whether either thread had to wait in the first run depends on scheduling.",
        "pitfall": "A notification may arrive before a waiter begins or may wake a thread whose predicate is still false. The state under lock is the source of truth. Equal count and sum alone do not prove all IDs arrived once and in order. The queue itself is not a starvation or cancellation guarantee.",
        "question": "A queue closes with admitted items 6 then 9. Which sequence follows its take contract?",
        "choices": [
          "Take 6 then 9; empty closed take fails and preserves 77",
          "All takes fail immediately on close",
          "Take 9 then 6; empty closed take writes zero"
        ],
        "answer": 0,
        "why": "Close prevents new offers but does not discard admitted items. The consumer drains FIFO, then closed-and-empty returns false without changing its caller output. The result does not reveal wait counts or fairness.",
        "tryit": "In Browser Linux select native/examples/coordination-2/queue.h, change WORK_CAP = 4 to 3 and run edited source. Expect capacity=3, the same ordered IDs, fifo=1, sum=36, and all shutdown flags 1. Try capacity=1 separately; don't use zero capacity. Explain why a full open queue waits and a closed full queue rejects.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nenum { WORK_ITEMS = 8 };\ntypedef struct {\n    WorkQueue *queue;\n    int ids[WORK_ITEMS];\n    size_t count;\n    long sum;\n} Work;\n\nvoid *produce(void *arg) {\n    Work *w = arg;\n    for (int i = 1; i <= WORK_ITEMS; ++i)\n        if (!offer_work(w->queue, i)) return NULL;\n    close_work(w->queue);\n    return NULL;\n}\nvoid *consume(void *arg) {\n    Work *w = arg;\n    int value;\n    while (take_work(w->queue, &value)) {\n        if (w->count == WORK_ITEMS) exit(1);\n        w->ids[w->count++] = value;\n        w->sum += value;\n    }\n    return NULL;\n}\nint main(void) {\n    WorkQueue q; init_work(&q);\n    Work work = {.queue = &q};\n    pthread_t producer, consumer;\n    CHECK(pthread_create(&consumer, NULL, consume, &work));\n    CHECK(pthread_create(&producer, NULL, produce, &work));\n    CHECK(pthread_join(producer, NULL));\n    CHECK(pthread_join(consumer, NULL));\n    bool fifo = work.count == WORK_ITEMS;\n    printf(\"ids=\");\n    for (size_t i = 0; i < work.count; ++i) {\n        printf(\"%s%d\", i ? \",\" : \"\", work.ids[i]);\n        if (work.ids[i] != (int)i + 1) fifo = false;\n    }\n    printf(\"\\ncapacity=%d received=%zu fifo=%d sum=%ld\\n\", WORK_CAP, work.count, fifo, work.sum);\n    destroy_work(&q);\n\n    init_work(&q);\n    if (!offer_work(&q, 11)) return 1;\n    close_work(&q); close_work(&q);\n    bool rejected = !offer_work(&q, 22);\n    int out = 77;\n    bool drained = take_work(&q, &out) && out == 11;\n    out = 77;\n    bool empty_preserved = !take_work(&q, &out) && out == 77;\n    printf(\"closed_offer_rejected=%d drained=%d empty_preserved=%d\\n\", rejected, drained, empty_preserved);\n    destroy_work(&q);\n    return 0;\n}\n",
          "queue.h": "#ifndef CF_WORK_QUEUE_H\n#define CF_WORK_QUEUE_H\n#include <pthread.h>\n#include <stdbool.h>\n#include <stddef.h>\n\nenum { WORK_CAP = 4 };\n_Static_assert(WORK_CAP > 0, \"queue capacity must be positive\");\ntypedef struct {\n    int data[WORK_CAP];\n    size_t head, count;\n    bool closed;\n    pthread_mutex_t lock;\n    pthread_cond_t ready, space;\n} WorkQueue;\n\nvoid init_work(WorkQueue *q);\nbool offer_work(WorkQueue *q, int value);\nbool take_work(WorkQueue *q, int *out);\nvoid close_work(WorkQueue *q);\nvoid destroy_work(WorkQueue *q);\n#endif\n",
          "queue.c": "#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nvoid init_work(WorkQueue *q) {\n    q->head = q->count = 0; q->closed = false;\n    CHECK(pthread_mutex_init(&q->lock, NULL));\n    CHECK(pthread_cond_init(&q->ready, NULL));\n    CHECK(pthread_cond_init(&q->space, NULL));\n}\nbool offer_work(WorkQueue *q, int value) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (q->count == WORK_CAP && !q->closed)\n        CHECK(pthread_cond_wait(&q->space, &q->lock));\n    if (q->closed) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    q->data[(q->head + q->count) % WORK_CAP] = value;\n    ++q->count;\n    CHECK(pthread_cond_signal(&q->ready));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nbool take_work(WorkQueue *q, int *out) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (!q->count && !q->closed)\n        CHECK(pthread_cond_wait(&q->ready, &q->lock));\n    if (!q->count) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    *out = q->data[q->head];\n    q->head = (q->head + 1) % WORK_CAP;\n    --q->count;\n    CHECK(pthread_cond_signal(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nvoid close_work(WorkQueue *q) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    q->closed = true;\n    CHECK(pthread_cond_broadcast(&q->ready));\n    CHECK(pthread_cond_broadcast(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n}\nvoid destroy_work(WorkQueue *q) {\n    CHECK(pthread_cond_destroy(&q->ready));\n    CHECK(pthread_cond_destroy(&q->space));\n    CHECK(pthread_mutex_destroy(&q->lock));\n}\n"
        },
        "prediction": "Imagine a closed queue with two admitted items 6 and 9 and output initialized to 77. Predict the first two successful takes and a third take after resetting output to 77. Does close discard items?",
        "delayedRetrieval": true
      },
      "3": {
        "intro": "Lock ordering prevents circular wait when every path follows the same global order. It does not by itself guarantee fairness or eliminate every blocking failure.",
        "explanation": "Every worker acquires first_lock, then second_lock, and releases in reverse order. The shared counter is accessed by workers under both locks and by main after all joins. Establish a global ordering of locks; a separate conceptual opposite-order cycle explains why inconsistent order can deadlock, but the program never executes it. Avoid holding a database lock while waiting for queue space or external callbacks that might need that lock. Mutex ordering is not a fairness guarantee.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\npthread_mutex_t first_lock = PTHREAD_MUTEX_INITIALIZER;\npthread_mutex_t second_lock = PTHREAD_MUTEX_INITIALIZER;\nunsigned completed_work;\n\nvoid *ordered_locks(void *unused) {\n    (void)unused;\n    CHECK(pthread_mutex_lock(&first_lock));\n    CHECK(pthread_mutex_lock(&second_lock));\n    ++completed_work;\n    CHECK(pthread_mutex_unlock(&second_lock));\n    CHECK(pthread_mutex_unlock(&first_lock));\n    return NULL;\n}\n\nint main(void) {\n    enum { WORKERS = 2 };\n    pthread_t workers[WORKERS];\n    for (int i = 0; i < WORKERS; ++i)\n        CHECK(pthread_create(&workers[i], NULL, ordered_locks, NULL));\n    for (int i = 0; i < WORKERS; ++i)\n        CHECK(pthread_join(workers[i], NULL));\n    printf(\"completed=%u\\n\", completed_work);\n    CHECK(pthread_mutex_destroy(&first_lock));\n    CHECK(pthread_mutex_destroy(&second_lock));\n    return 0;\n}\n",
        "expected": "completed=2",
        "walkthrough": "Both workers finish using the same order; the joined count is 2. A finite successful run verifies completion of those workers, not deadlock-freedom for an arbitrary program or starvation freedom.",
        "pitfall": "Do not demonstrate deadlock by hanging the course runner; model the wait-for cycle or use a bounded diagnostic test.",
        "question": "Does a global lock order guarantee fairness?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "It addresses circular wait, not every scheduling policy.",
        "tryit": "In Browser Linux select native/examples/coordination-3/main.c, change WORKERS = 2 to 3. Keep the same acquisition and release order. Run edited source: completed=3. The opposite-order cycle is a model only; do not execute it.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ]
      }
    },
    "practicePlan": {
      "goal": "Verify an actual waiting handoff, full FIFO identity and close/drain behavior before designing lock ordering.",
      "tasks": [
        "Run the minimal coordination-1 handoff and edit the payload; explain both predicates and the mutex release/reacquire dependency.",
        "Run coordination-2, compare all eight IDs and all three shutdown flags; change queue.h capacity to 3 and then 1. Restore each draft after testing.",
        "Run coordination-3 with three workers. Draw a lock-order graph for your database: add A → B only when a path holds A while acquiring B; reject cycles without attempting to execute them.",
        "Run python3 tools/check_coordination.py --compiler gcc in Browser Linux. Read native/coordination-checks/README.md and waits.c: the test-only observer records actual condition-wait entry and checks close and predicate satisfaction at capacities 4, 3 and 1. Repeat with --compiler clang when available.",
        "Choose Open Browser Linux and run make check-examples PART=8. Repeat with CC=clang if available."
      ],
      "checks": [
        "The waiting path precedes publication; the worker loops on the ready predicate.",
        "Every admitted ID is received exactly once and in FIFO admission order in this one-producer fixture; closed offers fail and closed-empty take preserves output.",
        "All accesses use the same lock protocol, no synchronization object is destroyed with live users, and a successful finite run does not establish fairness.",
        "The controlled test exercises waiting producer and consumer paths with a real POSIX wait, plus exact draining and preserved output. No sleep or assumed scheduling order is required."
      ],
      "example": "coordination-3",
      "command": "make check-examples PART=8"
    }
  },
  "atomics": {
    "intro": "Use C11/C17 atomics to protect individual shared operations. First compare actual relaxed and sequentially consistent counter totals; then reason about a sequential order and a one-shot release/acquire publication of ordinary data. These bounded POSIX fixtures deliberately avoid ordinary unsynchronized data races. Connect these guarantees to actual compiler instructions and a simplified cache-line ownership model.",
    "outcomes": [
      "Distinguish atomic modification from publication of other data.",
      "Start with sequential consistency for compound reasoning.",
      "Explain acquire/release and why volatile is not synchronization.",
      "Distinguish per-object atomic modification order, target instruction ordering and modeled cache coherence."
    ],
    "topics": {
      "1": {
        "intro": "An atomic read-modify-write updates one atomic object without lost increments. Ordering other objects is a separate requirement.",
        "explanation": "Each run initializes its own atomic counter to zero, gives four workers the same immutable number of increments and order, and joins before loading the total. Both relaxed and sequentially consistent atomic fetch-add operations are indivisible read-modify-write operations on the same object. All increments contribute to that object's atomic modification order; relaxed does not mean a non-atomic read or write. Successful joins establish completion before the final load. This invariant does not show an ordering difference for other objects. A relaxed flag is not enough to publish an ordinary payload; the next lessons treat ordering and publication separately. In the subsequent two-worker comparison, each separate atomic load sees initial zero before the two-party barrier allows either atomic store. Each store writes 1, so the per-object modification order contains initial 0, first store 1, second store 1. No ordinary conflicting access is unsynchronized, but the compound increment loses an update. In the RMW variant both workers first rendezvous, then each fetch-add indivisibly reads its prior value and writes the next: modification order 0,1,2, returned prior values 0 and 1 in whichever thread order. The actual printed prior values are sorted after joins; sorting is not an observed interleaving. Open the embedded cache-line model. Compare alternating and grouped writes to separate atomic objects in one modeled line, then move the second counter to a different line. All joined totals stay correct; only the modeled ownership transfer count changes.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdatomic.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\ntypedef struct {\n    atomic_uint total;\n    unsigned increments;\n    memory_order order;\n} CounterRun;\n\nvoid *increment_counter(void *arg) {\n    CounterRun *run = arg;\n    for (unsigned i = 0; i < run->increments; ++i)\n        atomic_fetch_add_explicit(&run->total, 1, run->order);\n    return NULL;\n}\n\nunsigned joined_counter(memory_order order, unsigned increments) {\n    CounterRun run;\n    atomic_init(&run.total, 0);\n    run.increments = increments;\n    run.order = order;\n    pthread_t threads[4];\n    for (unsigned i = 0; i < 4; ++i)\n        CHECK(pthread_create(&threads[i], NULL, increment_counter, &run));\n    for (unsigned i = 0; i < 4; ++i)\n        CHECK(pthread_join(threads[i], NULL));\n    return atomic_load_explicit(&run.total, memory_order_relaxed);\n}\n\ntypedef struct {\n    atomic_uint total;\n    pthread_barrier_t barrier;\n    bool rmw;\n} PairRun;\ntypedef struct { PairRun *run; unsigned previous; } PairJob;\n\nvoid *pair_worker(void *arg) {\n    PairJob *job=arg; PairRun *run=job->run;\n    unsigned old=0;\n    if(!run->rmw) old=atomic_load_explicit(&run->total,memory_order_relaxed);\n    int result=pthread_barrier_wait(&run->barrier);\n    if(result!=0 && result!=PTHREAD_BARRIER_SERIAL_THREAD) exit(1);\n    if(run->rmw) old=atomic_fetch_add_explicit(&run->total,1,memory_order_relaxed);\n    else atomic_store_explicit(&run->total,old+1,memory_order_relaxed);\n    job->previous=old;\n    return NULL;\n}\nvoid compare_pair(bool rmw) {\n    PairRun run; atomic_init(&run.total,0); run.rmw=rmw;\n    CHECK(pthread_barrier_init(&run.barrier,NULL,2));\n    PairJob jobs[]={{&run,99},{&run,99}};\n    pthread_t a,b;\n    CHECK(pthread_create(&a,NULL,pair_worker,&jobs[0]));\n    CHECK(pthread_create(&b,NULL,pair_worker,&jobs[1]));\n    CHECK(pthread_join(a,NULL)); CHECK(pthread_join(b,NULL));\n    unsigned lo=jobs[0].previous,hi=jobs[1].previous;\n    if(lo>hi){unsigned swap=lo;lo=hi;hi=swap;}\n    printf(\"%s_total=%u %s=%u,%u\\n\",rmw?\"rmw\":\"separate\",\n           atomic_load_explicit(&run.total,memory_order_relaxed),\n           rmw?\"rmw_previous\":\"separate_loaded\",lo,hi);\n    CHECK(pthread_barrier_destroy(&run.barrier));\n}\n\nint main(void) {\n    unsigned each = 1000;\n    unsigned relaxed = joined_counter(memory_order_relaxed, each);\n    unsigned sequential = joined_counter(memory_order_seq_cst, each);\n    printf(\"relaxed_total=%u seq_cst_total=%u expected=%u\\n\", relaxed, sequential, 4 * each);\n    compare_pair(false);\n    compare_pair(true);\n    return 0;\n}\n",
        "expected": "relaxed_total=4000 seq_cst_total=4000 expected=4000\nseparate_total=1 separate_loaded=0,0\nrmw_total=2 rmw_previous=0,1",
        "walkthrough": "Four workers each add one 1,000 times. The relaxed and seq_cst runs independently produce 4,000; all values fit unsigned on the target. The convenience atomic_fetch_add form uses seq_cst by default. No speed or lock-free guarantee follows from the result. The two independent pair runs show that atomicity of a single load/store does not make the compound read-modify-write indivisible. separate_total=1 with both loaded zeros; rmw_total=2 with prior values 0 and 1 sorted.",
        "pitfall": "An atomic counter does not automatically protect a surrounding mutable table or pointer graph. A count updated atomically is not a lock for a caller-owned formatting buffer or multi-call log record. Compare the mutex in <a href=\"#/reference/manual-attributes\">the Part 8 logging exercise</a>; a completed log line is not a database transaction or a crash-durability guarantee.",
        "question": "Why can the separate atomic load/store pair lose an increment?",
        "choices": [
          "The two distinct loads and stores are atomic but the compound increment is not indivisible",
          "Relaxed makes the counter an ordinary non-atomic object"
        ],
        "answer": 0,
        "why": "Both snapshots are zero before either store; both write one. For each fetch-add the prior value and update are one atomic operation in that object's modification order. The numeric total and ordering of unrelated objects are distinct guarantees.",
        "tryit": "In Browser Linux select native/examples/atomics-1/main.c. Change each from 1000 to 250. Run edited source: relaxed_total=1000 seq_cst_total=1000 expected=1000. Explain why the order choice does not change this counter invariant. Do not infer payload publication from the totals. The additional two-worker comparison still prints separate_total=1 separate_loaded=0,0 and rmw_total=2 rmw_previous=0,1. Explain why both variants are data-race-free but only the indivisible fetch-add counts both increments.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "exampleTable": {
          "caption": "Actual joined totals and sorted prior values; modification order derived from the source, not a trace",
          "headings": [
            "Operation case",
            "Joined total",
            "Loaded or returned prior values",
            "Derived modification order"
          ],
          "rows": [
            [
              "Relaxed fetch-add (4 workers)",
              "4000",
              "Not recorded",
              "0 … 4000"
            ],
            [
              "Sequentially consistent fetch-add (4 workers)",
              "4000",
              "Not recorded",
              "0 … 4000"
            ],
            [
              "Separate atomic load/store (2 workers)",
              "1",
              "Both loaded 0",
              "0 → 1 → 1"
            ],
            [
              "Relaxed fetch-add (2 workers)",
              "2",
              "Returned 0 and 1",
              "0 → 1 → 2"
            ]
          ]
        }
      },
      "2": {
        "intro": "Sequential consistency provides a single order for sequentially consistent atomic operations that respects each thread’s required ordering. Start with this ordering when reasoning about several atomic objects so their operations can be traced in one consistent order.",
        "explanation": "Default atomic exchange, store and load use sequential consistency. Exchange first returns the old value and installs 7. In each independent two-thread trial x=y=0. A stores x=1 before loading y; B stores y=1 before loading x. All those operations are sequentially consistent, so there is one consistent total order respecting required intra-thread order. If both reads saw zero, each read would have to precede the other worker's store, forming a cycle in that total order. This is impossible. The only possible pairs (A reads y, B reads x) are (0,1), (1,0) and (1,1). The actual finite trial checks the invariant without demanding a particular scheduler interleaving. Each worker writes only its own ordinary result and main reads after joins. The C sequentially consistent total order is not a cache ownership trace. Coherence of one memory location does not by itself establish the C ordering across two independent atomic objects. Compare the store-buffer model below, which illustrates why shared visibility is not a sequentially consistent order. Its pending-store outcome is not permitted by the actual sequentially consistent C trial.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdatomic.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\ntypedef struct {\n    atomic_uint x, y;\n    unsigned read_a, read_b;\n} Trial;\n\nvoid *worker_a(void *arg) {\n    Trial *t = arg;\n    atomic_store(&t->x, 1);\n    t->read_a = atomic_load(&t->y);\n    return NULL;\n}\nvoid *worker_b(void *arg) {\n    Trial *t = arg;\n    atomic_store(&t->y, 1);\n    t->read_b = atomic_load(&t->x);\n    return NULL;\n}\nint main(void) {\n    atomic_uint state;\n    atomic_init(&state, 0);\n    unsigned previous = atomic_exchange(&state, 7);\n    printf(\"previous=%u current=%u\\n\", previous, atomic_load(&state));\n\n    unsigned trials = 40, both_zero = 0;\n    for (unsigned i = 0; i < trials; ++i) {\n        Trial t;\n        atomic_init(&t.x, 0); atomic_init(&t.y, 0);\n        t.read_a = t.read_b = 99;\n        pthread_t a, b;\n        CHECK(pthread_create(&a, NULL, worker_a, &t));\n        CHECK(pthread_create(&b, NULL, worker_b, &t));\n        CHECK(pthread_join(a, NULL));\n        CHECK(pthread_join(b, NULL));\n        if (t.read_a > 1 || t.read_b > 1) return 1;\n        if (t.read_a == 0 && t.read_b == 0) ++both_zero;\n    }\n    printf(\"sc_trials=%u both_zero=%u\\n\", trials, both_zero);\n    return both_zero != 0;\n}\n",
        "expected": "previous=0 current=7\nsc_trials=40 both_zero=0",
        "walkthrough": "The first line observes the exchange with a single thread. The next line reports forty actual joined trials and zero impossible pairs. The table describes permitted operation orders; it is not a trace or a promise every allowed pair will occur during a particular run.",
        "pitfall": "A clean finite run is evidence about those executions. Use the total-order argument for the invariant, not a frequency claim. Do not weaken a protocol's ordering without re-establishing its full synchronization contract.",
        "question": "Can both sequentially consistent loads in this particular trial read zero?",
        "choices": [
          "No: it would require a cycle in the common sequential order",
          "Yes: threads can execute concurrently, so the sequential order can contain a cycle"
        ],
        "answer": 0,
        "why": "Each store precedes its worker's load; reading zero requires the other store to be later than that load. Satisfying both creates an impossible cycle.",
        "tryit": "Change atomic_init(&state, 0) to 2 and atomic_exchange(&state, 7) to 9. Run edited source: previous=2 current=9; sc_trials=40 both_zero=0. Change trials to 10 separately. The observed count changes, but the impossible pair remains forbidden by the model.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "exampleTable": {
          "caption": "Permitted sequential orders; not observed scheduler traces",
          "headings": [
            "Operation order",
            "A reads y",
            "B reads x"
          ],
          "rows": [
            [
              "A store; A load; B store; B load",
              "0",
              "1"
            ],
            [
              "B store; B load; A store; A load",
              "1",
              "0"
            ],
            [
              "A store; B store; A load; B load",
              "1",
              "1"
            ],
            [
              "Both loads read 0 (would require a cycle)",
              "Impossible",
              "Impossible"
            ]
          ]
        }
      },
      "3": {
        "intro": "Release and acquire can publish initialized ordinary data when the acquiring load reads the released flag value.",
        "explanation": "Both ordinary payload writes are sequenced-before the release store of true to atomic ready. main uses an acquire load until it observes the value true from that release. The acquire reads-from that release, so the release synchronizes-with the acquire; the acquire is sequenced-before both ordinary reads. The transitive chain establishes happens-before from each ordinary write to the ordinary reads. The code copies both fields before join, so the acquire/release relationship, not a join preceding the reads, establishes publication. The object remains alive and the writer does not write again. The join then concludes the worker's lifetime. The one-shot flag starts false and there is only one true store. Inspect the complete publish and observe functions and native listing in the atomics/1 machine evidence. On the recorded x86-64 target, release and acquire compile to ordinary movl instructions with the required ordering; this is not a portable promise. The acquire must observe the release (or an appropriate release sequence) before reading the ordinary payload. The store-buffer model in the previous reading is a hardware illustration, not a substitute for this C happens-before proof.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdatomic.h>\n#include <sched.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\natomic_bool ready;\ntypedef struct { int value, twice; } Payload;\nPayload payload;\n\nvoid *publish_payload(void *unused) {\n    (void)unused;\n    payload.value = 42;\n    payload.twice = payload.value * 2;\n    atomic_store_explicit(&ready, true, memory_order_release);\n    return NULL;\n}\nint main(void) {\n    atomic_init(&ready, false);\n    pthread_t writer;\n    CHECK(pthread_create(&writer, NULL, publish_payload, NULL));\n    while (!atomic_load_explicit(&ready, memory_order_acquire))\n        sched_yield();\n    int value = payload.value, twice = payload.twice;\n    CHECK(pthread_join(writer, NULL));\n    printf(\"published=%d twice=%d\\n\", value, twice);\n    return 0;\n}\n",
        "expected": "published=42 twice=84",
        "walkthrough": "The release publishes value=42 and twice=84; acquire observes true, then main reads those fields. The model is an ordering dependency, not a measured scheduler trace.",
        "pitfall": "A relaxed flag would not supply the necessary synchronizes-with relationship for this ordinary payload. Do not replace these orders in this example. Repeated publication needs a new ownership and synchronization protocol. The sched_yield polling loop is a small native demonstration, not a fairness, latency or efficient-wait guarantee. A successful join before the reads is a separate valid protocol; it cannot order reads that already happened before join.",
        "question": "The writer stores ordinary fields 19 and 38, then release-stores true to ready. The reader observes that true with acquire. Which statement is justified?",
        "choices": [
          "A relaxed load of another counter would establish the same publication",
          "The reader can read 19 and 38 through the release/acquire happens-before chain",
          "Every read of ready, even false, publishes the payload"
        ],
        "answer": 1,
        "why": "Only observing the true value from the release establishes the stated synchronizes-with chain before the ordinary payload reads. The object remains alive and the writer does not write again; join concludes its lifetime.",
        "tryit": "In Browser Linux change payload.value = 42 to 17 and keep release/acquire. Run edited source: published=17 twice=34. Point to both ordinary writes and the acquire observation that must precede the reader's ordinary reads. For a separate valid join-completion variant, restore 42. In main.c replace the while (!atomic_load_explicit(&ready, memory_order_acquire)) loop (including sched_yield()), the following int value/twice declaration, and the following CHECK(pthread_join(writer, NULL)); with exactly two statements in this order: CHECK(pthread_join(writer, NULL)); then int value = payload.value, twice = payload.twice;. Run edited source. Expected published=42 twice=84. In this variant the successful join establishes completion before both reads; no polling occurs. Do not weaken the flag synchronization when using the original read-before-join path.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "prediction": "For a one-shot payload changed to value 19 and twice 38, predict the ordinary values after the acquire observes true from the release. Which dependency protects the two reads before join?",
        "delayedRetrieval": true
      },
      "4": {
        "intro": "volatile changes certain access semantics but does not make ordinary shared accesses atomic or establish thread synchronization.",
        "explanation": "The volatile unsigned local is accessed only in main. Its evaluated volatile accesses have special abstract-machine semantics; volatile alone does not make the read-modify-write indivisible, establish happens-before or provide a mutex. The actual shared counter is atomic and uses four joined workers. Atomicity need not be implemented lock-free. Device access requires additional platform-specific contracts. Cache coherence does not rescue an unsynchronized ordinary C access: a data race is still undefined behavior. False sharing is possible even with two distinct valid atomic objects.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdatomic.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\ntypedef struct {\n    atomic_uint total;\n    unsigned increments;\n    memory_order order;\n} CounterRun;\n\nvoid *increment_counter(void *arg) {\n    CounterRun *run = arg;\n    for (unsigned i = 0; i < run->increments; ++i)\n        atomic_fetch_add_explicit(&run->total, 1, run->order);\n    return NULL;\n}\n\nunsigned joined_counter(memory_order order, unsigned increments) {\n    CounterRun run;\n    atomic_init(&run.total, 0);\n    run.increments = increments;\n    run.order = order;\n    pthread_t threads[4];\n    for (unsigned i = 0; i < 4; ++i)\n        CHECK(pthread_create(&threads[i], NULL, increment_counter, &run));\n    for (unsigned i = 0; i < 4; ++i)\n        CHECK(pthread_join(threads[i], NULL));\n    return atomic_load_explicit(&run.total, memory_order_relaxed);\n}\n\nint main(void) {\n    volatile unsigned local = 0;\n    for (unsigned i = 0; i < 3; ++i)\n        ++local;\n    printf(\"local_volatile=%u atomic_total=%u\\n\", local, joined_counter(memory_order_relaxed, 1000));\n    return 0;\n}\n",
        "expected": "local_volatile=3 atomic_total=4000",
        "walkthrough": "The local loop contributes 3 to its own object. The independent relaxed atomic counter contributes 4000 after joins; no other thread accesses local and no ordinary unsynchronized writes are executed.",
        "pitfall": "An observed correct result from a volatile shared counter does not establish a valid synchronization contract.",
        "question": "The local volatile loop runs seven times and four joined workers each perform 1000 relaxed atomic increments. Which outcome and interpretation is correct?",
        "choices": [
          "Both totals are 7 because volatile orders every access",
          "The shared counter must be volatile to reach 4000",
          "Local 7 and shared 4000; the shared atomic updates, not volatile, supply indivisibility"
        ],
        "answer": 2,
        "why": "Only main accesses local; volatile does not make a shared increment indivisible or establish happens-before. The atomic counter accumulates four times 1000 and is read after joins. This is a valid comparison without a deliberately executed data race.",
        "tryit": "Change the local loop bound from 3 to 5. Run edited source: local_volatile=5 atomic_total=4000. Which variable is local, which receives worker updates, and why does volatile not provide inter-thread synchronization?",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "prediction": "Keep the volatile object local and let its loop count to 7. Keep the four joined workers and their original atomic increments. Predict both printed counts and which object actually requires synchronization.",
        "delayedRetrieval": true
      }
    },
    "practicePlan": {
      "goal": "Separate atomicity, sequential ordering, and one-shot payload publication.",
      "tasks": [
        "Run atomics-1 with both orders and the edited 250 increments; explain the invariant and join.",
        "Run atomics-2 and compare the actual impossible-pair count with the total-order table. Do not interpret the table as a measured schedule.",
        "Run atomics-3 with payload value 17; explain why the acquire observation, not the later join, orders both ordinary reads. Then restore 42 and follow the exact join-first edit with no polling; compare the named sequencing and synchronization edges.",
        "Run atomics-4 and the edited local loop. List each shared field in your own queue/database with its synchronization protocol. Choose Open Browser Linux and run make check-examples PART=8.",
        "In the atomics/1 machine model, predict ownership transfers for alternating versus grouped writes and distinct lines. Complete the unfamiliar 32-byte-line transfer. Inspect the actual RMW and publication listing, then run python3 tools/check_machine_coherence.py --compiler gcc in Browser Linux; compare both joined totals and publication results."
      ],
      "checks": [
        "Compare both atomic totals and the actual SC invariant; the model must not deliberately execute an ordinary C data race.",
        "Trace the release store read by acquire and the intervening happens-before relationships. Explain why volatile is not a substitute.",
        "Finite executions establish tested outputs, not universal orderings for different code, speed, lock-free implementation or fairness.",
        "Distinguish false sharing, true sharing, and a C data race. Model counts are not physical measurements; explain why target instruction ordering does not replace the C synchronization contract."
      ],
      "example": "atomics-4",
      "command": "make check-examples PART=8"
    }
  },
  "concurrent-storage": {
    "intro": "Build an explicit queue-to-owner boundary for a storage service. Compare native C11 threads with POSIX threads, use the bounded queue from Chapter 36, distinguish copied admission from execution and acknowledgements, and verify cooperative close and drain before destroying synchronization objects. Connect library safety to the service contract: one owner executes the table operation and records its outcome, with separate copied status for admission, execution and logging.",
    "outcomes": [
      "Choose and document the threading API.",
      "Transfer accepted requests without exposing mutable table internals.",
      "Drain or reject work predictably during shutdown.",
      "Distinguish actual table execution, log formatting/writing, and durable transaction guarantees."
    ],
    "topics": {
      "1": {
        "intro": "C11 threads and POSIX threads are separate APIs with different names and availability rules. Choose an adapter boundary rather than mixing their handles.",
        "explanation": "The ISO C threads.h facility is not guaranteed on every C17 implementation. The feature guard checks the declared absence; successful compilation, linking and execution of this exact native example establish actual support on the tested target. thrd_create/thrd_join use thrd_t and thrd_success; the standard worker returns int. POSIX uses pthread_t, zero success and a void * worker return. These handle types and entry-point signatures are not interchangeable. The <a href=\"#/manual/printf.3/ATTRIBUTES\">printf(3) ATTRIBUTES</a> row describes a Linux implementation contract (MT-Safe locale), not a C11 or POSIX thread-creation guarantee. The Part 8 <a href=\"#/reference/manual-attributes\">attributes(7) course note</a> explains separately owned buffers and a synchronized complete record. Review Chapter 33 <a href=\"#/chapter/portable-c/7\">locale and encoding</a>; do not change global locale during worker execution. The optional owner-log experiment in lesson 3 uses actual POSIX queue and table sources and -pthread.",
        "code": "#include <stdio.h>\n#if defined(__STDC_NO_THREADS__)\n#error \"C11 threads required for this example\"\n#endif\n#include <threads.h>\n\nint standard_worker(void *unused) {\n    (void)unused;\n    return 42;\n}\nint main(void) {\n    thrd_t thread;\n    int result = 0;\n    if (thrd_create(&thread, standard_worker, NULL) != thrd_success) return 1;\n    if (thrd_join(thread, &result) != thrd_success) return 1;\n    printf(\"joined_result=%d\\n\", result);\n    return 0;\n}\n",
        "expected": "joined_result=42",
        "walkthrough": "thrd_create starts the standard_worker, thrd_join waits for completion and stores its int return in result; the actual program prints 42. Both operations are checked independently.",
        "pitfall": "A language-version macro alone does not guarantee that an optional threading library is present.",
        "question": "May pthread_t and thrd_t be assumed interchangeable?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "They belong to distinct APIs and contracts.",
        "tryit": "Save a copy of your current draft before restoring or editing, and paste it back when finished. In Browser Linux select native/examples/concurrent-storage-1/main.c. Change return 42 to 17 in standard_worker. Run edited source: joined_result=17. Point to the result output parameter. Repeat the original native example with CC=gcc and CC=clang; report each actual result, not blanket API availability.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "exampleTable": {
          "caption": "Separate interfaces, not interchangeable handles",
          "headings": [
            "Operation",
            "ISO C threads",
            "POSIX threads"
          ],
          "rows": [
            [
              "Handle",
              "thrd_t",
              "pthread_t"
            ],
            [
              "Create",
              "thrd_create",
              "pthread_create"
            ],
            [
              "Join",
              "thrd_join",
              "pthread_join"
            ],
            [
              "Worker return",
              "int",
              "void *"
            ],
            [
              "Success",
              "thrd_success",
              "0"
            ]
          ]
        }
      },
      "2": {
        "intro": "A queue owns its copied slots, not every object a caller might refer to. Separate the caller's value, the admitted value, and a rejection status.",
        "explanation": "This focused admission fixture uses the exact Chapter 36 queue implementation (queue.c and queue.h). offer_work copies the int into the bounded ring under its lock. The caller changes its own object from 7 to 9, but the first queued value remains 7. The remaining three slots receive 1,2,3. The full queue is closed before attempting another offer, so that offer rejects rather than blocking; the caller keeps 9. Closed admission does not discard queued values. All four are drained; a further empty take preserves 77. This fixture is single-threaded to isolate ownership; Chapter 36's actual condition-wait tests separately exercise blocked admissions and wakeups. The integer carries no allocated resource. For a separate actual heap-ownership exercise, run python3 tools/check_owned_requests.py --compiler gcc in Browser Linux and inspect native/owned-requests/owned.c. It moves a caller's owning pointer into a slot only on successful admission, clears it, and moves it to an empty worker owner on dequeue. Full or closed rejection leaves the caller as owner; copying a pointer is not cloning its target. Execution returns a copied reply; even a rejected execution releases its request. The serialized fixture drains accepted requests, releases the closed-rejected caller object and checks one release per ID. If a queued integer identifies a request in a separate array, the queue has copied just the index. The associated row and request ID must remain live and immutable until the owner has executed them. In lesson 3 two producers each submit two indices; the owner writes a separate copied reply for every executed request. Admission does not establish execution or log success.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nint main(void) {\n    WorkQueue q; init_work(&q);\n    int caller = 7;\n    if (!offer_work(&q, caller)) return 1;\n    caller = 9;\n    for (int i = 1; i < WORK_CAP; ++i)\n        if (!offer_work(&q, i)) return 1;\n\n    close_work(&q);\n    bool rejected = !offer_work(&q, caller);\n    printf(\"capacity=%d caller=%d closed_rejected=%d\\n\", WORK_CAP, caller, rejected);\n    int copied = 77;\n    bool accepted = take_work(&q, &copied);\n    printf(\"copied=%d original_admitted=%d\\n\", copied, accepted);\n    printf(\"remaining_ids=\");\n    int value; size_t drained = accepted ? 1 : 0;\n    while (take_work(&q, &value)) {\n        printf(\"%s%d\", drained == 1 ? \"\" : \",\", value);\n        ++drained;\n    }\n    value = 77;\n    bool preserved = !take_work(&q, &value) && value == 77;\n    printf(\"\\ndrained=%zu closed_empty_preserved=%d\\n\", drained, preserved);\n    destroy_work(&q);\n    return 0;\n}\n",
        "expected": "capacity=4 caller=9 closed_rejected=1\ncopied=7 original_admitted=1\nremaining_ids=1,2,3\ndrained=4 closed_empty_preserved=1",
        "walkthrough": "The first take sees 7 even though caller now holds 9. The remaining IDs appear in FIFO order; the closed queue rejects the extra offer, drains four values, then preserves the empty-result sentinel. The capacity policy is wait while open and full, reject when closed.",
        "pitfall": "Passing or copying a pointer does not copy its target. For pointer-bearing requests, specify whether admission borrows, clones or transfers ownership and who releases on failure. Do not hold a storage lock while blocking on queue capacity if the consumer needs that lock.",
        "question": "What can be inferred from successful offer_work for the int request?",
        "choices": [
          "The slot holds a copy of the integer; execution is a separate step",
          "The database has durably committed the request"
        ],
        "answer": 0,
        "why": "Queue admission copies the value only. Execution and durable acknowledgement require separate protocols.",
        "tryit": "Save a copy of your current draft before restoring or editing, and paste it back when finished. Change caller = 9 to caller = 12. Run edited source: caller=12 but copied=7; the closed rejection stays 1. Change WORK_CAP = 4 to 3 in queue.h separately: remaining_ids=1,2 and drained=3. Explain the ownership boundary. Then run python3 tools/check_owned_requests.py --compiler gcc and repeat with --sanitize where available. Expect transferred=1 full_retained=1 closed_retained=1 drained=1; replies=1:ok:5,2:reject:5,3:ok:12; released=1,1,1,1 exactly_once=1. Identify the sole owner and release point for each ID.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nint main(void) {\n    WorkQueue q; init_work(&q);\n    int caller = 7;\n    if (!offer_work(&q, caller)) return 1;\n    caller = 9;\n    for (int i = 1; i < WORK_CAP; ++i)\n        if (!offer_work(&q, i)) return 1;\n\n    close_work(&q);\n    bool rejected = !offer_work(&q, caller);\n    printf(\"capacity=%d caller=%d closed_rejected=%d\\n\", WORK_CAP, caller, rejected);\n    int copied = 77;\n    bool accepted = take_work(&q, &copied);\n    printf(\"copied=%d original_admitted=%d\\n\", copied, accepted);\n    printf(\"remaining_ids=\");\n    int value; size_t drained = accepted ? 1 : 0;\n    while (take_work(&q, &value)) {\n        printf(\"%s%d\", drained == 1 ? \"\" : \",\", value);\n        ++drained;\n    }\n    value = 77;\n    bool preserved = !take_work(&q, &value) && value == 77;\n    printf(\"\\ndrained=%zu closed_empty_preserved=%d\\n\", drained, preserved);\n    destroy_work(&q);\n    return 0;\n}\n",
          "queue.h": "#ifndef CF_WORK_QUEUE_H\n#define CF_WORK_QUEUE_H\n#include <pthread.h>\n#include <stdbool.h>\n#include <stddef.h>\n\nenum { WORK_CAP = 4 };\n_Static_assert(WORK_CAP > 0, \"queue capacity must be positive\");\ntypedef struct {\n    int data[WORK_CAP];\n    size_t head, count;\n    bool closed;\n    pthread_mutex_t lock;\n    pthread_cond_t ready, space;\n} WorkQueue;\n\nvoid init_work(WorkQueue *q);\nbool offer_work(WorkQueue *q, int value);\nbool take_work(WorkQueue *q, int *out);\nvoid close_work(WorkQueue *q);\nvoid destroy_work(WorkQueue *q);\n#endif\n",
          "queue.c": "#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nvoid init_work(WorkQueue *q) {\n    q->head = q->count = 0; q->closed = false;\n    CHECK(pthread_mutex_init(&q->lock, NULL));\n    CHECK(pthread_cond_init(&q->ready, NULL));\n    CHECK(pthread_cond_init(&q->space, NULL));\n}\nbool offer_work(WorkQueue *q, int value) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (q->count == WORK_CAP && !q->closed)\n        CHECK(pthread_cond_wait(&q->space, &q->lock));\n    if (q->closed) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    q->data[(q->head + q->count) % WORK_CAP] = value;\n    ++q->count;\n    CHECK(pthread_cond_signal(&q->ready));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nbool take_work(WorkQueue *q, int *out) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (!q->count && !q->closed)\n        CHECK(pthread_cond_wait(&q->ready, &q->lock));\n    if (!q->count) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    *out = q->data[q->head];\n    q->head = (q->head + 1) % WORK_CAP;\n    --q->count;\n    CHECK(pthread_cond_signal(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nvoid close_work(WorkQueue *q) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    q->closed = true;\n    CHECK(pthread_cond_broadcast(&q->ready));\n    CHECK(pthread_cond_broadcast(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n}\nvoid destroy_work(WorkQueue *q) {\n    CHECK(pthread_cond_destroy(&q->ready));\n    CHECK(pthread_cond_destroy(&q->space));\n    CHECK(pthread_mutex_destroy(&q->lock));\n}\n"
        },
        "exampleTable": {
          "caption": "Separate actual heap-ownership fixture (native/owned-requests/owned.c)",
          "headings": [
            "Boundary",
            "Owner after action",
            "Release responsibility"
          ],
          "rows": [
            [
              "Offer accepted",
              "Queue slot; caller pointer cleared",
              "Queue must drain or transfer"
            ],
            [
              "Full or closed rejected",
              "Caller retains request",
              "Caller releases if not retried"
            ],
            [
              "Dequeue succeeds",
              "Worker receives pointer; slot cleared",
              "Worker releases after success or rejection"
            ],
            [
              "Copied response",
              "No request pointer in reply",
              "Worker still releases exactly once"
            ],
            [
              "Close / drain",
              "Remaining accepted slots transferred",
              "Drain each; rejected caller releases its own"
            ]
          ]
        }
      },
      "3": {
        "intro": "Give one writer exclusive ownership of in-memory state. A queued request is not an executed request; a copied result or error acknowledges what the writer actually did.",
        "explanation": "The producer queues copied IDs 1 through 8, then closes. The sole writer reads an ID, applies its numeric delta only if accepted by this teaching policy, and writes a copied Ack with ID, status and state after the request. Only the writer modifies state and replies; main reads them after both joins. The actual first run applies all eight; the second deliberately rejects ID 3 after admission, leaves state unchanged at that point and continues. Both runs produce one reply per admitted ID; main checks each ID, status and running result against separate expectations. There is no pointer to mutable state handed back, live response channel or durable acknowledgement. To bridge to a real table, revisit the <a href=\"#/chapter/tables/practice\">Chapter 22 independent table workshop</a> and native/examples/tables-5.c. Its supplied table contract checks insert, duplicate rejection, score update and deletion; the chapter workshop asks you to wrap actual operation statuses in copied request-ID replies. This is a learner extension, not already implemented in the aggregate starter. The optional application experiment below uses the original Chapter 36 bounded queue and the actual Chapter 24 insert_row table implementation. Two producers submit indices into an immutable four-request array; each producer submits an insertion and then a duplicate of its own row ID. The queue copies indices and preserves the order within each producer; the interleaving between producers is not promised. Only the writer accesses the table and log stream while the workers execute. It formats into its own local message and checks snprintf before writing a whole record. This is an application ownership rule beyond the library MT-Safe guarantee. The writer returns actual execution status and a separate logged flag; formatting failure after insertion does not undo the table operation. I/O failure may leave a partial record and successful stream writes do not establish durable storage. This fixture is a separate runnable application, not your owned TinyDB implementation or a transaction isolation proof. Before the experiment, read <a href=\"#/manual/printf.3/ATTRIBUTES\">printf(3), ATTRIBUTES</a> and the <a href=\"#/reference/manual-attributes\">attributes(7) course notes</a>. The stored reply has one logged bit per request, not one shared logging result. A complete message fits only when the nonnegative snprintf count is strictly less than capacity; an equal count excludes the required null byte and denotes truncation.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nenum { WORK_ITEMS = 8 };\ntypedef struct { int id; bool ok; long after; } Ack;\ntypedef struct {\n    WorkQueue *queue;\n    int reject_id;\n    Ack replies[WORK_ITEMS];\n    size_t count;\n    long state;\n} Service;\n\nvoid *submit(void *arg) {\n    Service *s = arg;\n    for (int id = 1; id <= WORK_ITEMS; ++id)\n        if (!offer_work(s->queue, id)) return NULL;\n    close_work(s->queue);\n    return NULL;\n}\nvoid *writer(void *arg) {\n    Service *s = arg;\n    int id;\n    while (take_work(s->queue, &id)) {\n        if (s->count == WORK_ITEMS) exit(1);\n        bool ok = id >= 1 && id <= WORK_ITEMS && id != s->reject_id;\n        if (ok) s->state += id;\n        s->replies[s->count++] = (Ack){id, ok, s->state};\n    }\n    return NULL;\n}\nvoid run_service(int reject_id) {\n    WorkQueue q; init_work(&q);\n    Service s = {.queue = &q, .reject_id = reject_id};\n    pthread_t producer, owner;\n    CHECK(pthread_create(&owner, NULL, writer, &s));\n    CHECK(pthread_create(&producer, NULL, submit, &s));\n    CHECK(pthread_join(producer, NULL));\n    CHECK(pthread_join(owner, NULL));\n\n    size_t applied = 0; long expected = 0;\n    bool complete = s.count == WORK_ITEMS;\n    printf(\"acks=\");\n    for (size_t i = 0; i < s.count; ++i) {\n        int want_id = (int)i + 1;\n        bool want_ok = want_id != reject_id;\n        if (want_ok) expected += want_id;\n        Ack ack = s.replies[i];\n        complete = complete && ack.id == want_id && ack.ok == want_ok && ack.after == expected;\n        if (ack.ok) ++applied;\n        printf(\"%s%d:%s:%ld\", i ? \",\" : \"\", ack.id, ack.ok ? \"ok\" : \"reject\", ack.after);\n    }\n    printf(\"\\nreject_id=%d writer_state=%ld processed=%zu applied=%zu ack_ok=%d\\n\",\n           reject_id, s.state, s.count, applied, complete && s.state == expected);\n    destroy_work(&q);\n}\nint main(void) {\n    run_service(0);\n    run_service(3);\n    return 0;\n}\n",
        "expected": "acks=1:ok:1,2:ok:3,3:ok:6,4:ok:10,5:ok:15,6:ok:21,7:ok:28,8:ok:36\nreject_id=0 writer_state=36 processed=8 applied=8 ack_ok=1\nacks=1:ok:1,2:ok:3,3:reject:3,4:ok:7,5:ok:12,6:ok:18,7:ok:25,8:ok:33\nreject_id=3 writer_state=33 processed=8 applied=7 ack_ok=1",
        "walkthrough": "The first run reaches 36. In the second run, ID 3 is admitted and processed but not applied: its reply is 3:reject:3. The next request applies 4 to reach 7; the final state is 33 and applied is 7. A response after execution is different from successful queue admission or storage synchronization.",
        "pitfall": "Single-writer ownership simplifies mutation ordering, but concurrent readers need copied results or an explicit synchronization protocol. Acknowledgement durability requires the log and publication policy, not just a queue or a successful join.",
        "question": "Which event distinguishes admission from executed success?",
        "choices": [
          "An actual reply containing the request ID and writer's execution status",
          "A producer's successful offer alone"
        ],
        "answer": 0,
        "why": "The writer can reject a request after it is admitted; inspect ID and execution status. The example acknowledges in-memory processing only.",
        "tryit": "Save a copy of your current draft before restoring or editing, and paste it back when finished. Change WORK_ITEMS = 8 to 6 in main.c. Run edited source: all six IDs receive replies; reject_id=0 ends at 21, processed=6 applied=6; reject_id=3 ends at 18, processed=6 applied=5; ack_ok=1 for both. Find the rejected reply and unchanged state.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nenum { WORK_ITEMS = 8 };\ntypedef struct { int id; bool ok; long after; } Ack;\ntypedef struct {\n    WorkQueue *queue;\n    int reject_id;\n    Ack replies[WORK_ITEMS];\n    size_t count;\n    long state;\n} Service;\n\nvoid *submit(void *arg) {\n    Service *s = arg;\n    for (int id = 1; id <= WORK_ITEMS; ++id)\n        if (!offer_work(s->queue, id)) return NULL;\n    close_work(s->queue);\n    return NULL;\n}\nvoid *writer(void *arg) {\n    Service *s = arg;\n    int id;\n    while (take_work(s->queue, &id)) {\n        if (s->count == WORK_ITEMS) exit(1);\n        bool ok = id >= 1 && id <= WORK_ITEMS && id != s->reject_id;\n        if (ok) s->state += id;\n        s->replies[s->count++] = (Ack){id, ok, s->state};\n    }\n    return NULL;\n}\nvoid run_service(int reject_id) {\n    WorkQueue q; init_work(&q);\n    Service s = {.queue = &q, .reject_id = reject_id};\n    pthread_t producer, owner;\n    CHECK(pthread_create(&owner, NULL, writer, &s));\n    CHECK(pthread_create(&producer, NULL, submit, &s));\n    CHECK(pthread_join(producer, NULL));\n    CHECK(pthread_join(owner, NULL));\n\n    size_t applied = 0; long expected = 0;\n    bool complete = s.count == WORK_ITEMS;\n    printf(\"acks=\");\n    for (size_t i = 0; i < s.count; ++i) {\n        int want_id = (int)i + 1;\n        bool want_ok = want_id != reject_id;\n        if (want_ok) expected += want_id;\n        Ack ack = s.replies[i];\n        complete = complete && ack.id == want_id && ack.ok == want_ok && ack.after == expected;\n        if (ack.ok) ++applied;\n        printf(\"%s%d:%s:%ld\", i ? \",\" : \"\", ack.id, ack.ok ? \"ok\" : \"reject\", ack.after);\n    }\n    printf(\"\\nreject_id=%d writer_state=%ld processed=%zu applied=%zu ack_ok=%d\\n\",\n           reject_id, s.state, s.count, applied, complete && s.state == expected);\n    destroy_work(&q);\n}\nint main(void) {\n    run_service(0);\n    run_service(3);\n    return 0;\n}\n",
          "queue.h": "#ifndef CF_WORK_QUEUE_H\n#define CF_WORK_QUEUE_H\n#include <pthread.h>\n#include <stdbool.h>\n#include <stddef.h>\n\nenum { WORK_CAP = 4 };\n_Static_assert(WORK_CAP > 0, \"queue capacity must be positive\");\ntypedef struct {\n    int data[WORK_CAP];\n    size_t head, count;\n    bool closed;\n    pthread_mutex_t lock;\n    pthread_cond_t ready, space;\n} WorkQueue;\n\nvoid init_work(WorkQueue *q);\nbool offer_work(WorkQueue *q, int value);\nbool take_work(WorkQueue *q, int *out);\nvoid close_work(WorkQueue *q);\nvoid destroy_work(WorkQueue *q);\n#endif\n",
          "queue.c": "#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nvoid init_work(WorkQueue *q) {\n    q->head = q->count = 0; q->closed = false;\n    CHECK(pthread_mutex_init(&q->lock, NULL));\n    CHECK(pthread_cond_init(&q->ready, NULL));\n    CHECK(pthread_cond_init(&q->space, NULL));\n}\nbool offer_work(WorkQueue *q, int value) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (q->count == WORK_CAP && !q->closed)\n        CHECK(pthread_cond_wait(&q->space, &q->lock));\n    if (q->closed) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    q->data[(q->head + q->count) % WORK_CAP] = value;\n    ++q->count;\n    CHECK(pthread_cond_signal(&q->ready));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nbool take_work(WorkQueue *q, int *out) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (!q->count && !q->closed)\n        CHECK(pthread_cond_wait(&q->ready, &q->lock));\n    if (!q->count) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    *out = q->data[q->head];\n    q->head = (q->head + 1) % WORK_CAP;\n    --q->count;\n    CHECK(pthread_cond_signal(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nvoid close_work(WorkQueue *q) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    q->closed = true;\n    CHECK(pthread_cond_broadcast(&q->ready));\n    CHECK(pthread_cond_broadcast(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n}\nvoid destroy_work(WorkQueue *q) {\n    CHECK(pthread_cond_destroy(&q->ready));\n    CHECK(pthread_cond_destroy(&q->space));\n    CHECK(pthread_mutex_destroy(&q->lock));\n}\n"
        },
        "exampleTable": {
          "caption": "Selected actual replies in the run that rejects ID 3",
          "headings": [
            "ID",
            "Execution status",
            "State after"
          ],
          "rows": [
            [
              "2",
              "ok",
              "3"
            ],
            [
              "3",
              "reject",
              "3"
            ],
            [
              "4",
              "ok",
              "7"
            ],
            [
              "8",
              "ok",
              "33"
            ]
          ]
        },
        "extension": " Optional manual-to-application transfer: review the linked printf(3) ATTRIBUTES and attributes(7) course notes above. Predict which request IDs report OK or DUPLICATE, how many rows remain, the number of complete log records and which outcomes change when capacity is reduced from 64 to 4. For a mixed-capacity prediction, compare capacities 25, 26, 32 and 33 before running. Count each message’s bytes without the separate log prefix or terminating null; determine each request’s logged bit, total complete records and unchanged execution reply. Which producer order is guaranteed? Do not infer one global arrival order. In Browser Linux from /root/work/c-foundry run python3 tools/check_storage_log.py --compiler gcc and repeat with clang. The checker builds the complete source below with the existing queue and table files, independently checks every reply and actual table row, verifies exact log sets, per-ID logged bits and within-producer order when both records exist, including equal-length, mixed and full-fit capacities and Grace score edits. It also detects defined incorrect reply controls, a uniform logging flag and an incorrect <= boundary without removing synchronization. To run your own edited source, create a scratch directory with work=$(mktemp -d), copy native/demos/storage-log.c to \"$work/main.c\", and edit that copy (nano \"$work/main.c\"); change capacity and Grace score independently. Compile from the course root with gcc -std=c17 -Wall -Wextra -Wpedantic -Werror -pthread -I native/examples/concurrent-storage-3 -I native/examples/execution-6 \"$work/main.c\" native/examples/concurrent-storage-3/queue.c native/examples/execution-6/table.c -o \"$work/program\", then \"$work/program\". Use the same command again for each edit. The included code is actual POSIX C in Browser Linux or native Linux, not an inline Wasm thread demonstration; the scratch copy and checker leave your source files untouched.",
        "extensionCode": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include \"table.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nenum { REQUESTS = 4 };\ntypedef struct { unsigned request; Row row; } Request;\ntypedef struct { bool processed; Status result; bool logged; } Reply;\ntypedef struct {\n    WorkQueue *queue;\n    const Request *requests;   /* Immutable until all three workers have joined. */\n    FILE *log;                 /* Only the owner writes while workers run. */\n    size_t capacity;           /* Immutable logical bound for the owner's message. */\n    Table table;               /* Only the owner accesses this during execution. */\n    Reply replies[REQUESTS];    /* Copied results, read by main after join. */\n} Service;\ntypedef struct { Service *service; int first; bool admitted; } Client;\n\nstatic const char *status_name(Status result) {\n    switch (result) {\n    case OK: return \"OK\";\n    case DUPLICATE: return \"DUPLICATE\";\n    case FULL: return \"FULL\";\n    case INVALID: return \"INVALID\";\n    case MISSING: return \"MISSING\";\n    }\n    return \"UNKNOWN\";\n}\n\nstatic void *submit(void *arg) {\n    Client *client = arg;\n    /* The existing queue copies the integer slot index, not the row itself.\n       Both referenced Request objects remain immutable and alive. */\n    client->admitted = offer_work(client->service->queue, client->first) &&\n                       offer_work(client->service->queue, client->first + 1);\n    return NULL;\n}\n\nstatic void *owner(void *arg) {\n    Service *s = arg;\n    int slot;\n    while (take_work(s->queue, &slot)) {\n        if (slot < 0 || slot >= REQUESTS || s->replies[slot].processed)\n            exit(1);\n        const Request *request = &s->requests[slot];\n        Status result = insert_row(&s->table, request->row);\n        char message[64];       /* Owner-only storage, not a shared array. */\n        int n = snprintf(message, s->capacity,\n                         \"request=%u row=%\" PRIu32 \" status=%s\",\n                         request->request, request->row.id, status_name(result));\n        bool logged = false;\n        if (n >= 0 && (size_t)n < s->capacity) {\n            /* Owner serializes the whole record, not just each library call.\n               I/O failure can still leave a partial record. */\n            logged = fputs(\"log \", s->log) != EOF &&\n                     fputs(message, s->log) != EOF &&\n                     fputc('\\n', s->log) != EOF;\n        }\n        /* Record-formatting failure does not undo the in-memory operation. */\n        s->replies[slot] = (Reply){true, result, logged};\n    }\n    return NULL;\n}\n\nint main(void) {\n    const Request requests[REQUESTS] = {\n        {1, {1, \"Ada\", 90}}, {2, {1, \"Other\", 0}},\n        {3, {2, \"Grace\", 80}}, {4, {2, \"Other\", 0}}\n    };\n    size_t capacity = 64;       /* Try a smaller logical capacity. */\n    if (capacity == 0 || capacity > 64) return 1;\n    FILE *log = tmpfile();\n    if (!log) return 1;\n    WorkQueue queue;\n    init_work(&queue);\n    Service s = {.queue=&queue, .requests=requests, .log=log, .capacity=capacity};\n    Client clients[] = {{&s, 0, false}, {&s, 2, false}};\n    pthread_t writer, producers[2];\n    CHECK(pthread_create(&writer, NULL, owner, &s));\n    for (size_t i = 0; i < 2; ++i)\n        CHECK(pthread_create(&producers[i], NULL, submit, &clients[i]));\n    for (size_t i = 0; i < 2; ++i)\n        CHECK(pthread_join(producers[i], NULL));\n    close_work(&queue);\n    CHECK(pthread_join(writer, NULL));\n\n    bool ok = clients[0].admitted && clients[1].admitted;\n    size_t records = 0;\n    if (fflush(log) != 0 || fseek(log, 0, SEEK_SET) != 0) ok = false;\n    char line[96];\n    while (ok && fgets(line, sizeof line, log)) {\n        if (fputs(line, stdout) == EOF) ok = false;\n        ++records;\n    }\n    if (ferror(log)) ok = false;\n    if (fclose(log) != 0) ok = false;\n    for (size_t i = 0; i < REQUESTS; ++i) {\n        Reply reply = s.replies[i];\n        if (!reply.processed) ok = false;\n        if (printf(\"reply=%u result=%s logged=%d\\n\", requests[i].request,\n                   status_name(reply.result), reply.logged) < 0) ok = false;\n    }\n    for (size_t i = 0; i < s.table.count; ++i) {\n        Row row = s.table.rows[i];\n        if (printf(\"row=%\" PRIu32 \" name=%s score=%\" PRIu32 \"\\n\",\n                   row.id, row.name, row.score) < 0) ok = false;\n    }\n    if (printf(\"rows=%zu records=%zu\\n\", s.table.count, records) < 0) ok = false;\n    destroy_work(&queue);\n    return ok ? 0 : 1;\n}\n"
      },
      "4": {
        "intro": "Shutdown must wake blocked participants and decide what happens to already accepted work. Cooperative closure is easier to reason about than abrupt cancellation.",
        "explanation": "Each independently initialized run starts a producer and consumer. The producer copies eight IDs, closes twice, and returns. The consumer drains accepted IDs until closed-and-empty. main waits for both joins, verifies every ID in order and the count and total, then checks that further offers reject and empty takes preserve output. Only then does it destroy synchronization objects. The actual blocked wait/close behavior is separately tested by tools/check_coordination.py at capacities 4,3,1. This fixture teaches cooperative closure, not asynchronous cancellation; a cancelled thread needs separately designed cleanup/ownership rules. <a href=\"#/tools/threadsanitizer\">Read the optional ThreadSanitizer note</a> for detector scope and limitations. Distinguish rejected execution (the worker can report an error and release its request) from worker/infrastructure failure. The CHECK macro exits the demonstration process on a nonzero pthread result; it does not implement recoverable shutdown. A recoverable coordinator must detect the failure, close and broadcast to wake blocked participants, join all remaining users, account for each queued and in-flight request, and either produce an explicit failure reply and release it or transfer it to a new safe owner. No owner should release an already transferred object. That policy and asynchronous cancellation are not implemented here. In the owner-log experiment, main joins both producers, closes the queue, then joins the owner before reading its table, replies or stream, checking I/O and destroying the queue. Thread safety is not async-signal safety: do not run this formatting/logging sequence or mutex operations in an asynchronous signal handler. A stream log is not a transaction log or a durable commit; transaction isolation needs a separate application protocol (introduced in <a href=\"#/chapter/multi-client/2\">Chapter 53, transaction ownership</a>).",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nenum { WORK_ITEMS = 8 };\ntypedef struct {\n    WorkQueue *queue;\n    int ids[WORK_ITEMS];\n    size_t count;\n    long total;\n} Run;\nvoid *produce(void *arg) {\n    Run *run = arg;\n    for (int i = 1; i <= WORK_ITEMS; ++i)\n        if (!offer_work(run->queue, i)) return NULL;\n    close_work(run->queue);\n    close_work(run->queue);\n    return NULL;\n}\nvoid *consume(void *arg) {\n    Run *run = arg;\n    int value;\n    while (take_work(run->queue, &value)) {\n        if (run->count == WORK_ITEMS) exit(1);\n        run->ids[run->count++] = value;\n        run->total += value;\n    }\n    return NULL;\n}\nbool cycle(void) {\n    WorkQueue q; init_work(&q);\n    Run run = {.queue = &q};\n    pthread_t a, b;\n    CHECK(pthread_create(&b, NULL, consume, &run));\n    CHECK(pthread_create(&a, NULL, produce, &run));\n    CHECK(pthread_join(a, NULL));\n    CHECK(pthread_join(b, NULL));\n    bool ok = run.count == WORK_ITEMS && run.total == 36;\n    for (size_t i = 0; i < run.count; ++i)\n        if (run.ids[i] != (int)i + 1) ok = false;\n    int out = 77;\n    if (offer_work(&q, 99) || take_work(&q, &out) || out != 77) ok = false;\n    destroy_work(&q);\n    return ok;\n}\nint main(void) {\n    unsigned cycles = 20;\n    for (unsigned run = 0; run < cycles; ++run)\n        if (!cycle()) return 1;\n    printf(\"%u start-drain-join cycles passed\\n\", cycles);\n    return 0;\n}\n",
        "expected": "20 start-drain-join cycles passed",
        "walkthrough": "Twenty independent finite runs check exact FIFO IDs 1 through 8, total 36, closed rejection, empty preservation and completed joins. The lifecycle model orders dependencies: main may begin joining earlier, but both joins must return before destruction. No sleeps or observed schedule assumptions.",
        "pitfall": "pthread_cancel can require cleanup handlers for held resources; it is not a drop-in replacement for this cooperative close protocol.",
        "question": "When may synchronization objects be destroyed?",
        "choices": [
          "As soon as close sets a flag",
          "After every accessing worker has finished"
        ],
        "answer": 1,
        "why": "A woken or draining worker may still need the lock and conditions.",
        "tryit": "Save a copy of your current draft before restoring or editing, and paste it back when finished. Change unsigned cycles = 20 to 25. Run edited source; expect 25 start-drain-join cycles passed, with the per-cycle checks unchanged. Run python3 tools/check_coordination.py --compiler gcc in Browser Linux for the actual waiting close and wakeup cases. Explain why repeated passing runs are not a starvation or cancellation guarantee.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nenum { WORK_ITEMS = 8 };\ntypedef struct {\n    WorkQueue *queue;\n    int ids[WORK_ITEMS];\n    size_t count;\n    long total;\n} Run;\nvoid *produce(void *arg) {\n    Run *run = arg;\n    for (int i = 1; i <= WORK_ITEMS; ++i)\n        if (!offer_work(run->queue, i)) return NULL;\n    close_work(run->queue);\n    close_work(run->queue);\n    return NULL;\n}\nvoid *consume(void *arg) {\n    Run *run = arg;\n    int value;\n    while (take_work(run->queue, &value)) {\n        if (run->count == WORK_ITEMS) exit(1);\n        run->ids[run->count++] = value;\n        run->total += value;\n    }\n    return NULL;\n}\nbool cycle(void) {\n    WorkQueue q; init_work(&q);\n    Run run = {.queue = &q};\n    pthread_t a, b;\n    CHECK(pthread_create(&b, NULL, consume, &run));\n    CHECK(pthread_create(&a, NULL, produce, &run));\n    CHECK(pthread_join(a, NULL));\n    CHECK(pthread_join(b, NULL));\n    bool ok = run.count == WORK_ITEMS && run.total == 36;\n    for (size_t i = 0; i < run.count; ++i)\n        if (run.ids[i] != (int)i + 1) ok = false;\n    int out = 77;\n    if (offer_work(&q, 99) || take_work(&q, &out) || out != 77) ok = false;\n    destroy_work(&q);\n    return ok;\n}\nint main(void) {\n    unsigned cycles = 20;\n    for (unsigned run = 0; run < cycles; ++run)\n        if (!cycle()) return 1;\n    printf(\"%u start-drain-join cycles passed\\n\", cycles);\n    return 0;\n}\n",
          "queue.h": "#ifndef CF_WORK_QUEUE_H\n#define CF_WORK_QUEUE_H\n#include <pthread.h>\n#include <stdbool.h>\n#include <stddef.h>\n\nenum { WORK_CAP = 4 };\n_Static_assert(WORK_CAP > 0, \"queue capacity must be positive\");\ntypedef struct {\n    int data[WORK_CAP];\n    size_t head, count;\n    bool closed;\n    pthread_mutex_t lock;\n    pthread_cond_t ready, space;\n} WorkQueue;\n\nvoid init_work(WorkQueue *q);\nbool offer_work(WorkQueue *q, int value);\nbool take_work(WorkQueue *q, int *out);\nvoid close_work(WorkQueue *q);\nvoid destroy_work(WorkQueue *q);\n#endif\n",
          "queue.c": "#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nvoid init_work(WorkQueue *q) {\n    q->head = q->count = 0; q->closed = false;\n    CHECK(pthread_mutex_init(&q->lock, NULL));\n    CHECK(pthread_cond_init(&q->ready, NULL));\n    CHECK(pthread_cond_init(&q->space, NULL));\n}\nbool offer_work(WorkQueue *q, int value) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (q->count == WORK_CAP && !q->closed)\n        CHECK(pthread_cond_wait(&q->space, &q->lock));\n    if (q->closed) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    q->data[(q->head + q->count) % WORK_CAP] = value;\n    ++q->count;\n    CHECK(pthread_cond_signal(&q->ready));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nbool take_work(WorkQueue *q, int *out) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (!q->count && !q->closed)\n        CHECK(pthread_cond_wait(&q->ready, &q->lock));\n    if (!q->count) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    *out = q->data[q->head];\n    q->head = (q->head + 1) % WORK_CAP;\n    --q->count;\n    CHECK(pthread_cond_signal(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nvoid close_work(WorkQueue *q) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    q->closed = true;\n    CHECK(pthread_cond_broadcast(&q->ready));\n    CHECK(pthread_cond_broadcast(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n}\nvoid destroy_work(WorkQueue *q) {\n    CHECK(pthread_cond_destroy(&q->ready));\n    CHECK(pthread_cond_destroy(&q->space));\n    CHECK(pthread_mutex_destroy(&q->lock));\n}\n"
        }
      }
    },
    "practicePlan": {
      "goal": "Use a bounded copied-request queue as a foundation for a single-writer storage service.",
      "tasks": [
        "Run concurrent-storage-1 and compare the actual standard thread result with the POSIX API taught earlier.",
        "Run concurrent-storage-2 with edited caller and capacity; distinguish copied admission, rejected offer and retained caller ownership.",
        "Run the separate actual owned-request fixture: python3 tools/check_owned_requests.py --compiler gcc. Read native/owned-requests/README.md and owned.c; verify successful transfer, full/closed caller retention, rejected execution and exactly one release per ID. Repeat with --sanitize if available.",
        "Run concurrent-storage-3 with six IDs. Inspect every reply and the rejected ID 3; describe how a real response channel and durable acknowledgement would differ.",
        "Revisit the Chapter 22 table workshop (#/chapter/tables/practice) and native/examples/tables-5.c. Run make example EXAMPLE=tables-5 RUN_ONLY=1 to see 2 | Grace | 88 and table contract passed; make example EXAMPLE=tables-5 checks that output. Extend a separate draft of the owner with request IDs 1: insert Ada90 ID1 → OK; 2: insert Grace80 ID2 → OK; 3: duplicate ID2 Other0 → DUPLICATE; 4: update ID2 score88 → OK; 5: delete ID1 → OK. Return copied request ID and Status from the actual table API. Compare every intermediate logical state using the independent table fixture in Chapter 22; final row is only ID2 Grace88. The queued int fixture does not do this automatically.",
        "Run concurrent-storage-4 with 25 cycles, then python3 tools/check_coordination.py --compiler gcc for full/empty blocked wait and closure fixtures. Use Open Browser Linux to run make check-examples PART=8.",
        "Run the owner-log application fixture from lesson 3. Before running, predict each actual insert status; then predict complete records at capacities 25, 26, 32 and 33, then reduce the logical message capacity and edit the Grace score in a scratch copy. Compare execution replies, final rows and complete log records separately. The logged bit is not durable acknowledgement."
      ],
      "checks": [
        "Every admitted request obtains one copied reply or a drained value. Rejected execution leaves the writer state unchanged at that request; rejected admission retains ownership.",
        "Both joins return before destruction, shutdown broadcasts the conditions, and closed-empty take preserves output.",
        "Distinguish a finite test from starvation freedom, asynchronous cancellation and durable storage guarantees.",
        "The separate owned fixture proves transfer and release for its four distinct allocated IDs; do not attribute heap ownership transfer to copied integers. In your table extension distinguish successful admission from copied execution statuses and any future durable commit.",
        "Explain why only one owner accesses table and stream during execution, why distinct requests retain their per-producer order but not a fixed global order, and why MT-Safe does not imply an atomic operation, signal-handler safety or transaction isolation. Check each request’s logged bit independently, including exact-count truncation and mixed successful/failed formatting in one run."
      ],
      "example": "concurrent-storage-4",
      "command": "make check-examples PART=8"
    }
  },
  "os-mapping": {
    "intro": "A file mapping associates a range of virtual addresses with bytes of a file. The operating system manages the backing pages; the program still owns its logical bounds and cleanup. Compare real shared and private mappings on a disposable file in Browser Linux or native POSIX. Neither a mapped store nor a successful sync in this example is proof of survival after power loss.",
    "outcomes": [
      "Distinguish virtual addresses, file offsets, logical length and page permissions.",
      "Check mapping and synchronization results, reject invalid bounds and release resources.",
      "Compare shared and private mappings using separate file reads and distinguish visibility from physical durability."
    ],
    "practicePlan": {
      "goal": "Defend a bounded file-mapping contract using independent bytes and failures.",
      "tasks": [
        "Predict the shared file bytes and three rejected requests. In native/examples/os-mapping-1/main.c change the value in edit(fd, length, 1, 'X') to Y (or keep that edit if already done). Run make example EXAMPLE=os-mapping-1 RUN_ONLY=1 and compare AYCD with all flags unchanged.",
        "Predict private and file bytes separately. In native/examples/os-mapping-2/main.c change view[1] from X to Y (or keep that edit if already done). Run make example EXAMPLE=os-mapping-2 RUN_ONLY=1 and compare private=AYCD file=ABCD. Explain why MAP_PRIVATE is not a durable update.",
        "After both edits, run python3 tools/check_os_mapping.py --compiler gcc --learner-edited in Browser Linux. It compiles copies of your current files and checks both literal edited results without changing them. If an output differs, inspect and fix the edit, then rerun. The separate maintainer mutation audit (without --learner-edited) needs pristine starter files; do not run it on edited work or restore over your drafts.",
        "Describe the distinction between visibility, a successful synchronization request and physical persistence after a crash."
      ],
      "checks": [
        "Only access live mapped bytes within the validated logical length, regardless of page rounding.",
        "The file read independently verifies observed shared bytes; do not equate this with a power-loss test.",
        "Private writes change the local view, not the backing file. Unmap and close each acquired resource."
      ],
      "example": "os-mapping-1",
      "command": "python3 tools/check_os_mapping.py --compiler gcc --learner-edited",
      "reason": "Transfer both edited example files to the same Browser Linux session before running the edited checker. It checks the two literal edited outputs without modifying your files."
    },
    "topics": {
      "1": {
        "intro": "A file-backed mapping gives access to real file bytes within a checked range.",
        "explanation": "Revisit the <a href=\"#/architecture/virtual\">virtual-address model</a>. POSIX mmap returns a pointer to a live mapped region or MAP_FAILED, not NULL on failure. The offset is zero here; other offsets must respect the platform page alignment. PROT_READ and PROT_WRITE request readable and writable pages. MAP_SHARED associates changes with the backing object. A page-rounded mapping does not give permission to read beyond the logical file length; a file truncated by another process may invalidate assumptions. This fixture owns one temporary file and does not allow another process to truncate it. The helper checks the actual size with fstat, rejects zero length and out-of-range indices before mapping, and checks MAP_FAILED before dereferencing. The file is initialized with four bytes; a short initial write or file read is a failure in this bounded fixture. For general transfers use the previous chapter’s partial-I/O loop.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include <sys/mman.h>\n#include <sys/stat.h>\n#include <unistd.h>\n\nstatic int edit(int fd, size_t length, size_t index, char value) {\n    struct stat st;\n    if (fstat(fd, &st) == -1 || st.st_size < 0 ||\n        length == 0 || index >= length ||\n        (uintmax_t)length > (uintmax_t)st.st_size)\n        return 0;\n    char *bytes = mmap(NULL, length, PROT_READ | PROT_WRITE,\n                       MAP_SHARED, fd, 0);\n    if (bytes == MAP_FAILED) return 0;\n    bytes[index] = value;\n    int synced = msync(bytes, length, MS_SYNC) == 0;\n    int unmapped = munmap(bytes, length) == 0;\n    return synced && unmapped;\n}\n\nint main(void) {\n    char path[] = \"mapping-XXXXXX\";\n    const char initial[] = \"ABCD\";\n    const size_t length = sizeof initial - 1;\n    int fd = mkstemp(path);\n    if (fd == -1) return 1;\n    if (unlink(path) == -1) { close(fd); return 2; }\n    int result = 3;\n    if (ftruncate(fd, (off_t)length) == 0 &&\n        pwrite(fd, initial, length, 0) == (ssize_t)length) {\n        int zero = edit(fd, 0, 0, 'Z');\n        int outside = edit(fd, length, length, 'Z');\n        int oversize = edit(fd, length + 1, 0, 'Z');\n        int ok = edit(fd, length, 1, 'X');\n        char observed[4];\n        if (!zero && !outside && !oversize && ok &&\n            pread(fd, observed, length, 0) == (ssize_t)length) {\n            printf(\"bytes=%.4s zero_rejected=%d end_rejected=%d oversize_rejected=%d sync_ok=%d\\n\",\n                   observed, !zero, !outside, !oversize, ok);\n            result = 0;\n        }\n    }\n    if (close(fd) == -1) result = 4;\n    return result;\n}\n",
        "expected": "bytes=AXCD zero_rejected=1 end_rejected=1 oversize_rejected=1 sync_ok=1",
        "walkthrough": "mkstemp creates a unique disposable file in the current writable directory. Unlinking its name leaves the open descriptor usable until cleanup. ftruncate sets the length, pwrite initializes four bytes, then the checked edit changes index 1. msync with MS_SYNC requests synchronized updates and its return is checked; munmap releases the mapping even if synchronization reports failure. pread reads the backing file separately after unmapping. The code never uses the pointer after unmap.",
        "pitfall": "Do not use MAP_FAILED as a pointer, touch bytes outside the logical length or access a mapping after munmap. Do not infer that a mapping keeps a file from being truncated by other actors. No deliberate protection or out-of-bounds fault is needed. A sync failure may leave data modified; it does not roll a store back.",
        "prediction": "Predict the four file bytes and whether the three invalid requests are rejected before accessing a mapping.",
        "question": "Why check the requested length against the file size even when address pages are larger?",
        "choices": [
          "The page rounding makes every byte a valid file byte",
          "The logical backing length bounds our contract; page rounding does not extend it",
          "The mmap call initializes new file bytes automatically"
        ],
        "answer": 1,
        "why": "A mapping deals in virtual pages, but the program must respect the logical backing range and its lifetime.",
        "tryit": "Edit the value in edit(fd, length, 1, 'X') to Y. Predict AYCD with all flags unchanged. In Browser Linux edit native/examples/os-mapping-1/main.c and run make example EXAMPLE=os-mapping-1 RUN_ONLY=1.",
        "runtime": "native",
        "input": "",
        "exampleTable": {
          "caption": "Mapping contract boundaries",
          "headings": [
            "Stage",
            "Check",
            "Meaning"
          ],
          "rows": [
            [
              "Before mapping",
              "Length and index",
              "Reject invalid logical range"
            ],
            [
              "Map",
              "MAP_FAILED",
              "No valid pointer on failure"
            ],
            [
              "Sync",
              "MS_SYNC result",
              "Report request outcome, not crash survival"
            ],
            [
              "Release",
              "munmap then close",
              "Stop using the mapping"
            ]
          ]
        }
      },
      "2": {
        "intro": "A private mapping can change its local bytes without changing the backing file.",
        "explanation": "MAP_PRIVATE provides a private copy-on-write view for this fixture. The OS may initially share backing pages, then supply private storage when a process writes; this mechanism is not a promise about the number of physical copies. The four initialized bytes are mapped with read/write protection, index 1 is modified, and a copy is made before unmapping. The independent pread reads the file through its descriptor. With no other writer the file still contains ABCD. Compare this to lesson 1. MAP_SHARED allows updates to the backing object; a successful MS_SYNC result reports the requested synchronization, not a physical-device crash test. POSIX fsync requests synchronization of file data and relevant metadata; durable replacement and directory entries, filesystem semantics, hardware and failure assumptions require separate protocols. Neither this guest nor a native scratch-file run tests power loss.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <stdio.h>\n#include <stdlib.h>\n#include <sys/mman.h>\n#include <unistd.h>\n\nint main(void) {\n    char path[] = \"private-XXXXXX\";\n    const char initial[] = \"ABCD\";\n    const size_t length = sizeof initial - 1;\n    int fd = mkstemp(path);\n    if (fd == -1) return 1;\n    if (unlink(path) == -1) { close(fd); return 2; }\n    int result = 3;\n    if (ftruncate(fd, (off_t)length) == 0 &&\n        pwrite(fd, initial, length, 0) == (ssize_t)length) {\n        char *view = mmap(NULL, length, PROT_READ | PROT_WRITE,\n                          MAP_PRIVATE, fd, 0);\n        if (view != MAP_FAILED) {\n            view[1] = 'X';\n            char local[4], file[4];\n            for (size_t i = 0; i < length; ++i) local[i] = view[i];\n            int unmapped = munmap(view, length) == 0;\n            if (unmapped &&\n                pread(fd, file, length, 0) == (ssize_t)length) {\n                printf(\"private=%.4s file=%.4s\\n\", local, file);\n                result = 0;\n            }\n        }\n    }\n    if (close(fd) == -1) result = 4;\n    return result;\n}\n",
        "expected": "private=AXCD file=ABCD",
        "walkthrough": "The private view changes from ABCD to AXCD. The local array records that view while it is still live. The following file read returns the original bytes after the view is released. Both arrays are printed with explicit four-byte precision.",
        "pitfall": "Do not assume private writes reach the file. Do not use a pointer after unmapping. Do not claim a durable transaction from a mapped store, a readback or a successful synchronization call.",
        "prediction": "Predict the private bytes and the file bytes; identify which one changes.",
        "question": "Which observation is evidence of crash durability?",
        "choices": [
          "A mapped write is visible through a pointer",
          "A separate read returns the bytes before a crash",
          "Neither alone; a durability protocol and its failure assumptions must be tested"
        ],
        "answer": 2,
        "why": "Visibility and synchronization status are not equivalent to survival after power loss.",
        "tryit": "Change view[1] from X to Y. Predict private=AYCD file=ABCD. Run the edited example using make example EXAMPLE=os-mapping-2 RUN_ONLY=1.",
        "runtime": "native",
        "input": ""
      }
    }
  },
  "os-readiness": {
    "intro": "A descriptor may have no bytes yet rather than be finished. Use actual local pipes and bounded readiness checks, then controlled error sequences and a self-directed signal to separate OS observations from retry policy. Browser Linux or a supported native POSIX host is required for these operations, not the inline ISO C sandbox.",
    "outcomes": [
      "Interpret readiness, timeouts, buffered data, hangup and read returning EOF.",
      "Preserve flags, distinguish nonblocking errors and retain partial progress under bounded retries.",
      "Use sigaction and a signal flag without making timing or automatic restart claims."
    ],
    "practicePlan": {
      "goal": "Predict, edit and verify a finite readiness lifecycle.",
      "tasks": [
        "Edit the pipe payload to C23? and compare the actual drained bytes after the writer closes.",
        "Edit only the actual nonblocking message to NO, leaving scripted=OK; trace the retry offset independently.",
        "Request SA_RESTART in lesson 3 and check the requested flag; do not claim actual interrupted calls were restarted.",
        "Run the edited checker after transferring all three edits. The separate maintainer mutation audit requires pristine starters; do not run it on edited work or restore over your drafts."
      ],
      "checks": [
        "POLLIN means potential progress; HUP does not discard buffered bytes.",
        "Would-block is not EOF. EINTR cannot discard prior progress.",
        "Self-directed signal flag changes are actual; the interruption script is controlled."
      ],
      "example": "os-readiness-1",
      "command": "python3 tools/check_os_e24.py --compiler gcc --chapter readiness --learner-edited",
      "reason": "Transfer all three documented source edits to the same Browser Linux session before running the edited checker. It compiles copies and checks literal outputs without modifying your source files."
    },
    "topics": {
      "1": {
        "intro": "Readiness indicates possible progress on a descriptor, not a whole message.",
        "explanation": "After <a href=\"#/chapter/os-fd-io/1\">descriptor byte streams</a> and <a href=\"#/chapter/os-mapping/2\">mapped file visibility</a>, return to pipe bytes that arrive asynchronously. POSIX poll takes an array of pollfd records, the count of records, and a timeout in milliseconds; zero asks for an immediate observation, positive values bound the requested wait, and -1 waits indefinitely. A positive return counts descriptors with reported events, zero means timeout, and -1 means error (possibly EINTR). POLLIN means input can be read without blocking in the observed state; POLLHUP reports hangup, not proof that every buffered byte has been consumed. Read the revents bits individually because event combinations vary. In this single-threaded fixture the only writer is ours. Four known bytes fit in the newly created empty pipe; we deliberately reject any unexpected short transfer. Unlike the general partial-I/O loop in chapter 39, this is a tightly controlled readiness fixture.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <poll.h>\n#include <stdio.h>\n#include <unistd.h>\n\nint main(void) {\n    int p[2];\n    if (pipe(p) == -1) return 1;\n    int rc = 2;\n    int writer = p[1];\n    struct pollfd watch = { .fd = p[0], .events = POLLIN };\n    /* Neither endpoint has another user in this fixture. */\n    int empty = poll(&watch, 1, 0) == 0;\n    const char bytes[] = \"C17!\";\n    char got[4], tail;\n    if (!empty || write(writer, bytes, 4) != 4 ||\n        poll(&watch, 1, 0) != 1 || !(watch.revents & POLLIN))\n        goto done;\n    int ready = 1;\n    int closed = close(writer);\n    writer = -1;\n    if (closed == -1) goto done;\n    /* A hangup may coexist with unread bytes. Read before reporting EOF. */\n    if (poll(&watch, 1, 0) != 1 ||\n        !(watch.revents & POLLIN) ||\n        (watch.revents & (POLLERR | POLLNVAL)) ||\n        read(p[0], got, sizeof got) != 4)\n        goto done;\n    if (poll(&watch, 1, 0) != 1 ||\n        !(watch.revents & POLLHUP) || read(p[0], &tail, 1) != 0)\n        goto done;\n    printf(\"empty_timeout=%d ready=%d drained=%.4s eof=1\\n\",\n           empty, ready, got);\n    rc = 0;\ndone:\n    if (writer != -1 && close(writer) == -1) rc = 3;\n    if (close(p[0]) == -1) rc = 3;\n    return rc;\n}\n",
        "expected": "empty_timeout=1 ready=1 drained=C17! eof=1",
        "walkthrough": "The first poll observes a live empty pipe without waiting. The write makes bytes available. Close the only writer, then poll and drain the buffered bytes before the final read returns zero. The code checks required bits rather than whole event masks. Both acquired descriptors are closed exactly once.",
        "pitfall": "Do not replace a read with a poll result or interpret POLLHUP as permission to discard queued bytes. In concurrent code readiness may change before the next operation; use nonblocking I/O and handle would-block.",
        "prediction": "Predict the first poll result, the drained bytes, and when EOF becomes observable.",
        "question": "The writer closes with four unread bytes queued. What should the reader do?",
        "choices": [
          "Report EOF immediately and drop all queued bytes",
          "Read the available bytes, then observe EOF through read returning zero",
          "Expect poll to return the four-byte message itself"
        ],
        "answer": 1,
        "why": "Hangup and unread data can coexist. Consume the queued bytes before a zero-byte result establishes end of stream.",
        "tryit": "Change \"C17!\" to \"C23?\" and predict drained=C23? with all flags unchanged. In Browser Linux edit native/examples/os-readiness-1/main.c and run make example EXAMPLE=os-readiness-1 RUN_ONLY=1.",
        "runtime": "native",
        "input": "",
        "exampleTable": {
          "caption": "Pipe readiness and consumption",
          "headings": [
            "Pipe state",
            "Observation",
            "Next action"
          ],
          "rows": [
            [
              "Live, empty",
              "poll returns 0",
              "Wait later or report timeout"
            ],
            [
              "Bytes queued",
              "POLLIN",
              "Read actual bytes"
            ],
            [
              "Writer closed, bytes queued",
              "Readable; HUP may coexist",
              "Drain bytes"
            ],
            [
              "Writer closed, drained",
              "POLLHUP; read returns zero",
              "EOF"
            ]
          ]
        }
      },
      "2": {
        "intro": "Keep descriptor flags and distinguish a temporary lack of bytes from EOF.",
        "explanation": "POSIX fcntl(fd, F_GETFL) retrieves file status flags. Set O_NONBLOCK with F_SETFL and the old flags ORed in; replacing the entire set can drop unrelated status flags. The change applies to the open file description and may affect aliases. Read returning -1 requires checking errno; for nonblocking input EAGAIN or EWOULDBLOCK means try again when ready, not EOF. A zero result means EOF for a nonzero request on this pipe after the last writer closes. EINTR means the operation was interrupted; a positive count must still advance the offset. The actual pipe checks are separated from a deterministic event script: BYTE, INTERRUPT, NOT_READY, TIMEOUT and ERROR. Eight attempts are a finite budget, not a measured deadline. RETRY-like events consume an attempt but no bytes; a real program should return to a bounded readiness wait (lesson 42.3), not poll with zero timeout repeatedly.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <errno.h>\n#include <fcntl.h>\n#include <stdio.h>\n#include <unistd.h>\n\nenum Event { INTERRUPT, NOT_READY, BYTE, TIMEOUT, ERROR };\nenum Result { COMPLETE, EXPIRED, FAILED, BUDGET };\n\nstatic enum Result scripted(const enum Event *events, size_t n,\n                            char out[2]) {\n    char scratch[2];\n    size_t used = 0;\n    for (size_t attempt = 0; attempt < n && attempt < 8; ++attempt) {\n        switch (events[attempt]) {\n        case INTERRUPT: /* simulated EINTR */ continue;\n        case NOT_READY: /* simulated EAGAIN */ continue;\n        case TIMEOUT: return EXPIRED;\n        case ERROR: return FAILED;\n        case BYTE:\n            scratch[used] = \"OK\"[used];\n            if (++used == sizeof scratch) {\n                out[0] = scratch[0];\n                out[1] = scratch[1];\n                return COMPLETE;\n            }\n        }\n    }\n    return BUDGET;\n}\n\nint main(void) {\n    int p[2];\n    if (pipe(p) == -1) return 1;\n    int writer = p[1], rc = 2;\n    int flags = fcntl(p[0], F_GETFL);\n    char got[2], byte;\n    const char message[] = \"OK\";\n    if (flags == -1 || fcntl(p[0], F_SETFL, flags | O_NONBLOCK) == -1)\n        goto done;\n    int after = fcntl(p[0], F_GETFL);\n    if (after == -1 || !(after & O_NONBLOCK) ||\n        (after & flags) != flags) goto done;\n    ssize_t n = read(p[0], &byte, 1);\n    if (n != -1 || (errno != EAGAIN && errno != EWOULDBLOCK))\n        goto done;\n    if (write(writer, message, 2) != 2 || read(p[0], got, 2) != 2)\n        goto done;\n    int closed = close(writer);\n    writer = -1;\n    if (closed == -1 || read(p[0], &byte, 1) != 0) goto done;\n\n    /* Controlled events, not claims about actual interrupted syscalls. */\n    char published[2] = {'-', '-'};\n    const enum Event success[] = {BYTE, INTERRUPT, NOT_READY, BYTE};\n    const enum Event late[] = {BYTE, TIMEOUT};\n    const enum Event error[] = {BYTE, ERROR};\n    const enum Event many[] = {INTERRUPT, INTERRUPT, INTERRUPT, INTERRUPT,\n                               INTERRUPT, INTERRUPT, INTERRUPT, INTERRUPT, BYTE};\n    if (scripted(success, 4, published) != COMPLETE ||\n        published[0] != 'O' || published[1] != 'K' ||\n        scripted(late, 2, published) != EXPIRED ||\n        scripted(error, 2, published) != FAILED ||\n        scripted(many, 9, published) != BUDGET ||\n        published[0] != 'O' || published[1] != 'K') goto done;\n    printf(\"would_block=1 bytes=%.2s eof=1 scripted=%.2s timeout_error_budget=1\\n\",\n           got, published);\n    rc = 0;\ndone:\n    if (writer != -1 && close(writer) == -1) rc = 3;\n    if (close(p[0]) == -1) rc = 3;\n    return rc;\n}\n",
        "expected": "would_block=1 bytes=OK eof=1 scripted=OK timeout_error_budget=1",
        "walkthrough": "The actual empty pipe returns would-block; two written bytes are read before EOF. The script writes bytes to scratch, ignoring interruption and temporary unavailability without resetting used. It publishes only when both bytes arrive; a timeout, error or exhausted budget never overwrites the earlier complete output. The script does not cause an actual kernel interruption.",
        "pitfall": "Inspect errno only when the operation reports an error. Retrying forever is not a timeout strategy. A readiness loop needs a finite attempt budget or absolute monotonic deadline; a fresh full timeout after each EINTR can extend the total wait.",
        "prediction": "Predict the actual pipe result before writing and after closing the writer. Trace the scripted offset through BYTE, INTERRUPT, NOT_READY, BYTE.",
        "question": "An attempt returns EINTR after a prior successful byte. What happens to the prior byte?",
        "choices": [
          "Discard it, restart the entire stream",
          "Count the interrupted call as another byte",
          "Keep the known offset; only a later positive count advances it"
        ],
        "answer": 2,
        "why": "Previously transferred bytes remain part of the stream; an interrupted attempt supplies no additional count.",
        "tryit": "Change only the actual message literal \"OK\" to \"NO\", leaving the scripted oracle unchanged. Expect bytes=NO and scripted=OK. In Browser Linux edit native/examples/os-readiness-2/main.c and run make example EXAMPLE=os-readiness-2 RUN_ONLY=1.",
        "runtime": "native",
        "input": "",
        "exampleTable": {
          "caption": "Progress in the event script",
          "headings": [
            "Event",
            "Used bytes",
            "Published result"
          ],
          "rows": [
            [
              "BYTE",
              "1",
              "Unchanged"
            ],
            [
              "INTERRUPT",
              "1",
              "Unchanged"
            ],
            [
              "NOT_READY",
              "1",
              "Unchanged"
            ],
            [
              "BYTE",
              "2",
              "OK"
            ],
            [
              "TIMEOUT / ERROR before complete",
              "Incomplete",
              "Previous result retained"
            ]
          ]
        }
      },
      "3": {
        "intro": "A signal is a notification; a handler is not a general-purpose callback.",
        "explanation": "POSIX sigaction installs a disposition, optionally returning the previous disposition, with an explicit mask and flags. In this single-threaded demonstration the handler only assigns a volatile sig_atomic_t variable. This supports the simple asynchronous flag access; it is not a general thread synchronization primitive. Avoid stdio, malloc and other operations not guaranteed async-signal-safe inside a handler. The program selects SIGUSR1, unblocks it while saving the earlier mask, raises the signal on itself, checks the flag, then restores the mask and prior disposition. SA_RESTART requests restarting certain interrupted operations; some calls still fail with EINTR and some operations restart by default or by platform rules. Do not infer that any particular system call was interrupted: no timing or scheduler dependency is needed here. The prior lesson separately checks retry and termination using a controlled script.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <signal.h>\n#include <stdio.h>\n\nstatic volatile sig_atomic_t observed;\nstatic void note(int signo) {\n    (void)signo;\n    observed = 1;\n}\n\nint main(void) {\n    struct sigaction action = { .sa_flags = 0 }, previous;\n    sigset_t one, old_mask;\n    const int chosen = SIGUSR1;\n    if (sigemptyset(&action.sa_mask) == -1 ||\n        sigemptyset(&one) == -1 || sigaddset(&one, chosen) == -1)\n        return 1;\n    action.sa_handler = note;\n    action.sa_flags = 0; /* No SA_RESTART request. */\n    if (sigaction(chosen, &action, &previous) == -1) return 2;\n    int rc = 3;\n    if (sigprocmask(SIG_UNBLOCK, &one, &old_mask) == 0) {\n        observed = 0;\n        int before = observed == 0;\n        if (raise(chosen) == 0 && observed == 1) {\n            printf(\"before=%d flag_set=1 restart_requested=%d\\n\",\n                   before, !!(action.sa_flags & SA_RESTART));\n            rc = 0;\n        }\n        if (sigprocmask(SIG_SETMASK, &old_mask, NULL) == -1) rc = 4;\n    }\n    if (sigaction(chosen, &previous, NULL) == -1) rc = 4;\n    return rc;\n}\n",
        "expected": "before=1 flag_set=1 restart_requested=0",
        "walkthrough": "The signal is self-directed while unblocked. The raw observed flag starts at zero and is one after raise. The output before=1 is the Boolean check observed == 0 before raising, whereas flag_set=1 confirms the raw flag became one. The flag is checked outside the handler. There is no formatted output or dynamic allocation in the handler, and the old disposition and mask are restored. The output records the requested SA_RESTART policy, not the restart of a syscall.",
        "pitfall": "Do not use signal delivery as a sleep substitute or use a handler to perform normal I/O work. Even with SA_RESTART, check return values and error codes according to each function contract.",
        "prediction": "Predict the raw observed flag before and after raise. Then predict before (the Boolean check observed == 0 before raising), flag_set, and whether SA_RESTART was requested.",
        "question": "Which action should this simple signal handler take?",
        "choices": [
          "Assign the sig_atomic_t flag only",
          "Print the signal message using printf",
          "Assume an interrupted read resumed successfully"
        ],
        "answer": 0,
        "why": "The flag is the handler’s only job. Normal code can inspect it and decide what to do next.",
        "tryit": "Change action.sa_flags = 0 to action.sa_flags = SA_RESTART. Predict restart_requested=1, with the other values unchanged. In Browser Linux edit native/examples/os-readiness-3/main.c and run make example EXAMPLE=os-readiness-3 RUN_ONLY=1.",
        "runtime": "native",
        "input": "",
        "exampleTable": {
          "caption": "Notification and normal control flow",
          "headings": [
            "Stage",
            "Owner",
            "Action"
          ],
          "rows": [
            [
              "Install",
              "Normal code",
              "Save old disposition and mask"
            ],
            [
              "Raise",
              "Normal code",
              "Deliver self-directed signal"
            ],
            [
              "Handle",
              "Signal handler",
              "Set the flag"
            ],
            [
              "Observe and restore",
              "Normal code",
              "Check flag; restore state"
            ]
          ]
        }
      }
    }
  },
  "os-ipc": {
    "intro": "Build a bounded frame protocol above ordered bytes, then use actual local socketpair endpoints and explicit half-close. The last lesson combines the readiness checks and ownership rules into a finite exchange. The decoder is ISO C; the actual local socket operations require POSIX, not the inline compiler sandbox. There is no external network or service.",
    "outcomes": [
      "Decode split and coalesced frames, enforce explicit size and frame-count limits, and recognize incomplete EOF.",
      "Observe actual full-duplex local stream and directional shutdown without assuming message boundaries.",
      "Track partial progress, bounded attempts and cleanup; publish complete validated output only."
    ],
    "practicePlan": {
      "goal": "Carry one framing contract through portable and actual local-stream examples.",
      "tasks": [
        "Change both stream literals in lessons 1 and 2 to the eight-byte C23?,NO fixture, keeping lengths 4 and 2. Compare both complete outputs and boundary flags. Inline drafts and Linux source drafts are separate: copy the edited literal into the Linux editor for lesson 1 too.",
        "Change the lesson 3 two-byte payload to NO. Compare the actual result and all deterministic failure flags.",
        "Run the edited checker after transferring all three edits. The separate maintainer mutation audit requires pristine starters; do not run it on edited work or restore over your drafts.",
        "Explain why a partly read frame cannot be published and why half-close is not descriptor cleanup."
      ],
      "checks": [
        "Length 0 and 17 are rejected before payload; length 16 accepts binary bytes.",
        "Check actual EOF in both directions and EPIPE without default signal termination.",
        "Timeout, error, early EOF and exhausted attempts must retain the earlier complete result and close acquired descriptors."
      ],
      "example": "os-ipc-1",
      "command": "python3 tools/check_os_e24.py --compiler gcc --chapter ipc --learner-edited",
      "reason": "Transfer all three documented source edits to the same Browser Linux session before running the edited checker. It compiles copies and checks literal outputs without modifying your source files."
    },
    "topics": {
      "1": {
        "intro": "Define frames above a byte stream; publish a frame only when its declared bytes are complete.",
        "explanation": "Build on <a href=\"#/chapter/os-readiness/2\">retained partial progress</a>. Our intentionally small protocol encodes one unsigned length byte (1–16) followed by precisely that many payload bytes. Zero and lengths above 16 are rejected before copying payload. It accepts at most two complete frames in this fixed-size result object. The Decoder separates a pending Frame, count of completed frames, a body flag and a used offset. feed receives a pointer and explicit byte count and processes only those bytes; no C-string sentinel is used. The pending bytes are owned by the decoder, not borrowed from the caller input. Complete frames are copied into stable slots. At EOF, end checks that no malformed header or unfinished payload remains. A truncated later frame must never overwrite an earlier complete frame. This regular ISO C17 example also runs inline; unlike the next two, it does not open a POSIX descriptor.",
        "code": "#include <stdio.h>\n#include <string.h>\n\nenum { LIMIT = 16, FRAMES = 2 };\nstruct Frame { size_t length; unsigned char data[LIMIT]; };\nstruct Decoder {\n    struct Frame frames[FRAMES], pending;\n    size_t count, used;\n    int body, failed;\n};\n\n/* Zero-length frames are rejected by this protocol. */\nstatic int feed(struct Decoder *d, const unsigned char *in, size_t n) {\n    if (d->failed) return 0;\n    for (size_t i = 0; i < n; ++i) {\n        if (!d->body) {\n            if (!in[i] || in[i] > LIMIT || d->count == FRAMES) {\n                d->failed = 1;\n                return 0;\n            }\n            d->pending.length = in[i];\n            d->used = 0;\n            d->body = 1;\n        } else {\n            d->pending.data[d->used++] = in[i];\n            if (d->used == d->pending.length) {\n                d->frames[d->count++] = d->pending;\n                d->body = 0;\n            }\n        }\n    }\n    return 1;\n}\nstatic int end(const struct Decoder *d) {\n    return !d->failed && !d->body;\n}\n\nint main(void) {\n    const unsigned char stream[] = {4,'C','1','7','!',2,'O','K'};\n    struct Decoder split = { .count = 0 }, together = { .count = 0 };\n    if (!feed(&split, stream, 1) || split.count ||\n        !feed(&split, stream+1, 2) || split.count || end(&split) ||\n        !feed(&split, stream+3, sizeof stream-3) || !end(&split) ||\n        !feed(&together, stream, sizeof stream) || !end(&together) ||\n        split.count != 2 || together.count != 2) return 1;\n    for (size_t i = 0; i < split.count; ++i)\n        if (split.frames[i].length != together.frames[i].length ||\n            memcmp(split.frames[i].data, together.frames[i].data,\n                   split.frames[i].length)) return 2;\n\n    const unsigned char maximum[] = {16,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15};\n    const unsigned char bad[] = {17}, zero[] = {0}, partial[] = {3,'X'};\n    struct Decoder bounds = { .count = 0 }, empty = { .count = 0 }, short_frame = { .count = 0 };\n    if (!feed(&bounds, maximum, sizeof maximum) || !end(&bounds) ||\n        bounds.frames[0].length != 16 ||\n        memcmp(bounds.frames[0].data, maximum+1, 16) ||\n        feed(&bounds, bad, 1) || end(&bounds) || bounds.count != 1 ||\n        memcmp(bounds.frames[0].data, maximum+1, 16) ||\n        feed(&empty, zero, 1) || end(&empty) ||\n        !feed(&short_frame, stream, 5) ||\n        !feed(&short_frame, partial, sizeof partial) ||\n        end(&short_frame) || short_frame.count != 1 ||\n        memcmp(short_frame.frames[0].data, stream+1, 4)) return 3;\n\n    printf(\"frames=%.*s,%.*s max16=1 zero_rejected=1 overlong=1 truncated=1\\n\",\n           (int)split.frames[0].length, (char *)split.frames[0].data,\n           (int)split.frames[1].length, (char *)split.frames[1].data);\n    return 0;\n}\n",
        "expected": "frames=C17!,OK max16=1 zero_rejected=1 overlong=1 truncated=1",
        "walkthrough": "The first feed supplies only the length, the second only two payload bytes, and the third completes the first frame and delivers the second. Feeding all eight bytes at once yields equal frames. Independent boundary checks include a binary payload containing zero at length 16, invalid headers and a truncated second frame. The final printf is display only for the chosen printable fixture; arbitrary binary payloads are compared with explicit lengths and memcmp.",
        "pitfall": "Do not assume one read equals one message. Never copy a payload until its length and available buffer are validated. EOF between frames is valid; EOF in a frame is incomplete, not a shorter successful message.",
        "prediction": "Predict every state after input chunks [4], [C,1], [7,!,2,O,K]. When does count increment?",
        "question": "The second frame’s header is 3, but only one payload byte arrives before EOF. What survives?",
        "choices": [
          "An automatically shortened second frame",
          "The earlier complete frame only; end reports incomplete",
          "No previously published frames"
        ],
        "answer": 1,
        "why": "The pending slot never becomes complete, so the earlier complete slot is not changed.",
        "tryit": "Change the stream literal to {4,'C','2','3','?',2,'N','O'}. Predict frames=C23?,NO and the same four boundary flags. For the inline run edit the source editor; for chapter practice also transfer that edit to Linux. In Browser Linux edit native/examples/os-ipc-1/main.c and run make example EXAMPLE=os-ipc-1 RUN_ONLY=1.",
        "runtime": "native",
        "input": "",
        "exampleTable": {
          "caption": "Frame decoder state by chunk",
          "headings": [
            "Consumed input",
            "Pending bytes",
            "Published count"
          ],
          "rows": [
            [
              "4",
              "0 of 4",
              "0"
            ],
            [
              "C 1",
              "2 of 4",
              "0"
            ],
            [
              "7 !",
              "None",
              "1"
            ],
            [
              "2 O K",
              "None",
              "2"
            ],
            [
              "EOF",
              "None",
              "2; valid boundary"
            ]
          ]
        },
        "browser": {
          "note": "This decoder uses only ISO C. The socketpair lesson uses POSIX and requires Browser Linux or native POSIX."
        }
      },
      "2": {
        "intro": "Use the same framing rule on a real connected local stream and distinguish the two directions.",
        "explanation": "POSIX socketpair(AF_UNIX, SOCK_STREAM, 0, s) creates two already connected local stream endpoints without a listener, network address or external service. They carry ordered bytes, not message boundaries. This fixture writes eight known bytes into an empty socket, treats unexpected short writes as failure, and shuts down the sending half with shutdown(s[0], SHUT_WR). Unlike close, SHUT_WR ends sending while leaving reception available. The peer requests at most three bytes at a time, keeping decoder state across whatever positive counts it receives. Read returning zero means the other sending half is finished after buffered bytes drain. The peer then sends a one-byte reply and half-closes in the other direction. A write after the local sending half shuts down returns EPIPE; the program temporarily ignores SIGPIPE so it can observe that error instead of default termination. Restore its previous disposition on cleanup. These are actual POSIX calls with no external connection or schedule assumptions.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <errno.h>\n#include <signal.h>\n#include <stdio.h>\n#include <sys/socket.h>\n#include <unistd.h>\n\nenum { LIMIT = 16, FRAMES = 2 };\nstruct Frame { size_t length; unsigned char data[LIMIT]; };\nstruct Decoder {\n    struct Frame frames[FRAMES], pending;\n    size_t count, used;\n    int body, failed;\n};\n\n/* Zero-length frames are rejected by this protocol. */\nstatic int feed(struct Decoder *d, const unsigned char *in, size_t n) {\n    if (d->failed) return 0;\n    for (size_t i = 0; i < n; ++i) {\n        if (!d->body) {\n            if (!in[i] || in[i] > LIMIT || d->count == FRAMES) {\n                d->failed = 1;\n                return 0;\n            }\n            d->pending.length = in[i];\n            d->used = 0;\n            d->body = 1;\n        } else {\n            d->pending.data[d->used++] = in[i];\n            if (d->used == d->pending.length) {\n                d->frames[d->count++] = d->pending;\n                d->body = 0;\n            }\n        }\n    }\n    return 1;\n}\nstatic int end(const struct Decoder *d) {\n    return !d->failed && !d->body;\n}\n\nint main(void) {\n    int s[2], rc = 2;\n    struct sigaction ignore = { .sa_flags = 0 }, previous;\n    ignore.sa_handler = SIG_IGN;\n    if (sigemptyset(&ignore.sa_mask) == -1 ||\n        sigaction(SIGPIPE, &ignore, &previous) == -1) return 1;\n    if (socketpair(AF_UNIX, SOCK_STREAM, 0, s) == -1) {\n        sigaction(SIGPIPE, &previous, NULL);\n        return 1;\n    }\n    const unsigned char stream[] = {4,'C','1','7','!',2,'O','K'};\n    if (write(s[0], stream, sizeof stream) != (ssize_t)sizeof stream ||\n        shutdown(s[0], SHUT_WR) == -1) goto done;\n    struct Decoder d = { .count = 0 };\n    unsigned char buf[3];\n    int eof = 0;\n    for (unsigned i = 0; i < 16; ++i) {\n        ssize_t n = read(s[1], buf, sizeof buf);\n        if (n == -1 && errno == EINTR) continue;\n        if (n < 0) goto done;\n        if (n == 0) { eof = end(&d); break; }\n        if (!feed(&d, buf, (size_t)n)) goto done;\n    }\n    if (!eof || d.count != 2) goto done;\n    /* Peer can still send the response after seeing request EOF. */\n    if (write(s[1], \"Y\", 1) != 1 || shutdown(s[1], SHUT_WR) == -1 ||\n        read(s[0], buf, 1) != 1 || buf[0] != 'Y' ||\n        read(s[0], buf, 1) != 0) goto done;\n    /* The local sending half is shut down: EPIPE without termination. */\n    ssize_t failed = write(s[0], \"N\", 1);\n    if (failed != -1 || errno != EPIPE) goto done;\n    printf(\"frames=%.*s,%.*s request_eof=1 reply=Y reply_eof=1 epipe=1\\n\",\n           (int)d.frames[0].length, (char *)d.frames[0].data,\n           (int)d.frames[1].length, (char *)d.frames[1].data);\n    rc = 0;\ndone:\n    if (close(s[0]) == -1) rc = 3;\n    if (close(s[1]) == -1) rc = 3;\n    if (sigaction(SIGPIPE, &previous, NULL) == -1) rc = 3;\n    return rc;\n}\n",
        "expected": "frames=C17!,OK request_eof=1 reply=Y reply_eof=1 epipe=1",
        "walkthrough": "The defined C decoder is the same mechanism as lesson 1; it receives bounded chunks from a real local socket this time. The loop limits attempts including interruptions. After draining request EOF, the other direction still works. The fixture checks known reply bytes, reply EOF and EPIPE and closes both endpoints. No exact read chunk sizes or cross-process scheduling are assumed.",
        "pitfall": "Do not model a stream as packets corresponding to writes, or assume half-close releases the descriptor. A write can raise SIGPIPE; check the error after adopting a deliberate signal policy. The fixture is not a network service.",
        "prediction": "Predict the two decoded frames, whether the peer can reply after request EOF, and the post-shutdown write result.",
        "question": "After endpoint A uses SHUT_WR, what is true?",
        "choices": [
          "A may still read replies from B until that direction ends",
          "A has already closed its descriptor",
          "All bytes queued for B are discarded"
        ],
        "answer": 0,
        "why": "Shutdown affects a direction; close releases the descriptor. The other endpoint can still send a reply.",
        "tryit": "Make the same stream literal change as in lesson 1, then predict frames=C23?,NO with all reply and EOF flags unchanged. In Browser Linux edit native/examples/os-ipc-2/main.c and run make example EXAMPLE=os-ipc-2 RUN_ONLY=1.",
        "runtime": "native",
        "input": "",
        "exampleTable": {
          "caption": "Half-close preserves the opposite direction",
          "headings": [
            "Stage",
            "A → B",
            "B → A"
          ],
          "rows": [
            [
              "Connected",
              "Frame bytes",
              "Open"
            ],
            [
              "A SHUT_WR",
              "Drain then EOF",
              "Open"
            ],
            [
              "B reply",
              "Ended",
              "Y"
            ],
            [
              "B SHUT_WR",
              "Ended",
              "Drain then EOF"
            ],
            [
              "A write attempt",
              "EPIPE (SIGPIPE ignored here)",
              "Ended"
            ]
          ]
        }
      },
      "3": {
        "intro": "Compose readiness, bounded progress, completion and resource ownership in one local lifecycle.",
        "explanation": "Combine the last five lessons. This final bounded fixture sends exactly one length-two frame over a local socketpair; it has no other process or thread using either endpoint. Use F_GETFL and F_SETFL with O_NONBLOCK, then poll for read or write readiness. A one-byte request makes offsets visible; return PROGRESS only for a returned count of one, RETRY for EINTR or would-block, TIMEOUT for a zero poll result, ERROR for other failures, and EOF_SEEN only for read returning zero. Write is safe in this fixture because the peer stays open until cleanup; the prior lesson explains the SIGPIPE policy for possible peer closure. Up to twelve attempts with a ten-millisecond requested poll wait bound opportunities for progress (not a real-time guarantee). Each retry returns to poll rather than spinning on a raw I/O call. After all bytes are written, half-close. Collect the declared header and payload in a local candidate and require EOF at exactly that boundary. The driver publishes only after successful acquisition, transfer and cleanup. Separate scripted adapters drive would-block/interruption (RETRY), timeout during partial data, error, early EOF and budget exhaustion without predicting actual kernel timing.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <errno.h>\n#include <fcntl.h>\n#include <poll.h>\n#include <stdio.h>\n#include <sys/socket.h>\n#include <unistd.h>\n\nenum Step { PROGRESS, RETRY, TIMEOUT, ERROR, EOF_SEEN };\nenum Result { OK, EXPIRED, FAILED, BUDGET };\ntypedef enum Step (*Transfer)(int, int, unsigned char *, void *);\n\nstatic enum Step actual(int fd, int sending, unsigned char *byte, void *ctx) {\n    (void)ctx;\n    struct pollfd p = { .fd = fd, .events = sending ? POLLOUT : POLLIN };\n    int ready = poll(&p, 1, 10); /* Finite wait, even after an interrupted call. */\n    if (ready == -1) return errno == EINTR ? RETRY : ERROR;\n    if (!ready) return TIMEOUT;\n    if (p.revents & (POLLERR | POLLNVAL)) return ERROR;\n    if (!(p.revents & (sending ? POLLOUT : (POLLIN | POLLHUP)))) return ERROR;\n    ssize_t n = sending ? write(fd, byte, 1) : read(fd, byte, 1);\n    if (n == 1) return PROGRESS;\n    if (n == 0) return sending ? ERROR : EOF_SEEN;\n    return errno == EINTR || errno == EAGAIN || errno == EWOULDBLOCK\n        ? RETRY : ERROR;\n}\n\n/* Send one frame (length two), drain to EOF, then publish. */\nstatic enum Result exchange(int s[2], Transfer step, void *ctx,\n                            unsigned char out[2]) {\n    unsigned char wire[] = {2,'O','K'}, received[3];\n    size_t sent = 0, used = 0;\n    for (unsigned i = 0; i < 12; ++i) {\n        int sending = sent < sizeof wire;\n        unsigned char byte = sending ? wire[sent] : 0;\n        enum Step e = step(s[sending ? 0 : 1], sending, &byte, ctx);\n        if (e == RETRY) continue;\n        if (e == TIMEOUT) return EXPIRED;\n        if (e == ERROR) return FAILED;\n        if (sending) {\n            if (e != PROGRESS) return FAILED;\n            if (++sent == sizeof wire && shutdown(s[0], SHUT_WR) == -1)\n                return FAILED;\n        } else if (e == PROGRESS) {\n            if (used == sizeof received) return FAILED;\n            received[used++] = byte;\n        } else if (e == EOF_SEEN) {\n            if (used != sizeof received || received[0] != 2) return FAILED;\n            out[0] = received[1];\n            out[1] = received[2];\n            return OK;\n        }\n    }\n    return BUDGET;\n}\n\nstruct Script { const enum Step *events; size_t n, at; };\nstatic enum Step scripted(int fd, int sending, unsigned char *byte, void *ctx) {\n    (void)fd;\n    (void)sending;\n    struct Script *script = ctx;\n    if (script->at == script->n) return ERROR;\n    *byte = script->at <= 4 ? 2 : 'X';\n    return script->events[script->at++];\n}\n\nstatic enum Result run(Transfer step, void *ctx, unsigned char out[2],\n                       unsigned *closed) {\n    int s[2];\n    if (socketpair(AF_UNIX, SOCK_STREAM, 0, s) == -1) return FAILED;\n    enum Result result = FAILED;\n    unsigned char candidate[2] = {'-','-'};\n    int flags0 = fcntl(s[0], F_GETFL), flags1 = fcntl(s[1], F_GETFL);\n    if (flags0 != -1 && flags1 != -1 &&\n        fcntl(s[0], F_SETFL, flags0 | O_NONBLOCK) == 0 &&\n        fcntl(s[1], F_SETFL, flags1 | O_NONBLOCK) == 0)\n        result = exchange(s, step, ctx, candidate);\n    if (close(s[0]) == 0) ++*closed;\n    else result = FAILED;\n    if (close(s[1]) == 0) ++*closed;\n    else result = FAILED;\n    if (result == OK) { out[0] = candidate[0]; out[1] = candidate[1]; }\n    return result;\n}\n\nint main(void) {\n    unsigned char out[2] = {'-','-'};\n    unsigned closed = 0;\n    if (run(actual, NULL, out, &closed) != OK || closed != 2)\n        return 1;\n    const enum Step timeout[] = {PROGRESS, RETRY, PROGRESS, PROGRESS,\n                                 PROGRESS, PROGRESS, TIMEOUT};\n    const enum Step error[] = {PROGRESS, ERROR};\n    const enum Step early_eof[] = {PROGRESS, PROGRESS, PROGRESS, PROGRESS, EOF_SEEN};\n    const enum Step stalled[] = {RETRY, RETRY, RETRY, RETRY, RETRY, RETRY,\n                                 RETRY, RETRY, RETRY, RETRY, RETRY, RETRY};\n    struct Script t = {timeout, sizeof timeout/sizeof *timeout, 0};\n    struct Script e = {error, sizeof error/sizeof *error, 0};\n    struct Script f = {early_eof, sizeof early_eof/sizeof *early_eof, 0};\n    struct Script b = {stalled, sizeof stalled/sizeof *stalled, 0};\n    unsigned char before[] = {out[0],out[1]};\n    if (run(scripted, &t, out, &closed) != EXPIRED || closed != 4 ||\n        run(scripted, &e, out, &closed) != FAILED || closed != 6 ||\n        run(scripted, &f, out, &closed) != FAILED || closed != 8 ||\n        run(scripted, &b, out, &closed) != BUDGET || closed != 10 ||\n        out[0] != before[0] || out[1] != before[1]) return 2;\n    printf(\"actual=%.2s timeout=1 error=1 short_eof=1 budget=1 closed=%u\\n\",\n           (char *)out, closed);\n    return 0;\n}\n",
        "expected": "actual=OK timeout=1 error=1 short_eof=1 budget=1 closed=10",
        "walkthrough": "The real adapter uses poll and one-byte read/write requests. The scripted adapter returns designed outcomes instead of calling poll/read/write. Each run creates its own socketpair and the same owner closes both descriptors, including failed or expired runs. The real exchange returns the published result; each scripted failure leaves it unchanged. Five runs close ten acquired descriptors total. The timeouts and error sequences are controlled fixture evidence, not observed backpressure rates.",
        "pitfall": "Do not restart an unbounded timeout after each interruption or report completion from a partially received frame. Release only acquired descriptors; do not retry close blindly. On real multi-peer designs use an application deadline, a deliberate SIGPIPE policy and a more general framed reader.",
        "prediction": "Predict the result after the actual exchange and each scripted failure. How many descriptors must be closed?",
        "question": "The header and first payload byte arrive, then the readiness wait expires. What is the valid result?",
        "choices": [
          "Publish the partial payload as success",
          "Retry without limit until more bytes arrive",
          "Report timeout, retain earlier complete output and clean up"
        ],
        "answer": 2,
        "why": "The candidate is incomplete; the owner releases resources no matter how the transfer ends.",
        "tryit": "Change the wire literal {2,'O','K'} to {2,'N','O'}. Predict actual=NO and all failure flags and closed=10 unchanged. In Browser Linux edit native/examples/os-ipc-3/main.c and run make example EXAMPLE=os-ipc-3 RUN_ONLY=1.",
        "runtime": "native",
        "input": "",
        "exampleTable": {
          "caption": "Bounded lifecycle outcome table",
          "headings": [
            "Event",
            "Offset or decision",
            "Published output"
          ],
          "rows": [
            [
              "PROGRESS",
              "Advance by returned count",
              "Unchanged until verified EOF"
            ],
            [
              "RETRY",
              "Retain offsets; consume attempt",
              "Unchanged"
            ],
            [
              "TIMEOUT / ERROR",
              "Terminate and clean up",
              "Previous result"
            ],
            [
              "EOF with incomplete frame",
              "Reject and clean up",
              "Previous result"
            ],
            [
              "Complete frame + EOF + cleanup",
              "Return OK",
              "Whole new result"
            ],
            [
              "Attempt budget exhausted",
              "Terminate and clean up",
              "Previous result"
            ]
          ]
        }
      }
    }
  },
  "os-loopback": {
    "intro": "Bridge local IPC to actual IPv4 loopback TCP before a later local database service. Reuse the earlier bounded frame contract above connected streams; discover an OS-assigned port, own every descriptor and stop admission. These fixed single-owner local fixtures use real POSIX operations in Browser Linux or supported native POSIX with loopback permitted; no outside connection, general server, network benchmark or production service is involved. The earlier portable decoder can run in the inline Wasm/ISO C sandbox, but the actual sockets require supported POSIX/Linux APIs. Windows Winsock and other host-specific socket interfaces need their own adapter; a Linux result does not establish support on every host.",
    "outcomes": [
      "Distinguish listener, client and accepted socket; discover an OS-assigned loopback port and verify pending connect completion.",
      "Reuse the earlier bounded binary decoder with explicit readiness/positive byte counts and half-close in each direction.",
      "Reject truncated EOF without losing earlier complete frames and release exactly acquired sockets under bounded success or failure."
    ],
    "practicePlan": {
      "goal": "Carry the same framing contract from local IPC to an actual bounded loopback connection.",
      "tasks": [
        "Change the lesson 1 sent character from Y to Z and verify the actual local byte and three descriptor releases.",
        "Change the lesson 2 request stream to C23?,NO, preserving its two declared lengths. Compare the frames and reverse-direction reply.",
        "Change only the lesson 3 earlier complete payload to C23?, leaving the truncated second frame. Predict unchanged incomplete/rejection/cleanup flags.",
        "Transfer each main.c edit into the same Browser Linux workspace and run the edited checker. Do not edit the shared headers or local.c for these literal fixtures. The separate maintainer mutation audit requires pristine files; never restore over your drafts."
      ],
      "checks": [
        "The listener is bound only to IPv4 loopback with an OS-assigned nonzero port. Pending connect completion uses SO_ERROR; accepted socket is distinct and checked.",
        "The same finite decoder publishes only complete validated frames; write/read request boundaries are not frame boundaries.",
        "Stop admission, distinguish EOF/error/timeout, restore signal policy and release all acquired descriptors; no automatic replay or rollback claim."
      ],
      "example": "os-loopback-1",
      "command": "python3 tools/check_os_loopback.py --compiler gcc --learner-edited",
      "reason": "Transfer all three documented main.c edits to the same Browser Linux workspace; the checker compiles copies without modifying your files."
    },
    "topics": {
      "1": {
        "intro": "Create one connected IPv4 loopback pair, discover the assigned port and stop admission.",
        "explanation": "After <a href=\"#/chapter/os-ipc/2\">local socketpair streams</a>, connect two IPv4 sockets on the same machine. Unlike socketpair, socket creates an endpoint before it is connected. This fixture binds AF_INET/SOCK_STREAM only to the fixed loopback address (127.0.0.1): no external address, no wildcard binding and no configurable target. Port zero asks the OS to allocate an available local port; getsockname returns that actual nonzero port. htons and htonl encode 16- and 32-bit values in network byte order; ntohs returns the host-order port for our state. listen makes the bound descriptor a listener; its backlog is not a promise about how many users can connect. Our fixture accepts at most one connected descriptor and succeeds only for its own verified client. A different local peer causes failure and cleanup. Reuse the earlier <a href=\"#/chapter/os-readiness/2\">nonblocking flags and bounded retries</a>: make the listener and client nonblocking, preserving their previous flags. connect may complete immediately or report EINPROGRESS; wait for completion with finite poll attempts and check SO_ERROR (writable alone does not establish success). accept creates a distinct descriptor and exposes the peer address. Check that the peer is loopback and its source port matches our client's observed local port; this verifies fixture endpoint identity, not authentication. Set nonblocking on the accepted descriptor explicitly. Stop admission by closing the listener; the two connected descriptors remain live. Then send one fixed byte, obtain EOF and close the acquired endpoints. This is real local POSIX TCP in Browser Linux or a supported native POSIX system with loopback sockets permitted. The inline ISO C sandbox cannot open these sockets.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"local.h\"\n#include <stdio.h>\n#include <sys/socket.h>\n\nint main(void) {\n    struct Local link;\n    unsigned closed = 0;\n    unsigned char sent = 'Y', received = 0, extra;\n    int ok = local_open(&link);\n    if (ok) {\n        /* Stop new admissions; the two connected descriptors remain live. */\n        ok = local_stop(&link, &closed) &&\n             local_write(link.client, &sent, 1) &&\n             shutdown(link.client, SHUT_WR) == 0;\n    }\n    if (ok) {\n        struct ReadResult a = local_read(link.peer, &received, 1);\n        struct ReadResult b = local_read(link.peer, &extra, 1);\n        ok = a.status == IO_BYTES && a.count == 1 && b.status == IO_EOF;\n    }\n    if (!local_close(&link, &closed)) ok = 0;\n    if (!ok || closed != 3 || !link.port) return 1;\n    printf(\"loopback=1 assigned_port=1 accepted=1 byte=%c closed=%u\\n\",\n           (char)received, closed);\n    return 0;\n}\n",
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"local.h\"\n#include <stdio.h>\n#include <sys/socket.h>\n\nint main(void) {\n    struct Local link;\n    unsigned closed = 0;\n    unsigned char sent = 'Y', received = 0, extra;\n    int ok = local_open(&link);\n    if (ok) {\n        /* Stop new admissions; the two connected descriptors remain live. */\n        ok = local_stop(&link, &closed) &&\n             local_write(link.client, &sent, 1) &&\n             shutdown(link.client, SHUT_WR) == 0;\n    }\n    if (ok) {\n        struct ReadResult a = local_read(link.peer, &received, 1);\n        struct ReadResult b = local_read(link.peer, &extra, 1);\n        ok = a.status == IO_BYTES && a.count == 1 && b.status == IO_EOF;\n    }\n    if (!local_close(&link, &closed)) ok = 0;\n    if (!ok || closed != 3 || !link.port) return 1;\n    printf(\"loopback=1 assigned_port=1 accepted=1 byte=%c closed=%u\\n\",\n           (char)received, closed);\n    return 0;\n}\n",
          "local.h": "#ifndef LOCAL_H\n#define LOCAL_H\n\n#include <signal.h>\n#include <stddef.h>\n#include <stdint.h>\n\n/* One listener, one client, one accepted socket, all fixture-owned. */\nstruct Local {\n    int listener, client, peer;\n    uint16_t port;\n    int pipe_policy;\n    struct sigaction previous;\n};\n\nenum Io { IO_BYTES, IO_EOF, IO_TIMEOUT, IO_ERROR, IO_BUDGET };\nstruct ReadResult { enum Io status; size_t count; };\n\n/* Call local_close after any local_open result, even partial acquisition. */\nint local_open(struct Local *link);\nint local_stop(struct Local *link, unsigned *closed);\nint local_close(struct Local *link, unsigned *closed);\nint local_write(int fd, const unsigned char *bytes, size_t n);\nstruct ReadResult local_read(int fd, unsigned char *bytes, size_t capacity);\n\n#endif\n",
          "local.c": "#define _POSIX_C_SOURCE 200809L\n#include \"local.h\"\n#include <arpa/inet.h>\n#include <errno.h>\n#include <fcntl.h>\n#include <netinet/in.h>\n#include <poll.h>\n#include <sys/socket.h>\n#include <unistd.h>\n\nenum Wait { READY, RETRY, TIMED_OUT, WAIT_ERROR };\n\nstatic enum Wait wait_once(int fd, short events, short *bits) {\n    struct pollfd p = { .fd = fd, .events = events };\n    int r = poll(&p, 1, 100);\n    if (r < 0) return errno == EINTR ? RETRY : WAIT_ERROR;\n    if (!r) return TIMED_OUT;\n    if (p.revents & POLLNVAL) return WAIT_ERROR;\n    *bits = p.revents;\n    return READY;\n}\nstatic int nonblocking(int fd) {\n    int flags = fcntl(fd, F_GETFL);\n    return flags != -1 && fcntl(fd, F_SETFL, flags | O_NONBLOCK) == 0;\n}\nstatic int loopback(const struct sockaddr_in *a, socklen_t n) {\n    return n == sizeof *a && a->sin_family == AF_INET &&\n           a->sin_addr.s_addr == htonl(INADDR_LOOPBACK) && a->sin_port != 0;\n}\n\nint local_open(struct Local *link) {\n    *link = (struct Local){ .listener = -1, .client = -1, .peer = -1 };\n    /* This single-owner fixture can temporarily ignore SIGPIPE. */\n    struct sigaction ignore = { .sa_flags = 0 };\n    ignore.sa_handler = SIG_IGN;\n    if (sigemptyset(&ignore.sa_mask) == -1 ||\n        sigaction(SIGPIPE, &ignore, &link->previous) == -1) return 0;\n    link->pipe_policy = 1;\n\n    link->listener = socket(AF_INET, SOCK_STREAM, 0);\n    if (link->listener == -1 || !nonblocking(link->listener)) return 0;\n    struct sockaddr_in address = {\n        .sin_family = AF_INET, .sin_port = htons(0),\n        .sin_addr = { .s_addr = htonl(INADDR_LOOPBACK) }\n    };\n    if (bind(link->listener, (const struct sockaddr *)&address,\n             sizeof address) == -1 || listen(link->listener, 1) == -1)\n        return 0;\n    socklen_t length = sizeof address;\n    if (getsockname(link->listener, (struct sockaddr *)&address, &length) == -1 ||\n        !loopback(&address, length)) return 0;\n    link->port = ntohs(address.sin_port);\n\n    link->client = socket(AF_INET, SOCK_STREAM, 0);\n    if (link->client == -1 || !nonblocking(link->client)) return 0;\n    /* Connect only to the address just obtained from our own listener. */\n    if (connect(link->client, (const struct sockaddr *)&address,\n                sizeof address) == -1) {\n        if (errno != EINPROGRESS) return 0;\n        int connected = 0;\n        for (unsigned i = 0; i < 8; ++i) {\n            short bits;\n            enum Wait w = wait_once(link->client, POLLOUT, &bits);\n            if (w == RETRY) continue;\n            if (w != READY || !(bits & (POLLOUT | POLLERR | POLLHUP))) return 0;\n            int error;\n            socklen_t n = sizeof error;\n            if (getsockopt(link->client, SOL_SOCKET, SO_ERROR, &error, &n) == -1 ||\n                n != sizeof error || error != 0) return 0;\n            connected = 1;\n            break;\n        }\n        if (!connected) return 0;\n    }\n    struct sockaddr_in origin;\n    socklen_t origin_length = sizeof origin;\n    if (getsockname(link->client, (struct sockaddr *)&origin, &origin_length) == -1 ||\n        !loopback(&origin, origin_length)) return 0;\n    for (unsigned i = 0; i < 8; ++i) {\n        short bits;\n        enum Wait w = wait_once(link->listener, POLLIN, &bits);\n        if (w == RETRY) continue;\n        if (w != READY || !(bits & POLLIN) || (bits & POLLERR)) return 0;\n        struct sockaddr_in from;\n        socklen_t n = sizeof from;\n        link->peer = accept(link->listener, (struct sockaddr *)&from, &n);\n        if (link->peer == -1) {\n            if (errno == EINTR || errno == EAGAIN || errno == EWOULDBLOCK)\n                continue;\n            return 0;\n        }\n        /* accept creates a new descriptor; do not assume flag inheritance. */\n        if (!loopback(&from, n) || from.sin_port != origin.sin_port ||\n            !nonblocking(link->peer)) return 0;\n        return 1;\n    }\n    return 0;\n}\n\nstatic int release(int *slot, unsigned *closed) {\n    if (*slot == -1) return 1;\n    int fd = *slot;\n    *slot = -1;\n    if (close(fd) == -1) return 0; /* Report error; do not blindly retry close. */\n    ++*closed;\n    return 1;\n}\nint local_stop(struct Local *link, unsigned *closed) {\n    return release(&link->listener, closed);\n}\nint local_close(struct Local *link, unsigned *closed) {\n    int ok = local_stop(link, closed);\n    if (!release(&link->client, closed)) ok = 0;\n    if (!release(&link->peer, closed)) ok = 0;\n    if (link->pipe_policy) {\n        link->pipe_policy = 0;\n        if (sigaction(SIGPIPE, &link->previous, NULL) == -1) ok = 0;\n    }\n    return ok;\n}\n\n/* This teaching fixture sends at most 34 bytes, in requests of at most two. */\nint local_write(int fd, const unsigned char *bytes, size_t n) {\n    if (!n || n > 34) return 0;\n    size_t sent = 0;\n    for (unsigned i = 0; i < 64 && sent < n; ++i) {\n        short bits;\n        enum Wait w = wait_once(fd, POLLOUT, &bits);\n        if (w == RETRY) continue;\n        if (w != READY || !(bits & POLLOUT) ||\n            (bits & (POLLERR | POLLHUP))) return 0;\n        size_t request = n - sent < 2 ? n - sent : 2;\n        ssize_t count = write(fd, bytes + sent, request);\n        if (count > 0) sent += (size_t)count;\n        else if (count == 0 ||\n                 (errno != EINTR && errno != EAGAIN && errno != EWOULDBLOCK))\n            return 0;\n    }\n    return sent == n;\n}\n\nstruct ReadResult local_read(int fd, unsigned char *bytes, size_t capacity) {\n    if (!capacity || capacity > 3) return (struct ReadResult){ IO_ERROR, 0 };\n    for (unsigned i = 0; i < 8; ++i) {\n        short bits;\n        enum Wait w = wait_once(fd, POLLIN, &bits);\n        if (w == RETRY) continue;\n        if (w == TIMED_OUT) return (struct ReadResult){ IO_TIMEOUT, 0 };\n        if (w != READY || !(bits & (POLLIN | POLLHUP)) || (bits & POLLERR))\n            return (struct ReadResult){ IO_ERROR, 0 };\n        ssize_t count = read(fd, bytes, capacity);\n        if (count > 0) return (struct ReadResult){ IO_BYTES, (size_t)count };\n        if (!count) return (struct ReadResult){ IO_EOF, 0 };\n        if (errno != EINTR && errno != EAGAIN && errno != EWOULDBLOCK)\n            return (struct ReadResult){ IO_ERROR, 0 };\n    }\n    return (struct ReadResult){ IO_BUDGET, 0 };\n}\n"
        },
        "expected": "loopback=1 assigned_port=1 accepted=1 byte=Y closed=3",
        "walkthrough": "local.h declares a small ownership and I/O interface; local.c contains the socket operations, and main.c composes the one-byte fixture. local_open initializes every slot to -1 before acquiring, checks actual returns and reports failure without claiming success. Revisit <a href=\"#/chapter/os-readiness/3\">signal dispositions</a>: it temporarily installs a deliberate SIGPIPE policy, saved and restored by the same owner (no concurrent users of this policy). The OS-assigned port varies and is deliberately not printed. The accepted descriptor is checked against the actual client address and source port; a mismatch fails this fixture rather than treating every loopback peer as trusted. local_stop releases only the listening socket. After the client sends Y and half-closes, the accepted endpoint observes Y then a zero-byte read. local_close releases the remaining sockets, restores the prior disposition and allows success only with three successful closes. The connection does not depend on another service.",
        "pitfall": "Do not bind to all interfaces, accept arbitrary target addresses, choose a fixed port that might be in use, or equate POLLOUT with successful connect. Check SO_ERROR. Closing the listener does not automatically close accepted connections; close only acquired descriptors and do not retry close blindly.",
        "prediction": "Predict which three descriptors are acquired, which descriptor stops admission, and whether the byte can still be read afterward. The actual port is not a predictable literal.",
        "question": "What happens when the listener is closed after a successful accept?",
        "choices": [
          "The accepted socket and client remain connected until their own teardown",
          "The client and accepted sockets immediately become invalid descriptors",
          "The program must choose another listener port to read any bytes"
        ],
        "answer": 0,
        "why": "accept creates a separate connected descriptor. Closing the listener stops this fixture accepting more connections; it does not release the accepted descriptor.",
        "tryit": "Change sent from Y to Z. Predict byte=Z and the same loopback, assigned-port, accepted and close checks. In Browser Linux edit native/examples/os-loopback-1/main.c and run make example EXAMPLE=os-loopback-1 RUN_ONLY=1.",
        "runtime": "native",
        "input": "",
        "exampleTable": {
          "caption": "One listener, two connected endpoints",
          "headings": [
            "Stage",
            "Owned descriptors",
            "Decision"
          ],
          "rows": [
            [
              "Bind loopback port zero; listen",
              "listener",
              "Discover assigned port"
            ],
            [
              "Connect and check completion",
              "listener, client",
              "Check actual SO_ERROR on pending connect"
            ],
            [
              "Accept and verify peer",
              "listener, client, peer",
              "Set accepted descriptor nonblocking"
            ],
            [
              "Stop admission",
              "client, peer",
              "Close only listener"
            ],
            [
              "Transfer and shutdown",
              "client, peer",
              "Read bytes then EOF"
            ],
            [
              "Release",
              "None",
              "Close both and restore signal policy"
            ]
          ]
        }
      },
      "2": {
        "intro": "Apply the same bounded binary frame decoder to a real loopback TCP byte stream.",
        "explanation": "Reuse the <a href=\"#/chapter/os-ipc/1\">E2 frame contract</a> rather than inventing a new message rule. frame.h extracts its exact portable Decoder, feed and end functions unchanged; the small header wrapper makes that code reusable. Our teaching protocol still allows one length byte 1–16 and at most two complete frames; zero is rejected. Two maximum frames account for 34 wire bytes. The POSIX adapter is separate in local.c and framed.h: write in requests of at most two bytes, retaining sent offset on positive results, and read at most three bytes into temporary storage. poll requests a finite 100ms wait per attempt; interruptions, EAGAIN/EWOULDBLOCK consume attempts, positive counts alone advance offsets, zero read is EOF, zero write fails. The reader has a finite frame-loop limit even if only one byte arrives per positive call. These are attempt and request bounds, not a real-time promise. TCP orders bytes but preserves neither write grouping nor application frames. Shutdown of one sending half permits the peer to drain requests to EOF and still reply in the opposite direction. No actual packet trace or timing claim is made. The portable decoder remains portable, but these complete examples use POSIX socket operations.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"framed.h\"\n#include <stdio.h>\n#include <sys/socket.h>\n\nint main(void) {\n    struct Local link;\n    unsigned closed = 0;\n    struct Decoder request = { .count = 0 }, reply = { .count = 0 };\n    const unsigned char wire[] = {4,'C','1','7','!',2,'O','K'};\n    const unsigned char response[] = {1,'Y'};\n    int ok = local_open(&link);\n    if (ok) {\n        ok = local_stop(&link, &closed) &&\n             local_write(link.client, wire, sizeof wire) &&\n             shutdown(link.client, SHUT_WR) == 0 &&\n             receive_frames(link.peer, &request) == BOUNDARY_OK &&\n             request.count == 2;\n    }\n    if (ok) {\n        /* Request EOF does not prevent sending the reply. */\n        ok = local_write(link.peer, response, sizeof response) &&\n             shutdown(link.peer, SHUT_WR) == 0 &&\n             receive_frames(link.client, &reply) == BOUNDARY_OK &&\n             reply.count == 1 && reply.frames[0].length == 1;\n    }\n    if (!local_close(&link, &closed)) ok = 0;\n    if (!ok || closed != 3) return 1;\n    printf(\"frames=%.*s,%.*s request_eof=1 reply=%c reply_eof=1 closed=%u\\n\",\n           (int)request.frames[0].length, (char *)request.frames[0].data,\n           (int)request.frames[1].length, (char *)request.frames[1].data,\n           (char)reply.frames[0].data[0], closed);\n    return 0;\n}\n",
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"framed.h\"\n#include <stdio.h>\n#include <sys/socket.h>\n\nint main(void) {\n    struct Local link;\n    unsigned closed = 0;\n    struct Decoder request = { .count = 0 }, reply = { .count = 0 };\n    const unsigned char wire[] = {4,'C','1','7','!',2,'O','K'};\n    const unsigned char response[] = {1,'Y'};\n    int ok = local_open(&link);\n    if (ok) {\n        ok = local_stop(&link, &closed) &&\n             local_write(link.client, wire, sizeof wire) &&\n             shutdown(link.client, SHUT_WR) == 0 &&\n             receive_frames(link.peer, &request) == BOUNDARY_OK &&\n             request.count == 2;\n    }\n    if (ok) {\n        /* Request EOF does not prevent sending the reply. */\n        ok = local_write(link.peer, response, sizeof response) &&\n             shutdown(link.peer, SHUT_WR) == 0 &&\n             receive_frames(link.client, &reply) == BOUNDARY_OK &&\n             reply.count == 1 && reply.frames[0].length == 1;\n    }\n    if (!local_close(&link, &closed)) ok = 0;\n    if (!ok || closed != 3) return 1;\n    printf(\"frames=%.*s,%.*s request_eof=1 reply=%c reply_eof=1 closed=%u\\n\",\n           (int)request.frames[0].length, (char *)request.frames[0].data,\n           (int)request.frames[1].length, (char *)request.frames[1].data,\n           (char)reply.frames[0].data[0], closed);\n    return 0;\n}\n",
          "local.h": "#ifndef LOCAL_H\n#define LOCAL_H\n\n#include <signal.h>\n#include <stddef.h>\n#include <stdint.h>\n\n/* One listener, one client, one accepted socket, all fixture-owned. */\nstruct Local {\n    int listener, client, peer;\n    uint16_t port;\n    int pipe_policy;\n    struct sigaction previous;\n};\n\nenum Io { IO_BYTES, IO_EOF, IO_TIMEOUT, IO_ERROR, IO_BUDGET };\nstruct ReadResult { enum Io status; size_t count; };\n\n/* Call local_close after any local_open result, even partial acquisition. */\nint local_open(struct Local *link);\nint local_stop(struct Local *link, unsigned *closed);\nint local_close(struct Local *link, unsigned *closed);\nint local_write(int fd, const unsigned char *bytes, size_t n);\nstruct ReadResult local_read(int fd, unsigned char *bytes, size_t capacity);\n\n#endif\n",
          "local.c": "#define _POSIX_C_SOURCE 200809L\n#include \"local.h\"\n#include <arpa/inet.h>\n#include <errno.h>\n#include <fcntl.h>\n#include <netinet/in.h>\n#include <poll.h>\n#include <sys/socket.h>\n#include <unistd.h>\n\nenum Wait { READY, RETRY, TIMED_OUT, WAIT_ERROR };\n\nstatic enum Wait wait_once(int fd, short events, short *bits) {\n    struct pollfd p = { .fd = fd, .events = events };\n    int r = poll(&p, 1, 100);\n    if (r < 0) return errno == EINTR ? RETRY : WAIT_ERROR;\n    if (!r) return TIMED_OUT;\n    if (p.revents & POLLNVAL) return WAIT_ERROR;\n    *bits = p.revents;\n    return READY;\n}\nstatic int nonblocking(int fd) {\n    int flags = fcntl(fd, F_GETFL);\n    return flags != -1 && fcntl(fd, F_SETFL, flags | O_NONBLOCK) == 0;\n}\nstatic int loopback(const struct sockaddr_in *a, socklen_t n) {\n    return n == sizeof *a && a->sin_family == AF_INET &&\n           a->sin_addr.s_addr == htonl(INADDR_LOOPBACK) && a->sin_port != 0;\n}\n\nint local_open(struct Local *link) {\n    *link = (struct Local){ .listener = -1, .client = -1, .peer = -1 };\n    /* This single-owner fixture can temporarily ignore SIGPIPE. */\n    struct sigaction ignore = { .sa_flags = 0 };\n    ignore.sa_handler = SIG_IGN;\n    if (sigemptyset(&ignore.sa_mask) == -1 ||\n        sigaction(SIGPIPE, &ignore, &link->previous) == -1) return 0;\n    link->pipe_policy = 1;\n\n    link->listener = socket(AF_INET, SOCK_STREAM, 0);\n    if (link->listener == -1 || !nonblocking(link->listener)) return 0;\n    struct sockaddr_in address = {\n        .sin_family = AF_INET, .sin_port = htons(0),\n        .sin_addr = { .s_addr = htonl(INADDR_LOOPBACK) }\n    };\n    if (bind(link->listener, (const struct sockaddr *)&address,\n             sizeof address) == -1 || listen(link->listener, 1) == -1)\n        return 0;\n    socklen_t length = sizeof address;\n    if (getsockname(link->listener, (struct sockaddr *)&address, &length) == -1 ||\n        !loopback(&address, length)) return 0;\n    link->port = ntohs(address.sin_port);\n\n    link->client = socket(AF_INET, SOCK_STREAM, 0);\n    if (link->client == -1 || !nonblocking(link->client)) return 0;\n    /* Connect only to the address just obtained from our own listener. */\n    if (connect(link->client, (const struct sockaddr *)&address,\n                sizeof address) == -1) {\n        if (errno != EINPROGRESS) return 0;\n        int connected = 0;\n        for (unsigned i = 0; i < 8; ++i) {\n            short bits;\n            enum Wait w = wait_once(link->client, POLLOUT, &bits);\n            if (w == RETRY) continue;\n            if (w != READY || !(bits & (POLLOUT | POLLERR | POLLHUP))) return 0;\n            int error;\n            socklen_t n = sizeof error;\n            if (getsockopt(link->client, SOL_SOCKET, SO_ERROR, &error, &n) == -1 ||\n                n != sizeof error || error != 0) return 0;\n            connected = 1;\n            break;\n        }\n        if (!connected) return 0;\n    }\n    struct sockaddr_in origin;\n    socklen_t origin_length = sizeof origin;\n    if (getsockname(link->client, (struct sockaddr *)&origin, &origin_length) == -1 ||\n        !loopback(&origin, origin_length)) return 0;\n    for (unsigned i = 0; i < 8; ++i) {\n        short bits;\n        enum Wait w = wait_once(link->listener, POLLIN, &bits);\n        if (w == RETRY) continue;\n        if (w != READY || !(bits & POLLIN) || (bits & POLLERR)) return 0;\n        struct sockaddr_in from;\n        socklen_t n = sizeof from;\n        link->peer = accept(link->listener, (struct sockaddr *)&from, &n);\n        if (link->peer == -1) {\n            if (errno == EINTR || errno == EAGAIN || errno == EWOULDBLOCK)\n                continue;\n            return 0;\n        }\n        /* accept creates a new descriptor; do not assume flag inheritance. */\n        if (!loopback(&from, n) || from.sin_port != origin.sin_port ||\n            !nonblocking(link->peer)) return 0;\n        return 1;\n    }\n    return 0;\n}\n\nstatic int release(int *slot, unsigned *closed) {\n    if (*slot == -1) return 1;\n    int fd = *slot;\n    *slot = -1;\n    if (close(fd) == -1) return 0; /* Report error; do not blindly retry close. */\n    ++*closed;\n    return 1;\n}\nint local_stop(struct Local *link, unsigned *closed) {\n    return release(&link->listener, closed);\n}\nint local_close(struct Local *link, unsigned *closed) {\n    int ok = local_stop(link, closed);\n    if (!release(&link->client, closed)) ok = 0;\n    if (!release(&link->peer, closed)) ok = 0;\n    if (link->pipe_policy) {\n        link->pipe_policy = 0;\n        if (sigaction(SIGPIPE, &link->previous, NULL) == -1) ok = 0;\n    }\n    return ok;\n}\n\n/* This teaching fixture sends at most 34 bytes, in requests of at most two. */\nint local_write(int fd, const unsigned char *bytes, size_t n) {\n    if (!n || n > 34) return 0;\n    size_t sent = 0;\n    for (unsigned i = 0; i < 64 && sent < n; ++i) {\n        short bits;\n        enum Wait w = wait_once(fd, POLLOUT, &bits);\n        if (w == RETRY) continue;\n        if (w != READY || !(bits & POLLOUT) ||\n            (bits & (POLLERR | POLLHUP))) return 0;\n        size_t request = n - sent < 2 ? n - sent : 2;\n        ssize_t count = write(fd, bytes + sent, request);\n        if (count > 0) sent += (size_t)count;\n        else if (count == 0 ||\n                 (errno != EINTR && errno != EAGAIN && errno != EWOULDBLOCK))\n            return 0;\n    }\n    return sent == n;\n}\n\nstruct ReadResult local_read(int fd, unsigned char *bytes, size_t capacity) {\n    if (!capacity || capacity > 3) return (struct ReadResult){ IO_ERROR, 0 };\n    for (unsigned i = 0; i < 8; ++i) {\n        short bits;\n        enum Wait w = wait_once(fd, POLLIN, &bits);\n        if (w == RETRY) continue;\n        if (w == TIMED_OUT) return (struct ReadResult){ IO_TIMEOUT, 0 };\n        if (w != READY || !(bits & (POLLIN | POLLHUP)) || (bits & POLLERR))\n            return (struct ReadResult){ IO_ERROR, 0 };\n        ssize_t count = read(fd, bytes, capacity);\n        if (count > 0) return (struct ReadResult){ IO_BYTES, (size_t)count };\n        if (!count) return (struct ReadResult){ IO_EOF, 0 };\n        if (errno != EINTR && errno != EAGAIN && errno != EWOULDBLOCK)\n            return (struct ReadResult){ IO_ERROR, 0 };\n    }\n    return (struct ReadResult){ IO_BUDGET, 0 };\n}\n",
          "frame.h": "#ifndef FRAME_H\n#define FRAME_H\n\n#include <stddef.h>\n\n/* Extracted unchanged from os-ipc/1; only the header wrapper is new. */\nenum { LIMIT = 16, FRAMES = 2 };\nstruct Frame { size_t length; unsigned char data[LIMIT]; };\nstruct Decoder {\n    struct Frame frames[FRAMES], pending;\n    size_t count, used;\n    int body, failed;\n};\n\n/* Zero-length frames are rejected by this protocol. */\nstatic int feed(struct Decoder *d, const unsigned char *in, size_t n) {\n    if (d->failed) return 0;\n    for (size_t i = 0; i < n; ++i) {\n        if (!d->body) {\n            if (!in[i] || in[i] > LIMIT || d->count == FRAMES) {\n                d->failed = 1;\n                return 0;\n            }\n            d->pending.length = in[i];\n            d->used = 0;\n            d->body = 1;\n        } else {\n            d->pending.data[d->used++] = in[i];\n            if (d->used == d->pending.length) {\n                d->frames[d->count++] = d->pending;\n                d->body = 0;\n            }\n        }\n    }\n    return 1;\n}\nstatic int end(const struct Decoder *d) {\n    return !d->failed && !d->body;\n}\n\n#endif\n",
          "framed.h": "#ifndef FRAMED_H\n#define FRAMED_H\n\n#include \"local.h\"\n#include \"frame.h\"\n\nenum Boundary { BOUNDARY_OK, INVALID_FRAME, INCOMPLETE, TRANSFER_ERROR, LIMIT_REACHED };\n\nstatic enum Boundary receive_frames(int fd, struct Decoder *d) {\n    unsigned char bytes[3];\n    /* At most 34 wire bytes (two maximum frames), plus EOF or rejection. */\n    for (unsigned i = 0; i < 35; ++i) {\n        struct ReadResult read = local_read(fd, bytes, sizeof bytes);\n        if (read.status == IO_BYTES) {\n            if (!feed(d, bytes, read.count)) return INVALID_FRAME;\n        } else if (read.status == IO_EOF) {\n            return end(d) ? BOUNDARY_OK : INCOMPLETE;\n        } else return TRANSFER_ERROR;\n    }\n    return LIMIT_REACHED;\n}\n#endif\n"
        },
        "expected": "frames=C17!,OK request_eof=1 reply=Y reply_eof=1 closed=3",
        "walkthrough": "The first wire contains 4 followed by C17!, then 2 followed by OK. local_write advances by returned positive counts; a failed write is not a rollback. receive_frames feeds each positive read count into the earlier decoder and distinguishes invalid headers, incomplete EOF and a clean boundary. local_read reports IO_TIMEOUT, IO_BUDGET and IO_ERROR separately; the framed adapter deliberately groups those into TRANSFER_ERROR. Its own exhausted frame-loop bound is LIMIT_REACHED. No exact receive split is expected. After the request half-close and boundary EOF, the peer sends a separate one-byte payload frame Y, half-closes, and the client drains that direction to EOF. Both published frame arrays own copies. All descriptors close after the bounded exchange, and output is printed only after successful cleanup.",
        "pitfall": "Do not assume bytes written together are read together, that readiness guarantees a complete frame, or that a failed send undoes earlier bytes. Keep the prior explicit one-byte protocol limits; a future TinyDB service needs its own stated length header and transport capacity, not silently widened arrays.",
        "prediction": "Predict the two decoded request payloads and the reply, even if the reads split header and body differently. Identify when each frame is published.",
        "question": "If a read returns only the length byte of a four-byte frame, what should the decoder publish?",
        "choices": [
          "The empty payload as a complete message",
          "Nothing yet; retain the validated length and wait for the payload",
          "A frame of length one because the read returned one byte"
        ],
        "answer": 1,
        "why": "The read count is an observed byte transfer, not the protocol payload length. The prior decoder retains partial state until the full declared payload arrives.",
        "tryit": "Change the request wire literal to {4,'C','2','3','?',2,'N','O'}. Predict frames=C23?,NO with the same reply and cleanup flags. In Browser Linux edit native/examples/os-loopback-2/main.c and run make example EXAMPLE=os-loopback-2 RUN_ONLY=1.",
        "runtime": "native",
        "input": "",
        "exampleTable": {
          "caption": "TCP bytes and frame boundaries",
          "headings": [
            "Observation",
            "Pending/published",
            "Act"
          ],
          "rows": [
            [
              "Header 4",
              "Pending length 4; count 0",
              "Retain decoder state"
            ],
            [
              "Partial payload",
              "Pending bytes only",
              "Advance by actual positive counts"
            ],
            [
              "Last byte of first frame",
              "Owned frame 1",
              "Publish complete copy"
            ],
            [
              "Header 2 + payload OK",
              "Owned frames 1 and 2",
              "Continue to boundary EOF"
            ],
            [
              "Request EOF",
              "Clean boundary",
              "Reply in opposite direction"
            ],
            [
              "Reply EOF",
              "Clean boundary",
              "Close both connected descriptors"
            ]
          ]
        }
      },
      "3": {
        "intro": "Reject incomplete EOF without losing an earlier complete frame; tear down every acquired socket.",
        "explanation": "Reuse exactly the decoder and bounded local transport from lesson 2. This time send one complete four-byte payload followed by a length-three header and only one byte of that second payload, then half-close. EOF at a complete boundary is distinct from EOF inside the declared payload. receive_frames classifies the latter INCOMPLETE; the earlier published frame is not replaced. The fixture sends a fixed rejection response N in the other direction and drains that response to EOF; it is not a database rollback, a production error protocol or an exactly-once guarantee. A different caller may choose immediate close instead. When the listener is stopped, no new admissions remain in this bounded fixture. local_close checks release of every acquired descriptor whether setup, transfer or validation fails and restores the previous SIGPIPE disposition. Controlled checker adapters exercise acquisition/cleanup failure and wrong result; actual separate local tests exercise empty-live timeout, malformed or truncated input and literal maximum frames. No sleeps, assumption of exact socket queue timing, external peer or network test are required. An actual local connection can be unavailable on a restricted host; the native test then fails honestly rather than reporting mocked success.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"framed.h\"\n#include <stdio.h>\n#include <sys/socket.h>\n\nint main(void) {\n    struct Local link;\n    unsigned closed = 0;\n    struct Decoder request = { .count = 0 }, reply = { .count = 0 };\n    const unsigned char partial[] = {4,'C','1','7','!',3,'X'};\n    const unsigned char rejection[] = {1,'N'};\n    int ok = local_open(&link);\n    if (ok) {\n        ok = local_stop(&link, &closed) &&\n             local_write(link.client, partial, sizeof partial) &&\n             shutdown(link.client, SHUT_WR) == 0 &&\n             receive_frames(link.peer, &request) == INCOMPLETE &&\n             request.count == 1 && request.frames[0].length == 4;\n    }\n    if (ok) {\n        /* This fixed rejection response does not undo an earlier complete frame. */\n        ok = local_write(link.peer, rejection, sizeof rejection) &&\n             shutdown(link.peer, SHUT_WR) == 0 &&\n             receive_frames(link.client, &reply) == BOUNDARY_OK &&\n             reply.count == 1 && reply.frames[0].length == 1;\n    }\n    if (!local_close(&link, &closed)) ok = 0;\n    if (!ok || closed != 3) return 1;\n    printf(\"complete=%.*s frames=1 incomplete=1 reply=%c closed=%u\\n\",\n           (int)request.frames[0].length, (char *)request.frames[0].data,\n           (char)reply.frames[0].data[0], closed);\n    return 0;\n}\n",
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"framed.h\"\n#include <stdio.h>\n#include <sys/socket.h>\n\nint main(void) {\n    struct Local link;\n    unsigned closed = 0;\n    struct Decoder request = { .count = 0 }, reply = { .count = 0 };\n    const unsigned char partial[] = {4,'C','1','7','!',3,'X'};\n    const unsigned char rejection[] = {1,'N'};\n    int ok = local_open(&link);\n    if (ok) {\n        ok = local_stop(&link, &closed) &&\n             local_write(link.client, partial, sizeof partial) &&\n             shutdown(link.client, SHUT_WR) == 0 &&\n             receive_frames(link.peer, &request) == INCOMPLETE &&\n             request.count == 1 && request.frames[0].length == 4;\n    }\n    if (ok) {\n        /* This fixed rejection response does not undo an earlier complete frame. */\n        ok = local_write(link.peer, rejection, sizeof rejection) &&\n             shutdown(link.peer, SHUT_WR) == 0 &&\n             receive_frames(link.client, &reply) == BOUNDARY_OK &&\n             reply.count == 1 && reply.frames[0].length == 1;\n    }\n    if (!local_close(&link, &closed)) ok = 0;\n    if (!ok || closed != 3) return 1;\n    printf(\"complete=%.*s frames=1 incomplete=1 reply=%c closed=%u\\n\",\n           (int)request.frames[0].length, (char *)request.frames[0].data,\n           (char)reply.frames[0].data[0], closed);\n    return 0;\n}\n",
          "local.h": "#ifndef LOCAL_H\n#define LOCAL_H\n\n#include <signal.h>\n#include <stddef.h>\n#include <stdint.h>\n\n/* One listener, one client, one accepted socket, all fixture-owned. */\nstruct Local {\n    int listener, client, peer;\n    uint16_t port;\n    int pipe_policy;\n    struct sigaction previous;\n};\n\nenum Io { IO_BYTES, IO_EOF, IO_TIMEOUT, IO_ERROR, IO_BUDGET };\nstruct ReadResult { enum Io status; size_t count; };\n\n/* Call local_close after any local_open result, even partial acquisition. */\nint local_open(struct Local *link);\nint local_stop(struct Local *link, unsigned *closed);\nint local_close(struct Local *link, unsigned *closed);\nint local_write(int fd, const unsigned char *bytes, size_t n);\nstruct ReadResult local_read(int fd, unsigned char *bytes, size_t capacity);\n\n#endif\n",
          "local.c": "#define _POSIX_C_SOURCE 200809L\n#include \"local.h\"\n#include <arpa/inet.h>\n#include <errno.h>\n#include <fcntl.h>\n#include <netinet/in.h>\n#include <poll.h>\n#include <sys/socket.h>\n#include <unistd.h>\n\nenum Wait { READY, RETRY, TIMED_OUT, WAIT_ERROR };\n\nstatic enum Wait wait_once(int fd, short events, short *bits) {\n    struct pollfd p = { .fd = fd, .events = events };\n    int r = poll(&p, 1, 100);\n    if (r < 0) return errno == EINTR ? RETRY : WAIT_ERROR;\n    if (!r) return TIMED_OUT;\n    if (p.revents & POLLNVAL) return WAIT_ERROR;\n    *bits = p.revents;\n    return READY;\n}\nstatic int nonblocking(int fd) {\n    int flags = fcntl(fd, F_GETFL);\n    return flags != -1 && fcntl(fd, F_SETFL, flags | O_NONBLOCK) == 0;\n}\nstatic int loopback(const struct sockaddr_in *a, socklen_t n) {\n    return n == sizeof *a && a->sin_family == AF_INET &&\n           a->sin_addr.s_addr == htonl(INADDR_LOOPBACK) && a->sin_port != 0;\n}\n\nint local_open(struct Local *link) {\n    *link = (struct Local){ .listener = -1, .client = -1, .peer = -1 };\n    /* This single-owner fixture can temporarily ignore SIGPIPE. */\n    struct sigaction ignore = { .sa_flags = 0 };\n    ignore.sa_handler = SIG_IGN;\n    if (sigemptyset(&ignore.sa_mask) == -1 ||\n        sigaction(SIGPIPE, &ignore, &link->previous) == -1) return 0;\n    link->pipe_policy = 1;\n\n    link->listener = socket(AF_INET, SOCK_STREAM, 0);\n    if (link->listener == -1 || !nonblocking(link->listener)) return 0;\n    struct sockaddr_in address = {\n        .sin_family = AF_INET, .sin_port = htons(0),\n        .sin_addr = { .s_addr = htonl(INADDR_LOOPBACK) }\n    };\n    if (bind(link->listener, (const struct sockaddr *)&address,\n             sizeof address) == -1 || listen(link->listener, 1) == -1)\n        return 0;\n    socklen_t length = sizeof address;\n    if (getsockname(link->listener, (struct sockaddr *)&address, &length) == -1 ||\n        !loopback(&address, length)) return 0;\n    link->port = ntohs(address.sin_port);\n\n    link->client = socket(AF_INET, SOCK_STREAM, 0);\n    if (link->client == -1 || !nonblocking(link->client)) return 0;\n    /* Connect only to the address just obtained from our own listener. */\n    if (connect(link->client, (const struct sockaddr *)&address,\n                sizeof address) == -1) {\n        if (errno != EINPROGRESS) return 0;\n        int connected = 0;\n        for (unsigned i = 0; i < 8; ++i) {\n            short bits;\n            enum Wait w = wait_once(link->client, POLLOUT, &bits);\n            if (w == RETRY) continue;\n            if (w != READY || !(bits & (POLLOUT | POLLERR | POLLHUP))) return 0;\n            int error;\n            socklen_t n = sizeof error;\n            if (getsockopt(link->client, SOL_SOCKET, SO_ERROR, &error, &n) == -1 ||\n                n != sizeof error || error != 0) return 0;\n            connected = 1;\n            break;\n        }\n        if (!connected) return 0;\n    }\n    struct sockaddr_in origin;\n    socklen_t origin_length = sizeof origin;\n    if (getsockname(link->client, (struct sockaddr *)&origin, &origin_length) == -1 ||\n        !loopback(&origin, origin_length)) return 0;\n    for (unsigned i = 0; i < 8; ++i) {\n        short bits;\n        enum Wait w = wait_once(link->listener, POLLIN, &bits);\n        if (w == RETRY) continue;\n        if (w != READY || !(bits & POLLIN) || (bits & POLLERR)) return 0;\n        struct sockaddr_in from;\n        socklen_t n = sizeof from;\n        link->peer = accept(link->listener, (struct sockaddr *)&from, &n);\n        if (link->peer == -1) {\n            if (errno == EINTR || errno == EAGAIN || errno == EWOULDBLOCK)\n                continue;\n            return 0;\n        }\n        /* accept creates a new descriptor; do not assume flag inheritance. */\n        if (!loopback(&from, n) || from.sin_port != origin.sin_port ||\n            !nonblocking(link->peer)) return 0;\n        return 1;\n    }\n    return 0;\n}\n\nstatic int release(int *slot, unsigned *closed) {\n    if (*slot == -1) return 1;\n    int fd = *slot;\n    *slot = -1;\n    if (close(fd) == -1) return 0; /* Report error; do not blindly retry close. */\n    ++*closed;\n    return 1;\n}\nint local_stop(struct Local *link, unsigned *closed) {\n    return release(&link->listener, closed);\n}\nint local_close(struct Local *link, unsigned *closed) {\n    int ok = local_stop(link, closed);\n    if (!release(&link->client, closed)) ok = 0;\n    if (!release(&link->peer, closed)) ok = 0;\n    if (link->pipe_policy) {\n        link->pipe_policy = 0;\n        if (sigaction(SIGPIPE, &link->previous, NULL) == -1) ok = 0;\n    }\n    return ok;\n}\n\n/* This teaching fixture sends at most 34 bytes, in requests of at most two. */\nint local_write(int fd, const unsigned char *bytes, size_t n) {\n    if (!n || n > 34) return 0;\n    size_t sent = 0;\n    for (unsigned i = 0; i < 64 && sent < n; ++i) {\n        short bits;\n        enum Wait w = wait_once(fd, POLLOUT, &bits);\n        if (w == RETRY) continue;\n        if (w != READY || !(bits & POLLOUT) ||\n            (bits & (POLLERR | POLLHUP))) return 0;\n        size_t request = n - sent < 2 ? n - sent : 2;\n        ssize_t count = write(fd, bytes + sent, request);\n        if (count > 0) sent += (size_t)count;\n        else if (count == 0 ||\n                 (errno != EINTR && errno != EAGAIN && errno != EWOULDBLOCK))\n            return 0;\n    }\n    return sent == n;\n}\n\nstruct ReadResult local_read(int fd, unsigned char *bytes, size_t capacity) {\n    if (!capacity || capacity > 3) return (struct ReadResult){ IO_ERROR, 0 };\n    for (unsigned i = 0; i < 8; ++i) {\n        short bits;\n        enum Wait w = wait_once(fd, POLLIN, &bits);\n        if (w == RETRY) continue;\n        if (w == TIMED_OUT) return (struct ReadResult){ IO_TIMEOUT, 0 };\n        if (w != READY || !(bits & (POLLIN | POLLHUP)) || (bits & POLLERR))\n            return (struct ReadResult){ IO_ERROR, 0 };\n        ssize_t count = read(fd, bytes, capacity);\n        if (count > 0) return (struct ReadResult){ IO_BYTES, (size_t)count };\n        if (!count) return (struct ReadResult){ IO_EOF, 0 };\n        if (errno != EINTR && errno != EAGAIN && errno != EWOULDBLOCK)\n            return (struct ReadResult){ IO_ERROR, 0 };\n    }\n    return (struct ReadResult){ IO_BUDGET, 0 };\n}\n",
          "frame.h": "#ifndef FRAME_H\n#define FRAME_H\n\n#include <stddef.h>\n\n/* Extracted unchanged from os-ipc/1; only the header wrapper is new. */\nenum { LIMIT = 16, FRAMES = 2 };\nstruct Frame { size_t length; unsigned char data[LIMIT]; };\nstruct Decoder {\n    struct Frame frames[FRAMES], pending;\n    size_t count, used;\n    int body, failed;\n};\n\n/* Zero-length frames are rejected by this protocol. */\nstatic int feed(struct Decoder *d, const unsigned char *in, size_t n) {\n    if (d->failed) return 0;\n    for (size_t i = 0; i < n; ++i) {\n        if (!d->body) {\n            if (!in[i] || in[i] > LIMIT || d->count == FRAMES) {\n                d->failed = 1;\n                return 0;\n            }\n            d->pending.length = in[i];\n            d->used = 0;\n            d->body = 1;\n        } else {\n            d->pending.data[d->used++] = in[i];\n            if (d->used == d->pending.length) {\n                d->frames[d->count++] = d->pending;\n                d->body = 0;\n            }\n        }\n    }\n    return 1;\n}\nstatic int end(const struct Decoder *d) {\n    return !d->failed && !d->body;\n}\n\n#endif\n",
          "framed.h": "#ifndef FRAMED_H\n#define FRAMED_H\n\n#include \"local.h\"\n#include \"frame.h\"\n\nenum Boundary { BOUNDARY_OK, INVALID_FRAME, INCOMPLETE, TRANSFER_ERROR, LIMIT_REACHED };\n\nstatic enum Boundary receive_frames(int fd, struct Decoder *d) {\n    unsigned char bytes[3];\n    /* At most 34 wire bytes (two maximum frames), plus EOF or rejection. */\n    for (unsigned i = 0; i < 35; ++i) {\n        struct ReadResult read = local_read(fd, bytes, sizeof bytes);\n        if (read.status == IO_BYTES) {\n            if (!feed(d, bytes, read.count)) return INVALID_FRAME;\n        } else if (read.status == IO_EOF) {\n            return end(d) ? BOUNDARY_OK : INCOMPLETE;\n        } else return TRANSFER_ERROR;\n    }\n    return LIMIT_REACHED;\n}\n#endif\n"
        },
        "expected": "complete=C17! frames=1 incomplete=1 reply=N closed=3",
        "walkthrough": "Read the first complete frame as owned bytes. The next header declares three bytes, but EOF arrives after a single X; the pending slot never becomes published. The fixture reports incomplete, still has C17!, and uses the open reverse sending direction to reply N. It closes the listener once and both connected sockets once. A partial acquisition or cleanup error causes failure; no normal success line is printed. The independent checker observes actual descriptor identities and closure and injects acquisition/cleanup errors in disposable fixtures.",
        "pitfall": "Do not call incomplete EOF a shorter successful message or assume rejection reverses every earlier action. Do not keep polling forever after an error or try to recover a boundary from a malformed stream without an explicit protocol. A future database service must separate committed state from whether a response was completely delivered; this small fixture does not commit anything.",
        "prediction": "Predict the prior complete frame, the rejected pending length and the reply from the opposite direction. How many acquired sockets must be closed?",
        "question": "EOF arrives inside the declared second payload. What is the valid result?",
        "choices": [
          "Publish the one arrived byte as a complete three-byte payload",
          "Discard the earlier complete frame too",
          "Retain the earlier complete frame, report incomplete EOF and release resources"
        ],
        "answer": 2,
        "why": "The pending frame never reached its declared length. The earlier valid copied result remains, and cleanup is required regardless of failure.",
        "tryit": "Change only the first complete payload to C23? in partial, keeping the second header and one-byte truncated payload. Predict complete=C23? with frames=1, incomplete=1, reply=N and closed=3. In Browser Linux edit native/examples/os-loopback-3/main.c and run make example EXAMPLE=os-loopback-3 RUN_ONLY=1.",
        "runtime": "native",
        "input": "",
        "exampleTable": {
          "caption": "EOF classification and owner cleanup",
          "headings": [
            "Outcome",
            "Published frames",
            "Owner action"
          ],
          "rows": [
            [
              "Complete boundary EOF",
              "All complete frames retained",
              "Reply or close by contract"
            ],
            [
              "Incomplete length/payload EOF",
              "Earlier complete only",
              "Report incomplete; stop decoding"
            ],
            [
              "Invalid length or extra frame",
              "Earlier complete only",
              "Reject before copy; stop decoding"
            ],
            [
              "Read timeout/error/budget or frame-loop limit",
              "Earlier complete only",
              "Read failures group as TRANSFER_ERROR; frame-loop bound is LIMIT_REACHED"
            ],
            [
              "Setup fails after acquisition",
              "No new complete frames",
              "Release acquired slots only"
            ],
            [
              "Cleanup fails",
              "No normal success line",
              "Report failure; do not blindly retry close"
            ]
          ]
        }
      }
    }
  }
};
