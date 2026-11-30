#define _POSIX_C_SOURCE 200809L
#include "queue.h"
#include "table.h"
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "thread error %d\n", error); exit(1); } \
} while (0)

enum { REQUESTS = 4 };
typedef struct { unsigned request; Row row; } Request;
typedef struct { bool processed; Status result; bool logged; } Reply;
typedef struct {
    WorkQueue *queue;
    const Request *requests;   /* Immutable until all three workers have joined. */
    FILE *log;                 /* Only the owner writes while workers run. */
    size_t capacity;           /* Immutable logical bound for the owner's message. */
    Table table;               /* Only the owner accesses this during execution. */
    Reply replies[REQUESTS];    /* Copied results, read by main after join. */
} Service;
typedef struct { Service *service; int first; bool admitted; } Client;

static const char *status_name(Status result) {
    switch (result) {
    case OK: return "OK";
    case DUPLICATE: return "DUPLICATE";
    case FULL: return "FULL";
    case INVALID: return "INVALID";
    case MISSING: return "MISSING";
    }
    return "UNKNOWN";
}

static void *submit(void *arg) {
    Client *client = arg;
    /* The existing queue copies the integer slot index, not the row itself.
       Both referenced Request objects remain immutable and alive. */
    client->admitted = offer_work(client->service->queue, client->first) &&
                       offer_work(client->service->queue, client->first + 1);
    return NULL;
}

static void *owner(void *arg) {
    Service *s = arg;
    int slot;
    while (take_work(s->queue, &slot)) {
        if (slot < 0 || slot >= REQUESTS || s->replies[slot].processed)
            exit(1);
        const Request *request = &s->requests[slot];
        Status result = insert_row(&s->table, request->row);
        char message[64];       /* Owner-only storage, not a shared array. */
        int n = snprintf(message, s->capacity,
                         "request=%u row=%" PRIu32 " status=%s",
                         request->request, request->row.id, status_name(result));
        bool logged = false;
        if (n >= 0 && (size_t)n < s->capacity) {
            /* Owner serializes the whole record, not just each library call.
               I/O failure can still leave a partial record. */
            logged = fputs("log ", s->log) != EOF &&
                     fputs(message, s->log) != EOF &&
                     fputc('\n', s->log) != EOF;
        }
        /* Record-formatting failure does not undo the in-memory operation. */
        s->replies[slot] = (Reply){true, result, logged};
    }
    return NULL;
}

int main(void) {
    const Request requests[REQUESTS] = {
        {1, {1, "Ada", 90}}, {2, {1, "Other", 0}},
        {3, {2, "Grace", 80}}, {4, {2, "Other", 0}}
    };
    size_t capacity = 64;       /* Try a smaller logical capacity. */
    if (capacity == 0 || capacity > 64) return 1;
    FILE *log = tmpfile();
    if (!log) return 1;
    WorkQueue queue;
    init_work(&queue);
    Service s = {.queue=&queue, .requests=requests, .log=log, .capacity=capacity};
    Client clients[] = {{&s, 0, false}, {&s, 2, false}};
    pthread_t writer, producers[2];
    CHECK(pthread_create(&writer, NULL, owner, &s));
    for (size_t i = 0; i < 2; ++i)
        CHECK(pthread_create(&producers[i], NULL, submit, &clients[i]));
    for (size_t i = 0; i < 2; ++i)
        CHECK(pthread_join(producers[i], NULL));
    close_work(&queue);
    CHECK(pthread_join(writer, NULL));

    bool ok = clients[0].admitted && clients[1].admitted;
    size_t records = 0;
    if (fflush(log) != 0 || fseek(log, 0, SEEK_SET) != 0) ok = false;
    char line[96];
    while (ok && fgets(line, sizeof line, log)) {
        if (fputs(line, stdout) == EOF) ok = false;
        ++records;
    }
    if (ferror(log)) ok = false;
    if (fclose(log) != 0) ok = false;
    for (size_t i = 0; i < REQUESTS; ++i) {
        Reply reply = s.replies[i];
        if (!reply.processed) ok = false;
        if (printf("reply=%u result=%s logged=%d\n", requests[i].request,
                   status_name(reply.result), reply.logged) < 0) ok = false;
    }
    for (size_t i = 0; i < s.table.count; ++i) {
        Row row = s.table.rows[i];
        if (printf("row=%" PRIu32 " name=%s score=%" PRIu32 "\n",
                   row.id, row.name, row.score) < 0) ok = false;
    }
    if (printf("rows=%zu records=%zu\n", s.table.count, records) < 0) ok = false;
    destroy_work(&queue);
    return ok ? 0 : 1;
}
