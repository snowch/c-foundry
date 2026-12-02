window.CACHE_GEOMETRY_EVIDENCE = {
  "target": "x86_64-linux-gnu",
  "version": "gcc (Debian 14.2.0-19) 14.2.0",
  "flags": "-std=c17 -Wall -Wextra -Wpedantic -Werror",
  "sizes": [
    4,
    16,
    96
  ],
  "sources": [
    {
      "path": "native/architecture/cache-geometry.h",
      "text": "#ifndef C_FOUNDRY_CACHE_GEOMETRY_H\n#define C_FOUNDRY_CACHE_GEOMETRY_H\n\n/* All 24 input values are initialized and in 0..1000. The largest\n * sum is 24000, representable even on a target with 16-bit int. */\nstruct matrix_scan {\n    int sum;\n    unsigned visits;\n};\n\nstruct matrix_scan scan_rows(const int matrix[6][4]);\nstruct matrix_scan scan_columns(const int matrix[6][4]);\n\n#endif\n",
      "sha256": "0b08c691a9bfea24a84dffe00120ab08c36145714cec71386ec4cf551ebe2b34"
    },
    {
      "path": "native/architecture/cache-geometry.c",
      "text": "#include \"cache-geometry.h\"\n\nstruct matrix_scan scan_rows(const int matrix[6][4])\n{\n    struct matrix_scan result = {0, 0};\n    for (int row = 0; row < 6; ++row)\n        for (int column = 0; column < 4; ++column) {\n            result.sum += matrix[row][column];\n            ++result.visits;\n        }\n    return result;\n}\n\nstruct matrix_scan scan_columns(const int matrix[6][4])\n{\n    struct matrix_scan result = {0, 0};\n    for (int column = 0; column < 4; ++column)\n        for (int row = 0; row < 6; ++row) {\n            result.sum += matrix[row][column];\n            ++result.visits;\n        }\n    return result;\n}\n",
      "sha256": "d2f67e691b1e95417c85e10684a729e7a9034d53c72455eb8f416560efdf4caa"
    },
    {
      "path": "native/architecture/cache-geometry-driver.c",
      "text": "#include \"cache-geometry.h\"\n#include <stdio.h>\n\n#ifndef LAST\n#define LAST 24\n#endif\n_Static_assert(LAST >= 0 && LAST <= 1000, \"LAST must be in 0..1000\");\n\nint main(void)\n{\n    const int matrix[6][4] = {\n        {1, 2, 3, 4},\n        {5, 6, 7, 8},\n        {9, 10, 11, 12},\n        {13, 14, 15, 16},\n        {17, 18, 19, 20},\n        {21, 22, 23, LAST}\n    };\n    struct matrix_scan rows = scan_rows(matrix);\n    struct matrix_scan columns = scan_columns(matrix);\n\n    printf(\"int bytes=%zu row bytes=%zu matrix bytes=%zu\\n\",\n           sizeof matrix[0][0], sizeof matrix[0], sizeof matrix);\n    printf(\"last=%d rows=%d visits=%u columns=%d visits=%u\\n\",\n           LAST, rows.sum, rows.visits, columns.sum, columns.visits);\n    return rows.sum != 276 + LAST || columns.sum != 276 + LAST ||\n           rows.visits != 24 || columns.visits != 24;\n}\n",
      "sha256": "d24c48a80a9347f9ec68cd76e6245464aff1b68c24aa8ac0d8f1f29137196e13"
    }
  ],
  "levels": {
    "-O0": {
      "assembly": "\t.file\t\"cache-geometry.c\"\n\t.text\n\t.globl\tscan_rows\n\t.type\tscan_rows, @function\nscan_rows:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovq\t%rdi, -24(%rbp)\n\tmovl\t$0, -16(%rbp)\n\tmovl\t$0, -12(%rbp)\n\tmovl\t$0, -4(%rbp)\n\tjmp\t.L2\n.L5:\n\tmovl\t$0, -8(%rbp)\n\tjmp\t.L3\n.L4:\n\tmovl\t-16(%rbp), %edx\n\tmovl\t-4(%rbp), %eax\n\tcltq\n\tsalq\t$4, %rax\n\tmovq\t%rax, %rcx\n\tmovq\t-24(%rbp), %rax\n\taddq\t%rax, %rcx\n\tmovl\t-8(%rbp), %eax\n\tcltq\n\tmovl\t(%rcx,%rax,4), %eax\n\taddl\t%edx, %eax\n\tmovl\t%eax, -16(%rbp)\n\tmovl\t-12(%rbp), %eax\n\taddl\t$1, %eax\n\tmovl\t%eax, -12(%rbp)\n\taddl\t$1, -8(%rbp)\n.L3:\n\tcmpl\t$3, -8(%rbp)\n\tjle\t.L4\n\taddl\t$1, -4(%rbp)\n.L2:\n\tcmpl\t$5, -4(%rbp)\n\tjle\t.L5\n\tmovq\t-16(%rbp), %rax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tscan_rows, .-scan_rows\n\t.globl\tscan_columns\n\t.type\tscan_columns, @function\nscan_columns:\n.LFB1:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovq\t%rdi, -24(%rbp)\n\tmovl\t$0, -16(%rbp)\n\tmovl\t$0, -12(%rbp)\n\tmovl\t$0, -4(%rbp)\n\tjmp\t.L8\n.L11:\n\tmovl\t$0, -8(%rbp)\n\tjmp\t.L9\n.L10:\n\tmovl\t-16(%rbp), %edx\n\tmovl\t-8(%rbp), %eax\n\tcltq\n\tsalq\t$4, %rax\n\tmovq\t%rax, %rcx\n\tmovq\t-24(%rbp), %rax\n\taddq\t%rax, %rcx\n\tmovl\t-4(%rbp), %eax\n\tcltq\n\tmovl\t(%rcx,%rax,4), %eax\n\taddl\t%edx, %eax\n\tmovl\t%eax, -16(%rbp)\n\tmovl\t-12(%rbp), %eax\n\taddl\t$1, %eax\n\tmovl\t%eax, -12(%rbp)\n\taddl\t$1, -8(%rbp)\n.L9:\n\tcmpl\t$5, -8(%rbp)\n\tjle\t.L10\n\taddl\t$1, -4(%rbp)\n.L8:\n\tcmpl\t$3, -4(%rbp)\n\tjle\t.L11\n\tmovq\t-16(%rbp), %rax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE1:\n\t.size\tscan_columns, .-scan_columns\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "outputs": {
        "24": "int bytes=4 row bytes=16 matrix bytes=96\nlast=24 rows=300 visits=24 columns=300 visits=24\n",
        "40": "int bytes=4 row bytes=16 matrix bytes=96\nlast=40 rows=316 visits=24 columns=316 visits=24\n",
        "0": "int bytes=4 row bytes=16 matrix bytes=96\nlast=0 rows=276 visits=24 columns=276 visits=24\n",
        "1000": "int bytes=4 row bytes=16 matrix bytes=96\nlast=1000 rows=1276 visits=24 columns=1276 visits=24\n"
      }
    },
    "-O2": {
      "assembly": "\t.file\t\"cache-geometry.c\"\n\t.text\n\t.p2align 4\n\t.globl\tscan_rows\n\t.type\tscan_rows, @function\nscan_rows:\n.LFB0:\n\t.cfi_startproc\n\tleaq\t96(%rdi), %rcx\n\txorl\t%edx, %edx\n\t.p2align 6\n\t.p2align 4\n\t.p2align 3\n.L2:\n\tmovdqu\t(%rdi), %xmm0\n\taddq\t$16, %rdi\n\tmovdqa\t%xmm0, %xmm1\n\tpsrldq\t$8, %xmm1\n\tpaddd\t%xmm1, %xmm0\n\tmovdqa\t%xmm0, %xmm1\n\tpsrldq\t$4, %xmm1\n\tpaddd\t%xmm1, %xmm0\n\tmovd\t%xmm0, %eax\n\taddl\t%eax, %edx\n\tcmpq\t%rcx, %rdi\n\tjne\t.L2\n\tmovl\t%edx, %eax\n\tmovabsq\t$103079215104, %rdx\n\torq\t%rdx, %rax\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tscan_rows, .-scan_rows\n\t.p2align 4\n\t.globl\tscan_columns\n\t.type\tscan_columns, @function\nscan_columns:\n.LFB1:\n\t.cfi_startproc\n\tleaq\t96(%rdi), %rax\n\tpxor\t%xmm0, %xmm0\n\t.p2align 5\n\t.p2align 4\n\t.p2align 3\n.L6:\n\tmovdqu\t(%rdi), %xmm2\n\taddq\t$16, %rdi\n\tpaddd\t%xmm2, %xmm0\n\tcmpq\t%rdi, %rax\n\tjne\t.L6\n\tmovabsq\t$103079215104, %rdx\n\tmovdqa\t%xmm0, %xmm1\n\tpsrldq\t$8, %xmm1\n\tpaddd\t%xmm1, %xmm0\n\tmovdqa\t%xmm0, %xmm1\n\tpsrldq\t$4, %xmm1\n\tpaddd\t%xmm1, %xmm0\n\tmovd\t%xmm0, %eax\n\torq\t%rdx, %rax\n\tret\n\t.cfi_endproc\n.LFE1:\n\t.size\tscan_columns, .-scan_columns\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "outputs": {
        "24": "int bytes=4 row bytes=16 matrix bytes=96\nlast=24 rows=300 visits=24 columns=300 visits=24\n",
        "40": "int bytes=4 row bytes=16 matrix bytes=96\nlast=40 rows=316 visits=24 columns=316 visits=24\n",
        "0": "int bytes=4 row bytes=16 matrix bytes=96\nlast=0 rows=276 visits=24 columns=276 visits=24\n",
        "1000": "int bytes=4 row bytes=16 matrix bytes=96\nlast=1000 rows=1276 visits=24 columns=1276 visits=24\n"
      }
    }
  }
};
