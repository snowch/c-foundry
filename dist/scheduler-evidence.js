window.SCHEDULER_EVIDENCE = {
  "target": "x86_64-linux-gnu",
  "version": "gcc (Debian 14.2.0-19) 14.2.0",
  "abi": "System V AMD64",
  "flags": "-std=c17 -Wall -Wextra -Wpedantic -Werror",
  "sources": [
    {
      "path": "native/architecture/scheduler.h",
      "text": "#ifndef C_FOUNDRY_SCHEDULER_H\n#define C_FOUNDRY_SCHEDULER_H\n#include <stdint.h>\n\n/* Two initialized uint32_t elements. Defined modulo-2^32 result. */\nuint32_t dependency_sum(const uint32_t values[static 2]);\n#endif\n",
      "sha256": "509a985123c1d431f9b3cbb6b8042fd72a473a4ea8943497c81a5be889bd9600"
    },
    {
      "path": "native/architecture/scheduler.c",
      "text": "#include \"scheduler.h\"\n\nuint32_t dependency_sum(const uint32_t values[static 2])\n{\n    uint32_t a = values[0];\n    uint32_t b = (uint32_t)((uintmax_t)a + 2);\n    uint32_t c = values[1];\n    uint32_t d = (uint32_t)((uintmax_t)b + c);\n    return d;\n}\n",
      "sha256": "b6437d1b839fd089754a51b0e3f00522096f4b1f0ebd29437692627ec8cbd4d4"
    },
    {
      "path": "native/architecture/scheduler-driver.c",
      "text": "#include \"scheduler.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\n#ifndef FIRST\n#define FIRST UINT32_C(7)\n#endif\n\nint main(void)\n{\n    const uint32_t values[] = {FIRST, UINT32_C(9)};\n    const uint32_t zero[] = {0, 0};\n    const uint32_t wrap[] = {UINT32_MAX, 9};\n    printf(\"selected=%\" PRIu32 \"\\n\", dependency_sum(values));\n    printf(\"zero=%\" PRIu32 \"\\n\", dependency_sum(zero));\n    printf(\"wrap=%\" PRIu32 \"\\n\", dependency_sum(wrap));\n    return 0;\n}\n",
      "sha256": "c3e71cef35a37fa23c87fd284dc9a4d5cc90bed2d0a805c7d61114d26eb726d5"
    }
  ],
  "levels": {
    "-O0": {
      "assembly": "\t.file\t\"scheduler.c\"\n\t.text\n\t.globl\tdependency_sum\n\t.type\tdependency_sum, @function\ndependency_sum:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovq\t%rdi, -24(%rbp)\n\tmovq\t-24(%rbp), %rax\n\tmovl\t(%rax), %eax\n\tmovl\t%eax, -4(%rbp)\n\tmovl\t-4(%rbp), %eax\n\taddl\t$2, %eax\n\tmovl\t%eax, -8(%rbp)\n\tmovq\t-24(%rbp), %rax\n\taddq\t$4, %rax\n\tmovl\t(%rax), %eax\n\tmovl\t%eax, -12(%rbp)\n\tmovl\t-8(%rbp), %edx\n\tmovl\t-12(%rbp), %eax\n\taddl\t%edx, %eax\n\tmovl\t%eax, -16(%rbp)\n\tmovl\t-16(%rbp), %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tdependency_sum, .-dependency_sum\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "outputs": {
        "7": "selected=18\nzero=2\nwrap=10\n",
        "20": "selected=31\nzero=2\nwrap=10\n",
        "0": "selected=11\nzero=2\nwrap=10\n",
        "4294967295": "selected=10\nzero=2\nwrap=10\n"
      }
    },
    "-O2": {
      "assembly": "\t.file\t\"scheduler.c\"\n\t.text\n\t.p2align 4\n\t.globl\tdependency_sum\n\t.type\tdependency_sum, @function\ndependency_sum:\n.LFB0:\n\t.cfi_startproc\n\tmovl\t(%rdi), %eax\n\taddl\t4(%rdi), %eax\n\taddl\t$2, %eax\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tdependency_sum, .-dependency_sum\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "outputs": {
        "7": "selected=18\nzero=2\nwrap=10\n",
        "20": "selected=31\nzero=2\nwrap=10\n",
        "0": "selected=11\nzero=2\nwrap=10\n",
        "4294967295": "selected=10\nzero=2\nwrap=10\n"
      }
    }
  }
};
