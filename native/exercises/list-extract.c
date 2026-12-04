#include <stdio.h>
#include <stddef.h>

enum { MAX_NODES = 6 };
typedef struct Node {
    int value;
    unsigned label;
    struct Node *next;
} Node;

Node *detach_first(Node **head, int target) {
    (void)head; (void)target;
    // TODO: reconnect the slot that points to the first matching node.
    return NULL;
}

// Identify a returned/traversed pointer by its actual live object, not
// by a copied label. Never dereference a pointer outside this fixture.
static int identity(Node nodes[], int n, const Node *p) {
    if (p == NULL) return 0;
    for (int i = 0; i < n; ++i)
        if (p == &nodes[i]) return i + 1;
    return -1;
}

int main(void) {
    int n, target, original[MAX_NODES];
    Node nodes[MAX_NODES] = {0};
    if (scanf("%d %d", &n, &target) != 2 || n < 0 || n > MAX_NODES) return 1;
    for (int i = 0; i < n; ++i) {
        if (scanf("%d", &original[i]) != 1) return 1;
        nodes[i].value = original[i];
        nodes[i].label = (unsigned)i + 1;
        nodes[i].next = i + 1 < n ? &nodes[i + 1] : NULL;
    }
    Node *head = n ? &nodes[0] : NULL;
    Node *detached = detach_first(&head, target);
    int id = identity(nodes, n, detached);
    int valid = id >= 0, unchanged = 1, seen[MAX_NODES] = {0};
    int next_null = id == 0 || (id > 0 && nodes[id - 1].next == NULL);
    printf("detached=%d remaining=", id);
    int count = 0;
    for (Node *p = head; p != NULL;) {
        int at = identity(nodes, n, p);
        if (at <= 0 || seen[at - 1] || at == id || count >= n) {
            valid = 0;
            break;
        }
        seen[at - 1] = 1;
        printf("%s%d", count ? "," : "", at);
        ++count;
        p = nodes[at - 1].next;
    }
    if (!count) printf("-");
    for (int i = 0; i < n; ++i) {
        if (nodes[i].value != original[i] || nodes[i].label != (unsigned)i + 1)
            unchanged = 0;
        if (!seen[i] && i + 1 != id) valid = 0;
    }
    printf(" next_null=%d unchanged=%d valid=%d\n", next_null, unchanged, valid);
    return 0;
}
