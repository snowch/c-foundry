window.PIPELINE_EVIDENCE = {
  "target": "x86_64-linux-gnu",
  "version": "gcc (Debian 14.2.0-19) 14.2.0",
  "abi": "System V AMD64",
  "flags": "-std=c17 -Wall -Wextra -Wpedantic -Werror",
  "sources": [
    {
      "path": "native/architecture/pipeline.h",
      "text": "#ifndef C_FOUNDRY_PIPELINE_H\n#define C_FOUNDRY_PIPELINE_H\n\n#include <stddef.h>\n#include <stdint.h>\n\n/* Supply n initialized uint32_t elements, or n == 0 (no access).\n * Both functions return the sum modulo 2^32. */\nuint32_t sum_one(const uint32_t *values, size_t n);\nuint32_t sum_two(const uint32_t *values, size_t n);\n\n#endif\n",
      "sha256": "0b2a3a76ccb6f0aeb9c45a4c14b77eb05d1b5409fbba1554a3133429bd7e6a0e"
    },
    {
      "path": "native/architecture/pipeline.c",
      "text": "#include \"pipeline.h\"\n\nuint32_t sum_one(const uint32_t *values, size_t n)\n{\n    uint32_t sum = 0;\n    for (size_t i = 0; i < n; ++i) {\n        sum = (uint32_t)((uintmax_t)sum + values[i]);\n    }\n    return sum;\n}\n\nuint32_t sum_two(const uint32_t *values, size_t n)\n{\n    uint32_t even = 0;\n    uint32_t odd = 0;\n    size_t i = 0;\n    while (n - i >= 2) {\n        even = (uint32_t)((uintmax_t)even + values[i]);\n        odd = (uint32_t)((uintmax_t)odd + values[i + 1]);\n        i += 2;\n    }\n    if (i < n) {\n        even = (uint32_t)((uintmax_t)even + values[i]);\n    }\n    return (uint32_t)((uintmax_t)even + odd);\n}\n",
      "sha256": "412d405346a24bfbb817331b1d8d58450419eaac0d23d4af4bbb9b53ee3a6e07"
    },
    {
      "path": "native/architecture/pipeline-driver.c",
      "text": "#include \"pipeline.h\"\n\n#include <inttypes.h>\n#include <stdio.h>\n\n#ifndef FIRST\n#define FIRST UINT32_C(1)\n#endif\n\nint main(void)\n{\n    const uint32_t values[] = {FIRST, 2, 3, 4, 5};\n    const uint32_t wrap[] = {UINT32_MAX, 2, 3};\n    const struct {\n        const char *name;\n        const uint32_t *data;\n        size_t count;\n        uint32_t expected;\n    } cases[] = {\n        {\"empty\", NULL, 0, 0},\n        {\"one\", values, 1, FIRST},\n        {\"even\", values, 4, (uint32_t)((uintmax_t)FIRST + 9)},\n        {\"odd\", values, 5, (uint32_t)((uintmax_t)FIRST + 14)},\n        {\"wrap\", wrap, 3, 4},\n    };\n    for (size_t i = 0; i < sizeof cases / sizeof cases[0]; ++i) {\n        uint32_t one = sum_one(cases[i].data, cases[i].count);\n        uint32_t two = sum_two(cases[i].data, cases[i].count);\n        printf(\"%s: one=%\" PRIu32 \" two=%\" PRIu32 \"\\n\", cases[i].name, one, two);\n        if (one != cases[i].expected || two != cases[i].expected) {\n            return 1;\n        }\n    }\n    return 0;\n}\n",
      "sha256": "d3f044eee27c4a0dc7658fca812d8c32ded50f5b52e098fd46a507b47fb8d07f"
    }
  ],
  "levels": {
    "-O0": {
      "assembly": "\t.file\t\"pipeline.c\"\n\t.text\n\t.globl\tsum_one\n\t.type\tsum_one, @function\nsum_one:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovq\t%rdi, -24(%rbp)\n\tmovq\t%rsi, -32(%rbp)\n\tmovl\t$0, -4(%rbp)\n\tmovq\t$0, -16(%rbp)\n\tjmp\t.L2\n.L3:\n\tmovq\t-16(%rbp), %rax\n\tleaq\t0(,%rax,4), %rdx\n\tmovq\t-24(%rbp), %rax\n\taddq\t%rdx, %rax\n\tmovl\t(%rax), %eax\n\taddl\t%eax, -4(%rbp)\n\taddq\t$1, -16(%rbp)\n.L2:\n\tmovq\t-16(%rbp), %rax\n\tcmpq\t-32(%rbp), %rax\n\tjb\t.L3\n\tmovl\t-4(%rbp), %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tsum_one, .-sum_one\n\t.globl\tsum_two\n\t.type\tsum_two, @function\nsum_two:\n.LFB1:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovq\t%rdi, -24(%rbp)\n\tmovq\t%rsi, -32(%rbp)\n\tmovl\t$0, -4(%rbp)\n\tmovl\t$0, -8(%rbp)\n\tmovq\t$0, -16(%rbp)\n\tjmp\t.L6\n.L7:\n\tmovq\t-16(%rbp), %rax\n\tleaq\t0(,%rax,4), %rdx\n\tmovq\t-24(%rbp), %rax\n\taddq\t%rdx, %rax\n\tmovl\t(%rax), %eax\n\taddl\t%eax, -4(%rbp)\n\tmovq\t-16(%rbp), %rax\n\taddq\t$1, %rax\n\tleaq\t0(,%rax,4), %rdx\n\tmovq\t-24(%rbp), %rax\n\taddq\t%rdx, %rax\n\tmovl\t(%rax), %eax\n\taddl\t%eax, -8(%rbp)\n\taddq\t$2, -16(%rbp)\n.L6:\n\tmovq\t-32(%rbp), %rax\n\tsubq\t-16(%rbp), %rax\n\tcmpq\t$1, %rax\n\tja\t.L7\n\tmovq\t-16(%rbp), %rax\n\tcmpq\t-32(%rbp), %rax\n\tjnb\t.L8\n\tmovq\t-16(%rbp), %rax\n\tleaq\t0(,%rax,4), %rdx\n\tmovq\t-24(%rbp), %rax\n\taddq\t%rdx, %rax\n\tmovl\t(%rax), %eax\n\taddl\t%eax, -4(%rbp)\n.L8:\n\tmovl\t-4(%rbp), %edx\n\tmovl\t-8(%rbp), %eax\n\taddl\t%edx, %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE1:\n\t.size\tsum_two, .-sum_two\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "outputs": {
        "1": "empty: one=0 two=0\none: one=1 two=1\neven: one=10 two=10\nodd: one=15 two=15\nwrap: one=4 two=4\n",
        "20": "empty: one=0 two=0\none: one=20 two=20\neven: one=29 two=29\nodd: one=34 two=34\nwrap: one=4 two=4\n",
        "0": "empty: one=0 two=0\none: one=0 two=0\neven: one=9 two=9\nodd: one=14 two=14\nwrap: one=4 two=4\n",
        "4294967295": "empty: one=0 two=0\none: one=4294967295 two=4294967295\neven: one=8 two=8\nodd: one=13 two=13\nwrap: one=4 two=4\n"
      }
    },
    "-O2": {
      "assembly": "\t.file\t\"pipeline.c\"\n\t.text\n\t.p2align 4\n\t.globl\tsum_one\n\t.type\tsum_one, @function\nsum_one:\n.LFB0:\n\t.cfi_startproc\n\ttestq\t%rsi, %rsi\n\tje\t.L4\n\tleaq\t(%rdi,%rsi,4), %rdx\n\txorl\t%eax, %eax\n\t.p2align 4\n\t.p2align 4\n\t.p2align 3\n.L3:\n\taddl\t(%rdi), %eax\n\taddq\t$4, %rdi\n\tcmpq\t%rdx, %rdi\n\tjne\t.L3\n\tret\n\t.p2align 4,,10\n\t.p2align 3\n.L4:\n\txorl\t%eax, %eax\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tsum_one, .-sum_one\n\t.p2align 4\n\t.globl\tsum_two\n\t.type\tsum_two, @function\nsum_two:\n.LFB1:\n\t.cfi_startproc\n\tcmpq\t$1, %rsi\n\tjbe\t.L11\n\tleaq\t-2(%rsi), %r9\n\tmovq\t%rdi, %rdx\n\txorl\t%ecx, %ecx\n\tmovq\t%r9, %rax\n\tshrq\t%rax\n\tleaq\t8(%rdi,%rax,8), %r8\n\txorl\t%eax, %eax\n\t.p2align 4\n\t.p2align 4\n\t.p2align 3\n.L9:\n\taddl\t(%rdx), %eax\n\taddl\t4(%rdx), %ecx\n\taddq\t$8, %rdx\n\tcmpq\t%r8, %rdx\n\tjne\t.L9\n\tandq\t$-2, %r9\n\taddq\t$2, %r9\n.L8:\n\tcmpq\t%rsi, %r9\n\tjnb\t.L10\n\taddl\t(%rdi,%r9,4), %eax\n.L10:\n\taddl\t%ecx, %eax\n\tret\n\t.p2align 4,,10\n\t.p2align 3\n.L11:\n\txorl\t%r9d, %r9d\n\txorl\t%ecx, %ecx\n\txorl\t%eax, %eax\n\tjmp\t.L8\n\t.cfi_endproc\n.LFE1:\n\t.size\tsum_two, .-sum_two\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "outputs": {
        "1": "empty: one=0 two=0\none: one=1 two=1\neven: one=10 two=10\nodd: one=15 two=15\nwrap: one=4 two=4\n",
        "20": "empty: one=0 two=0\none: one=20 two=20\neven: one=29 two=29\nodd: one=34 two=34\nwrap: one=4 two=4\n",
        "0": "empty: one=0 two=0\none: one=0 two=0\neven: one=9 two=9\nodd: one=14 two=14\nwrap: one=4 two=4\n",
        "4294967295": "empty: one=0 two=0\none: one=4294967295 two=4294967295\neven: one=8 two=8\nodd: one=13 two=13\nwrap: one=4 two=4\n"
      }
    }
  }
};
