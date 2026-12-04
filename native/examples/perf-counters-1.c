#include <stdio.h>
#include <stdbool.h>
static bool ratio(unsigned count, unsigned denominator, double *out) {
    if (!denominator) return false;
    *out = (double)count / denominator;
    return true;
}
int main(void) {
    double value = 99;
    bool ok = ratio(120,60,&value);
    printf("illustrative IPC=%d value=%.2f\n",ok,value);
    ok = ratio(45,3,&value);
    printf("events per unit=%d value=%.2f\n",ok,value);
    ok = ratio(120,0,&value);
    printf("zero denominator=%d retained=%.2f\n",ok,value);
    return 0;
}
