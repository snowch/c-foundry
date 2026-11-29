#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(call) do { \
    int error = (call); \
    if (error) { fprintf(stderr, "pthread error %d\n", error); exit(1); } \
} while (0)

typedef enum { NOT_RUN, OK, FORMAT_ERROR, WRITE_ERROR } Status;

typedef struct {
    unsigned id, value;
    char message[32];             // Each worker owns its own array.
    size_t capacity;               // Logical limit within the owned array.
    FILE *log;                    // Both workers share this stream.
    pthread_mutex_t *gate;
    Status status;
} Job;

static void *worker(void *arg) {
    Job *job = arg;
    if (job->capacity == 0 || job->capacity > sizeof job->message) {
        job->status = FORMAT_ERROR;
        return NULL;
    }
    int n = snprintf(job->message, job->capacity,
                     "id=%u value=%u", job->id, job->value);
    if (n < 0 || (size_t)n >= job->capacity) {
        job->status = FORMAT_ERROR;
        return NULL;              // No record is written after truncation.
    }

    CHECK(pthread_mutex_lock(job->gate));
    // Keep the whole record together, not just each library call.
    int written = fputs("log ", job->log) != EOF &&
                  fputs(job->message, job->log) != EOF &&
                  fputc('\n', job->log) != EOF;
    CHECK(pthread_mutex_unlock(job->gate));
    job->status = written ? OK : WRITE_ERROR;
    return NULL;
}

int main(void) {
    FILE *log = tmpfile();
    if (!log) { perror("tmpfile"); return 1; }
    pthread_mutex_t gate;
    CHECK(pthread_mutex_init(&gate, NULL));
    Job jobs[] = {
        { .id = 1, .value = 42, .log = log, .gate = &gate },
        { .id = 2, .value = 90, .log = log, .gate = &gate }
    };
    size_t capacity = 32;
    pthread_t threads[2];
    for (size_t i = 0; i < 2; ++i) {
        jobs[i].capacity = capacity;
        CHECK(pthread_create(&threads[i], NULL, worker, &jobs[i]));
    }
    for (size_t i = 0; i < 2; ++i)
        CHECK(pthread_join(threads[i], NULL));

    unsigned accepted = (jobs[0].status == OK) + (jobs[1].status == OK);
    unsigned records = 0;
    int failed = fflush(log) == EOF || fseek(log, 0, SEEK_SET) != 0;
    char line[64];
    while (!failed && fgets(line, sizeof line, log)) {
        if (!strchr(line, '\n') || fputs(line, stdout) == EOF) {
            failed = 1;
            break;
        }
        ++records;
    }
    if (ferror(log)) failed = 1;
    if (fclose(log) == EOF) failed = 1;
    CHECK(pthread_mutex_destroy(&gate));
    if (failed) { fputs("log inspection failed\n", stderr); return 1; }
    if (printf("accepted=%u records=%u\n", accepted, records) < 0)
        return 1;
    return accepted == 2 && records == 2 ? 0 : 1;
}
