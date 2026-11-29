window.MACHINE_EVIDENCE = {
  "target": "x86_64-linux-gnu",
  "version": "gcc (Debian 14.2.0-19) 14.2.0",
  "abi": "System V AMD64 C ABI",
  "driverPath": "native/architecture/driver.c",
  "driver": "#include <stdio.h>\n#include <stddef.h>\n\nint increment_and_return(int *p);\nint branch_choice(int x);\nint read_index(const int *values, size_t index);\n\nint main(void) {\n    int cell = 10;\n    int result = increment_and_return(&cell);\n    printf(\"pointer: cell=%d return=%d\\n\", cell, result);\n    cell = -2;\n    result = increment_and_return(&cell);\n    printf(\"pointer transfer: cell=%d return=%d\\n\", cell, result);\n    printf(\"branch: x=3 return=%d\\n\", branch_choice(3));\n    printf(\"branch: x=4 return=%d\\n\", branch_choice(4));\n    printf(\"branch transfer: x=0 return=%d\\n\", branch_choice(0));\n    const int values[] = {11, 22, 33, 44};\n    printf(\"stride: int_bytes=%zu index=0 value=%d\\n\", sizeof values[0], read_index(values, 0));\n    printf(\"stride: int_bytes=%zu index=2 value=%d\\n\", sizeof values[0], read_index(values, 2));\n    printf(\"stride transfer: int_bytes=%zu index=3 value=%d\\n\", sizeof values[0], read_index(values, 3));\n    return 0;\n}\n",
  "output": "pointer: cell=11 return=11\npointer transfer: cell=-1 return=-1\nbranch: x=3 return=7\nbranch: x=4 return=11\nbranch transfer: x=0 return=11\nstride: int_bytes=4 index=0 value=11\nstride: int_bytes=4 index=2 value=33\nstride transfer: int_bytes=4 index=3 value=44\n",
  "listings": {
    "pointer": {
      "sourcePath": "native/architecture/pointer.c",
      "source": "/* Precondition: p points to a live writable int; *p + 1 is representable. */\nint increment_and_return(int *p) {\n    int next = *p + 1;\n    *p = next;\n    return next;\n}\n",
      "sha256": "a081e9f7aa4f73b6fb153c4f4afc1b5830eadec1a362fed13533fe1920ef850b",
      "command": "gcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O2 -S pointer.c -o pointer.recorded.s",
      "assembly": "\t.file\t\"pointer.c\"\n\t.text\n\t.p2align 4\n\t.globl\tincrement_and_return\n\t.type\tincrement_and_return, @function\nincrement_and_return:\n.LFB0:\n\t.cfi_startproc\n\tmovl\t(%rdi), %eax\n\taddl\t$1, %eax\n\tmovl\t%eax, (%rdi)\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tincrement_and_return, .-increment_and_return\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "instructions": [
        "movl (%rdi), %eax",
        "addl $1, %eax",
        "movl %eax, (%rdi)",
        "ret"
      ]
    },
    "branch": {
      "sourcePath": "native/architecture/branch.c",
      "source": "int branch_choice(int x) {\n    if (x == 3)\n        return 7;\n    return 11;\n}\n",
      "sha256": "c0ded9187881a764bd84e801487bcd1088cdc2840d81a844c8e10d5a08c5ca6f",
      "command": "gcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O1 -fno-if-conversion -fno-if-conversion2 -S branch.c -o branch.recorded.s",
      "assembly": "\t.file\t\"branch.c\"\n\t.text\n\t.globl\tbranch_choice\n\t.type\tbranch_choice, @function\nbranch_choice:\n.LFB0:\n\t.cfi_startproc\n\tcmpl\t$3, %edi\n\tje\t.L3\n\tmovl\t$11, %eax\n\tret\n.L3:\n\tmovl\t$7, %eax\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tbranch_choice, .-branch_choice\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "instructions": [
        "cmpl $3, %edi",
        "je .L3",
        "movl $11, %eax",
        "ret",
        ".L3:",
        "movl $7, %eax",
        "ret"
      ]
    },
    "stride": {
      "sourcePath": "native/architecture/stride.c",
      "source": "#include <stddef.h>\n\n/* values points to a live array of initialized int objects; index is in bounds. */\nint read_index(const int *values, size_t index) {\n    return values[index];\n}\n",
      "sha256": "8bda3e1c79c03def89fd10757405ce03c804859c194418a0da80ead12abf7e01",
      "command": "gcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O2 -S stride.c -o stride.recorded.s",
      "assembly": "\t.file\t\"stride.c\"\n\t.text\n\t.p2align 4\n\t.globl\tread_index\n\t.type\tread_index, @function\nread_index:\n.LFB0:\n\t.cfi_startproc\n\tmovl\t(%rdi,%rsi,4), %eax\n\tret\n\t.cfi_endproc\n.LFE0:\n\t.size\tread_index, .-read_index\n\t.ident\t\"GCC: (Debian 14.2.0-19) 14.2.0\"\n\t.section\t.note.GNU-stack,\"\",@progbits\n",
      "instructions": [
        "movl (%rdi,%rsi,4), %eax",
        "ret"
      ]
    }
  }
};
