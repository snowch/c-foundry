#include <stdio.h>
#include <stdint.h>
#include <limits.h>
int main(void) {
    const size_t n=9;
    const int id_lo=20,id_hi=80,score_lo=80,score_hi=90;
    uintmax_t width=(uintmax_t)id_hi-(uintmax_t)id_lo+1;
    size_t id=width<n?(size_t)width:n;
    size_t score=(n*(size_t)(score_hi-score_lo+1)+100)/101;
    printf("ID estimate=%zu score estimate=%zu AUTO=%s\n",
        id,score,id<=score?"ID":"score");
    /* Positive full ID range is representable in uintmax_t. */
    width=(uintmax_t)INT_MAX-1+1;
    id=width<n?(size_t)width:n;
    printf("full domains: ID=%zu score=%zu AUTO=%s\n",id,n,id<=n?"ID":"score");
}
