// Independent caller: compare actual live object addresses before traversal.
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
typedef struct Node { int value; unsigned label; struct Node *next; } Node;
extern Node *detach_first(Node **head, int target);

static bool expect(const int values[], int n, int target, int detached,
                   const int remaining[], int count) {
    Node nodes[6] = {0};
    for (int i = 0; i < n; ++i) {
        nodes[i].value = values[i]; nodes[i].label = (unsigned)i + 11;
        nodes[i].next = i + 1 < n ? &nodes[i+1] : NULL;
    }
    Node *head = n ? nodes : NULL;
    Node *actual = detach_first(&head, target);
    if (actual != (detached < 0 ? NULL : &nodes[detached])) return false;
    if (detached >= 0 && nodes[detached].next != NULL) return false;
    for (int i = 0; i < count; ++i) {
        if (head != &nodes[remaining[i]]) return false;
        head = nodes[remaining[i]].next;
    }
    if (head != NULL) return false;
    for (int i = 0; i < n; ++i)
        if (nodes[i].value != values[i] || nodes[i].label != (unsigned)i + 11) return false;
    return true;
}
int main(void) {
    const int a[]={11,4,4,-2,4}, rest[]={0,2,3,4}, head[]={1,2,3,4};
    const int b[]={5,-3,0}, tail[]={0,1}, all[]={0,1,2};
    const int c[]={9};
    if (!expect(a,5,4,1,rest,4) || !expect(a,5,11,0,head,4) ||
        !expect(b,3,0,2,tail,2) || !expect(c,1,9,0,NULL,0) ||
        !expect(b,3,99,-1,all,3) || !expect(NULL,0,99,-1,NULL,0)) {
        fputs("identity/order/preservation mismatch\n",stderr);return 1;
    }
    puts("PASS independent list address identity, bounded order and borrowed lifetime contract");
    return 0;
}
