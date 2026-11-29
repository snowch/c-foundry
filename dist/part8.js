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
    "intro": "Use atomic operations for the exact shared-state protocol you need, and treat memory ordering as a correctness contract.",
    "outcomes": [
      "Distinguish atomic modification from publication of other data.",
      "Start with sequential consistency for compound reasoning.",
      "Explain acquire/release and why volatile is not synchronization."
    ],
    "topics": {
      "1": {
        "intro": "An atomic read-modify-write updates one atomic object without lost increments. Ordering other objects is a separate requirement.",
        "explanation": "The counter uses relaxed fetch-add because only the numeric total is shared through that atomic object; joins establish worker completion before main reads the total. Relaxed ordering would not be sufficient to publish an unrelated payload through a flag. All increments still participate in the counter’s atomic modification order.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <limits.h>\n#include <pthread.h>\n#include <sched.h>\n#include <stdatomic.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n#define CHECK(call)                                                            \\\n  do {                                                                         \\\n    int error = (call);                                                        \\\n    if (error) {                                                               \\\n      fprintf(stderr, \"thread error %d\\n\", error);                             \\\n      exit(1);                                                                 \\\n    }                                                                          \\\n  } while (0)\natomic_uint counter;\nvoid *increment_counter(void *unused) {\n  (void)unused;\n  for (unsigned i = 0; i < 1000; ++i)\n    atomic_fetch_add_explicit(&counter, 1, memory_order_relaxed);\n  return NULL;\n}\nunsigned joined_counter(void) {\n  atomic_init(&counter, 0);\n  pthread_t threads[4];\n  for (unsigned i = 0; i < 4; ++i)\n    CHECK(pthread_create(&threads[i], NULL, increment_counter, NULL));\n  for (unsigned i = 0; i < 4; ++i)\n    CHECK(pthread_join(threads[i], NULL));\n  return atomic_load_explicit(&counter, memory_order_relaxed);\n}\n\nint main(void) {\n  printf(\"atomic_total=%u\\n\", joined_counter());\n  return 0;\n}\n",
        "expected": "atomic_total=4000",
        "walkthrough": "Four workers perform one thousand indivisible increments each. Each fetch-add performs the complete increment atomically, so another worker cannot overwrite it with a stale read-plus-write result.",
        "pitfall": "An atomic counter does not automatically protect a surrounding mutable table or pointer graph.",
        "question": "Does relaxed atomicity publish unrelated non-atomic data?",
        "choices": [
          "Not by itself",
          "Always"
        ],
        "answer": 0,
        "why": "Atomicity for one object and synchronization of other objects are distinct obligations.",
        "tryit": "In native/examples/atomics-1/main.c, find atomic_fetch_add_explicit with memory_order_relaxed in the worker. Replace the call with atomic_fetch_add using the same first two arguments. Repeat the terminal run. Which invariant about the atomic counter makes atomic_total= agree in both runs?",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ]
      },
      "2": {
        "intro": "Sequential consistency provides a single order for sequentially consistent atomic operations that respects each thread’s required ordering. Start with this ordering when reasoning about several atomic objects so their operations can be traced in one consistent order.",
        "explanation": "The fixture uses the default atomic exchange and load operations, which are sequentially consistent. Exchange returns the previous value while installing the new one atomically. More complex protocols should first have a clear sequentially consistent argument; weakening orderings requires a new proof about which synchronization relationships remain.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <limits.h>\n#include <pthread.h>\n#include <sched.h>\n#include <stdatomic.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n#define CHECK(call)                                                            \\\n  do {                                                                         \\\n    int error = (call);                                                        \\\n    if (error) {                                                               \\\n      fprintf(stderr, \"thread error %d\\n\", error);                             \\\n      exit(1);                                                                 \\\n    }                                                                          \\\n  } while (0)\n\nint main(void) {\n  atomic_uint state;\n  atomic_init(&state, 0);\n  unsigned previous = atomic_exchange(&state, 7);\n  printf(\"previous=%u current=%u\\n\", previous, atomic_load(&state));\n  return 0;\n}\n",
        "expected": "previous=0 current=7",
        "walkthrough": "The exchange changes the state to seven and returns zero. Atomic exchange is not a substitute for a multi-object transaction.",
        "pitfall": "A collection of atomic fields can still expose a combination of values that violates an application invariant.",
        "question": "Does exchanging one atomic counter also atomically update other, separately stored fields?",
        "choices": [
          "Yes",
          "No, it acts on its atomic object"
        ],
        "answer": 1,
        "why": "The operation’s atomicity scope is the object supplied.",
        "tryit": "In native/examples/atomics-2/main.c, change the initial atomic value from 0 to 2 and the exchange value from 7 to 9. Repeat the terminal run. Which of previous= and current= belongs to the state before the exchange?",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ]
      },
      "3": {
        "intro": "Release and acquire can publish initialized ordinary data when the acquiring load reads the released flag value.",
        "explanation": "The worker writes payload before a release store to ready. main waits for an acquire load that observes true, establishing a synchronizes-with relationship and making the earlier payload write visible. The object remains alive throughout, and no writer changes it afterward. Reusing this one-shot flag for repeated publications needs a new protocol.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <limits.h>\n#include <pthread.h>\n#include <sched.h>\n#include <stdatomic.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n#define CHECK(call)                                                            \\\n  do {                                                                         \\\n    int error = (call);                                                        \\\n    if (error) {                                                               \\\n      fprintf(stderr, \"thread error %d\\n\", error);                             \\\n      exit(1);                                                                 \\\n    }                                                                          \\\n  } while (0)\natomic_bool ready;\nint payload;\nvoid *publish_payload(void *unused) {\n  (void)unused;\n  payload = 42;\n  atomic_store_explicit(&ready, true, memory_order_release);\n  return NULL;\n}\n\nint main(void) {\n  atomic_init(&ready, false);\n  pthread_t writer;\n  CHECK(pthread_create(&writer, NULL, publish_payload, NULL));\n  while (!atomic_load_explicit(&ready, memory_order_acquire))\n    sched_yield();\n  printf(\"published=%d\\n\", payload);\n  CHECK(pthread_join(writer, NULL));\n  return 0;\n}\n",
        "expected": "published=42",
        "walkthrough": "The payload read occurs after the successful acquire, before join. The flag synchronization is therefore essential to that read’s validity.",
        "pitfall": "Using a relaxed load here would not establish the required payload publication relationship.",
        "question": "To publish payload safely, which load must read the true value written by ready’s release store?",
        "choices": [
          "The acquire load of ready",
          "Any unrelated relaxed counter load"
        ],
        "answer": 0,
        "why": "The acquire load of ready must observe the true written by the release store. Loads that still read false do not yet establish this payload-publication relationship.",
        "tryit": "In native/examples/atomics-3/main.c, change the value assigned to payload by publish_payload from 42 to 17. Leave the release and acquire operations in place and repeat the terminal run. Which order lets the reader see published= safely?",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ]
      },
      "4": {
        "intro": "volatile changes certain access semantics but does not make ordinary shared accesses atomic or establish thread synchronization.",
        "explanation": "The volatile variable in this fixture is accessed only by main and serves as a deliberately local example. The shared counter uses C11 atomics, not volatile. Removing atomics and merely adding volatile to the counter would create conflicting unsynchronized accesses and undefined behavior. Device-register use of volatile has additional platform-specific rules.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <limits.h>\n#include <pthread.h>\n#include <sched.h>\n#include <stdatomic.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n#define CHECK(call)                                                            \\\n  do {                                                                         \\\n    int error = (call);                                                        \\\n    if (error) {                                                               \\\n      fprintf(stderr, \"thread error %d\\n\", error);                             \\\n      exit(1);                                                                 \\\n    }                                                                          \\\n  } while (0)\natomic_uint counter;\nvoid *increment_counter(void *unused) {\n  (void)unused;\n  for (unsigned i = 0; i < 1000; ++i)\n    atomic_fetch_add_explicit(&counter, 1, memory_order_relaxed);\n  return NULL;\n}\nunsigned joined_counter(void) {\n  atomic_init(&counter, 0);\n  pthread_t threads[4];\n  for (unsigned i = 0; i < 4; ++i)\n    CHECK(pthread_create(&threads[i], NULL, increment_counter, NULL));\n  for (unsigned i = 0; i < 4; ++i)\n    CHECK(pthread_join(threads[i], NULL));\n  return atomic_load_explicit(&counter, memory_order_relaxed);\n}\n\nint main(void) {\n  volatile unsigned local = 0;\n  for (unsigned i = 0; i < 3; ++i)\n    ++local;\n  printf(\"local_volatile=%u atomic_total=%u\\n\", local, joined_counter());\n  return 0;\n}\n",
        "expected": "local_volatile=3 atomic_total=4000",
        "walkthrough": "The local volatile increments have no cross-thread role. The correct shared total comes from atomic fetch-add operations and worker joins.",
        "pitfall": "An observed correct result from a volatile shared counter does not establish a valid synchronization contract.",
        "question": "Can volatile replace a mutex or atomic operation for shared increments?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "It supplies neither the required atomic update nor the inter-thread ordering relationship.",
        "tryit": "In native/examples/atomics-4/main.c, change the local volatile loop bound from 3 to 5 and repeat the terminal run. Compare local_volatile= and atomic_total=. Which quantity is local and which receives updates from more than one worker?",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ]
      }
    },
    "practicePlan": {
      "goal": "Explain atomic counter updates and one-shot payload publication.",
      "tasks": [
        "List each shared field in your queue and database, then name the mutex or atomic protocol protecting it. Distinguish counter atomicity from payload publication."
      ],
      "checks": [
        "Check the counter total after joins and trace the release store read by the payload’s acquire load."
      ],
      "example": "atomics-4"
    }
  },
  "concurrent-storage": {
    "intro": "Put a bounded queue between callers and a single storage owner, with a shutdown and testing contract.",
    "outcomes": [
      "Choose and document the threading API.",
      "Transfer accepted requests without exposing mutable table internals.",
      "Drain or reject work predictably during shutdown."
    ],
    "topics": {
      "1": {
        "intro": "C11 threads and POSIX threads are separate APIs with different names and availability rules. Choose an adapter boundary rather than mixing their handles.",
        "explanation": "This fixture uses the standard threads.h interface on the Browser Linux toolchain. thrd_create and thrd_join report thrd_success, and a worker returns an int result. Implementations may lack the optional threading facility; the feature guard makes that requirement explicit. The rest of this course’s Linux queue examples use pthreads and do not claim their types are interchangeable.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#if defined(__STDC_NO_THREADS__)\n#error \"C11 threads required for this example\"\n#endif\n#include <threads.h>\n\nint standard_worker(void *unused) {\n  (void)unused;\n  return 42;\n}\n\nint main(void) {\n  thrd_t thread;\n  int result = 0;\n  if (thrd_create(&thread, standard_worker, NULL) != thrd_success ||\n      thrd_join(thread, &result) != thrd_success)\n    return 1;\n  printf(\"joined_result=%d\\n\", result);\n  return 0;\n}\n",
        "expected": "joined_result=42",
        "walkthrough": "The worker’s return value arrives through the C11 join API. This checks the actual selected compiler and native library combination.",
        "pitfall": "A language-version macro alone does not guarantee that an optional threading library is present.",
        "question": "May pthread_t and thrd_t be assumed interchangeable?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "They belong to distinct APIs and contracts.",
        "tryit": "In native/examples/concurrent-storage-1/main.c, change return 42; in standard_worker to return 17;. Repeat the terminal run. Which join argument lets main observe the new joined_result=?",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ]
      },
      "2": {
        "intro": "A storage service should bound pending requests and define when ownership transfers from a caller to the queue.",
        "explanation": "The integer request fixture copies values into queue slots. Successful admission transfers the queued value, while rejected admission leaves the caller responsible for any external payload owner. For pointer-bearing requests, define whether enqueue borrows, clones, or takes ownership. A caller must not hold a storage lock while blocking on queue capacity if the consumer needs that lock.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <limits.h>\n#include <pthread.h>\n#include <sched.h>\n#include <stdatomic.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n#define CHECK(call)                                                            \\\n  do {                                                                         \\\n    int error = (call);                                                        \\\n    if (error) {                                                               \\\n      fprintf(stderr, \"thread error %d\\n\", error);                             \\\n      exit(1);                                                                 \\\n    }                                                                          \\\n  } while (0)\nenum { WORK_CAP = 4, WORK_ITEMS = 8 };\ntypedef struct {\n  int data[WORK_CAP];\n  size_t head, count;\n  bool closed;\n  pthread_mutex_t lock;\n  pthread_cond_t ready, space;\n} WorkQueue;\nbool offer_work(WorkQueue *q, int value) {\n  CHECK(pthread_mutex_lock(&q->lock));\n  while (q->count == WORK_CAP && !q->closed)\n    CHECK(pthread_cond_wait(&q->space, &q->lock));\n  if (q->closed) {\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return false;\n  }\n  q->data[(q->head + q->count) % WORK_CAP] = value;\n  ++q->count;\n  CHECK(pthread_cond_signal(&q->ready));\n  CHECK(pthread_mutex_unlock(&q->lock));\n  return true;\n}\nbool take_work(WorkQueue *q, int *out) {\n  CHECK(pthread_mutex_lock(&q->lock));\n  while (!q->count && !q->closed)\n    CHECK(pthread_cond_wait(&q->ready, &q->lock));\n  if (!q->count) {\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return false;\n  }\n  *out = q->data[q->head];\n  q->head = (q->head + 1) % WORK_CAP;\n  --q->count;\n  CHECK(pthread_cond_signal(&q->space));\n  CHECK(pthread_mutex_unlock(&q->lock));\n  return true;\n}\nvoid close_work(WorkQueue *q) {\n  CHECK(pthread_mutex_lock(&q->lock));\n  q->closed = true;\n  CHECK(pthread_cond_broadcast(&q->ready));\n  CHECK(pthread_cond_broadcast(&q->space));\n  CHECK(pthread_mutex_unlock(&q->lock));\n}\ntypedef struct {\n  WorkQueue *queue;\n  unsigned received;\n  long sum;\n} Work;\nvoid *produce(void *arg) {\n  Work *w = arg;\n  for (int i = 1; i <= WORK_ITEMS; ++i)\n    if (!offer_work(w->queue, i))\n      return NULL;\n  close_work(w->queue);\n  return NULL;\n}\nvoid *consume(void *arg) {\n  Work *w = arg;\n  int value;\n  while (take_work(w->queue, &value)) {\n    ++w->received;\n    w->sum += value;\n  }\n  return NULL;\n}\nvoid run_queue(unsigned *count, long *sum) {\n  WorkQueue q = {.lock = PTHREAD_MUTEX_INITIALIZER,\n                 .ready = PTHREAD_COND_INITIALIZER,\n                 .space = PTHREAD_COND_INITIALIZER};\n  Work work = {&q, 0, 0};\n  pthread_t producer, consumer;\n  CHECK(pthread_create(&consumer, NULL, consume, &work));\n  CHECK(pthread_create(&producer, NULL, produce, &work));\n  CHECK(pthread_join(producer, NULL));\n  CHECK(pthread_join(consumer, NULL));\n  *count = work.received;\n  *sum = work.sum;\n  CHECK(pthread_cond_destroy(&q.ready));\n  CHECK(pthread_cond_destroy(&q.space));\n  CHECK(pthread_mutex_destroy(&q.lock));\n}\n\nint main(void) {\n  unsigned count;\n  long sum;\n  run_queue(&count, &sum);\n  printf(\"accepted_and_drained=%u total=%ld\\n\", count, sum);\n  return 0;\n}\n",
        "expected": "accepted_and_drained=8 total=36",
        "walkthrough": "All accepted copied requests are processed before shutdown completes. No mutable queue pointer escapes to callers.",
        "pitfall": "Passing pointers to short-lived request objects through a queue does not extend their lifetimes.",
        "question": "What must be explicit for pointer-bearing requests?",
        "choices": [
          "Only the pointer’s numeric value",
          "Ownership on successful and failed enqueue"
        ],
        "answer": 1,
        "why": "The asynchronous consumer may run after the caller’s scope ends.",
        "tryit": "In native/examples/concurrent-storage-2/main.c, change WORK_ITEMS from 8 to 6. Repeat the terminal run and compare accepted_and_drained= and total=. Which check would additionally distinguish duplicated request IDs from missing ones?",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ]
      },
      "3": {
        "intro": "Single-writer ownership can replace fine-grained mutation locks with serialized request processing. Reads and acknowledgements still need an explicit protocol.",
        "explanation": "The consumer alone updates its sum while producers only submit copied deltas. main reads the final state after joining the consumer. A database version would execute validated requests in that owner and return copied responses through a completion mechanism; it must not hand callers raw pointers into mutable storage. Durable acknowledgement still depends on the log protocol, not queue admission.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <limits.h>\n#include <pthread.h>\n#include <sched.h>\n#include <stdatomic.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n#define CHECK(call)                                                            \\\n  do {                                                                         \\\n    int error = (call);                                                        \\\n    if (error) {                                                               \\\n      fprintf(stderr, \"thread error %d\\n\", error);                             \\\n      exit(1);                                                                 \\\n    }                                                                          \\\n  } while (0)\nenum { WORK_CAP = 4, WORK_ITEMS = 8 };\ntypedef struct {\n  int data[WORK_CAP];\n  size_t head, count;\n  bool closed;\n  pthread_mutex_t lock;\n  pthread_cond_t ready, space;\n} WorkQueue;\nbool offer_work(WorkQueue *q, int value) {\n  CHECK(pthread_mutex_lock(&q->lock));\n  while (q->count == WORK_CAP && !q->closed)\n    CHECK(pthread_cond_wait(&q->space, &q->lock));\n  if (q->closed) {\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return false;\n  }\n  q->data[(q->head + q->count) % WORK_CAP] = value;\n  ++q->count;\n  CHECK(pthread_cond_signal(&q->ready));\n  CHECK(pthread_mutex_unlock(&q->lock));\n  return true;\n}\nbool take_work(WorkQueue *q, int *out) {\n  CHECK(pthread_mutex_lock(&q->lock));\n  while (!q->count && !q->closed)\n    CHECK(pthread_cond_wait(&q->ready, &q->lock));\n  if (!q->count) {\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return false;\n  }\n  *out = q->data[q->head];\n  q->head = (q->head + 1) % WORK_CAP;\n  --q->count;\n  CHECK(pthread_cond_signal(&q->space));\n  CHECK(pthread_mutex_unlock(&q->lock));\n  return true;\n}\nvoid close_work(WorkQueue *q) {\n  CHECK(pthread_mutex_lock(&q->lock));\n  q->closed = true;\n  CHECK(pthread_cond_broadcast(&q->ready));\n  CHECK(pthread_cond_broadcast(&q->space));\n  CHECK(pthread_mutex_unlock(&q->lock));\n}\ntypedef struct {\n  WorkQueue *queue;\n  unsigned received;\n  long sum;\n} Work;\nvoid *produce(void *arg) {\n  Work *w = arg;\n  for (int i = 1; i <= WORK_ITEMS; ++i)\n    if (!offer_work(w->queue, i))\n      return NULL;\n  close_work(w->queue);\n  return NULL;\n}\nvoid *consume(void *arg) {\n  Work *w = arg;\n  int value;\n  while (take_work(w->queue, &value)) {\n    ++w->received;\n    w->sum += value;\n  }\n  return NULL;\n}\nvoid run_queue(unsigned *count, long *sum) {\n  WorkQueue q = {.lock = PTHREAD_MUTEX_INITIALIZER,\n                 .ready = PTHREAD_COND_INITIALIZER,\n                 .space = PTHREAD_COND_INITIALIZER};\n  Work work = {&q, 0, 0};\n  pthread_t producer, consumer;\n  CHECK(pthread_create(&consumer, NULL, consume, &work));\n  CHECK(pthread_create(&producer, NULL, produce, &work));\n  CHECK(pthread_join(producer, NULL));\n  CHECK(pthread_join(consumer, NULL));\n  *count = work.received;\n  *sum = work.sum;\n  CHECK(pthread_cond_destroy(&q.ready));\n  CHECK(pthread_cond_destroy(&q.space));\n  CHECK(pthread_mutex_destroy(&q.lock));\n}\n\nint main(void) {\n  unsigned processed;\n  long state;\n  run_queue(&processed, &state);\n  printf(\"writer_state=%ld processed=%u\\n\", state, processed);\n  return 0;\n}\n",
        "expected": "writer_state=36 processed=8",
        "walkthrough": "There is one writer of the aggregate state, and join establishes the final read boundary. The fixture models request ownership, not a network server.",
        "pitfall": "Enqueued does not mean executed, committed, or durable; those are distinct response stages.",
        "question": "Does successful queue admission mean a transaction is durably committed?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "The request has not necessarily been processed or synchronized to storage.",
        "tryit": "In native/examples/concurrent-storage-3/main.c, change WORK_ITEMS from 8 to 6. Repeat the terminal run and compare writer_state= and processed=. Which result shows the owner executed the requests? The in-memory fixture supplies no durable acknowledgement.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ]
      },
      "4": {
        "intro": "Shutdown must wake blocked participants and decide what happens to already accepted work. Cooperative closure is easier to reason about than abrupt cancellation.",
        "explanation": "The queue’s close flag rejects future puts and lets takes drain existing items before returning false. Both condition variables are broadcast so blocked producers and consumers recheck their predicates. All workers join before mutex and condition-variable destruction. The fixture repeats startup and shutdown to expose lifecycle mistakes without using scheduling sleeps. <a href=\"#/tools/threadsanitizer\">Read the optional ThreadSanitizer note</a> for detector scope and limitations; this is not an extra lab.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <limits.h>\n#include <pthread.h>\n#include <sched.h>\n#include <stdatomic.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n#define CHECK(call)                                                            \\\n  do {                                                                         \\\n    int error = (call);                                                        \\\n    if (error) {                                                               \\\n      fprintf(stderr, \"thread error %d\\n\", error);                             \\\n      exit(1);                                                                 \\\n    }                                                                          \\\n  } while (0)\nenum { WORK_CAP = 4, WORK_ITEMS = 8 };\ntypedef struct {\n  int data[WORK_CAP];\n  size_t head, count;\n  bool closed;\n  pthread_mutex_t lock;\n  pthread_cond_t ready, space;\n} WorkQueue;\nbool offer_work(WorkQueue *q, int value) {\n  CHECK(pthread_mutex_lock(&q->lock));\n  while (q->count == WORK_CAP && !q->closed)\n    CHECK(pthread_cond_wait(&q->space, &q->lock));\n  if (q->closed) {\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return false;\n  }\n  q->data[(q->head + q->count) % WORK_CAP] = value;\n  ++q->count;\n  CHECK(pthread_cond_signal(&q->ready));\n  CHECK(pthread_mutex_unlock(&q->lock));\n  return true;\n}\nbool take_work(WorkQueue *q, int *out) {\n  CHECK(pthread_mutex_lock(&q->lock));\n  while (!q->count && !q->closed)\n    CHECK(pthread_cond_wait(&q->ready, &q->lock));\n  if (!q->count) {\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return false;\n  }\n  *out = q->data[q->head];\n  q->head = (q->head + 1) % WORK_CAP;\n  --q->count;\n  CHECK(pthread_cond_signal(&q->space));\n  CHECK(pthread_mutex_unlock(&q->lock));\n  return true;\n}\nvoid close_work(WorkQueue *q) {\n  CHECK(pthread_mutex_lock(&q->lock));\n  q->closed = true;\n  CHECK(pthread_cond_broadcast(&q->ready));\n  CHECK(pthread_cond_broadcast(&q->space));\n  CHECK(pthread_mutex_unlock(&q->lock));\n}\ntypedef struct {\n  WorkQueue *queue;\n  unsigned received;\n  long sum;\n} Work;\nvoid *produce(void *arg) {\n  Work *w = arg;\n  for (int i = 1; i <= WORK_ITEMS; ++i)\n    if (!offer_work(w->queue, i))\n      return NULL;\n  close_work(w->queue);\n  return NULL;\n}\nvoid *consume(void *arg) {\n  Work *w = arg;\n  int value;\n  while (take_work(w->queue, &value)) {\n    ++w->received;\n    w->sum += value;\n  }\n  return NULL;\n}\nvoid run_queue(unsigned *count, long *sum) {\n  WorkQueue q = {.lock = PTHREAD_MUTEX_INITIALIZER,\n                 .ready = PTHREAD_COND_INITIALIZER,\n                 .space = PTHREAD_COND_INITIALIZER};\n  Work work = {&q, 0, 0};\n  pthread_t producer, consumer;\n  CHECK(pthread_create(&consumer, NULL, consume, &work));\n  CHECK(pthread_create(&producer, NULL, produce, &work));\n  CHECK(pthread_join(producer, NULL));\n  CHECK(pthread_join(consumer, NULL));\n  *count = work.received;\n  *sum = work.sum;\n  CHECK(pthread_cond_destroy(&q.ready));\n  CHECK(pthread_cond_destroy(&q.space));\n  CHECK(pthread_mutex_destroy(&q.lock));\n}\n\nint main(void) {\n  for (unsigned run = 0; run < 20; ++run) {\n    unsigned count;\n    long sum;\n    run_queue(&count, &sum);\n    if (count != 8 || sum != 36)\n      return 1;\n  }\n  puts(\"20 start-drain-join cycles passed\");\n  return 0;\n}\n",
        "expected": "20 start-drain-join cycles passed",
        "walkthrough": "Each run initializes fresh synchronization objects and destroys them only after both workers finish. This tests a useful subset of schedules, not every possible interleaving.",
        "pitfall": "pthread_cancel can require cleanup handlers for held resources; it is not a drop-in replacement for this cooperative close protocol.",
        "question": "When may synchronization objects be destroyed?",
        "choices": [
          "As soon as close sets a flag",
          "After every accessing worker has finished"
        ],
        "answer": 1,
        "why": "A woken or draining worker may still need the lock and conditions.",
        "tryit": "In native/examples/concurrent-storage-4/main.c, change run < 20 to run < 25 and update the success message to 25 start-drain-join cycles passed. Repeat the terminal run. Which count and sum are checked in every cycle, and which schedule properties would you need separate tests to cover? The optional ThreadSanitizer reading explains a complementary external tool; it is not required to complete this chapter.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ]
      }
    },
    "practicePlan": {
      "goal": "Use the queue as a foundation for a single-writer storage service.",
      "tasks": [
        "Add repeated-close, full-queue admission, consumer-failure, and per-request-ID completion cases."
      ],
      "checks": [
        "Check accepted requests drain once each and rejected requests retain their owner; join all accessing workers before destroying locks."
      ],
      "example": "concurrent-storage-4"
    }
  }
};
