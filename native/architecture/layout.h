#ifndef FOUNDRY_LAYOUT_H
#define FOUNDRY_LAYOUT_H
#include <stddef.h>
struct row {
    unsigned char tag;
    int value;
    unsigned char active;
};
int row_value(const struct row *rows, size_t index);
unsigned int row_active(const struct row *rows, size_t index);
#endif
