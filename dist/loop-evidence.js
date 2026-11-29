window.LOOP_EVIDENCE = {
  "target": "x86_64-linux-gnu",
  "version": "gcc (Debian 14.2.0-19) 14.2.0",
  "abi": "System V AMD64",
  "flags": "-std=c17 -Wall -Wextra -Wpedantic -Werror",
  "sources": [
    {
      "path": "native/architecture/loop.c",
      "text": "/* The lesson uses only small nonnegative counts. */\nint sum_indices(int count)\n{\n    int total = 0;\n    for (int i = 0; i < count; ++i) {\n        total += i;\n    }\n    return total;\n}\n",
      "sha256": "d10ede1dea4e424914b643a6b4b953153c96335d314ba21111feaca17c0149de"
    },
    {
      "path": "native/architecture/loop-driver.c",
      "text": "#include <stdio.h>\nint sum_indices(int count);\n\nint main(void)\n{\n    printf(\"sum_indices(0) = %d\\n\", sum_indices(0));\n    printf(\"sum_indices(1) = %d\\n\", sum_indices(1));\n    printf(\"sum_indices(3) = %d\\n\", sum_indices(3));\n    printf(\"sum_indices(4) = %d\\n\", sum_indices(4));\n    return 0;\n}\n",
      "sha256": "75168f9e648f46f303244098d6019daf185517977b1cc2e3fcfe831c2ae75183"
    }
  ],
  "levels": {
    "-O0": {
      "assembly": "\t.file\t\"loop.c\"\n\t.text\n\t.globl\tsum_indices\n\t.type\tsum_indices, @function\nsum_indices:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovl\t%edi, -20(%rbp)\n\tmovl\t$0, -4(%rbp)\n\tmovl\t$0, -8(%rbp)\n\tjmp\t.L2\n.L3:\n\tmovl\t-8(%rbp), %eax\n\taddl\t%eax, -4(%rbp)\n\taddl\t$1, -8(%rbp)\n.L2:\n\tmovl\t-8(%rbp), %eax\n\tcmpl\t-20(%rbp), %eax\n\tjl\t.L3\n\tmovl\t-4(%rbp), %eax\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tsum_indices, .-sum_indices\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "output": "sum_indices(0) = 0\nsum_indices(1) = 0\nsum_indices(3) = 3\nsum_indices(4) = 6\n"
    },
    "-O1": {
      "assembly": "\t.file\t\"loop.c\"\n\t.text\n\t.globl\tsum_indices\n\t.type\tsum_indices, @function\nsum_indices:\n.LFB0:\n\t.cfi_startproc\n\ttestl\t%edi, %edi\n\tjle\t.L4\n\tmovl\t$0, %eax\n\tmovl\t$0, %edx\n\t.p2align 4\n.L3:\n\taddl\t%eax, %edx\n\taddl\t$1, %eax\n\tcmpl\t%eax, %edi\n\tjne\t.L3\n.L1:\n\tmovl\t%edx, %eax\n\tret\n.L4:\n\tmovl\t$0, %edx\n\tjmp\t.L1\n\t.cfi_endproc\n.LFE0:\n\t.size\tsum_indices, .-sum_indices\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "output": "sum_indices(0) = 0\nsum_indices(1) = 0\nsum_indices(3) = 3\nsum_indices(4) = 6\n"
    },
    "-O2": {
      "assembly": "\t.file\t\"loop.c\"\n\t.text\n\t.p2align 4\n\t.globl\tsum_indices\n\t.type\tsum_indices, @function\nsum_indices:\n.LFB0:\n\t.cfi_startproc\n\ttestl\t%edi, %edi\n\tjle\t.L4\n\txorl\t%eax, %eax\n\txorl\t%edx, %edx\n\ttestb\t$1, %dil\n\tje\t.L3\n\tmovl\t$1, %eax\n\tcmpl\t$1, %edi\n\tje\t.L1\n\t.p2align 4\n\t.p2align 4\n\t.p2align 3\n.L3:\n\tleal\t1(%rdx,%rax,2), %edx\n\taddl\t$2, %eax\n\tcmpl\t%eax, %edi\n\tjne\t.L3\n.L1:\n\tmovl\t%edx, %eax\n\tret\n\t.p2align 4,,10\n\t.p2align 3\n.L4:\n\txorl\t%edx, %edx\n\tmovl\t%edx, %eax\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tsum_indices, .-sum_indices\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "output": "sum_indices(0) = 0\nsum_indices(1) = 0\nsum_indices(3) = 3\nsum_indices(4) = 6\n"
    }
  },
  "instructions": [
    "testl %edi, %edi",
    "jle .L4",
    "movl $0, %eax",
    "movl $0, %edx",
    ".L3:",
    "addl %eax, %edx",
    "addl $1, %eax",
    "cmpl %eax, %edi",
    "jne .L3",
    ".L1:",
    "movl %edx, %eax",
    "ret",
    ".L4:",
    "movl $0, %edx",
    "jmp .L1"
  ],
  "output": "sum_indices(0) = 0\nsum_indices(1) = 0\nsum_indices(3) = 3\nsum_indices(4) = 6\n"
};
