#include "planner.h"
#include <stdint.h>
#include <string.h>

static int valid_bounds(int lo, int hi) {
    return lo > 0 && hi >= lo;
}

static int same_snapshot(const DbPager *a, const DbPager *b) {
    if (a->count != b->count || a->count > DB_PAGE_LIMIT) return 0;
    for (size_t i = 0; i < a->count; ++i)
        if (memcmp(a->pages[i].bytes, b->pages[i].bytes, DB_PAGE_BYTES) != 0)
            return 0;
    return 1;
}

DbStatus db_plan_create(const DbIndex *index, int lo, int hi,
                        DbPlanMode mode, DbPlan *out) {
    if (!index || !out || !valid_bounds(lo, hi) ||
        (mode != DB_PLAN_AUTO && mode != DB_PLAN_SCAN && mode != DB_PLAN_INDEX) ||
        index->count > DB_INDEX_LEAF_LIMIT)
        return DB_INVALID;
    DbTable decoded;
    db_init(&decoded);
    if (db_unpack_pages(&index->snapshot, &decoded) != PAGER_OK)
        return DB_INVALID;
    const uintmax_t width = (uintmax_t)hi - (uintmax_t)lo + 1;
    const size_t possible = width < decoded.count ? (size_t)width : decoded.count;
    DbPlan plan = {
        .method = mode,
        .lo = lo, .hi = hi,
        .scan_estimate = decoded.count,
        .index_estimate = index->count + DB_INDEX_LEAF_KEYS + possible,
        .snapshot = index->snapshot
    };
    if (mode == DB_PLAN_AUTO)
        plan.method = plan.index_estimate < plan.scan_estimate ? DB_PLAN_INDEX : DB_PLAN_SCAN;
    *out = plan;
    return DB_OK;
}

static void append_ordered(DbIndexRows *rows, DbRow row) {
    size_t at = rows->count;
    while (at && rows->rows[at - 1].id > row.id) {
        rows->rows[at] = rows->rows[at - 1];
        --at;
    }
    rows->rows[at] = row;
    ++rows->count;
}

DbStatus db_plan_execute(const DbPlan *plan, const DbIndex *index,
                         DbIndexRows *out, DbPlanCounts *counts) {
    if (!plan || !index || !out || !counts ||
        !valid_bounds(plan->lo, plan->hi) ||
        (plan->method != DB_PLAN_SCAN && plan->method != DB_PLAN_INDEX) ||
        !same_snapshot(&plan->snapshot, &index->snapshot))
        return DB_INVALID;
    DbTable decoded;
    db_init(&decoded);
    if (db_unpack_pages(&index->snapshot, &decoded) != PAGER_OK)
        return DB_INVALID;
    DbIndexRows rows = {0};
    DbPlanCounts work = {0};
    if (plan->method == DB_PLAN_SCAN) {
        for (size_t i = 0; i < decoded.count; ++i) {
            ++work.scan_rows;
            const DbRow row = decoded.rows[i];
            if (row.id >= plan->lo && row.id <= plan->hi)
                append_ordered(&rows, row);
        }
    } else {
        work.index_calls = 1;
        if (plan->lo == plan->hi) {
            DbStatus status = db_index_find(index, plan->lo, &rows.rows[0]);
            if (status == DB_OK) rows.count = 1;
            else if (status != DB_NOT_FOUND) return status;
        } else {
            DbStatus status = db_index_range(index, plan->lo, plan->hi, &rows);
            if (status != DB_OK) return status;
        }
    }
    work.rows_returned = rows.count;
    *out = rows;
    *counts = work;
    return DB_OK;
}
