#include <locale.h>
#include <stdio.h>

int main(void) {
    /* Select a numeric locale before doing any work or starting threads. */
    const char *requested = "C";
    if (setlocale(LC_NUMERIC, requested) == NULL) {
        puts("requested locale unavailable");
        return 0;
    }

    const double value = 12.5;
    char text[32];
    int n = snprintf(text, sizeof text, "reading=%.2f", value);
    if (n < 0 || (size_t)n >= sizeof text) return 1;

    const struct lconv *format = localeconv();
    printf("radix=%s\n", format->decimal_point);
    printf("%s\ncount=%d\n", text, n);
    return 0;
}
