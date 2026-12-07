#define _POSIX_C_SOURCE 200809L
#include <dlfcn.h>
#include <stdio.h>
#include <string.h>
#include "version.h"

typedef unsigned (*VersionFn)(void);
int main(int argc, char **argv) {
    if (argc != 2 && argc != 3) return 2;
    /* The caller supplies the exact path to the library built in this lab. */
    void *handle = dlopen(argv[1], RTLD_NOW | RTLD_LOCAL);
    if (!handle) { fprintf(stderr, "open refused: %s\n", dlerror()); return 3; }
    int status = 4;
    (void)dlerror(); /* clear previous error before symbol lookup */
    const char *symbol = argc == 3 ? "sample_missing" : "sample_abi_version";
    void *raw = dlsym(handle, symbol);
    const char *error = dlerror();
    if (error || !raw) {
        fputs("symbol refused\n", stderr);
        goto done;
    }
    /* POSIX specifies this conversion; GNU-compatible __extension__
       suppresses the ISO C pedantic diagnostic for this one expression. */
    VersionFn version = __extension__ (VersionFn)raw;
    unsigned abi = version();
    if (abi != SAMPLE_ABI) {
        fprintf(stderr, "ABI refused: %u\n", abi);
        status = 5;
        goto done;
    }
    printf("loaded ABI %u\n", abi);
    status = 0;
done:
    if (dlclose(handle) != 0) return 6;
    return status;
}
