#define _POSIX_C_SOURCE 200809L
#include "queue.h"
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

int main(void) {
    WorkQueue q; init_work(&q);
    int caller = 7;
    if (!offer_work(&q, caller)) return 1;
    caller = 9;
    for (int i = 1; i < WORK_CAP; ++i)
        if (!offer_work(&q, i)) return 1;

    close_work(&q);
    bool rejected = !offer_work(&q, caller);
    printf("capacity=%d caller=%d closed_rejected=%d\n", WORK_CAP, caller, rejected);
    int copied = 77;
    bool accepted = take_work(&q, &copied);
    printf("copied=%d original_admitted=%d\n", copied, accepted);
    printf("remaining_ids=");
    int value; size_t drained = accepted ? 1 : 0;
    while (take_work(&q, &value)) {
        printf("%s%d", drained == 1 ? "" : ",", value);
        ++drained;
    }
    value = 77;
    bool preserved = !take_work(&q, &value) && value == 77;
    printf("\ndrained=%zu closed_empty_preserved=%d\n", drained, preserved);
    destroy_work(&q);
    return 0;
}
