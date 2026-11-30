window.COHERENCE_EVIDENCE = {
  "sources": [
    {
      "path": "native/architecture/coherence.c",
      "text": "#include <stdatomic.h>\n\nunsigned increment(_Atomic unsigned *counter) {\n    return atomic_fetch_add_explicit(counter, 1u, memory_order_relaxed);\n}\n\nvoid publish(_Atomic unsigned *ready, unsigned *payload, unsigned value) {\n    *payload = value;\n    atomic_store_explicit(ready, 1u, memory_order_release);\n}\n\nunsigned observe(_Atomic unsigned *ready, const unsigned *payload) {\n    if (atomic_load_explicit(ready, memory_order_acquire)) return *payload;\n    return 0u;\n}\n",
      "sha256": "89d1e9ea9ee4e654335a30f7391b8a5b409259770b2686525708e7183993f928"
    },
    {
      "path": "native/architecture/coherence-driver.c",
      "text": "#include <pthread.h>\n#include <stdatomic.h>\n#include <stdio.h>\n#include <stdlib.h>\n\nunsigned increment(_Atomic unsigned *counter);\nvoid publish(_Atomic unsigned *ready, unsigned *payload, unsigned value);\nunsigned observe(_Atomic unsigned *ready, const unsigned *payload);\n\nstruct work { _Atomic unsigned *counter; unsigned count; };\nstatic void *worker(void *arg) {\n    struct work *w = arg;\n    for (unsigned i = 0; i < w->count; ++i) increment(w->counter);\n    return NULL;\n}\nstatic void check(int error) {\n    if (error) { fprintf(stderr, \"pthread error=%d\\n\", error); exit(EXIT_FAILURE); }\n}\nint main(void) {\n    _Atomic unsigned totals[2];\n    atomic_init(&totals[0], 0u);\n    atomic_init(&totals[1], 0u);\n    struct work jobs[] = {{&totals[0], 3u}, {&totals[1], 3u}};\n    pthread_t workers[2];\n    for (unsigned i = 0; i < 2; ++i) check(pthread_create(&workers[i], NULL, worker, &jobs[i]));\n    for (unsigned i = 0; i < 2; ++i) check(pthread_join(workers[i], NULL));\n    unsigned a = atomic_load_explicit(&totals[0], memory_order_relaxed);\n    unsigned b = atomic_load_explicit(&totals[1], memory_order_relaxed);\n    _Atomic unsigned ready;\n    atomic_init(&ready, 0u);\n    unsigned payload = 0u;\n    unsigned before = observe(&ready, &payload);\n    publish(&ready, &payload, 42u);\n    printf(\"totals=%u,%u before=%u after=%u\\n\", a, b, before, observe(&ready, &payload));\n    return 0;\n}\n",
      "sha256": "1f917622114a946fb97c4b184db0378a56608edfaca104951453fcbc549f1f40"
    }
  ],
  "version": "GCC (Debian 14.2.0-19) 14.2.0",
  "target": "x86_64-linux-gnu",
  "flags": "-std=c17 -O2 -Wall -Wextra -Wpedantic -Werror -pthread",
  "command": "gcc -std=c17 -O2 -Wall -Wextra -Wpedantic -Werror -pthread -S native/architecture/coherence.c -o coherence.s",
  "assembly": "\t.file\t\"coherence.c\"\n\t.text\n\t.p2align 4\n\t.globl\tincrement\n\t.type\tincrement, @function\nincrement:\n.LFB0:\n\t.cfi_startproc\n\tmovl\t$1, %eax\n\tlock xaddl\t%eax, (%rdi)\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tincrement, .-increment\n\t.p2align 4\n\t.globl\tpublish\n\t.type\tpublish, @function\npublish:\n.LFB1:\n\t.cfi_startproc\n\tmovl\t%edx, (%rsi)\n\tmovl\t$1, (%rdi)\n\tret\n\t.cfi_endproc\n.LFE1:\n\t.size\tpublish, .-publish\n\t.p2align 4\n\t.globl\tobserve\n\t.type\tobserve, @function\nobserve:\n.LFB2:\n\t.cfi_startproc\n\tmovl\t(%rdi), %eax\n\ttestl\t%eax, %eax\n\tjne\t.L9\n\tret\n\t.p2align 4,,10\n\t.p2align 3\n.L9:\n\tmovl\t(%rsi), %eax\n\tret\n\t.cfi_endproc\n.LFE2:\n\t.size\tobserve, .-observe\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
  "outputs": "totals=3,3 before=0 after=42\ntotals=5,5 before=0 after=17\n"
};
