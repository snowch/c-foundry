window.PREDICTOR_EVIDENCE = {
  "target": "x86_64-linux-gnu",
  "version": "gcc (Debian 14.2.0-19) 14.2.0",
  "abi": "System V AMD64",
  "flags": "-std=c17 -Wall -Wextra -Wpedantic -Werror",
  "sources": [
    {
      "path": "native/architecture/predictor.c",
      "text": "/* The source decision can compile to different instruction sequences. */\nint score_matches(int score, int threshold) {\n    if (score >= threshold)\n        return 1;\n    return 0;\n}\n",
      "sha256": "1791a783bf8fe3840761685d19e61ddecd3fb4e8fd1b955f31fbc05c4d5d6a2c"
    },
    {
      "path": "native/architecture/predictor-driver.c",
      "text": "#include <stdio.h>\n#include <stddef.h>\n\nint score_matches(int score, int threshold);\n#define THRESHOLD 50\n\nint main(void) {\n    const int scores[] = {70, 60, 75, 10, 90, 80, 55, 20};\n    unsigned count = 0;\n    printf(\"threshold=%d outcomes=\", THRESHOLD);\n    for (size_t i = 0; i < sizeof scores / sizeof scores[0]; ++i) {\n        int matches = score_matches(scores[i], THRESHOLD);\n        putchar(matches ? 'T' : 'N');\n        if (matches)\n            ++count;\n    }\n    printf(\" count=%u\\n\", count);\n    return 0;\n}\n",
      "sha256": "8ec6542b7485f178a48f9298478fa5611ed8365e3cf7246c2012f76e139dbe24"
    }
  ],
  "levels": {
    "-O0": {
      "listings": {
        "predictor.c": "\t.file\t\"predictor.c\"\n\t.text\n\t.globl\tscore_matches\n\t.type\tscore_matches, @function\nscore_matches:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tmovl\t%edi, -4(%rbp)\n\tmovl\t%esi, -8(%rbp)\n\tmovl\t-4(%rbp), %eax\n\tcmpl\t-8(%rbp), %eax\n\tjl\t.L2\n\tmovl\t$1, %eax\n\tjmp\t.L3\n.L2:\n\tmovl\t$0, %eax\n.L3:\n\tpopq\t%rbp\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tscore_matches, .-score_matches\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
        "predictor-driver.c": "\t.file\t\"predictor-driver.c\"\n\t.text\n\t.section\t.rodata\n.LC0:\n\t.string\t\"threshold=%d outcomes=\"\n.LC1:\n\t.string\t\" count=%u\\n\"\n\t.text\n\t.globl\tmain\n\t.type\tmain, @function\nmain:\n.LFB0:\n\t.cfi_startproc\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 6, -16\n\tmovq\t%rsp, %rbp\n\t.cfi_def_cfa_register 6\n\tsubq\t$64, %rsp\n\tmovl\t$70, -64(%rbp)\n\tmovl\t$60, -60(%rbp)\n\tmovl\t$75, -56(%rbp)\n\tmovl\t$10, -52(%rbp)\n\tmovl\t$90, -48(%rbp)\n\tmovl\t$80, -44(%rbp)\n\tmovl\t$55, -40(%rbp)\n\tmovl\t$20, -36(%rbp)\n\tmovl\t$0, -4(%rbp)\n\tmovl\t$50, %esi\n\tleaq\t.LC0(%rip), %rax\n\tmovq\t%rax, %rdi\n\tmovl\t$0, %eax\n\tcall\tprintf@PLT\n\tmovq\t$0, -16(%rbp)\n\tjmp\t.L2\n.L6:\n\tmovq\t-16(%rbp), %rax\n\tmovl\t-64(%rbp,%rax,4), %eax\n\tmovl\t$50, %esi\n\tmovl\t%eax, %edi\n\tcall\tscore_matches@PLT\n\tmovl\t%eax, -20(%rbp)\n\tcmpl\t$0, -20(%rbp)\n\tje\t.L3\n\tmovl\t$84, %eax\n\tjmp\t.L4\n.L3:\n\tmovl\t$78, %eax\n.L4:\n\tmovl\t%eax, %edi\n\tcall\tputchar@PLT\n\tcmpl\t$0, -20(%rbp)\n\tje\t.L5\n\taddl\t$1, -4(%rbp)\n.L5:\n\taddq\t$1, -16(%rbp)\n.L2:\n\tcmpq\t$7, -16(%rbp)\n\tjbe\t.L6\n\tmovl\t-4(%rbp), %eax\n\tmovl\t%eax, %esi\n\tleaq\t.LC1(%rip), %rax\n\tmovq\t%rax, %rdi\n\tmovl\t$0, %eax\n\tcall\tprintf@PLT\n\tmovl\t$0, %eax\n\tleave\n\t.cfi_def_cfa 7, 8\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tmain, .-main\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n"
      },
      "outputs": {
        "50": "threshold=50 outcomes=TTTNTTTN count=6\n",
        "80": "threshold=80 outcomes=NNNNTTNN count=2\n"
      }
    },
    "-O2": {
      "listings": {
        "predictor.c": "\t.file\t\"predictor.c\"\n\t.text\n\t.p2align 4\n\t.globl\tscore_matches\n\t.type\tscore_matches, @function\nscore_matches:\n.LFB0:\n\t.cfi_startproc\n\txorl\t%eax, %eax\n\tcmpl\t%esi, %edi\n\tsetge\t%al\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tscore_matches, .-score_matches\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
        "predictor-driver.c": "\t.file\t\"predictor-driver.c\"\n\t.text\n\t.section\t.rodata.str1.1,\"aMS\",@progbits,1\n.LC2:\n\t.string\t\"threshold=%d outcomes=\"\n.LC3:\n\t.string\t\" count=%u\\n\"\n\t.section\t.text.startup,\"ax\",@progbits\n\t.p2align 4\n\t.globl\tmain\n\t.type\tmain, @function\nmain:\n.LFB3:\n\t.cfi_startproc\n\tpushq\t%r12\n\t.cfi_def_cfa_offset 16\n\t.cfi_offset 12, -16\n\tmovl\t$50, %esi\n\tleaq\t.LC2(%rip), %rdi\n\txorl\t%eax, %eax\n\tpushq\t%rbp\n\t.cfi_def_cfa_offset 24\n\t.cfi_offset 6, -24\n\txorl\t%ebp, %ebp\n\tpushq\t%rbx\n\t.cfi_def_cfa_offset 32\n\t.cfi_offset 3, -32\n\tsubq\t$32, %rsp\n\t.cfi_def_cfa_offset 64\n\tmovdqa\t.LC0(%rip), %xmm0\n\tmovq\t%rsp, %rbx\n\tleaq\t32(%rsp), %r12\n\tmovaps\t%xmm0, (%rsp)\n\tmovdqa\t.LC1(%rip), %xmm0\n\tmovaps\t%xmm0, 16(%rsp)\n\tcall\tprintf@PLT\n\tjmp\t.L4\n\t.p2align 4,,10\n\t.p2align 3\n.L9:\n\tmovl\t$84, %edi\n\taddq\t$4, %rbx\n\taddl\t$1, %ebp\n\tcall\tputc@PLT\n\tcmpq\t%rbx, %r12\n\tje\t.L8\n.L4:\n\tmovl\t(%rbx), %edi\n\tmovl\t$50, %esi\n\tcall\tscore_matches@PLT\n\tmovq\tstdout(%rip), %rsi\n\ttestl\t%eax, %eax\n\tjne\t.L9\n\tmovl\t$78, %edi\n\taddq\t$4, %rbx\n\tcall\tputc@PLT\n\tcmpq\t%rbx, %r12\n\tjne\t.L4\n.L8:\n\tmovl\t%ebp, %esi\n\tleaq\t.LC3(%rip), %rdi\n\txorl\t%eax, %eax\n\tcall\tprintf@PLT\n\taddq\t$32, %rsp\n\t.cfi_def_cfa_offset 32\n\txorl\t%eax, %eax\n\tpopq\t%rbx\n\t.cfi_def_cfa_offset 24\n\tpopq\t%rbp\n\t.cfi_def_cfa_offset 16\n\tpopq\t%r12\n\t.cfi_def_cfa_offset 8\n\tret\n\t.cfi_endproc\n.LFE3:\n\t.size\tmain, .-main\n\t.section\t.rodata.cst16,\"aM\",@progbits,16\n\t.align 16\n.LC0:\n\t.long\t70\n\t.long\t60\n\t.long\t75\n\t.long\t10\n\t.align 16\n.LC1:\n\t.long\t90\n\t.long\t80\n\t.long\t55\n\t.long\t20\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n"
      },
      "outputs": {
        "50": "threshold=50 outcomes=TTTNTTTN count=6\n",
        "80": "threshold=80 outcomes=NNNNTTNN count=2\n"
      }
    }
  }
};
