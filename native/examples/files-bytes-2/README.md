# Fixed-width integers, bitwise operations, and masks

Complete Linux example, ready to edit and run in the browser terminal.

## 10.2 Fixed-width integers, bitwise operations, and masks

Use an unsigned integer to store several on/off flags. A mask selects the bits to change or test. Bit zero is the least significant bit.

Also editable and runnable inline in the browser course. Run here, or use Browser Linux for a full GCC build.

`UINT32_C(1) << 2` forms a mask with bit 2 set. flags |= mask sets that bit and flags & mask tests it. flags &= ~mask clears selected bits because ~ inverts the mask. flags ^= mask toggles selected bits. These edits use a 32-bit mask on the course targets. A shift count must be within the width of the promoted left operand. PRIx32 supplies the format for printing a uint32_t in hexadecimal.

### main.c

```c
#include <stdio.h>
#include <stdint.h>
#include <inttypes.h>

int main(void) {
    uint32_t flags = 0;
    flags |= UINT32_C(1) << 2;
    flags |= UINT32_C(1) << 5;
    flags &= ~(UINT32_C(1) << 2);
    printf("hex=%" PRIx32 " bit2=%d bit5=%d\n", flags,
           (flags & (UINT32_C(1) << 2)) != 0,
           (flags & (UINT32_C(1) << 5)) != 0);
    return 0;
}
```

**Predict before running:** What happens to each output field if you remove the clear operation?

Output:

```text
hex=20 bit2=0 bit5=1
```

flags begins at zero. Setting bits 2 and 5 gives 0x24, or decimal 36. Clearing bit 2 leaves 0x20, or decimal 32. The final comparisons print bit2=0 and bit5=1.

### Clearing one flag preserves the other

Which bit changes when the code clears bit 2?

Bits are numbered from zero at the least significant end. After setting bits 2 and 5, the low eight bits are 00100100, hexadecimal 24, decimal 36. Clearing bit 2 gives 00100000, hexadecimal 20, decimal 32. Bit 5 remains set. The upper 24 bits of the uint32_t value stay zero.

Bit 5 stays set; only bit 2 is cleared. The upper 24 bits stay zero. These are bit positions, not memory byte order; hex=20 means decimal 32.

**Watch for:** Shifting by a negative count or by a count at least as large as the promoted operand’s width is undefined. Bitwise & also does not short-circuit like logical &&.

**Check:** Which operation clears the selected bit while preserving the others?

1. flags &= ~mask
2. flags = ~mask

<details><summary>Answer</summary>

flags &= ~mask. The inverted mask puts a zero at each selected bit. AND clears those bits and preserves each bit where the inverted mask has a one.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/files-bytes/2). Remove only flags &= ~(UINT32_C(1) << 2);. Predict hex=, bit2= and bit5=, then choose Run code. Explain which mask operation would change the differing bit.

**Extend the example:** Restore the starter. Immediately before printf, add flags ^= UINT32_C(1) << 5;. Predict the three fields, run, and explain what toggling does to a flag that is already set.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- [Read stdio(3)](../../manuals/stdio.3.txt) (included) — stdio - standard input/output library functions
- Course notes: fixed-width integers (included in the explanation above) — Check when exact-width types exist and which format macros match them.

**Optional further reading (internet required):**

- [C reference: input/output](https://en.cppreference.com/w/c/io.html)
- [C reference: fixed-width integers](https://en.cppreference.com/w/c/types/integer.html)

Native source: `native/examples/files-bytes-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=files-bytes-2 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

