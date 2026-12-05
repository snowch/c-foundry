/* Editable C17 host. This is a narrow experimental bridge, not webgpu.h. */
#include <stdint.h>

#define CAPACITY 257u
#define SEED UINT32_C(3)
#define REFERENCE_OPERATION 0u /* 0 = add, 1 = multiply */

extern int gpu_submit(const uint32_t *a, const uint32_t *b,
                      uint32_t *result, uint32_t count);
extern void reference(const uint32_t *a, const uint32_t *b,
                      uint32_t *result, uint32_t count, uint32_t operation);

static uint32_t a[CAPACITY], b[CAPACITY], output[CAPACITY], expect[CAPACITY];
static uint32_t active_count;

int plan(uint32_t count)
{
    if (count > CAPACITY || REFERENCE_OPERATION > 1u)
        return 1;
    active_count = count;
    for (uint32_t i = 0; i < count; ++i) {
        a[i] = SEED + i;
        b[i] = 2u * i + 1u;
    }
    if (count > 1u) {
        a[1] = UINT32_MAX;
        b[1] = 2u; /* deliberately exercise unsigned wrap */
    }
    reference(a, b, expect, count, REFERENCE_OPERATION);
    /* Copies are owned by JS after this call. GPU completion is asynchronous. */
    return gpu_submit(a, b, output, count);
}

/* Used after readback; return zero for success, or first mismatch + 1. */
uint32_t check(void)
{
    for (uint32_t i = 0; i < active_count; ++i)
        if (output[i] != expect[i])
            return i + 1u;
    return 0u;
}

/* The worker reads these bytes for the reference display, not GPU execution. */
const uint32_t *reference_address(void)
{
    return expect;
}
