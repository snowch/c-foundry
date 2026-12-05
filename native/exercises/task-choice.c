#include <stdbool.h>
#include <stdio.h>

enum { MAX_TASKS = 6 };
typedef struct {
    int id, priority;
    unsigned sequence;
    bool active;
} Task;

bool choose_task(const Task tasks[], unsigned count, Task *out) {
    (void)tasks; (void)count; (void)out;
    // TODO: select among active tasks; copy only the winning record.
    return false;
}

static bool same(Task a, Task b) {
    return a.id == b.id && a.priority == b.priority &&
           a.sequence == b.sequence && a.active == b.active;
}

int main(void) {
    int n;
    Task tasks[MAX_TASKS] = {0}, saved[MAX_TASKS] = {0};
    if (scanf("%d", &n) != 1 || n < 0 || n > MAX_TASKS) return 1;
    for (int i = 0; i < n; ++i) {
        int id, priority, sequence, active;
        if (scanf("%d %d %d %d", &id, &priority, &sequence, &active) != 4 ||
            id <= 0 || sequence < 0 || sequence > 100 ||
            (active != 0 && active != 1)) return 1;
        for (int j = 0; j < i; ++j)
            if (tasks[j].id == id || tasks[j].sequence == (unsigned)sequence) return 1;
        tasks[i] = (Task){id, priority, (unsigned)sequence, active != 0};
        saved[i] = tasks[i];
    }
    Task out = {-999, 999, 101, false}, sentinel = out;
    bool found = choose_task(tasks, (unsigned)n, &out);
    bool unchanged = true;
    for (int i = 0; i < n; ++i)
        if (!same(tasks[i], saved[i])) unchanged = false;
    printf("found=%d id=%d priority=%d sequence=%u active=%d input_unchanged=%d rejected_unchanged=%d\n",
           found, out.id, out.priority, out.sequence, out.active, unchanged,
           found || same(out, sentinel));
    return 0;
}
