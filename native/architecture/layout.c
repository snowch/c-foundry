#include "layout.h"

/* Caller supplies an initialized row at an in-bounds index. */
int row_value(const struct row *rows, size_t index)
{
    return rows[index].value;
}

unsigned int row_active(const struct row *rows, size_t index)
{
    return rows[index].active;
}
