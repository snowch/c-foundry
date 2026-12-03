#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <inttypes.h>

struct row { int32_t id; unsigned char score; };
int main(void) {
    const struct row rows[] = {{30,90},{10,20},{50,90}};
    int32_t ids[3];
    unsigned char scores[3];
    for (size_t i = 0; i < 3; ++i) {
        ids[i] = rows[i].id;
        scores[i] = rows[i].score;
    }
#ifdef REPORT_LAYOUT
    printf("row=%zu score offset=%zu column stride=%zu\n",
           sizeof(struct row), offsetof(struct row, score), sizeof scores[0]);
#endif
    for (size_t i = 0; i < 3; ++i)
        printf("%" PRId32 ":%u%s", ids[i], (unsigned)scores[i], i==2?"\n":" ");
    printf("row stride equals sizeof row: %d\n",
           sizeof rows / 3 == sizeof(struct row));
    return 0;
}
