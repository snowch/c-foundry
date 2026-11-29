#include <stddef.h>

/* values points to a live array of initialized int objects; index is in bounds. */
int read_index(const int *values, size_t index) {
    return values[index];
}
