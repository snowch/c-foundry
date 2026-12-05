/* Independent scalar C reference, compiled alongside the editable host. */
#include <stdint.h>

void reference(const uint32_t *a, const uint32_t *b,
               uint32_t *result, uint32_t count, uint32_t operation)
{
    if (operation == 0u) {
        for (uint32_t i = 0; i < count; ++i)
            result[i] = (uint32_t)((uint64_t)a[i] + (uint64_t)b[i]);
    } else {
        for (uint32_t i = 0; i < count; ++i)
            result[i] = (uint32_t)((uint64_t)a[i] * (uint64_t)b[i]);
    }
}
