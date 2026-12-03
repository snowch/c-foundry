#include <stdio.h>
#include <stddef.h>
static size_t select_rows(const int *scores, size_t n, int limit, size_t *pos) {
    size_t count = 0;
    for (size_t i = 0; i < n; ++i)
        if (scores[i] >= limit) pos[count++] = i;
    return count;
}
static int gather(const int *ids, const int *scores,
                  size_t n, const size_t *pos, size_t count) {
    for (size_t j = 0; j < count; ++j)
        if (pos[j] >= n) return 0;
    int sum = 0;
    printf("ids:");
    for (size_t j = 0; j < count; ++j) {
        printf(" %d", ids[pos[j]]);
        sum += scores[pos[j]];
    }
    printf(" count=%zu sum=%d\n", count, sum);
    return 1;
}
int main(void) {
    const int ids[] = {30,10,50,20,40,60,70,80,90};
    const int scores[] = {90,20,90,0,100,80,79,85,80};
    size_t pos[9];
    const int limit = 80;
    size_t count = select_rows(scores, 9, limit, pos);
    if (!gather(ids,scores,9,pos,count)) return 1;
    if (!gather(ids,scores,0,pos,0)) return 1;
    const size_t invalid[] = {9};
    printf("invalid rejected=%d\n", !gather(ids,scores,9,invalid,1));
    return 0;
}
