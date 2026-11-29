window.LOCALITY_EVIDENCE = {
  "target": "x86_64-linux-gnu",
  "version": "gcc (Debian 14.2.0-19) 14.2.0",
  "abi": "System V AMD64",
  "flags": "-std=c17 -Wall -Wextra -Wpedantic -Werror",
  "sources": [
    {
      "path": "native/architecture/locality.h",
      "text": "#ifndef C_FOUNDRY_LOCALITY_H\n#define C_FOUNDRY_LOCALITY_H\n\n/* Supply an initialized 3-by-4 array with each int in 0..1000.\n * Both functions read the same twelve ints and return their sum.\n * The bound keeps every intermediate sum representable even with 16-bit int. */\nint sum_rows(const int a[3][4]);\nint sum_columns(const int a[3][4]);\n\n#endif\n",
      "sha256": "13400240ff88ab662a5ac1d88bcdcfdb56b9faf2cd9d41ff855a5a159487c457"
    },
    {
      "path": "native/architecture/locality.c",
      "text": "#include \"locality.h\"\n\nint sum_rows(const int a[3][4]) {\n    int sum = 0;\n    for (int r = 0; r < 3; ++r)\n        for (int c = 0; c < 4; ++c)\n            sum += a[r][c];\n    return sum;\n}\n\nint sum_columns(const int a[3][4]) {\n    int sum = 0;\n    for (int c = 0; c < 4; ++c)\n        for (int r = 0; r < 3; ++r)\n            sum += a[r][c];\n    return sum;\n}\n",
      "sha256": "6d388eda5c3217bba54a8ae34a045593a12d004b125718bd6ce9574c5365b9ca"
    },
    {
      "path": "native/architecture/locality-driver.c",
      "text": "#include \"locality.h\"\n#include <stdio.h>\n\n#ifndef FIRST\n#define FIRST 1\n#endif\n_Static_assert(FIRST >= 0 && FIRST <= 1000, \"FIRST must be in 0..1000\");\n\nint main(void) {\n    const int a[3][4] = {\n        {FIRST, 2, 3, 4},\n        {5, 6, 7, 8},\n        {9, 10, 11, 12}\n    };\n    int rows = sum_rows(a);\n    int columns = sum_columns(a);\n    printf(\"int bytes=%zu row bytes=%zu array bytes=%zu\\n\",\n           sizeof a[0][0], sizeof a[0], sizeof a);\n    printf(\"first=%d rows=%d columns=%d\\n\", FIRST, rows, columns);\n    return rows != FIRST + 77 || columns != FIRST + 77;\n}\n",
      "sha256": "8b9261d1d503d082a8c58c3e3b2abe11bfd294631e2a81d5d482e6e3de5ec3fa"
    }
  ],
  "sizes": [
    4,
    16,
    48
  ],
  "levels": {
    "-O0": {
      "assembly": "\t.file\t\"locality.c\"\n\t.text\n\t.globl\tsum_rows\n\t.type\tsum_rows, @function\nsum_rows:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovq\t%rdi, -24(%rbp)\n\tmovl\t$0, -4(%rbp)\n\tmovl\t$0, -8(%rbp)\n\tjmp\t.L2\n.L5:\n\tmovl\t$0, -12(%rbp)\n\tjmp\t.L3\n.L4:\n\tmovl\t-8(%rbp), %eax\n\tcltq\n\tsalq\t$4, %rax\n\tmovq\t%rax, %rdx\n\tmovq\t-24(%rbp), %rax\n\taddq\t%rax, %rdx\n\tmovl\t-12(%rbp), %eax\n\tcltq\n\tmovl\t(%rdx,%rax,4), %eax\n\taddl\t%eax, -4(%rbp)\n\taddl\t$1, -12(%rbp)\n.L3:\n\tcmpl\t$3, -12(%rbp)\n\tjle\t.L4\n\taddl\t$1, -8(%rbp)\n.L2:\n\tcmpl\t$2, -8(%rbp)\n\tjle\t.L5\n\tmovl\t-4(%rbp), %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tsum_rows, .-sum_rows\n\t.globl\tsum_columns\n\t.type\tsum_columns, @function\nsum_columns:\n.LFB1:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovq\t%rdi, -24(%rbp)\n\tmovl\t$0, -4(%rbp)\n\tmovl\t$0, -8(%rbp)\n\tjmp\t.L8\n.L11:\n\tmovl\t$0, -12(%rbp)\n\tjmp\t.L9\n.L10:\n\tmovl\t-12(%rbp), %eax\n\tcltq\n\tsalq\t$4, %rax\n\tmovq\t%rax, %rdx\n\tmovq\t-24(%rbp), %rax\n\taddq\t%rax, %rdx\n\tmovl\t-8(%rbp), %eax\n\tcltq\n\tmovl\t(%rdx,%rax,4), %eax\n\taddl\t%eax, -4(%rbp)\n\taddl\t$1, -12(%rbp)\n.L9:\n\tcmpl\t$2, -12(%rbp)\n\tjle\t.L10\n\taddl\t$1, -8(%rbp)\n.L8:\n\tcmpl\t$3, -8(%rbp)\n\tjle\t.L11\n\tmovl\t-4(%rbp), %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE1:\n\t.size\tsum_columns, .-sum_columns\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "outputs": {
        "1": "int bytes=4 row bytes=16 array bytes=48\nfirst=1 rows=78 columns=78\n",
        "20": "int bytes=4 row bytes=16 array bytes=48\nfirst=20 rows=97 columns=97\n",
        "0": "int bytes=4 row bytes=16 array bytes=48\nfirst=0 rows=77 columns=77\n",
        "1000": "int bytes=4 row bytes=16 array bytes=48\nfirst=1000 rows=1077 columns=1077\n"
      }
    },
    "-O2": {
      "assembly": "\t.file\t\"locality.c\"\n\t.text\n\t.p2align 4\n\t.globl\tsum_rows\n\t.type\tsum_rows, @function\nsum_rows:\n.LFB0:\n\t.cfi_startproc\n\tmovdqu\t(%rdi), %xmm0\n\tmovdqa\t%xmm0, %xmm1\n\tpsrldq\t$8, %xmm1\n\tpaddd\t%xmm1, %xmm0\n\tmovdqa\t%xmm0, %xmm1\n\tpsrldq\t$4, %xmm1\n\tpaddd\t%xmm0, %xmm1\n\tmovdqu\t16(%rdi), %xmm0\n\tmovdqa\t%xmm0, %xmm2\n\tpsrldq\t$8, %xmm2\n\tpaddd\t%xmm2, %xmm0\n\tmovdqa\t%xmm0, %xmm2\n\tpsrldq\t$4, %xmm2\n\tpaddd\t%xmm2, %xmm0\n\tpaddd\t%xmm0, %xmm1\n\tmovdqu\t32(%rdi), %xmm0\n\tmovdqa\t%xmm0, %xmm2\n\tpsrldq\t$8, %xmm2\n\tpaddd\t%xmm2, %xmm0\n\tmovdqa\t%xmm0, %xmm2\n\tpsrldq\t$4, %xmm2\n\tpaddd\t%xmm2, %xmm0\n\tpaddd\t%xmm1, %xmm0\n\tmovd\t%xmm0, %eax\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tsum_rows, .-sum_rows\n\t.p2align 4\n\t.globl\tsum_columns\n\t.type\tsum_columns, @function\nsum_columns:\n.LFB1:\n\t.cfi_startproc\n\tmovdqu\t(%rdi), %xmm0\n\tmovdqu\t16(%rdi), %xmm2\n\tmovdqu\t32(%rdi), %xmm1\n\tpaddd\t%xmm2, %xmm0\n\tpaddd\t%xmm1, %xmm0\n\tmovdqa\t%xmm0, %xmm1\n\tpsrldq\t$8, %xmm1\n\tpaddd\t%xmm1, %xmm0\n\tmovdqa\t%xmm0, %xmm1\n\tpsrldq\t$4, %xmm1\n\tpaddd\t%xmm1, %xmm0\n\tmovd\t%xmm0, %eax\n\tret\n\t.cfi_endproc\n.LFE1:\n\t.size\tsum_columns, .-sum_columns\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "outputs": {
        "1": "int bytes=4 row bytes=16 array bytes=48\nfirst=1 rows=78 columns=78\n",
        "20": "int bytes=4 row bytes=16 array bytes=48\nfirst=20 rows=97 columns=97\n",
        "0": "int bytes=4 row bytes=16 array bytes=48\nfirst=0 rows=77 columns=77\n",
        "1000": "int bytes=4 row bytes=16 array bytes=48\nfirst=1000 rows=1077 columns=1077\n"
      }
    }
  }
};
