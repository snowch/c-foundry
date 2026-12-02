/* POSIX mapping demonstration, not a TLB trace or a physical address probe. */
#if defined(__linux__)
#define _DEFAULT_SOURCE
#elif defined(__APPLE__)
#define _DARWIN_C_SOURCE
#endif
#include <stdio.h>

#if defined(__linux__) || defined(__APPLE__)
#include <stdint.h>
#include <sys/mman.h>
#include <unistd.h>
#ifndef FIRST
#define FIRST 17
#endif
_Static_assert(FIRST >= 0 && FIRST <= 255, "FIRST must fit an unsigned byte");

int main(void)
{
    const long page = sysconf(_SC_PAGESIZE);
    if (page < 2 || (uintmax_t)page > SIZE_MAX) {
        fputs("could not obtain a usable page size\n", stderr);
        return 1;
    }
    const size_t length = (size_t)page;
    void *mapping = mmap(NULL, length, PROT_READ | PROT_WRITE,
                         MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (mapping == MAP_FAILED) {
        perror("mmap");
        return 1;
    }

    unsigned char *bytes = mapping;
    bytes[0] = FIRST;
    bytes[length - 1] = 29;
    const unsigned first = bytes[0], last = bytes[length - 1];
    if (munmap(mapping, length) != 0) {
        perror("munmap");
        return 1;
    }
    printf("page bytes=%ld first=%u last=%u\n", page, first, last);
    return first != FIRST || last != 29;
}
#else
int main(void)
{
    puts("SKIP anonymous POSIX mapping example on this target");
    return 0;
}
#endif
