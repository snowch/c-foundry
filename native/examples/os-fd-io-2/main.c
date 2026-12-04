#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <stdio.h>
#include <string.h>
#include <sys/types.h>

typedef ssize_t (*Sink)(void *, const char *, size_t);
struct Result { size_t done; int error; };

static struct Result write_all(Sink sink, void *context,
                               const char *data, size_t size) {
    size_t done = 0;
    while (done < size) {
        ssize_t n = sink(context, data + done, size - done);
        if (n < 0) {
            int error = errno;
            if (error == EINTR) continue;
            return (struct Result){done, error};
        }
        if (n == 0 || (size_t)n > size - done)
            return (struct Result){done, EIO};
        done += (size_t)n;
    }
    return (struct Result){done, 0};
}

struct Script {
    const int *steps;
    size_t length, calls, used;
    char observed[4];
};
static ssize_t scripted_write(void *context, const char *data, size_t size) {
    struct Script *s = context;
    size_t i = s->calls++;
    if (i >= s->length) { errno = EIO; return -1; }
    int step = s->steps[i];
    if (step < 0) {
        errno = step == -1 ? EINTR : EIO;
        return -1;
    }
    if ((size_t)step > size || (size_t)step > sizeof s->observed - s->used) {
        errno = EIO;
        return -1;
    }
    memcpy(s->observed + s->used, data, (size_t)step);
    s->used += (size_t)step;
    return step;
}
static void example(const char *label, const int *steps, size_t count) {
    struct Script s = {.steps = steps, .length = count};
    const char payload[] = "C17!";
    struct Result r = write_all(scripted_write, &s, payload, sizeof payload - 1);
    printf("%s done=%zu bytes=%.*s failed=%d calls=%zu\n",
           label, r.done, (int)s.used, s.observed, r.error != 0, s.calls);
}
int main(void) {
    const int interrupted[] = {1, -1, 2, 1};
    const int partial[] = {2, -2};
    const int zero[] = {0};
    example("interrupted", interrupted, sizeof interrupted / sizeof interrupted[0]);
    example("partial", partial, sizeof partial / sizeof partial[0]);
    example("zero", zero, sizeof zero / sizeof zero[0]);
    return 0;
}
