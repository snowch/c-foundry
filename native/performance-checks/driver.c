#ifdef PERF_POSIX_CLOCK
#define _POSIX_C_SOURCE 200809L
#endif
#include "scan.h"
#include <errno.h>
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#ifdef PERF_POSIX_CLOCK
#include <time.h>
static bool ns(struct timespec stamp, uint64_t *out) {
    if (stamp.tv_nsec < 0 || stamp.tv_nsec >= 1000000000L) return false;
    uintmax_t sec = (uintmax_t)stamp.tv_sec;
    if (sec > (UINT64_MAX - (uint64_t)stamp.tv_nsec) / UINT64_C(1000000000)) return false;
    *out = (uint64_t)sec * UINT64_C(1000000000) + (uint64_t)stamp.tv_nsec;
    return true;
}
static bool read_clock(uint64_t *out) {
    struct timespec stamp;
    return clock_gettime(CLOCK_MONOTONIC,&stamp)==0 && ns(stamp,out);
}
#endif
static bool parse(const char *s, size_t limit, size_t *out) {
    if (!s || *s < '0' || *s > '9') return false;
    char *end;
    errno = 0;
    uintmax_t n = strtoumax(s,&end,10);
    if (errno || *end || n > limit) return false;
    *out = (size_t)n;
    return true;
}
static const char *const names[] = {"row","column","tile"};
/* The normal admission bound is unchanged; the explicitly selected host
   sweep build admits up to 64 MiB of uint32_t storage. */
#ifdef PERF_SWEEP
#define DIM_LIMIT 4096
#define ELEMENT_LIMIT 16777216
#else
#define DIM_LIMIT 2048
#define ELEMENT_LIMIT 1000000
#endif
int main(int argc, char **argv) {
    size_t rows,cols,seed,reps,banks=1;
#ifdef PERF_SWEEP
    if (argc==6 && (!parse(argv[5],3,&banks) || !banks)) {
        fputs("invalid bank count\n",stderr); return 2;
    }
    bool argc_ok=argc==5 || argc==6;
#else
    bool argc_ok=argc==5;
#endif
    if (!argc_ok || !parse(argv[1],DIM_LIMIT,&rows) || !parse(argv[2],DIM_LIMIT,&cols) ||
        !parse(argv[3],96,&seed) || !parse(argv[4],21,&reps) || !reps ||
        (cols && rows > SIZE_MAX/cols)) {
        fputs("invalid dimensions, seed or repetitions\n",stderr); return 2;
    }
    size_t n=rows*cols;
    if (n>ELEMENT_LIMIT/banks || n>SIZE_MAX/sizeof(uint32_t)/banks) {
        fputs("input too large\n",stderr); return 2;
    }
    uint32_t *a=n?malloc(n*banks*sizeof(*a)):NULL;
    if (n && !a) { fputs("allocation failed\n",stderr); return 2; }
    uint64_t expected[3]={0};
    /* Distinct initialized seeds prevent a wrong-bank scan from sharing the
       expected result by construction on the chosen sweep extents. */
    for(size_t bank=0;bank<banks;++bank){
        uint32_t *values=n?a+bank*n:NULL;
        for(size_t i=0;i<n;++i){
            values[i]=(uint32_t)((i+seed+bank)%97);
            expected[bank]+=values[i];
        }
    }
    /* Warm-up results checked separately, no measurements or sample output. */
    for(size_t bank=0;bank<banks;++bank){
        const uint32_t *values=n?a+bank*n:NULL;
        for(size_t k=0;k<3;++k){
            ScanResult r;
            if(!scan(values,rows,cols,16,32,(ScanOrder)k,&r)||r.sum!=expected[bank]||r.visits!=n){
                free(a); fputs("warm-up mismatch\n",stderr); return 1;
            }
        }
    }
#ifdef PERF_POSIX_CLOCK
    struct timespec resolution;
    uint64_t resolution_ns;
    if(clock_getres(CLOCK_MONOTONIC,&resolution)!=0 || !ns(resolution,&resolution_ns)){
        free(a); fputs("clock unavailable\n",stderr); return 3;
    }
    printf("clock=CLOCK_MONOTONIC resolution_ns=%" PRIu64 "\n",resolution_ns);
#else
    puts("clock=none count-only");
#endif
#ifdef PERF_SWEEP
    printf("allocation_bytes=%zu bank_count=%zu rows=%zu cols=%zu seed=%zu repetitions=%zu\n",
           n*banks*sizeof *a,banks,rows,cols,seed,reps);
#endif
    for(size_t trial=0;trial<reps;++trial){
        size_t bank=trial%banks;
        const uint32_t *values=n?a+bank*n:NULL;
        for(size_t k=0;k<3;++k){
            /* Rotate all three trial positions; never change the input between scans. */
            size_t index=(trial+k)%3;
            ScanResult result;
#ifdef PERF_POSIX_CLOCK
            uint64_t start,end;
            if(!read_clock(&start)){free(a);fputs("clock read failed\n",stderr);return 3;}
#endif
            bool ok=scan(values,rows,cols,16,32,(ScanOrder)index,&result);
#ifdef PERF_POSIX_CLOCK
            if(!read_clock(&end)||end<start){free(a);fputs("invalid clock interval\n",stderr);return 3;}
#endif
            if(!ok||result.sum!=expected[bank]||result.visits!=n){
                free(a); fputs("result mismatch\n",stderr); return 1;
            }
            printf("trial=%zu order=%s visits=%zu checksum=%" PRIu64,trial,names[index],result.visits,result.sum);
#ifdef PERF_SWEEP
            printf(" bank=%zu",bank);
#endif
#ifdef PERF_POSIX_CLOCK
            printf(" elapsed_ns=%" PRIu64,end-start);
#endif
            putchar('\n');
        }
    }
    free(a);
    return 0;
}
