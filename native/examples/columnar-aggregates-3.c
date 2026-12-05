#include <stdio.h>
#include <stdint.h>
int main(void) {
    const size_t rows=9,selected=5;
    const int hi=90;
    const size_t calls=hi<100?2:1;
    printf("rows=%zu filter_calls=%zu logical_threshold_tests=%zu\n",
           rows,calls,rows*calls);
    printf("mask_intersections=%zu lane_checks=%zu reductions=%zu\n",
           (rows+3)/4,rows,selected);
    printf("payload_elements=%zu\n",2*rows);
}
