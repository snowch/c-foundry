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
