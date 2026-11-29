window.CALL_EVIDENCE = {
  "target": "x86_64-linux-gnu",
  "version": "gcc (Debian 14.2.0-19) 14.2.0",
  "abi": "System V AMD64",
  "flags": "-std=c17 -Wall -Wextra -Wpedantic -Werror",
  "sources": [
    {
      "path": "native/architecture/call.h",
      "text": "#ifndef FOUNDRY_CALL_H\n#define FOUNDRY_CALL_H\nint plus_one(int x);\nint double_next(int x);\n#endif\n",
      "sha256": "20b6c71a37e488bed3bdad36f195e1c4432bb0ef7ceb9f85431262c69e343fd7"
    },
    {
      "path": "native/architecture/call-caller.c",
      "text": "#include \"call.h\"\n\n/* The lesson passes only small integers. */\nint double_next(int x)\n{\n    return plus_one(x) * 2;\n}\n",
      "sha256": "6d2588086b6ebca7e82184e634b8c8b9397b647b5de46889103320268992bfc8"
    },
    {
      "path": "native/architecture/call-callee.c",
      "text": "#include \"call.h\"\n\n/* The lesson passes only small integers. */\nint plus_one(int x)\n{\n    return x + 1;\n}\n",
      "sha256": "a0cf367b46f7e82a8772e81043270fbc5cdb3f5a6997c3ad7a154c9ddeec7514"
    },
    {
      "path": "native/architecture/call-driver.c",
      "text": "#include <stdio.h>\n#include \"call.h\"\n\nint main(void)\n{\n    printf(\"plus_one(3) = %d; double_next(3) = %d\\n\", plus_one(3), double_next(3));\n    printf(\"plus_one(7) = %d; double_next(7) = %d\\n\", plus_one(7), double_next(7));\n    printf(\"plus_one(-2) = %d; double_next(-2) = %d\\n\", plus_one(-2), double_next(-2));\n    return 0;\n}\n",
      "sha256": "de13203fe82ec4afc712757a54639b3af90b130d03c46766f2514661c428c5cd"
    }
  ],
  "levels": {
    "-O0": {
      "caller": "\t.file\t\"call-caller.c\"\n\t.text\n\t.globl\tdouble_next\n\t.type\tdouble_next, @function\ndouble_next:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tsubq\t$16, %rsp\n\tmovl\t%edi, -4(%rbp)\n\tmovl\t-4(%rbp), %eax\n\tmovl\t%eax, %edi\n\tcall\tplus_one@PLT\n\taddl\t%eax, %eax\n\tleave\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tdouble_next, .-double_next\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "callee": "\t.file\t\"call-callee.c\"\n\t.text\n\t.globl\tplus_one\n\t.type\tplus_one, @function\nplus_one:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovl\t%edi, -4(%rbp)\n\tmovl\t-4(%rbp), %eax\n\taddl\t$1, %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tplus_one, .-plus_one\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "linkedCaller": "0000000000001139 <double_next>:\n    1139:\t55                   \tpush   %rbp\n    113a:\t48 89 e5             \tmov    %rsp,%rbp\n    113d:\t48 83 ec 10          \tsub    $0x10,%rsp\n    1141:\t89 7d fc             \tmov    %edi,-0x4(%rbp)\n    1144:\t8b 45 fc             \tmov    -0x4(%rbp),%eax\n    1147:\t89 c7                \tmov    %eax,%edi\n    1149:\te8 04 00 00 00       \tcall   1152 <plus_one>\n    114e:\t01 c0                \tadd    %eax,%eax\n    1150:\tc9                   \tleave\n    1151:\tc3                   \tret",
      "linkedCallee": "0000000000001152 <plus_one>:\n    1152:\t55                   \tpush   %rbp\n    1153:\t48 89 e5             \tmov    %rsp,%rbp\n    1156:\t89 7d fc             \tmov    %edi,-0x4(%rbp)\n    1159:\t8b 45 fc             \tmov    -0x4(%rbp),%eax\n    115c:\t83 c0 01             \tadd    $0x1,%eax\n    115f:\t5d                   \tpop    %rbp\n    1160:\tc3                   \tret",
      "output": "plus_one(3) = 4; double_next(3) = 8\nplus_one(7) = 8; double_next(7) = 16\nplus_one(-2) = -1; double_next(-2) = -2\n"
    },
    "-O2": {
      "caller": "\t.file\t\"call-caller.c\"\n\t.text\n\t.p2align 4\n\t.globl\tdouble_next\n\t.type\tdouble_next, @function\ndouble_next:\n.LFB0:\n\t.cfi_startproc\n\tsubq\t$8, %rsp\n\t.cfi_def_cfa_offset 16\n\tcall\tplus_one@PLT\n\taddq\t$8, %rsp\n\t.cfi_def_cfa_offset 8\n\taddl\t%eax, %eax\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tdouble_next, .-double_next\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "callee": "\t.file\t\"call-callee.c\"\n\t.text\n\t.p2align 4\n\t.globl\tplus_one\n\t.type\tplus_one, @function\nplus_one:\n.LFB0:\n\t.cfi_startproc\n\tleal\t1(%rdi), %eax\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tplus_one, .-plus_one\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "linkedCaller": "00000000000011c0 <double_next>:\n    11c0:\t48 83 ec 08          \tsub    $0x8,%rsp\n    11c4:\te8 07 00 00 00       \tcall   11d0 <plus_one>\n    11c9:\t48 83 c4 08          \tadd    $0x8,%rsp\n    11cd:\t01 c0                \tadd    %eax,%eax\n    11cf:\tc3                   \tret",
      "linkedCallee": "00000000000011d0 <plus_one>:\n    11d0:\t8d 47 01             \tlea    0x1(%rdi),%eax\n    11d3:\tc3                   \tret",
      "output": "plus_one(3) = 4; double_next(3) = 8\nplus_one(7) = 8; double_next(7) = 16\nplus_one(-2) = -1; double_next(-2) = -2\n"
    }
  },
  "instructions": [
    "subq $8, %rsp",
    "call plus_one@PLT",
    "leal 1(%rdi), %eax",
    "ret",
    "addq $8, %rsp",
    "addl %eax, %eax",
    "ret"
  ],
  "output": "plus_one(3) = 4; double_next(3) = 8\nplus_one(7) = 8; double_next(7) = 16\nplus_one(-2) = -1; double_next(-2) = -2\n"
};
