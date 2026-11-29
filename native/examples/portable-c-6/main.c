#include <stdio.h>
#include <string.h>

static int format_path(char *out, size_t capacity, const char *directory, const char *name) {
    int required = snprintf(NULL, 0, "%s/%s", directory, name);
    if (required < 0 || (size_t)required >= capacity) return 0;
    int n = snprintf(out, capacity, "%s/%s", directory, name);
    return n == required;
}
int main(void) {
    char path[32];
    if (!format_path(path, sizeof path, "data", "people.tdb")) return 1;
    char short_path[4];
    int rejected = !format_path(short_path, sizeof short_path, "data", "people.tdb");
    printf("path=%s truncated_rejected=%d names_differ=%d\n", path, rejected, strcmp("Data.tdb", "data.tdb") != 0);
    return 0;
}
