/* Test driver for independent, ordinary file-format compatibility fixtures. */
#include "portable.h"
#include <inttypes.h>
#include <stdio.h>
#include <string.h>

int main(int argc, char **argv) {
    if (argc != 2) return 1;
    FILE *file = fopen(argv[1], "rb");
    if (!file) return 1;
    unsigned char input[8 + 128 * 40 + 1];
    size_t size = fread(input, 1, sizeof input, file);
    bool read_ok = !ferror(file) && feof(file);
    if (fclose(file) != 0 || !read_ok) return 1;
    PortTable live; memset(&live, 0, sizeof live);
    live.count = 1;
    live.rows[0].id = 99; strcpy(live.rows[0].name, "Keep"); live.rows[0].score = 17;
    if (!port_decode(input, size, &live)) {
        bool preserved = live.count == 1 && live.rows[0].id == 99 &&
            strcmp(live.rows[0].name, "Keep") == 0 && live.rows[0].score == 17;
        printf("rejected preserved=%d\n", preserved);
        return preserved ? 2 : 1;
    }
    printf("accepted count=%zu\n", live.count);
    for (size_t i = 0; i < live.count; ++i)
        printf("%" PRIu32 " | %s | %" PRIu32 "\n",
               live.rows[i].id, live.rows[i].name, live.rows[i].score);
    return 0;
}
