#include <stdio.h>
#include "layout.h"

int main(void)
{
    const struct row rows[] = {
        {7, 11, 1},
        {8, 22, 0},
        {9, 33, 1}
    };
    printf("row size=%zu alignment=%zu int_alignment=%zu array_size=%zu\n",
           sizeof(struct row), _Alignof(struct row), _Alignof(int), sizeof rows);
    printf("tag offset=%zu size=%zu; value offset=%zu size=%zu; active offset=%zu size=%zu\n",
           offsetof(struct row, tag), sizeof rows[0].tag,
           offsetof(struct row, value), sizeof rows[0].value,
           offsetof(struct row, active), sizeof rows[0].active);
    for (size_t i = 0; i < sizeof rows / sizeof rows[0]; ++i)
        printf("row %zu: tag=%u value=%d active=%u\n", i,
               (unsigned int)rows[i].tag, row_value(rows, i), row_active(rows, i));
    return 0;
}
