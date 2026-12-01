#include "planner.h"
#include "planner-index-observer.h"
#include "persistence.h"
#include "query.h"
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(condition) do { if (!(condition)) { \
    fprintf(stderr, "FAIL line %d: %s\n", __LINE__, #condition); \
    exit(EXIT_FAILURE); } } while (0)

static const char full_name[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcde";

static void equal_row(const DbRow *actual, const DbRow *expected) {
    CHECK(actual->id == expected->id);
    CHECK(actual->score == expected->score);
    CHECK(strcmp(actual->name, expected->name) == 0);
}

static void prepare(const int *ids, size_t count, const char *name,
                    DbTable *loaded, DbPager *pager) {
    DbTable input;
    db_init(&input);
    for (size_t i = 0; i < count; ++i) {
        char sql[100];
        const int n = snprintf(sql, sizeof sql, "INSERT INTO people VALUES (%d, '%s', %zu);",
                               ids[i], name, i + 10);
        CHECK(n > 0 && (size_t)n < sizeof sql);
        DbQuery query;
        CHECK(db_parse(sql, &query) == DB_OK);
        CHECK(db_execute(&input, &query, NULL) == DB_OK);
    }
    db_init(loaded);
    CHECK(db_save(&input, "planner-fixture.tdb") == FILE_OK);
    CHECK(db_load(loaded, "planner-fixture.tdb") == FILE_OK);
    CHECK(remove("planner-fixture.tdb") == 0);
    CHECK(loaded->count == count);
    for (size_t i = 0; i < count; ++i) {
        const DbRow expected = {.id = ids[i], .score = (int)i + 10};
        CHECK(loaded->rows[i].id == expected.id);
        CHECK(loaded->rows[i].score == expected.score);
        CHECK(strcmp(loaded->rows[i].name, name) == 0);
    }
    CHECK(db_pack_pages(loaded, pager) == PAGER_OK);
}

static void build(const int *ids, size_t count, DbTable *source, DbIndex *index) {
    DbPager snapshot;
    prepare(ids, count, full_name, source, &snapshot);
    CHECK(db_index_build(&snapshot, index) == DB_OK);
}

/* The observer counts actual API entry calls, not planner-owned counters. */
static void observed_path(DbPlanMode method, int lo, int hi) {
    const PlannerIndexObservation observed = planner_index_observation();
    CHECK(observed.find_calls == (method == DB_PLAN_INDEX && lo == hi ? 1u : 0u));
    CHECK(observed.range_calls == (method == DB_PLAN_INDEX && lo != hi ? 1u : 0u));
    if (method == DB_PLAN_INDEX) {
        CHECK(observed.lo == lo && observed.hi == hi);
    }
}

static void compare(const DbIndex *index, const DbTable *table, int lo, int hi,
                    DbPlanMode mode, DbPlanMode expected_method) {
    DbPlan plan;
    CHECK(db_plan_create(index, lo, hi, mode, &plan) == DB_OK);
    CHECK(plan.method == expected_method);
    DbIndexRows rows;
    DbPlanCounts counts;
    planner_index_observation_reset();
    CHECK(db_plan_execute(&plan, index, &rows, &counts) == DB_OK);
    observed_path(expected_method, lo, hi);
    size_t count = 0;
    int previous = 0;
    for (;;) {
        const DbRow *next = NULL;
        for (size_t i = 0; i < table->count; ++i) {
            const DbRow *row = &table->rows[i];
            if (row->id >= lo && row->id <= hi && row->id > previous &&
                (!next || row->id < next->id))
                next = row;
        }
        if (!next) break;
        CHECK(count < rows.count);
        equal_row(&rows.rows[count++], next);
        previous = next->id;
    }
    CHECK(rows.count == count);
    CHECK(counts.rows_returned == count);
    CHECK(counts.scan_rows == (expected_method == DB_PLAN_SCAN ? table->count : 0));
    CHECK(counts.index_calls == (expected_method == DB_PLAN_INDEX ? 1u : 0u));
}

static void retained(const DbIndexRows *rows, const DbPlanCounts *counts) {
    const DbRow sentinel = {123, "Retained", 99};
    CHECK(rows->count == 1);
    equal_row(&rows->rows[0], &sentinel);
    CHECK(counts->scan_rows == 77 && counts->index_calls == 88 && counts->rows_returned == 99);
}

int main(void) {
    DbTable table;
    DbIndex index;
    DbPlan plan;
    build(NULL, 0, &table, &index);
    CHECK(db_plan_create(&index, 1, 1, DB_PLAN_AUTO, &plan) == DB_OK);
    CHECK(plan.method == DB_PLAN_SCAN && plan.scan_estimate == 0 && plan.index_estimate == 4);
    compare(&index, &table, 1, 1, DB_PLAN_INDEX, DB_PLAN_INDEX);
    compare(&index, &table, 1, 10, DB_PLAN_SCAN, DB_PLAN_SCAN);

    const int insertion[] = {30, 10, 50, 20, 40, 60, 5, 45, 35};
    build(insertion, 9, &table, &index);
    CHECK(index.count == 3);
    CHECK(db_plan_create(&index, 30, 30, DB_PLAN_AUTO, &plan) == DB_OK);
    CHECK(plan.method == DB_PLAN_INDEX && plan.scan_estimate == 9 && plan.index_estimate == 8);
    compare(&index, &table, 30, 30, DB_PLAN_AUTO, DB_PLAN_INDEX);
    CHECK(db_plan_create(&index, 30, 31, DB_PLAN_AUTO, &plan) == DB_OK);
    CHECK(plan.method == DB_PLAN_SCAN && plan.scan_estimate == 9 && plan.index_estimate == 9);
    compare(&index, &table, 30, 31, DB_PLAN_AUTO, DB_PLAN_SCAN);
    CHECK(db_plan_create(&index, 20, 50, DB_PLAN_AUTO, &plan) == DB_OK);
    CHECK(plan.method == DB_PLAN_SCAN && plan.scan_estimate == 9 && plan.index_estimate == 16);
    compare(&index, &table, 20, 50, DB_PLAN_SCAN, DB_PLAN_SCAN);
    compare(&index, &table, 20, 50, DB_PLAN_INDEX, DB_PLAN_INDEX);
    const int expected[] = {20, 30, 35, 40, 45, 50};
    DbIndexRows rows;
    DbPlanCounts counts;
    planner_index_observation_reset();
    CHECK(db_plan_execute(&plan, &index, &rows, &counts) == DB_OK);
    observed_path(DB_PLAN_SCAN, 20, 50);
    CHECK(rows.count == sizeof expected / sizeof expected[0]);
    for (size_t i = 0; i < rows.count; ++i) CHECK(rows.rows[i].id == expected[i]);
    compare(&index, &table, 21, 45, DB_PLAN_SCAN, DB_PLAN_SCAN);
    compare(&index, &table, 21, 45, DB_PLAN_INDEX, DB_PLAN_INDEX);
    compare(&index, &table, 42, 42, DB_PLAN_INDEX, DB_PLAN_INDEX);
    compare(&index, &table, 42, 42, DB_PLAN_SCAN, DB_PLAN_SCAN);
    compare(&index, &table, 61, 70, DB_PLAN_INDEX, DB_PLAN_INDEX);
    puts("PASS independent estimates 9/8, 9/9, 9/16; ordered keys and outer counts");

    const DbPlan saved = plan;
    CHECK(db_plan_create(&index, 0, 50, DB_PLAN_AUTO, &plan) == DB_INVALID);
    CHECK(db_plan_create(&index, -1, 50, DB_PLAN_SCAN, &plan) == DB_INVALID);
    CHECK(db_plan_create(&index, 50, 20, DB_PLAN_INDEX, &plan) == DB_INVALID);
    CHECK(db_plan_create(&index, 20, 50, (DbPlanMode)99, &plan) == DB_INVALID);
    CHECK(db_plan_create(NULL, 20, 50, DB_PLAN_AUTO, &plan) == DB_INVALID);
    CHECK(plan.lo == saved.lo && plan.hi == saved.hi && plan.method == saved.method);
    CHECK(plan.scan_estimate == saved.scan_estimate && plan.index_estimate == saved.index_estimate);
    CHECK(plan.snapshot.count == saved.snapshot.count);
    for (size_t i = 0; i < plan.snapshot.count; ++i)
        CHECK(memcmp(plan.snapshot.pages[i].bytes, saved.snapshot.pages[i].bytes, DB_PAGE_BYTES) == 0);

    DbIndex changed;
    DbTable changed_table = table;
    CHECK(db_update(&changed_table, 30, "BCDEFGHIJKLMNOPQRSTUVWXYZabcdef", 80) == DB_OK);
    DbPager newer;
    CHECK(db_pack_pages(&changed_table, &newer) == PAGER_OK);
    CHECK(db_index_build(&newer, &changed) == DB_OK);
    CHECK(changed.snapshot.count == index.snapshot.count);
    rows = (DbIndexRows){.rows = {{123, "Retained", 99}}, .count = 1};
    counts = (DbPlanCounts){77, 88, 99};
    planner_index_observation_reset();
    CHECK(db_plan_execute(&plan, &changed, &rows, &counts) == DB_INVALID);
    observed_path(DB_PLAN_SCAN, 0, 0);
    retained(&rows, &counts);
    DbPlan point;
    CHECK(db_plan_create(&index, 30, 30, DB_PLAN_INDEX, &point) == DB_OK);
    planner_index_observation_reset();
    CHECK(db_plan_execute(&point, &changed, &rows, &counts) == DB_INVALID);
    observed_path(DB_PLAN_SCAN, 0, 0);
    retained(&rows, &counts);
    planner_index_observation_reset();
    CHECK(db_plan_execute(NULL, &index, &rows, &counts) == DB_INVALID);
    observed_path(DB_PLAN_SCAN, 0, 0);
    retained(&rows, &counts);
    const DbIndex copy = index;
    planner_index_observation_reset();
    CHECK(db_plan_execute(&plan, &copy, &rows, &counts) == DB_OK);
    observed_path(DB_PLAN_SCAN, 20, 50);
    CHECK(rows.count == 6 && rows.rows[1].id == 30 && rows.rows[1].score == 10);
    rows.rows[1].name[0] = 'Z';
    planner_index_observation_reset();
    CHECK(db_plan_execute(&plan, &copy, &rows, &counts) == DB_OK);
    observed_path(DB_PLAN_SCAN, 20, 50);
    CHECK(strcmp(rows.rows[1].name, full_name) == 0);
    compare(&changed, &changed_table, 30, 30, DB_PLAN_INDEX, DB_PLAN_INDEX);
    puts("PASS invalid/stale plan preserves outputs; copied original snapshot still works");

    int reverse[DB_CAPACITY];
    for (int i = 0; i < DB_CAPACITY; ++i) reverse[i] = DB_CAPACITY - i;
    build(reverse, DB_CAPACITY, &table, &index);
    compare(&index, &table, 1, INT_MAX, DB_PLAN_SCAN, DB_PLAN_SCAN);
    compare(&index, &table, 1, INT_MAX, DB_PLAN_INDEX, DB_PLAN_INDEX);
    compare(&index, &table, 16, 16, DB_PLAN_INDEX, DB_PLAN_INDEX);
#if INT_MAX >= 65537L
    const int wide[] = {1, 2, 3, 4, 65537};
    build(wide, 5, &table, &index);
    compare(&index, &table, 65537, 65537, DB_PLAN_INDEX, DB_PLAN_INDEX);
    compare(&index, &table, 4, 65537, DB_PLAN_SCAN, DB_PLAN_SCAN);
    compare(&index, &table, 4, 65537, DB_PLAN_INDEX, DB_PLAN_INDEX);
#endif
    puts("PASS empty, maximum, boundary and representable wide-key snapshots");
    puts("PASS independent observed point/range calls, no scan or stale calls");
    puts("PASS TinyDB checkpoint 6: snapshot-bound planning and copied ordered results");
    return EXIT_SUCCESS;
}
