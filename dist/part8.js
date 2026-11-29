window.PART_EIGHT = {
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
        "explanation": "Each worker receives the address of a different initialized Job, with input 1, 2, 3 or 4. Workers write only their own result; main does not read it until pthread_join for that worker succeeds. The order in which main prints rows is the loop order, not worker scheduling order. These bounded products and the total fit int. The CHECK macro reports a nonzero pthread return code and terminates this small demonstration process; production code needs a partial-start cleanup policy.",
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
        "question": "When may the Job object passed to the worker leave main’s scope?",
        "choices": [
          "Immediately after pthread_create returns",
          "After its worker has finished and been joined"
        ],
        "answer": 1,
        "why": "Creation does not imply the worker has completed its accesses.",
        "tryit": "Select native/examples/threads-2/main.c in Browser Linux. Change Job job = {21, 0} to {12, 0}; run edited source. Expect input=12 result=24. Point to the statement that establishes completed worker access before main reads result.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ]
      },
      "3": {
        "intro": "Conflicting accesses target the same memory location and at least one modifies it. A C data race occurs when conflicting accesses are in different threads, at least one is non-atomic, and neither happens before the other. A logical lost update can occur even when every access is synchronized.",
        "explanation": "Happens-before is an ordering guarantee: the initialization before a successful pthread_create is visible to the worker, its completed accesses precede a successful join return, and an unlock synchronizes protected work with a later acquisition of the same mutex. The mutex permits one holder of the protected region at a time. The two-party barrier waits for both workers; it is a rendezvous, not mutual exclusion. Both runs begin with independently initialized Experiment objects. In the split run each worker reads value under gate, unlocks and reaches the barrier. Both therefore hold the local copy zero before either writes. The first locked write stores the increment using the still-current zero; the second stores the same increment using a stale zero, losing the first update. In the whole run both reach the barrier before the protected read-modify-write; the lock serializes complete increments. Every worker access to the shared value uses the same mutex. main reads only after both joins, then destroys the synchronization objects. The immutable policy and increment are initialized before creation.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\ntypedef struct {\n    pthread_mutex_t gate;\n    pthread_barrier_t barrier;\n    int value, increment;\n    bool whole;\n} Experiment;\n\nvoid *update(void *arg) {\n    Experiment *e = arg;\n    int copy = 0;\n    if (!e->whole) {\n        CHECK(pthread_mutex_lock(&e->gate));\n        copy = e->value;\n        CHECK(pthread_mutex_unlock(&e->gate));\n    }\n    int result = pthread_barrier_wait(&e->barrier);\n    if (result != 0 && result != PTHREAD_BARRIER_SERIAL_THREAD) exit(1);\n    CHECK(pthread_mutex_lock(&e->gate));\n    if (e->whole) e->value += e->increment;\n    else e->value = copy + e->increment;\n    CHECK(pthread_mutex_unlock(&e->gate));\n    return NULL;\n}\n\nint run_updates(bool whole, int increment) {\n    Experiment e;\n    e.value = 0; e.increment = increment; e.whole = whole;\n    CHECK(pthread_mutex_init(&e.gate, NULL));\n    CHECK(pthread_barrier_init(&e.barrier, NULL, 2));\n    pthread_t a, b;\n    CHECK(pthread_create(&a, NULL, update, &e));\n    CHECK(pthread_create(&b, NULL, update, &e));\n    CHECK(pthread_join(a, NULL));\n    CHECK(pthread_join(b, NULL));\n    int final = e.value;\n    CHECK(pthread_barrier_destroy(&e.barrier));\n    CHECK(pthread_mutex_destroy(&e.gate));\n    return final;\n}\n\nint main(void) {\n    int increment = 1;\n    int split = run_updates(false, increment);\n    int whole = run_updates(true, increment);\n    printf(\"separate=%d whole=%d expected=%d\\n\", split, whole, 2 * increment);\n    return 0;\n}\n",
        "expected": "separate=1 whole=2 expected=2",
        "walkthrough": "The split run prints 1 for two attempts of +1; whole prints 2. The barrier schedules the dependency (both initial snapshots complete) but not the order in which the workers later acquire the lock. The displayed table is one permitted ordering with equivalent final value if A and B are interchanged.",
        "pitfall": "Race-free individual reads and writes do not guarantee the application operation is indivisible. Do not remove locks: ordinary C conflicting unsynchronized non-atomic access can have undefined behavior.",
        "question": "Why does separate=1 show a logical lost update rather than an ordinary C data race?",
        "choices": [
          "Each worker access to value holds gate, but the second write uses the old snapshot",
          "Any result smaller than the expected total proves an unsynchronized memory access"
        ],
        "answer": 0,
        "why": "Both snapshots and both writes are mutex-protected, so the shared accesses are ordered. The second write uses the stale zero after the first write; the application operation is not indivisible. Whole-increment locking keeps the read, addition and write under one acquisition.",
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
        }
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
        "explanation": "The worker holds gate and checks ready in a while loop. When false, it sets waiting under the same lock, broadcasts changed to release main's handshake wait, then pthread_cond_wait atomically releases gate while waiting and reacquires it before returning. main waits for waiting to become true; because main must acquire gate, the worker has entered its wait before main can publish payload=21 and ready=true. main signals and unlocks, the worker rechecks ready under gate and computes result=42. A wake alone cannot replace either predicate. Successful join orders the result read and permits destruction.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\npthread_mutex_t gate = PTHREAD_MUTEX_INITIALIZER;\npthread_cond_t changed = PTHREAD_COND_INITIALIZER;\nbool waiting, ready;\nint payload, result;\n\nvoid *consume_one(void *unused) {\n    (void)unused;\n    CHECK(pthread_mutex_lock(&gate));\n    while (!ready) {\n        waiting = true;\n        CHECK(pthread_cond_broadcast(&changed));\n        CHECK(pthread_cond_wait(&changed, &gate));\n    }\n    result = payload * 2;\n    CHECK(pthread_mutex_unlock(&gate));\n    return NULL;\n}\n\nint main(void) {\n    pthread_t consumer;\n    CHECK(pthread_create(&consumer, NULL, consume_one, NULL));\n    CHECK(pthread_mutex_lock(&gate));\n    while (!waiting) CHECK(pthread_cond_wait(&changed, &gate));\n    payload = 21;\n    ready = true;\n    CHECK(pthread_cond_signal(&changed));\n    CHECK(pthread_mutex_unlock(&gate));\n    CHECK(pthread_join(consumer, NULL));\n    printf(\"wait_entered=%d result=%d\\n\", waiting, result);\n    CHECK(pthread_cond_destroy(&changed));\n    CHECK(pthread_mutex_destroy(&gate));\n    return 0;\n}\n",
        "expected": "wait_entered=1 result=42",
        "walkthrough": "waiting is a small demonstration handshake, separate from the ready predicate that protects the actual payload. Both threads use while, not if, because a wait may return without the predicate becoming true. The output proves the worker entered the waiting path and computed the supplied result; it does not measure wait time, wake count or fairness.",
        "pitfall": "Do not hold the mutex and busy-wait for a flag that another thread needs that mutex to change. Do not rely on a notification as a stored item. A nonzero pthread result terminates this small demonstration process; a production owner needs cleanup and cancellation policies.",
        "question": "What lets the consumer proceed after pthread_cond_wait returns?",
        "choices": [
          "The protected ready predicate is true",
          "Any wakeup, even when ready remains false"
        ],
        "answer": 0,
        "why": "A condition wait reacquires the mutex; the loop must test the actual predicate again.",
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
        }
      },
      "2": {
        "intro": "Add a bounded ring queue now that the single item handoff is understood. A producer may wait for space; a consumer may wait for an item. Closing changes both predicates.",
        "explanation": "queue.h defines the four slots, live head/count, closed flag, mutex and two conditions. queue.c contains the actual enqueue, dequeue, close and lifetime operations. Under lock, offer waits while full and open, rejects every closed queue, and signals ready after adding. take waits while empty and open, returns false without writing output if empty and closed, otherwise removes the head and signals space. Close marks closed and broadcasts both conditions even if close is repeated. Already queued items remain available. Initialize before use and destroy after all users join. main.c uses one producer and one consumer, checks every actual received ID against 1 through 8, not merely count and sum. A separate closed-nonempty fixture tests rejection, draining, and output retention.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nenum { WORK_ITEMS = 8 };\ntypedef struct {\n    WorkQueue *queue;\n    int ids[WORK_ITEMS];\n    size_t count;\n    long sum;\n} Work;\n\nvoid *produce(void *arg) {\n    Work *w = arg;\n    for (int i = 1; i <= WORK_ITEMS; ++i)\n        if (!offer_work(w->queue, i)) return NULL;\n    close_work(w->queue);\n    return NULL;\n}\nvoid *consume(void *arg) {\n    Work *w = arg;\n    int value;\n    while (take_work(w->queue, &value)) {\n        if (w->count == WORK_ITEMS) exit(1);\n        w->ids[w->count++] = value;\n        w->sum += value;\n    }\n    return NULL;\n}\nint main(void) {\n    WorkQueue q; init_work(&q);\n    Work work = {.queue = &q};\n    pthread_t producer, consumer;\n    CHECK(pthread_create(&consumer, NULL, consume, &work));\n    CHECK(pthread_create(&producer, NULL, produce, &work));\n    CHECK(pthread_join(producer, NULL));\n    CHECK(pthread_join(consumer, NULL));\n    bool fifo = work.count == WORK_ITEMS;\n    printf(\"ids=\");\n    for (size_t i = 0; i < work.count; ++i) {\n        printf(\"%s%d\", i ? \",\" : \"\", work.ids[i]);\n        if (work.ids[i] != (int)i + 1) fifo = false;\n    }\n    printf(\"\\ncapacity=%d received=%zu fifo=%d sum=%ld\\n\", WORK_CAP, work.count, fifo, work.sum);\n    destroy_work(&q);\n\n    init_work(&q);\n    if (!offer_work(&q, 11)) return 1;\n    close_work(&q); close_work(&q);\n    bool rejected = !offer_work(&q, 22);\n    int out = 77;\n    bool drained = take_work(&q, &out) && out == 11;\n    out = 77;\n    bool empty_preserved = !take_work(&q, &out) && out == 77;\n    printf(\"closed_offer_rejected=%d drained=%d empty_preserved=%d\\n\", rejected, drained, empty_preserved);\n    destroy_work(&q);\n    return 0;\n}\n",
        "expected": "ids=1,2,3,4,5,6,7,8\ncapacity=4 received=8 fifo=1 sum=36\nclosed_offer_rejected=1 drained=1 empty_preserved=1",
        "walkthrough": "The producer admits eight values in order and closes. The consumer records each value until closed-and-empty. Main joins both, prints all eight IDs and verifies FIFO, then tests an independently initialized one-item queue: close twice, reject another offer, drain 11 and reject an empty take while retaining 77. Whether either thread had to wait in the first run depends on scheduling.",
        "pitfall": "A notification may arrive before a waiter begins or may wake a thread whose predicate is still false. The state under lock is the source of truth. Equal count and sum alone do not prove all IDs arrived once and in order. The queue itself is not a starvation or cancellation guarantee.",
        "question": "What does taking from an empty closed queue do?",
        "choices": [
          "Return false and leave the caller output unchanged",
          "Wait forever for another producer"
        ],
        "answer": 0,
        "why": "The actual wait condition requires the queue to be open. Close wakes all waiters and permits existing items to drain.",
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
        }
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
    "intro": "Use C11/C17 atomics to protect individual shared operations. First compare actual relaxed and sequentially consistent counter totals; then reason about a sequential order and a one-shot release/acquire publication of ordinary data. These bounded POSIX fixtures deliberately avoid ordinary unsynchronized data races.",
    "outcomes": [
      "Distinguish atomic modification from publication of other data.",
      "Start with sequential consistency for compound reasoning.",
      "Explain acquire/release and why volatile is not synchronization."
    ],
    "topics": {
      "1": {
        "intro": "An atomic read-modify-write updates one atomic object without lost increments. Ordering other objects is a separate requirement.",
        "explanation": "Each run initializes its own atomic counter to zero, gives four workers the same immutable number of increments and order, and joins before loading the total. Both relaxed and sequentially consistent atomic fetch-add operations are indivisible read-modify-write operations on the same object. All increments contribute to that object's atomic modification order; relaxed does not mean a non-atomic read or write. Successful joins establish completion before the final load. This invariant does not show an ordering difference for other objects. A relaxed flag is not enough to publish an ordinary payload; the next lessons treat ordering and publication separately.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdatomic.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\ntypedef struct {\n    atomic_uint total;\n    unsigned increments;\n    memory_order order;\n} CounterRun;\n\nvoid *increment_counter(void *arg) {\n    CounterRun *run = arg;\n    for (unsigned i = 0; i < run->increments; ++i)\n        atomic_fetch_add_explicit(&run->total, 1, run->order);\n    return NULL;\n}\n\nunsigned joined_counter(memory_order order, unsigned increments) {\n    CounterRun run;\n    atomic_init(&run.total, 0);\n    run.increments = increments;\n    run.order = order;\n    pthread_t threads[4];\n    for (unsigned i = 0; i < 4; ++i)\n        CHECK(pthread_create(&threads[i], NULL, increment_counter, &run));\n    for (unsigned i = 0; i < 4; ++i)\n        CHECK(pthread_join(threads[i], NULL));\n    return atomic_load_explicit(&run.total, memory_order_relaxed);\n}\n\nint main(void) {\n    unsigned each = 1000;\n    unsigned relaxed = joined_counter(memory_order_relaxed, each);\n    unsigned sequential = joined_counter(memory_order_seq_cst, each);\n    printf(\"relaxed_total=%u seq_cst_total=%u expected=%u\\n\", relaxed, sequential, 4 * each);\n    return 0;\n}\n",
        "expected": "relaxed_total=4000 seq_cst_total=4000 expected=4000",
        "walkthrough": "Four workers each add one 1,000 times. The relaxed and seq_cst runs independently produce 4,000; all values fit unsigned on the target. The convenience atomic_fetch_add form uses seq_cst by default. No speed or lock-free guarantee follows from the result.",
        "pitfall": "An atomic counter does not automatically protect a surrounding mutable table or pointer graph.",
        "question": "Why does the relaxed counter still reach 4000?",
        "choices": [
          "Each fetch-add is atomic on total, and all workers join before the final load",
          "Relaxed orders every ordinary access as if there were a global mutex"
        ],
        "answer": 0,
        "why": "Atomicity of one object's updates and ordering of unrelated data are different guarantees. The join supplies the completion boundary.",
        "tryit": "In Browser Linux select native/examples/atomics-1/main.c. Change each from 1000 to 250. Run edited source: relaxed_total=1000 seq_cst_total=1000 expected=1000. Explain why the order choice does not change this counter invariant. Do not infer payload publication from the totals.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "exampleTable": {
          "caption": "What the two actual runs establish",
          "headings": [
            "Order of each fetch-add",
            "Completed increments",
            "What is not established"
          ],
          "rows": [
            [
              "Relaxed",
              "4 × 1000 = 4000",
              "Ordering another object"
            ],
            [
              "Sequentially consistent",
              "4 × 1000 = 4000",
              "Speedup or lock-free implementation"
            ]
          ]
        }
      },
      "2": {
        "intro": "Sequential consistency provides a single order for sequentially consistent atomic operations that respects each thread’s required ordering. Start with this ordering when reasoning about several atomic objects so their operations can be traced in one consistent order.",
        "explanation": "Default atomic exchange, store and load use sequential consistency. Exchange first returns the old value and installs 7. In each independent two-thread trial x=y=0. A stores x=1 before loading y; B stores y=1 before loading x. All those operations are sequentially consistent, so there is one consistent total order respecting required intra-thread order. If both reads saw zero, each read would have to precede the other worker's store, forming a cycle in that total order. This is impossible. The only possible pairs (A reads y, B reads x) are (0,1), (1,0) and (1,1). The actual finite trial checks the invariant without demanding a particular scheduler interleaving. Each worker writes only its own ordinary result and main reads after joins.",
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
        "explanation": "The worker fills both ordinary payload fields, then performs a release store of true to the atomic ready flag. main uses an acquire load until it observes the value true from that release. That synchronizes with the release: the earlier ordinary writes happen before main's subsequent ordinary reads. The code copies both fields before join, so the acquire/release relationship, not a join preceding the reads, establishes publication. The object remains alive and the writer does not write again. The join then concludes the worker's lifetime. The one-shot flag starts false and there is only one true store.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdatomic.h>\n#include <sched.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\natomic_bool ready;\ntypedef struct { int value, twice; } Payload;\nPayload payload;\n\nvoid *publish_payload(void *unused) {\n    (void)unused;\n    payload.value = 42;\n    payload.twice = payload.value * 2;\n    atomic_store_explicit(&ready, true, memory_order_release);\n    return NULL;\n}\nint main(void) {\n    atomic_init(&ready, false);\n    pthread_t writer;\n    CHECK(pthread_create(&writer, NULL, publish_payload, NULL));\n    while (!atomic_load_explicit(&ready, memory_order_acquire))\n        sched_yield();\n    int value = payload.value, twice = payload.twice;\n    CHECK(pthread_join(writer, NULL));\n    printf(\"published=%d twice=%d\\n\", value, twice);\n    return 0;\n}\n",
        "expected": "published=42 twice=84",
        "walkthrough": "The release publishes value=42 and twice=84; acquire observes true, then main reads those fields. The model is an ordering dependency, not a measured scheduler trace.",
        "pitfall": "A relaxed flag would not supply the necessary synchronizes-with relationship for this ordinary payload. Do not replace these orders in this example. Repeated publication needs a new ownership and synchronization protocol. The sched_yield polling loop is a small native demonstration, not a fairness, latency or efficient-wait guarantee.",
        "question": "To publish payload safely, which load must read the true value written by ready’s release store?",
        "choices": [
          "The acquire load of ready",
          "Any unrelated relaxed counter load"
        ],
        "answer": 0,
        "why": "The acquire load of ready must observe the true written by the release store. Loads that still read false do not yet establish this payload-publication relationship.",
        "tryit": "In Browser Linux change payload.value = 42 to 17 and keep release/acquire. Run edited source: published=17 twice=34. Point to both ordinary writes and the acquire observation that must precede the reader's ordinary reads.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ]
      },
      "4": {
        "intro": "volatile changes certain access semantics but does not make ordinary shared accesses atomic or establish thread synchronization.",
        "explanation": "The volatile unsigned local is accessed only in main. Its evaluated volatile accesses have special abstract-machine semantics; volatile alone does not make the read-modify-write indivisible, establish happens-before or provide a mutex. The actual shared counter is atomic and uses four joined workers. Atomicity need not be implemented lock-free. Device access requires additional platform-specific contracts.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdatomic.h>\n#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\ntypedef struct {\n    atomic_uint total;\n    unsigned increments;\n    memory_order order;\n} CounterRun;\n\nvoid *increment_counter(void *arg) {\n    CounterRun *run = arg;\n    for (unsigned i = 0; i < run->increments; ++i)\n        atomic_fetch_add_explicit(&run->total, 1, run->order);\n    return NULL;\n}\n\nunsigned joined_counter(memory_order order, unsigned increments) {\n    CounterRun run;\n    atomic_init(&run.total, 0);\n    run.increments = increments;\n    run.order = order;\n    pthread_t threads[4];\n    for (unsigned i = 0; i < 4; ++i)\n        CHECK(pthread_create(&threads[i], NULL, increment_counter, &run));\n    for (unsigned i = 0; i < 4; ++i)\n        CHECK(pthread_join(threads[i], NULL));\n    return atomic_load_explicit(&run.total, memory_order_relaxed);\n}\n\nint main(void) {\n    volatile unsigned local = 0;\n    for (unsigned i = 0; i < 3; ++i)\n        ++local;\n    printf(\"local_volatile=%u atomic_total=%u\\n\", local, joined_counter(memory_order_relaxed, 1000));\n    return 0;\n}\n",
        "expected": "local_volatile=3 atomic_total=4000",
        "walkthrough": "The local loop contributes 3 to its own object. The independent relaxed atomic counter contributes 4000 after joins; no other thread accesses local and no ordinary unsynchronized writes are executed.",
        "pitfall": "An observed correct result from a volatile shared counter does not establish a valid synchronization contract.",
        "question": "Can volatile replace a mutex or atomic operation for shared increments?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "It supplies neither the required atomic update nor the inter-thread ordering relationship.",
        "tryit": "Change the local loop bound from 3 to 5. Run edited source: local_volatile=5 atomic_total=4000. Which variable is local, which receives worker updates, and why does volatile not provide inter-thread synchronization?",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ]
      }
    },
    "practicePlan": {
      "goal": "Separate atomicity, sequential ordering, and one-shot payload publication.",
      "tasks": [
        "Run atomics-1 with both orders and the edited 250 increments; explain the invariant and join.",
        "Run atomics-2 and compare the actual impossible-pair count with the total-order table. Do not interpret the table as a measured schedule.",
        "Run atomics-3 with payload value 17; explain why the acquire observation, not the later join, orders both ordinary reads.",
        "Run atomics-4 and the edited local loop. List each shared field in your own queue/database with its synchronization protocol. Choose Open Browser Linux and run make check-examples PART=8."
      ],
      "checks": [
        "Compare both atomic totals and the actual SC invariant; the model must not deliberately execute an ordinary C data race.",
        "Trace the release store read by acquire and the intervening happens-before relationships. Explain why volatile is not a substitute.",
        "Finite executions establish tested outputs, not universal orderings for different code, speed, lock-free implementation or fairness."
      ],
      "example": "atomics-4",
      "command": "make check-examples PART=8"
    }
  },
  "concurrent-storage": {
    "intro": "Build an explicit queue-to-owner boundary for a storage service. Compare native C11 threads with POSIX threads, use the bounded queue from Chapter 36, distinguish copied admission from execution and acknowledgements, and verify cooperative close and drain before destroying synchronization objects.",
    "outcomes": [
      "Choose and document the threading API.",
      "Transfer accepted requests without exposing mutable table internals.",
      "Drain or reject work predictably during shutdown."
    ],
    "topics": {
      "1": {
        "intro": "C11 threads and POSIX threads are separate APIs with different names and availability rules. Choose an adapter boundary rather than mixing their handles.",
        "explanation": "The ISO C threads.h facility is not guaranteed on every C17 implementation. The feature guard checks the declared absence; successful compilation, linking and execution of this exact native example establish actual support on the tested target. thrd_create/thrd_join use thrd_t and thrd_success; the standard worker returns int. POSIX uses pthread_t, zero success and a void * worker return. These handle types and entry-point signatures are not interchangeable.",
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
        "tryit": "In Browser Linux select native/examples/concurrent-storage-1/main.c. Change return 42 to 17 in standard_worker. Run edited source: joined_result=17. Point to the result output parameter. Repeat the original native example with CC=gcc and CC=clang; report each actual result, not blanket API availability.",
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
        "explanation": "This focused admission fixture uses the exact Chapter 36 queue implementation (queue.c and queue.h). offer_work copies the int into the bounded ring under its lock. The caller changes its own object from 7 to 9, but the first queued value remains 7. The remaining three slots receive 1,2,3. The full queue is closed before attempting another offer, so that offer rejects rather than blocking; the caller keeps 9. Closed admission does not discard queued values. All four are drained; a further empty take preserves 77. This fixture is single-threaded to isolate ownership; Chapter 36's actual condition-wait tests separately exercise blocked admissions and wakeups.",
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
        "tryit": "Change caller = 9 to caller = 12. Run edited source: caller=12 but copied=7; the closed rejection stays 1. Change WORK_CAP = 4 to 3 in queue.h separately: remaining_ids=1,2 and drained=3. Explain the ownership boundary.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nint main(void) {\n    WorkQueue q; init_work(&q);\n    int caller = 7;\n    if (!offer_work(&q, caller)) return 1;\n    caller = 9;\n    for (int i = 1; i < WORK_CAP; ++i)\n        if (!offer_work(&q, i)) return 1;\n\n    close_work(&q);\n    bool rejected = !offer_work(&q, caller);\n    printf(\"capacity=%d caller=%d closed_rejected=%d\\n\", WORK_CAP, caller, rejected);\n    int copied = 77;\n    bool accepted = take_work(&q, &copied);\n    printf(\"copied=%d original_admitted=%d\\n\", copied, accepted);\n    printf(\"remaining_ids=\");\n    int value; size_t drained = accepted ? 1 : 0;\n    while (take_work(&q, &value)) {\n        printf(\"%s%d\", drained == 1 ? \"\" : \",\", value);\n        ++drained;\n    }\n    value = 77;\n    bool preserved = !take_work(&q, &value) && value == 77;\n    printf(\"\\ndrained=%zu closed_empty_preserved=%d\\n\", drained, preserved);\n    destroy_work(&q);\n    return 0;\n}\n",
          "queue.h": "#ifndef CF_WORK_QUEUE_H\n#define CF_WORK_QUEUE_H\n#include <pthread.h>\n#include <stdbool.h>\n#include <stddef.h>\n\nenum { WORK_CAP = 4 };\n_Static_assert(WORK_CAP > 0, \"queue capacity must be positive\");\ntypedef struct {\n    int data[WORK_CAP];\n    size_t head, count;\n    bool closed;\n    pthread_mutex_t lock;\n    pthread_cond_t ready, space;\n} WorkQueue;\n\nvoid init_work(WorkQueue *q);\nbool offer_work(WorkQueue *q, int value);\nbool take_work(WorkQueue *q, int *out);\nvoid close_work(WorkQueue *q);\nvoid destroy_work(WorkQueue *q);\n#endif\n",
          "queue.c": "#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nvoid init_work(WorkQueue *q) {\n    q->head = q->count = 0; q->closed = false;\n    CHECK(pthread_mutex_init(&q->lock, NULL));\n    CHECK(pthread_cond_init(&q->ready, NULL));\n    CHECK(pthread_cond_init(&q->space, NULL));\n}\nbool offer_work(WorkQueue *q, int value) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (q->count == WORK_CAP && !q->closed)\n        CHECK(pthread_cond_wait(&q->space, &q->lock));\n    if (q->closed) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    q->data[(q->head + q->count) % WORK_CAP] = value;\n    ++q->count;\n    CHECK(pthread_cond_signal(&q->ready));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nbool take_work(WorkQueue *q, int *out) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (!q->count && !q->closed)\n        CHECK(pthread_cond_wait(&q->ready, &q->lock));\n    if (!q->count) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    *out = q->data[q->head];\n    q->head = (q->head + 1) % WORK_CAP;\n    --q->count;\n    CHECK(pthread_cond_signal(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nvoid close_work(WorkQueue *q) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    q->closed = true;\n    CHECK(pthread_cond_broadcast(&q->ready));\n    CHECK(pthread_cond_broadcast(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n}\nvoid destroy_work(WorkQueue *q) {\n    CHECK(pthread_cond_destroy(&q->ready));\n    CHECK(pthread_cond_destroy(&q->space));\n    CHECK(pthread_mutex_destroy(&q->lock));\n}\n"
        }
      },
      "3": {
        "intro": "Give one writer exclusive ownership of in-memory state. A queued request is not an executed request; a copied result or error acknowledges what the writer actually did.",
        "explanation": "The producer queues copied IDs 1 through 8, then closes. The sole writer reads an ID, applies its numeric delta only if accepted by this teaching policy, and writes a copied Ack with ID, status and state after the request. Only the writer modifies state and replies; main reads them after both joins. The actual first run applies all eight; the second deliberately rejects ID 3 after admission, leaves state unchanged at that point and continues. Both runs produce one reply per admitted ID; main checks each ID, status and running result against separate expectations. There is no pointer to mutable state handed back, live response channel or durable acknowledgement.",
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
        "tryit": "Change WORK_ITEMS = 8 to 6 in main.c. Run edited source: all six IDs receive replies; reject_id=0 ends at 21, processed=6 applied=6; reject_id=3 ends at 18, processed=6 applied=5; ack_ok=1 for both. Find the rejected reply and unchanged state.",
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
        }
      },
      "4": {
        "intro": "Shutdown must wake blocked participants and decide what happens to already accepted work. Cooperative closure is easier to reason about than abrupt cancellation.",
        "explanation": "Each independently initialized run starts a producer and consumer. The producer copies eight IDs, closes twice, and returns. The consumer drains accepted IDs until closed-and-empty. main waits for both joins, verifies every ID in order and the count and total, then checks that further offers reject and empty takes preserve output. Only then does it destroy synchronization objects. The actual blocked wait/close behavior is separately tested by tools/check_coordination.py at capacities 4,3,1. This fixture teaches cooperative closure, not asynchronous cancellation; a cancelled thread needs separately designed cleanup/ownership rules. <a href=\"#/tools/threadsanitizer\">Read the optional ThreadSanitizer note</a> for detector scope and limitations.",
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
        "tryit": "Change unsigned cycles = 20 to 25. Run edited source; expect 25 start-drain-join cycles passed, with the per-cycle checks unchanged. Run python3 tools/check_coordination.py --compiler gcc in Browser Linux for the actual waiting close and wakeup cases. Explain why repeated passing runs are not a starvation or cancellation guarantee.",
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
        "Run concurrent-storage-3 with six IDs. Inspect every reply and the rejected ID 3; describe how a real response channel and durable acknowledgement would differ.",
        "Run concurrent-storage-4 with 25 cycles, then python3 tools/check_coordination.py --compiler gcc for full/empty blocked wait and closure fixtures. Use Open Browser Linux to run make check-examples PART=8."
      ],
      "checks": [
        "Every admitted request obtains one copied reply or a drained value. Rejected execution leaves the writer state unchanged at that request; rejected admission retains ownership.",
        "Both joins return before destruction, shutdown broadcasts the conditions, and closed-empty take preserves output.",
        "Distinguish a finite test from starvation freedom, asynchronous cancellation and durable storage guarantees."
      ],
      "example": "concurrent-storage-4",
      "command": "make check-examples PART=8"
    }
  }
};
