window.BUILD_EVIDENCE = {
  "target": "x86_64-linux-gnu",
  "version": "gcc (Debian 14.2.0-19) 14.2.0",
  "flags": "-std=c17 -Wall -Wextra -Wpedantic -Werror -O0",
  "sources": [
    {
      "path": "native/architecture/build-main.c",
      "text": "#include <stdio.h>\n#include \"build.h\"\n\n#ifndef BASE\n#define BASE 4\n#endif\n\nint main(void)\n{\n    printf(\"%d\\n\", BASE + row_count());\n    return 0;\n}\n",
      "sha256": "600b88fe2a225fdb4b0f5319a66308304b9a6c4f489eae60c31b5166bd5dc3d5"
    },
    {
      "path": "native/architecture/build-rows.c",
      "text": "#include \"build.h\"\n\nint row_count(void)\n{\n    return 3;\n}\n",
      "sha256": "08e1a5ae7cf413f8f394099eac1ff77d5b0d7d77051cce04aaa88ce5a9088dff"
    },
    {
      "path": "native/architecture/build.h",
      "text": "#ifndef FOUNDRY_BUILD_H\n#define FOUNDRY_BUILD_H\n\nint row_count(void);\n\n#endif\n",
      "sha256": "e6199d413d3bfcd4424b8a857c1f8464074be6a7fe6fb1edff4b4a559e36b10a"
    }
  ],
  "cases": {
    "starter": {
      "base": 4,
      "preprocessed": "int row_count(void);\nprintf(\"%d\\n\", 4 + row_count());",
      "rowsPreprocessed": "# 0 \"build-rows.c\"\n# 0 \"<built-in>\"\n# 0 \"<command-line>\"\n# 1 \"/usr/include/stdc-predef.h\" 1 3 4\n# 0 \"<command-line>\" 2\n# 1 \"build-rows.c\"\n# 1 \"build.h\" 1\n\n\n\nint row_count(void);\n# 2 \"build-rows.c\" 2\n\nint row_count(void)\n{\n    return 3;\n}",
      "mainAssembly": "\t.file\t\"build-main.c\"\n\t.text\n\t.section\t.rodata\n.LC0:\n\t.string\t\"%d\\n\"\n\t.text\n\t.globl\tmain\n\t.type\tmain, @function\nmain:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tcall\trow_count@PLT\n\taddl\t$4, %eax\n\tmovl\t%eax, %esi\n\tleaq\t.LC0(%rip), %rax\n\tmovq\t%rax, %rdi\n\tmovl\t$0, %eax\n\tcall\tprintf@PLT\n\tmovl\t$0, %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tmain, .-main\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "rowsAssembly": "\t.file\t\"build-rows.c\"\n\t.text\n\t.globl\trow_count\n\t.type\trow_count, @function\nrow_count:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovl\t$3, %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\trow_count, .-row_count\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "undefined": "U row_count",
      "defined": "0000000000000000 T row_count",
      "relocation": "000000000005  000500000004 R_X86_64_PLT32    0000000000000000 row_count - 4",
      "resolved": "0000000000001162 T row_count",
      "output": "7\n",
      "missingDiagnostic": "undefined reference to `row_count'",
      "elfType": "Type:                              DYN (Position-Independent Executable file)",
      "interpreter": "[Requesting program interpreter: /lib64/ld-linux-x86-64.so.2]"
    },
    "edited": {
      "base": 9,
      "preprocessed": "int row_count(void);\nprintf(\"%d\\n\", 9 + row_count());",
      "rowsPreprocessed": "# 0 \"build-rows.c\"\n# 0 \"<built-in>\"\n# 0 \"<command-line>\"\n# 1 \"/usr/include/stdc-predef.h\" 1 3 4\n# 0 \"<command-line>\" 2\n# 1 \"build-rows.c\"\n# 1 \"build.h\" 1\n\n\n\nint row_count(void);\n# 2 \"build-rows.c\" 2\n\nint row_count(void)\n{\n    return 3;\n}",
      "mainAssembly": "\t.file\t\"build-main.c\"\n\t.text\n\t.section\t.rodata\n.LC0:\n\t.string\t\"%d\\n\"\n\t.text\n\t.globl\tmain\n\t.type\tmain, @function\nmain:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tcall\trow_count@PLT\n\taddl\t$9, %eax\n\tmovl\t%eax, %esi\n\tleaq\t.LC0(%rip), %rax\n\tmovq\t%rax, %rdi\n\tmovl\t$0, %eax\n\tcall\tprintf@PLT\n\tmovl\t$0, %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tmain, .-main\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "rowsAssembly": "\t.file\t\"build-rows.c\"\n\t.text\n\t.globl\trow_count\n\t.type\trow_count, @function\nrow_count:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovl\t$3, %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\trow_count, .-row_count\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "undefined": "U row_count",
      "defined": "0000000000000000 T row_count",
      "relocation": "000000000005  000500000004 R_X86_64_PLT32    0000000000000000 row_count - 4",
      "resolved": "0000000000001162 T row_count",
      "output": "12\n",
      "missingDiagnostic": "undefined reference to `row_count'",
      "elfType": "Type:                              DYN (Position-Independent Executable file)",
      "interpreter": "[Requesting program interpreter: /lib64/ld-linux-x86-64.so.2]"
    }
  }
};
