#include <errno.h>
#include <stdio.h>
#include <string.h>

static int close_failed(FILE *file, const char *operation, int saved) {
    // The caller saved the primary error before cleanup.
    if (fclose(file) == EOF) perror("cleanup fclose");
    if (saved != 0)
        fprintf(stderr, "%s: %s\n", operation, strerror(saved));
    else
        fprintf(stderr, "%s failed (no error number supplied)\n", operation);
    return 1;
}

int main(void) {
    FILE *file = tmpfile();
    if (!file) { perror("open stream"); return 1; }
    errno = 0; // Distinguish an absent fputs error number from a stale one.
    if (fputs("Ada\n", file) == EOF)
        return close_failed(file, "fputs", errno);
    if (fflush(file) == EOF)
        return close_failed(file, "fflush", errno);
    if (fseek(file, 0, SEEK_SET) != 0)
        return close_failed(file, "fseek", errno);
    char line[16];
    if (!fgets(line, sizeof line, file)) {
        int saved = errno;
        if (ferror(file)) return close_failed(file, "fgets", saved);
        fputs("unexpected EOF\n", stderr);
        if (fclose(file) == EOF) perror("fclose");
        return 1;
    }
    if (printf("%s", line) < 0)
        return close_failed(file, "printf", errno);
    if (fclose(file) == EOF) { perror("fclose"); return 1; }
    return 0;
}
