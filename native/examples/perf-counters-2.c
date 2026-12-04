#include <stdio.h>
#include <stdbool.h>
#include <stddef.h>
enum { SCAN, PARSE, PLAN, LEAVES };
typedef struct { unsigned leaf[LEAVES], inclusive; } Counts;
static bool summarize(const unsigned *samples, size_t n, Counts *out) {
    Counts c = {{0,0,0},0};
    if (n > 100) return false;
    for (size_t i=0;i<n;++i) {
        if (samples[i]>=LEAVES) return false;
        ++c.leaf[samples[i]];
        ++c.inclusive;
    }
    *out=c;
    return true;
}
int main(void) {
    const unsigned samples[]={SCAN,PARSE,SCAN,PLAN,SCAN,PARSE};
    Counts c;
    if (!summarize(samples,6,&c)) return 1;
    printf("synthetic leaves scan=%u parse=%u plan=%u\n",
           c.leaf[SCAN],c.leaf[PARSE],c.leaf[PLAN]);
    printf("root inclusive=%u\n",c.inclusive);
    const unsigned bad[]={SCAN,LEAVES};
    bool ok=summarize(bad,2,&c);
    printf("invalid=%d retained=%u\n",ok,c.inclusive);
    return 0;
}
