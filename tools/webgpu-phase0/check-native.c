/* Independent native oracle for the C host, not a WebGPU implementation. */
#include <assert.h>
#include <stdint.h>
#include <stdio.h>

int plan(uint32_t count);
uint32_t check(void);
const uint32_t *reference_address(void);
static uint32_t submitted;
static uint32_t corrupt;
static uint32_t calls;

#ifndef CASE_EDITED
#define CASE_EDITED 0
#endif
static uint32_t oracle(uint32_t i)
{
    if (i == 1u)
        return CASE_EDITED ? UINT32_C(4294967294) : 1u;
    if (CASE_EDITED)
        return 9u + 19u * i + 2u * i * i;
    return 4u + 3u * i;
}

/* A synthetic readback for this CPU-only unit test. Never used by the browser. */
int gpu_submit(const uint32_t *a, const uint32_t *b, uint32_t *out, uint32_t count)
{
    ++calls;
    assert(count == submitted);
    for (uint32_t i = 0; i < count; ++i) {
        assert(a[i] == (i == 1u ? UINT32_MAX : (CASE_EDITED ? 9u : 3u) + i));
        assert(b[i] == (i == 1u ? 2u : 2u * i + 1u));
        out[i] = oracle(i);
    }
    if (corrupt)
        out[count / 2u] ^= 1u;
    return 0;
}

int main(void)
{
    const uint32_t counts[] = {0, 3, 9, 32, 257};
    for (unsigned j = 0; j < sizeof counts / sizeof counts[0]; ++j) {
        submitted = counts[j];
        corrupt = 0;
        assert(plan(submitted) == 0);
        assert(check() == 0);
        for (uint32_t i = 0; i < submitted; ++i)
            assert(reference_address()[i] == oracle(i));
        if (submitted) {
            corrupt = 1;
            assert(plan(submitted) == 0);
            assert(check() == submitted / 2u + 1u);
        }
    }
    uint32_t before = calls;
    assert(plan(258) != 0 && calls == before);
    printf("CPU-only C oracle: %s; exact values and interior corruption detected\n",
           CASE_EDITED ? "edited multiply" : "starter add");
    return 0;
}
