# Bounded byte frame decoding

Complete Linux example, ready to edit and run in the browser terminal.

## 42.1 Bounded byte frame decoding

Define frames above a byte stream; publish a frame only when its declared bytes are complete.

Also editable and runnable inline in the browser course. This decoder uses only ISO C. The socketpair lesson uses POSIX and requires Browser Linux or native POSIX.

Build on [retained partial progress](https://snowch.github.io/c-foundry/#/chapter/os-readiness/2). Our intentionally small protocol encodes one unsigned length byte (1–16) followed by precisely that many payload bytes. Zero and lengths above 16 are rejected before copying payload. It accepts at most two complete frames in this fixed-size result object. The Decoder separates a pending Frame, count of completed frames, a body flag and a used offset. feed receives a pointer and explicit byte count and processes only those bytes; no C-string sentinel is used. The pending bytes are owned by the decoder, not borrowed from the caller input. Complete frames are copied into stable slots. At EOF, end checks that no malformed header or unfinished payload remains. A truncated later frame must never overwrite an earlier complete frame. This regular ISO C17 example also runs inline; unlike the next two, it does not open a POSIX descriptor.

### main.c

```c
#include <stdio.h>
#include <string.h>

enum { LIMIT = 16, FRAMES = 2 };
struct Frame { size_t length; unsigned char data[LIMIT]; };
struct Decoder {
    struct Frame frames[FRAMES], pending;
    size_t count, used;
    int body, failed;
};

/* Zero-length frames are rejected by this protocol. */
static int feed(struct Decoder *d, const unsigned char *in, size_t n) {
    if (d->failed) return 0;
    for (size_t i = 0; i < n; ++i) {
        if (!d->body) {
            if (!in[i] || in[i] > LIMIT || d->count == FRAMES) {
                d->failed = 1;
                return 0;
            }
            d->pending.length = in[i];
            d->used = 0;
            d->body = 1;
        } else {
            d->pending.data[d->used++] = in[i];
            if (d->used == d->pending.length) {
                d->frames[d->count++] = d->pending;
                d->body = 0;
            }
        }
    }
    return 1;
}
static int end(const struct Decoder *d) {
    return !d->failed && !d->body;
}

int main(void) {
    const unsigned char stream[] = {4,'C','1','7','!',2,'O','K'};
    struct Decoder split = { .count = 0 }, together = { .count = 0 };
    if (!feed(&split, stream, 1) || split.count ||
        !feed(&split, stream+1, 2) || split.count || end(&split) ||
        !feed(&split, stream+3, sizeof stream-3) || !end(&split) ||
        !feed(&together, stream, sizeof stream) || !end(&together) ||
        split.count != 2 || together.count != 2) return 1;
    for (size_t i = 0; i < split.count; ++i)
        if (split.frames[i].length != together.frames[i].length ||
            memcmp(split.frames[i].data, together.frames[i].data,
                   split.frames[i].length)) return 2;

    const unsigned char maximum[] = {16,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15};
    const unsigned char bad[] = {17}, zero[] = {0}, partial[] = {3,'X'};
    struct Decoder bounds = { .count = 0 }, empty = { .count = 0 }, short_frame = { .count = 0 };
    if (!feed(&bounds, maximum, sizeof maximum) || !end(&bounds) ||
        bounds.frames[0].length != 16 ||
        memcmp(bounds.frames[0].data, maximum+1, 16) ||
        feed(&bounds, bad, 1) || end(&bounds) || bounds.count != 1 ||
        memcmp(bounds.frames[0].data, maximum+1, 16) ||
        feed(&empty, zero, 1) || end(&empty) ||
        !feed(&short_frame, stream, 5) ||
        !feed(&short_frame, partial, sizeof partial) ||
        end(&short_frame) || short_frame.count != 1 ||
        memcmp(short_frame.frames[0].data, stream+1, 4)) return 3;

    printf("frames=%.*s,%.*s max16=1 zero_rejected=1 overlong=1 truncated=1\n",
           (int)split.frames[0].length, (char *)split.frames[0].data,
           (int)split.frames[1].length, (char *)split.frames[1].data);
    return 0;
}
```

**Predict before running:** Predict every state after input chunks [4], [C,1], [7,!,2,O,K]. When does count increment?

Output:

```text
frames=C17!,OK max16=1 zero_rejected=1 overlong=1 truncated=1
```

The first feed supplies only the length, the second only two payload bytes, and the third completes the first frame and delivers the second. Feeding all eight bytes at once yields equal frames. Independent boundary checks include a binary payload containing zero at length 16, invalid headers and a truncated second frame. The final printf is display only for the chosen printable fixture; arbitrary binary payloads are compared with explicit lengths and memcmp.

**Frame decoder state by chunk**

| Consumed input | Pending bytes | Published count |
| --- | --- | --- |
| 4 | 0 of 4 | 0 |
| C 1 | 2 of 4 | 0 |
| 7 ! | None | 1 |
| 2 O K | None | 2 |
| EOF | None | 2; valid boundary |

**Watch for:** Do not assume one read equals one message. Never copy a payload until its length and available buffer are validated. EOF between frames is valid; EOF in a frame is incomplete, not a shorter successful message.

**Check:** The second frame’s header is 3, but only one payload byte arrives before EOF. What survives?

1. An automatically shortened second frame
2. The earlier complete frame only; end reports incomplete
3. No previously published frames

<details><summary>Answer</summary>

The earlier complete frame only; end reports incomplete. The pending slot never becomes complete, so the earlier complete slot is not changed.

</details>

**Try:** [Try this edit in the browser](https://snowch.github.io/c-foundry/#/chapter/os-ipc/1). Change the stream literal to {4,'C','2','3','?',2,'N','O'}. Predict frames=C23?,NO and the same four boundary flags. For the inline run edit the source editor; for chapter practice also transfer that edit to Linux. In Browser Linux edit native/examples/os-ipc-1/main.c and run make example EXAMPLE=os-ipc-1 RUN_ONLY=1.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: arrays (included in the explanation above) — Check array bounds, element types, and array-to-pointer conversion.
- Course notes: behavior categories (included in the explanation above) — Distinguish undefined, unspecified, and implementation-defined behavior.

**Optional further reading (internet required):**

- [C reference: arrays](https://en.cppreference.com/w/c/language/array.html)
- [C reference: behavior categories](https://en.cppreference.com/w/c/language/behavior.html)

Native source: `native/examples/os-ipc-1/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=os-ipc-1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

