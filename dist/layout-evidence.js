window.LAYOUT_EVIDENCE = {
  "target": "x86_64-linux-gnu",
  "version": "gcc (Debian 14.2.0-19) 14.2.0",
  "abi": "System V AMD64",
  "flags": "-std=c17 -Wall -Wextra -Wpedantic -Werror",
  "sources": [
    {
      "path": "native/architecture/layout.h",
      "text": "#ifndef FOUNDRY_LAYOUT_H\n#define FOUNDRY_LAYOUT_H\n#include <stddef.h>\nstruct row {\n    unsigned char tag;\n    int value;\n    unsigned char active;\n};\nint row_value(const struct row *rows, size_t index);\nunsigned int row_active(const struct row *rows, size_t index);\n#endif\n",
      "sha256": "741bfece15a972df170f292f2a8dce6315320accc95a764dfd963531baba28bd"
    },
    {
      "path": "native/architecture/layout.c",
      "text": "#include \"layout.h\"\n\n/* Caller supplies an initialized row at an in-bounds index. */\nint row_value(const struct row *rows, size_t index)\n{\n    return rows[index].value;\n}\n\nunsigned int row_active(const struct row *rows, size_t index)\n{\n    return rows[index].active;\n}\n",
      "sha256": "4af461eb5f6607df9a8836ae2561dcf434a0617e610c356d245bfaa2d85d1764"
    },
    {
      "path": "native/architecture/layout-driver.c",
      "text": "#include <stdio.h>\n#include \"layout.h\"\n\nint main(void)\n{\n    const struct row rows[] = {\n        {7, 11, 1},\n        {8, 22, 0},\n        {9, 33, 1}\n    };\n    printf(\"row size=%zu alignment=%zu int_alignment=%zu array_size=%zu\\n\",\n           sizeof(struct row), _Alignof(struct row), _Alignof(int), sizeof rows);\n    printf(\"tag offset=%zu size=%zu; value offset=%zu size=%zu; active offset=%zu size=%zu\\n\",\n           offsetof(struct row, tag), sizeof rows[0].tag,\n           offsetof(struct row, value), sizeof rows[0].value,\n           offsetof(struct row, active), sizeof rows[0].active);\n    for (size_t i = 0; i < sizeof rows / sizeof rows[0]; ++i)\n        printf(\"row %zu: tag=%u value=%d active=%u\\n\", i,\n               (unsigned int)rows[i].tag, row_value(rows, i), row_active(rows, i));\n    return 0;\n}\n",
      "sha256": "ae3d027932cffd9244a9fdccafb834e6452d783934372b29f851907f32e03d9a"
    }
  ],
  "layout": {
    "size": 12,
    "alignment": 4,
    "intAlignment": 4,
    "arraySize": 36,
    "tagOffset": 0,
    "tagSize": 1,
    "valueOffset": 4,
    "valueSize": 4,
    "activeOffset": 8,
    "activeSize": 1
  },
  "levels": {
    "-O0": {
      "assembly": "\t.file\t\"layout.c\"\n\t.text\n\t.globl\trow_value\n\t.type\trow_value, @function\nrow_value:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovq\t%rdi, -8(%rbp)\n\tmovq\t%rsi, -16(%rbp)\n\tmovq\t-16(%rbp), %rdx\n\tmovq\t%rdx, %rax\n\taddq\t%rax, %rax\n\taddq\t%rdx, %rax\n\tsalq\t$2, %rax\n\tmovq\t%rax, %rdx\n\tmovq\t-8(%rbp), %rax\n\taddq\t%rdx, %rax\n\tmovl\t4(%rax), %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\trow_value, .-row_value\n\t.globl\trow_active\n\t.type\trow_active, @function\nrow_active:\n.LFB1:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovq\t%rdi, -8(%rbp)\n\tmovq\t%rsi, -16(%rbp)\n\tmovq\t-16(%rbp), %rdx\n\tmovq\t%rdx, %rax\n\taddq\t%rax, %rax\n\taddq\t%rdx, %rax\n\tsalq\t$2, %rax\n\tmovq\t%rax, %rdx\n\tmovq\t-8(%rbp), %rax\n\taddq\t%rdx, %rax\n\tmovzbl\t8(%rax), %eax\n\tmovzbl\t%al, %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE1:\n\t.size\trow_active, .-row_active\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "output": "row size=12 alignment=4 int_alignment=4 array_size=36\ntag offset=0 size=1; value offset=4 size=4; active offset=8 size=1\nrow 0: tag=7 value=11 active=1\nrow 1: tag=8 value=22 active=0\nrow 2: tag=9 value=33 active=1\n"
    },
    "-O2": {
      "assembly": "\t.file\t\"layout.c\"\n\t.text\n\t.p2align 4\n\t.globl\trow_value\n\t.type\trow_value, @function\nrow_value:\n.LFB0:\n\t.cfi_startproc\n\tleaq\t(%rsi,%rsi,2), %rax\n\tmovl\t4(%rdi,%rax,4), %eax\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\trow_value, .-row_value\n\t.p2align 4\n\t.globl\trow_active\n\t.type\trow_active, @function\nrow_active:\n.LFB1:\n\t.cfi_startproc\n\tleaq\t(%rsi,%rsi,2), %rax\n\tmovzbl\t8(%rdi,%rax,4), %eax\n\tret\n\t.cfi_endproc\n.LFE1:\n\t.size\trow_active, .-row_active\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "output": "row size=12 alignment=4 int_alignment=4 array_size=36\ntag offset=0 size=1; value offset=4 size=4; active offset=8 size=1\nrow 0: tag=7 value=11 active=1\nrow 1: tag=8 value=22 active=0\nrow 2: tag=9 value=33 active=1\n"
    }
  },
  "instructions": [
    "row_value:",
    "leaq (%rsi,%rsi,2), %rax",
    "movl 4(%rdi,%rax,4), %eax",
    "ret",
    "row_active:",
    "leaq (%rsi,%rsi,2), %rax",
    "movzbl 8(%rdi,%rax,4), %eax",
    "ret"
  ]
};
