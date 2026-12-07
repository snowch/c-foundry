#include "gpu.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(expr) do { if (!(expr)) { \
    fprintf(stderr, "FAIL TinyDB optional GPU milestone:%d: %s\n", __LINE__, #expr); \
    exit(EXIT_FAILURE); \
} } while (0)

static int compare(const DbAnalyticsResult *a, const DbAnalyticsResult *b) {
    if (a->count != b->count || a->batch_count != b->batch_count ||
        a->sum != b->sum || a->min != b->min || a->max != b->max ||
        a->has_rows != b->has_rows) return 0;
    for (size_t i = 0; i < DB_CAPACITY; ++i)
        if (a->indices[i] != b->indices[i] || a->ids[i] != b->ids[i]) return 0;
    for (size_t i = 0; i < DB_COLUMN_BATCHES; ++i)
        if (a->masks[i] != b->masks[i]) return 0;
    return 1;
}

/* Independent oracle: iterate actual original rows (not batches, not device
 * words, not db_gpu_analytics). Separate F5 analytics must agree too. */
static DbAnalyticsResult expected(const DbTable *table, int lo, int hi) {
    DbAnalyticsResult result = {0};
    result.batch_count = (table->count + DB_COLUMN_LANES - 1u) / DB_COLUMN_LANES;
    for (size_t i = 0; i < table->count; ++i) {
        const DbRow *row = &table->rows[i];
        if (row->score < lo || row->score > hi) continue;
        result.masks[i / DB_COLUMN_LANES] |= 1u << (i % DB_COLUMN_LANES);
        result.indices[result.count] = i;
        result.ids[result.count++] = row->id;
        unsigned score = (unsigned)row->score;
        result.sum += score;
        if (!result.has_rows || score < result.min) result.min = score;
        if (!result.has_rows || score > result.max) result.max = score;
        result.has_rows = true;
    }
    return result;
}
static void assert_snapshot_unchanged(const DbColumnSnapshot *a, const DbColumnSnapshot *b) {
    CHECK(a->count == b->count);
    for (size_t i = 0; i < DB_CAPACITY; ++i) {
        CHECK(a->ids[i] == b->ids[i]); CHECK(a->scores[i] == b->scores[i]);
    }
}
static DbGpuResult verify(const DbColumnSnapshot *snapshot, const DbTable *original,
                          int lo, int hi, DbGpuBackend backend) {
    DbColumnSnapshot before = *snapshot;
    DbGpuResult result = {0};
    DbGpuStatus status = db_gpu_analytics(snapshot, lo, hi, backend, &result);
    if (status != DB_GPU_OK) {
        fprintf(stderr, "Backend %d status %d for n=%zu range=[%d,%d]\n",
                backend, status, snapshot->count, lo, hi);
    }
    CHECK(status == DB_GPU_OK);
    CHECK(result.backend == backend);
    CHECK(result.dispatched == (backend == DB_GPU_CUDA && snapshot->count != 0));
    DbAnalyticsResult want = expected(original, lo, hi);
    DbAnalyticsResult prior = {0};
    CHECK(db_column_analytics(snapshot, lo, hi, DB_COLUMN_PORTABLE, &prior) == DB_OK);
    CHECK(compare(&prior, &want));
    CHECK(compare(&result.analytics, &want));
    assert_snapshot_unchanged(&before, snapshot);
    return result;
}
static void all_lengths(DbGpuBackend backend) {
    DbApp app;
    db_init(&app.table);
    /* IDs intentionally differ from positions and sort order. Scores cover
     * zero, 100, duplicates and boundaries on both sides of each batch. */
    const int scores[DB_CAPACITY] = {0, 20, 80, 100, 20, 81, 19, 70,
                                    50, 99, 1, 51, 100, 0, 50, 80};
    for (size_t n = 0; n <= DB_CAPACITY; ++n) {
        DbColumnSnapshot snapshot = {0};
        CHECK(db_column_snapshot(&app.table, &snapshot) == DB_OK);
        CHECK(snapshot.count == n);
        for (size_t i = 0; i < n; ++i) {
            CHECK(snapshot.ids[i] == app.table.rows[i].id);
            CHECK(snapshot.scores[i] == scores[i]);
        }
        verify(&snapshot, &app.table, 20, 80, backend);
        if (n != DB_CAPACITY)
            CHECK(db_insert(&app.table, 500 - (int)(17*n), "row", scores[n]) == DB_OK);
        else {
            const int bounds[][2] = {{0,0}, {100,100}, {0,100}, {51,51},
                                     {50,50}, {1,1}, {99,99}, {7,7}};
            for (size_t k = 0; k < sizeof bounds / sizeof bounds[0]; ++k)
                verify(&snapshot, &app.table, bounds[k][0], bounds[k][1], backend);
        }
    }
}
static void extremes(DbGpuBackend backend) {
    DbTable table;
    db_init(&table);
    for (size_t i=0; i<DB_CAPACITY; ++i)
        CHECK(db_insert(&table, (int)i+1, "max", 100) == DB_OK);
    DbColumnSnapshot snapshot = {0};
    CHECK(db_column_snapshot(&table, &snapshot) == DB_OK);
    DbGpuResult all = verify(&snapshot, &table, 100, 100, backend);
    CHECK(all.analytics.count == 16 && all.analytics.sum == 1600 &&
          all.analytics.min == 100 && all.analytics.max == 100);
    DbGpuResult none = verify(&snapshot, &table, 0, 0, backend);
    CHECK(!none.analytics.has_rows && none.analytics.count == 0 &&
          none.analytics.sum == 0 && none.analytics.min == 0 && none.analytics.max == 0);
    CHECK(db_update(&table, 1, "zero", 0) == DB_OK);
    CHECK(db_column_snapshot(&table, &snapshot) == DB_OK);
    DbGpuResult zero = verify(&snapshot, &table, 0, 0, backend);
    CHECK(zero.analytics.has_rows && zero.analytics.count == 1 &&
          zero.analytics.sum == 0 && zero.analytics.min == 0 && zero.analytics.max == 0);
}

static void full_batch_masks(DbGpuBackend backend) {
    /* Four independent calls cover all 16 four-row masks. Each batch has
     * selected score 50 and unselected score 100. */
    for (unsigned first=0; first<16; first+=4) {
        DbTable table;
        db_init(&table);
        for (size_t i=0; i<DB_CAPACITY; ++i) {
            unsigned mask = first + (unsigned)(i / DB_COLUMN_LANES);
            int score = (mask & (1u << (i % DB_COLUMN_LANES))) ? 50 : 100;
            CHECK(db_insert(&table, 99-(int)i, "mask", score) == DB_OK);
        }
        DbColumnSnapshot s = {0};
        CHECK(db_column_snapshot(&table, &s) == DB_OK);
        DbGpuResult r = verify(&s, &table, 50, 50, backend);
        for (size_t k=0; k<DB_COLUMN_BATCHES; ++k)
            CHECK(r.analytics.masks[k] == first+k);
    }
}

static void old_and_fresh(DbGpuBackend backend) {
    DbApp app;
    db_init(&app.table);
    const int ids[] = {17,3,91,8,21,13,4};
    const int scores[] = {70,20,20,99,100,0,50};
    for (size_t i = 0; i < sizeof ids / sizeof ids[0]; ++i)
        CHECK(db_insert(&app.table, ids[i], "owner", scores[i]) == DB_OK);
    DbTable before = app.table;
    DbColumnSnapshot old = {0};
    CHECK(db_column_snapshot(&app.table, &old) == DB_OK);
    CHECK(db_update(&app.table, 17, "updated", 0) == DB_OK);
    CHECK(db_delete(&app.table, 3) == DB_OK);
    CHECK(db_insert(&app.table, 14, "new", 60) == DB_OK);

    DbGpuResult result = verify(&old, &before, 20, 70, backend);
    CHECK(result.analytics.count == 4 && result.analytics.batch_count == 2);
    CHECK(result.analytics.masks[0] == 7 && result.analytics.masks[1] == 4);
    CHECK(result.analytics.indices[0] == 0 && result.analytics.indices[1] == 1 &&
          result.analytics.indices[2] == 2 && result.analytics.indices[3] == 6);
    CHECK(result.analytics.ids[0] == 17 && result.analytics.ids[1] == 3 &&
          result.analytics.ids[2] == 91 && result.analytics.ids[3] == 4);
    CHECK(result.analytics.sum == 160 && result.analytics.min == 20 &&
          result.analytics.max == 70 && result.analytics.has_rows);

    CHECK(db_app_gpu_analytics(&app, 20, 70, backend, &result) == DB_GPU_OK);
    CHECK(result.backend == backend && result.dispatched == (backend == DB_GPU_CUDA));
    CHECK(result.analytics.count == 3 && result.analytics.batch_count == 2);
    CHECK(result.analytics.masks[0] == 2 && result.analytics.masks[1] == 6);
    CHECK(result.analytics.indices[0] == 1 && result.analytics.indices[1] == 5 &&
          result.analytics.indices[2] == 6);
    CHECK(result.analytics.ids[0] == 91 && result.analytics.ids[1] == 4 &&
          result.analytics.ids[2] == 14);
    CHECK(result.analytics.sum == 130 && result.analytics.min == 20 &&
          result.analytics.max == 60 && result.analytics.has_rows);
    DbAnalyticsResult want = expected(&app.table, 20, 70);
    CHECK(compare(&result.analytics, &want));
    CHECK(app.table.count == 7);
    CHECK(app.table.rows[0].id == 17 && app.table.rows[0].score == 0);
}

/* Curriculum fixture with a three-batch tail and edited equality range. */
static void nine_rows(DbGpuBackend backend) {
    DbApp app;
    db_init(&app.table);
    const int ids[] = {30,10,50,20,40,60,70,80,90};
    const int scores[] = {90,20,90,0,100,80,79,85,80};
    for (size_t i=0; i<sizeof ids/sizeof ids[0]; ++i)
        CHECK(db_insert(&app.table, ids[i], "lesson", scores[i]) == DB_OK);
    DbTable before = app.table;
    DbColumnSnapshot old = {0};
    CHECK(db_column_snapshot(&app.table, &old) == DB_OK);
    CHECK(db_update(&app.table, 10, "changed", 88) == DB_OK);
    DbGpuResult r = verify(&old, &before, 80, 90, backend);
    CHECK(r.analytics.count == 5 && r.analytics.sum == 425 &&
          r.analytics.min == 80 && r.analytics.max == 90 && r.analytics.has_rows);
    CHECK(r.analytics.masks[0] == 5 && r.analytics.masks[1] == 10 &&
          r.analytics.masks[2] == 1 && r.analytics.batch_count == 3);
    const int expected_ids[] = {30,50,60,80,90};
    const size_t expected_positions[] = {0,2,5,7,8};
    for (size_t i=0; i<5; ++i) {
        CHECK(r.analytics.ids[i] == expected_ids[i]);
        CHECK(r.analytics.indices[i] == expected_positions[i]);
    }
    r = verify(&old, &before, 80, 80, backend);
    CHECK(r.analytics.count == 2 && r.analytics.sum == 160 &&
          r.analytics.min == 80 && r.analytics.max == 80);
    CHECK(r.analytics.masks[0] == 0 && r.analytics.masks[1] == 2 &&
          r.analytics.masks[2] == 1);
    CHECK(r.analytics.ids[0] == 60 && r.analytics.ids[1] == 90 &&
          r.analytics.indices[0] == 5 && r.analytics.indices[1] == 8);
    CHECK(db_app_gpu_analytics(&app, 80, 90, backend, &r) == DB_GPU_OK);
    DbAnalyticsResult want = expected(&app.table, 80, 90);
    CHECK(compare(&r.analytics, &want));
    CHECK(r.analytics.count == 6 && r.analytics.sum == 513 &&
          r.analytics.masks[0] == 7 && r.analytics.masks[1] == 10 &&
          r.analytics.masks[2] == 1);
}

/* Output sentinel is an ordinary initialized result; byte comparisons on
 * its object representation test no publication (never compare padding for
 * semantic equality of distinct results). */
static void errors(DbGpuBackend backend, int unavailable) {
    DbColumnSnapshot snapshot = {.count = 2, .ids = {9,4}, .scores = {0,100}};
    DbGpuResult out = {.backend = DB_GPU_CPU_C, .dispatched = false,
                       .analytics = {.count=1, .ids={123}, .has_rows=true, .sum=77}};
    unsigned char saved[sizeof out];
    memcpy(saved, &out, sizeof out);
#define INVALID(call) do { CHECK((call) == DB_GPU_INVALID); \
    CHECK(memcmp(saved, &out, sizeof out) == 0); } while (0)
    INVALID(db_gpu_analytics(NULL, 0, 100, backend, &out));
    INVALID(db_gpu_analytics(&snapshot, 0, 100, backend, NULL));
    INVALID(db_gpu_analytics(&snapshot, -1, 100, backend, &out));
    INVALID(db_gpu_analytics(&snapshot, 0, 101, backend, &out));
    INVALID(db_gpu_analytics(&snapshot, 90, 10, backend, &out));
    INVALID(db_gpu_analytics(&snapshot, 0, 100, (DbGpuBackend)99, &out));
    snapshot.count = SIZE_MAX;
    INVALID(db_gpu_analytics(&snapshot, 0, 100, backend, &out));
    snapshot.count = 2;
    snapshot.ids[1] = snapshot.ids[0];
    INVALID(db_gpu_analytics(&snapshot, 0, 100, backend, &out));
    snapshot.ids[1] = -1;
    INVALID(db_gpu_analytics(&snapshot, 0, 100, backend, &out));
    snapshot.ids[1] = 4;
    snapshot.scores[0] = -1;
    INVALID(db_gpu_analytics(&snapshot, 0, 100, backend, &out));
    snapshot.scores[0] = 101;
    INVALID(db_gpu_analytics(&snapshot, 0, 100, backend, &out));
    snapshot.scores[0] = 0;
    DbApp app;
    db_init(&app.table);
    CHECK(db_insert(&app.table, 5, "valid", 15) == DB_OK);
    app.table.rows[0].name[0] = '\0';
    INVALID(db_app_gpu_analytics(&app, 0, 100, backend, &out));
    INVALID(db_app_gpu_analytics(NULL, 0, 100, backend, &out));
    INVALID(db_app_gpu_analytics(&app, 0, 100, backend, NULL));
#undef INVALID
    if (unavailable) {
        CHECK(db_gpu_analytics(&snapshot, 0, 100, DB_GPU_CUDA, &out) == DB_GPU_UNAVAILABLE);
        CHECK(memcmp(saved, &out, sizeof out) == 0);
        snapshot.count = 0;
        CHECK(db_gpu_analytics(&snapshot, 0, 100, DB_GPU_CUDA, &out) == DB_GPU_UNAVAILABLE);
        CHECK(memcmp(saved, &out, sizeof out) == 0);
        /* An explicit separate fallback may now run the CPU C backend. */
        CHECK(db_gpu_analytics(&snapshot, 0, 100, DB_GPU_CPU_C, &out) == DB_GPU_OK);
        CHECK(out.backend == DB_GPU_CPU_C && !out.dispatched);
    }
}

int main(int argc, char **argv) {
    if (argc != 2 || (strcmp(argv[1], "--expect-unavailable") &&
                     strcmp(argv[1], "--require-cuda"))) {
        fprintf(stderr, "Usage: %s --expect-unavailable | --require-cuda\n", argv[0]);
        return EXIT_FAILURE;
    }
    all_lengths(DB_GPU_CPU_C);
    extremes(DB_GPU_CPU_C);
    full_batch_masks(DB_GPU_CPU_C);
    old_and_fresh(DB_GPU_CPU_C);
    nine_rows(DB_GPU_CPU_C);
    errors(DB_GPU_CPU_C, 0);
    if (!strcmp(argv[1], "--require-cuda")) {
        all_lengths(DB_GPU_CUDA);
        extremes(DB_GPU_CUDA);
        full_batch_masks(DB_GPU_CUDA);
        old_and_fresh(DB_GPU_CUDA);
        nine_rows(DB_GPU_CUDA);
        errors(DB_GPU_CUDA, 0);
        puts("PASS TinyDB optional GPU milestone: CPU + CUDA");
    } else {
        errors(DB_GPU_CUDA, 1);
        puts("PASS TinyDB optional GPU milestone: CPU + explicit unavailable");
    }
    return EXIT_SUCCESS;
}
