#include "gpu-group.h"
#ifdef DB_GPU_GROUP_HAVE_CUDA
#include "gpu-group-device.h"
#endif
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(e) do { if (!(e)) { fprintf(stderr, "GROUP FAIL:%d: %s\n", __LINE__, #e); \
                                    exit(EXIT_FAILURE); } } while (0)

static const int lower[] = {0, 50, 80};
static const int upper[] = {49, 79, 100};

/* Independent original-table oracle: three inclusive range scans, not
 * classifier logic, not column lanes or device words. */
static DbGpuGroup expected(const DbTable *table, size_t band) {
    DbGpuGroup want = {0};
    for (size_t i = 0; i < table->count; ++i) {
        const DbRow *row = &table->rows[i];
        if (row->score < lower[band] || row->score > upper[band]) continue;
        want.indices[want.count] = i;
        want.ids[want.count++] = row->id;
        unsigned score = (unsigned)row->score;
        if (!want.has_rows || score < want.min) want.min = score;
        if (!want.has_rows || score > want.max) want.max = score;
        want.sum += score;
        want.has_rows = true;
    }
    return want;
}
static void same_band(const DbGpuGroup *got, const DbGpuGroup *want) {
    CHECK(got->count == want->count);
    CHECK(got->sum == want->sum && got->min == want->min && got->max == want->max);
    CHECK(got->has_rows == want->has_rows);
    for (size_t i = 0; i < DB_CAPACITY; ++i) {
        CHECK(got->indices[i] == want->indices[i]);
        CHECK(got->ids[i] == want->ids[i]);
    }
}
static void compare(const DbGpuGroupResult *r, const DbTable *table,
                    DbGpuBackend backend) {
    CHECK(r->backend == backend);
    CHECK(r->dispatched == (backend == DB_GPU_CUDA && table->count > 0));
    size_t total = 0;
    unsigned sum = 0, actual_sum = 0;
    for (size_t g = 0; g < DB_GPU_GROUP_BANDS; ++g) {
        DbGpuGroup want = expected(table, g);
        same_band(&r->bands[g], &want);
        total += r->bands[g].count;
        sum += r->bands[g].sum;
    }
    for (size_t i = 0; i < table->count; ++i)
        actual_sum += (unsigned)table->rows[i].score;
    CHECK(total == table->count && sum == actual_sum);
}
static DbGpuGroupResult verify(const DbColumnSnapshot *s, const DbTable *table,
                               DbGpuBackend backend) {
    DbColumnSnapshot saved = *s;
    CHECK(s->count == table->count);
    for (size_t i = 0; i < s->count; ++i) {
        CHECK(s->ids[i] == table->rows[i].id);
        CHECK(s->scores[i] == table->rows[i].score);
    }
    DbGpuGroupResult result = {0};
    CHECK(db_gpu_group(s, backend, &result) == DB_GPU_OK);
    compare(&result, table, backend);
    /* Also check the actual prior F5 portable range-analytics checkpoint.
     * The original-table oracle above remains independent of both modules. */
    for (size_t g = 0; g < DB_GPU_GROUP_BANDS; ++g) {
        DbAnalyticsResult prior = {0};
        CHECK(db_column_analytics(s, lower[g], upper[g], DB_COLUMN_PORTABLE, &prior) == DB_OK);
        DbGpuGroup want = {0};
        want.count = prior.count;
        want.sum = prior.sum;
        want.min = prior.min;
        want.max = prior.max;
        want.has_rows = prior.has_rows;
        for (size_t i = 0; i < DB_CAPACITY; ++i) {
            want.indices[i] = prior.indices[i];
            want.ids[i] = prior.ids[i];
        }
        same_band(&result.bands[g], &want);
    }
    CHECK(saved.count == s->count);
    for (size_t i = 0; i < DB_CAPACITY; ++i) {
        CHECK(saved.ids[i] == s->ids[i]);
        CHECK(saved.scores[i] == s->scores[i]);
    }
    return result;
}
static void all_lengths(DbGpuBackend backend) {
    DbTable table;
    db_init(&table);
    const int scores[] = {49,50,79,80,0,100,49,50,80,79,1,99,51,78,0,100};
    for (size_t n = 0; n <= DB_CAPACITY; ++n) {
        DbColumnSnapshot s = {0};
        CHECK(db_column_snapshot(&table, &s) == DB_OK);
        /* Deliberately poison unused lanes: capacity is not logical count. */
        for (size_t i = n; i < DB_CAPACITY; ++i) {
            s.ids[i] = -1;
            s.scores[i] = 999;
        }
        verify(&s, &table, backend);
        if (n < DB_CAPACITY)
            CHECK(db_insert(&table, 701 - (int)(n * 17), "band", scores[n]) == DB_OK);
    }
}
static void extremes(DbGpuBackend backend) {
    const int scores[] = {0, 50, 100};
    for (size_t g = 0; g < DB_GPU_GROUP_BANDS; ++g) {
        DbTable t;
        db_init(&t);
        for (size_t i = 0; i < DB_CAPACITY; ++i)
            CHECK(db_insert(&t, (int)i+1, "extreme", scores[g]) == DB_OK);
        DbColumnSnapshot s = {0};
        CHECK(db_column_snapshot(&t, &s) == DB_OK);
        DbGpuGroupResult r = verify(&s, &t, backend);
        CHECK(r.bands[g].count == 16);
        CHECK(r.bands[g].sum == 16u * (unsigned)scores[g]);
        CHECK(r.bands[g].min == (unsigned)scores[g] &&
              r.bands[g].max == (unsigned)scores[g] && r.bands[g].has_rows);
    }
}
/* All 3^4 assignments of four logical lanes to three groups. Four
 * independent batch patterns per full table, with final repeat padding. */
static void all_patterns(DbGpuBackend backend) {
    const int scores[] = {20,70,90};
    for (unsigned start = 0; start < 81; start += 4) {
        DbTable t;
        db_init(&t);
        for (unsigned i = 0; i < DB_CAPACITY; ++i) {
            unsigned pattern = (start + i / 4u) % 81u;
            for (unsigned lane = 0; lane < i % 4u; ++lane) pattern /= 3u;
            CHECK(db_insert(&t, 100 - (int)i, "pattern", scores[pattern % 3u]) == DB_OK);
        }
        DbColumnSnapshot s = {0};
        CHECK(db_column_snapshot(&t, &s) == DB_OK);
        verify(&s, &t, backend);
    }
}
static void old_and_fresh(DbGpuBackend backend) {
    DbApp app;
    db_init(&app.table);
    const int ids[] = {30,10,50,20,40,60,70,80,90};
    const int scores[] = {90,20,90,0,100,80,79,85,80};
    for (size_t i = 0; i < sizeof ids / sizeof ids[0]; ++i)
        CHECK(db_insert(&app.table, ids[i], "lesson", scores[i]) == DB_OK);
    DbTable before = app.table;
    DbColumnSnapshot old = {0};
    CHECK(db_column_snapshot(&app.table, &old) == DB_OK);
    CHECK(db_update(&app.table, 10, "changed", 88) == DB_OK);
    CHECK(db_delete(&app.table, 50) == DB_OK);
    CHECK(db_insert(&app.table, 15, "new", 50) == DB_OK);
    DbGpuGroupResult r = verify(&old, &before, backend);
    CHECK(r.bands[0].count == 2 && r.bands[0].sum == 20 &&
          r.bands[0].min == 0 && r.bands[0].max == 20);
    CHECK(r.bands[1].count == 1 && r.bands[1].ids[0] == 70 &&
          r.bands[1].indices[0] == 6 && r.bands[1].sum == 79);
    CHECK(r.bands[2].count == 6 && r.bands[2].sum == 525 &&
          r.bands[2].min == 80 && r.bands[2].max == 100);
    const int high_ids[] = {30,50,40,60,80,90};
    const size_t high_indices[] = {0,2,4,5,7,8};
    for (size_t i = 0; i < 6; ++i) {
        CHECK(r.bands[2].ids[i] == high_ids[i]);
        CHECK(r.bands[2].indices[i] == high_indices[i]);
    }

    CHECK(db_app_gpu_group(&app, backend, &r) == DB_GPU_OK);
    compare(&r, &app.table, backend);
    CHECK(r.bands[0].count == 1 && r.bands[0].ids[0] == 20 &&
          r.bands[0].sum == 0 && r.bands[0].has_rows);
    CHECK(r.bands[1].count == 2 && r.bands[1].ids[0] == 70 &&
          r.bands[1].ids[1] == 15 && r.bands[1].indices[0] == 5 &&
          r.bands[1].indices[1] == 8 && r.bands[1].sum == 129);
    CHECK(r.bands[2].count == 6 && r.bands[2].sum == 523);
    CHECK(before.rows[1].score == 20 && old.scores[1] == 20);
    CHECK(app.table.rows[1].score == 88);
}
static void errors(DbGpuBackend backend, int unavailable) {
    DbColumnSnapshot s = {.count = 2, .ids = {17,9}, .scores = {0,100}};
    DbGpuGroupResult out = {.backend=DB_GPU_CPU_C,
        .bands={{.count=1,.indices={7},.ids={321},.sum=12,.has_rows=true}}};
    unsigned char saved[sizeof out];
    memcpy(saved, &out, sizeof saved);
#define INVALID(call) do { CHECK((call) == DB_GPU_INVALID); \
                           CHECK(memcmp(saved, &out, sizeof out) == 0); } while (0)
    INVALID(db_gpu_group(NULL, backend, &out));
    INVALID(db_gpu_group(&s, backend, NULL));
    INVALID(db_gpu_group(&s, (DbGpuBackend)99, &out));
    s.count = SIZE_MAX;
    INVALID(db_gpu_group(&s, backend, &out));
    s.count = 2;
    s.ids[0] = 0;
    INVALID(db_gpu_group(&s, backend, &out));
    s.ids[0] = -3;
    INVALID(db_gpu_group(&s, backend, &out));
    s.ids[0] = s.ids[1];
    INVALID(db_gpu_group(&s, backend, &out));
    s.ids[0] = 17;
    s.scores[0] = -1;
    INVALID(db_gpu_group(&s, backend, &out));
    s.scores[0] = 101;
    INVALID(db_gpu_group(&s, backend, &out));
    s.scores[0] = 0;
    DbApp app;
    db_init(&app.table);
    CHECK(db_insert(&app.table, 9, "valid", 79) == DB_OK);
    INVALID(db_app_gpu_group(NULL, backend, &out));
    INVALID(db_app_gpu_group(&app, backend, NULL));
    app.table.rows[0].name[0] = '\0';
    INVALID(db_app_gpu_group(&app, backend, &out));
#undef INVALID
    if (unavailable) {
        CHECK(db_gpu_group(&s, DB_GPU_CUDA, &out) == DB_GPU_UNAVAILABLE);
        CHECK(memcmp(saved, &out, sizeof out) == 0);
        s.count = 0;
        CHECK(db_gpu_group(&s, DB_GPU_CUDA, &out) == DB_GPU_UNAVAILABLE);
        CHECK(memcmp(saved, &out, sizeof out) == 0);
        CHECK(db_gpu_group(&s, DB_GPU_CPU_C, &out) == DB_GPU_OK);
        CHECK(!out.dispatched && out.backend == DB_GPU_CPU_C);
    }
}
#ifdef DB_GPU_GROUP_HAVE_CUDA
/* Actual bridge argument rejection before a device request. This is not
 * a launch claim; the following CUDA cases verify nonempty dispatch. */
static void device_bad_args(void) {
    int32_t scores[] = {20, 80};
    uint32_t words[3 * DB_GROUP_DEVICE_WORDS] = {123};
    uint32_t saved[3 * DB_GROUP_DEVICE_WORDS];
    memcpy(saved, words, sizeof words);
    CHECK(db_gpu_cuda_group_batches(NULL, 2, words) == DB_GROUP_DEVICE_FAILURE);
    CHECK(db_gpu_cuda_group_batches(scores, 2, NULL) == DB_GROUP_DEVICE_FAILURE);
    CHECK(db_gpu_cuda_group_batches(scores, 0, words) == DB_GROUP_DEVICE_FAILURE);
    CHECK(db_gpu_cuda_group_batches(scores, 17, words) == DB_GROUP_DEVICE_FAILURE);
    scores[1] = -1;
    CHECK(db_gpu_cuda_group_batches(scores, 2, words) == DB_GROUP_DEVICE_FAILURE);
    scores[1] = 101;
    CHECK(db_gpu_cuda_group_batches(scores, 2, words) == DB_GROUP_DEVICE_FAILURE);
    CHECK(memcmp(saved, words, sizeof words) == 0);
}
#endif
static void exercise(DbGpuBackend backend) {
    all_lengths(backend);
    extremes(backend);
    all_patterns(backend);
    old_and_fresh(backend);
    errors(backend, 0);
}
int main(int argc, char **argv) {
    if (argc != 2 || (strcmp(argv[1], "--expect-unavailable") &&
                     strcmp(argv[1], "--require-cuda"))) {
        fprintf(stderr, "Usage: %s --expect-unavailable | --require-cuda\n", argv[0]);
        return EXIT_FAILURE;
    }
    exercise(DB_GPU_CPU_C);
    if (!strcmp(argv[1], "--require-cuda")) {
#ifdef DB_GPU_GROUP_HAVE_CUDA
        device_bad_args();
#endif
        exercise(DB_GPU_CUDA);
        puts("PASS TinyDB grouped GPU: CPU + CUDA");
    } else {
        errors(DB_GPU_CUDA, 1);
        puts("PASS TinyDB grouped GPU: CPU + explicit unavailable");
    }
    return EXIT_SUCCESS;
}
