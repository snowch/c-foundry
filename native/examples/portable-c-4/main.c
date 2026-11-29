#include "sink.h"
#include <stdio.h>
#include <string.h>

typedef struct { unsigned char bytes[4]; size_t written; size_t capacity; } TestSink;
static bool limited_write(void *context, const unsigned char *bytes, size_t size) {
    TestSink *target = context;
    size_t take = size < target->capacity ? size : target->capacity;
    memcpy(target->bytes, bytes, take);
    target->written = take;
    return take == size;
}

int main(void) {
    FILE *file = tmpfile();
    if (!file) return 1;
    ByteSink sink = {file_write, file};
    int ok = emit_header(&sink) && fflush(file) == 0 && fseek(file, 0, SEEK_SET) == 0;
    unsigned char bytes[4];
    size_t n = ok ? fread(bytes, 1, sizeof bytes, file) : 0;
    if (fclose(file) != 0) ok = 0;
    const unsigned char expected[] = {0x54, 0x44, 0x42, 0x31};
    if (!ok || n != sizeof bytes || memcmp(bytes, expected, sizeof expected) != 0) return 1;
    printf("portable_bytes=%zu\n", n);
    TestSink none = {{0}, 0, 0}, partial = {{0}, 0, 2};
    ByteSink denied = {limited_write, &none}, short_sink = {limited_write, &partial};
    bool denied_ok = emit_header(&denied), short_ok = emit_header(&short_sink);
    printf("denied=%d denied_bytes=%zu short_rejected=%d short_bytes=%zu prefix_ok=%d\n",
           !denied_ok, none.written, !short_ok, partial.written,
           memcmp(partial.bytes, expected, partial.written) == 0);
    return 0;
}
