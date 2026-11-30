#include <stdio.h>
#include <stdarg.h>

int format_label(char *restrict out, size_t capacity,
                 const char *restrict format, ...) {
    va_list args;
    va_start(args, format);
    int count = vsnprintf(out, capacity, format, args);
    va_end(args);
    return count;
}

int display(const char *format, ...) {
    va_list args;
    va_start(args, format);
    int count = vprintf(format, args);
    va_end(args);
    return count;
}

int main(void) {
    char label[8];
    const char name[] = "Ada";
    int count = format_label(label, sizeof label, "%s=%d", name, 7);
    printf("count=%d capacity=%zu\n", count, sizeof label);
    if (count < 0) {
        puts("format failed");
        return 1;
    }
    if ((size_t)count >= sizeof label) {
        puts("label did not fit");
        return 0;
    }
    if (display("label=%s\n", label) < 0) return 1;
    return 0;
}
