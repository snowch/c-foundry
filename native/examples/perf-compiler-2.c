#include <stdint.h>
#include <inttypes.h>
#include <stddef.h>
#include <stdio.h>
enum { N = 257 * 129 };
int main(void) {
    static uint32_t values[N];
    const unsigned seed = 0;
    for (size_t i = 0; i < N; ++i) values[i] = (uint32_t)((i + seed) % 97);
    uint64_t sum = 0;
    for (size_t i = 0; i < N; ++i) sum += values[i];
    printf("seed=%u visits=%zu sum=%" PRIu64 "\n", seed, (size_t)N, sum);
    return 0;
}
