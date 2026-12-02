#include "recovery.h"
#include "planner.h"
#include "query.h"
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(condition) do { \
    if (!(condition)) { \
        fprintf(stderr, "FAIL line %d: %s\n", __LINE__, #condition); \
        exit(EXIT_FAILURE); \
    } \
} while (0)

static const char *const base_path = "recovery-base.tdb";
static const unsigned char base[] = {
    0x54, 0x44, 0x42, 0x33, 1, 2,
    0, 0, 0, 1, 90, 3, 0x41, 0x64, 0x61,
    0, 0, 0, 7, 80, 3, 0x4c, 0x69, 0x6e
};
static const unsigned char log_bytes[] = {
    0x54, 0x44, 0x4c, 0x31,
    1, 1, 0,
    3, 1, 0, 1, 0, 0, 0, 91, 3, 0x41, 0x64, 0x61,
    2, 1, 0, 42, 0, 0, 0, 70, 3, 0x45, 0x76, 0x65,
    5, 1, 0,
    1, 2, 0,
    4, 2, 0, 7, 0, 0, 0,
    5, 2, 0
};

static void write_fixture(const char *path, const unsigned char *bytes, size_t n)
{
    FILE *file = fopen(path, "wb");
    CHECK(file != NULL);
    CHECK(fwrite(bytes, 1, n, file) == n);
    CHECK(fclose(file) == 0);
}

static void row(const DbRow *r, int id, const char *name, int score)
{
    CHECK(r->id == id && !strcmp(r->name, name) && r->score == score);
}

static void prior(DbTable *table)
{
    db_init(table);
    CHECK(db_insert(table, 99, "Prior", 11) == DB_OK);
}

static void failed(const char *path, const unsigned char *bytes, size_t n,
                   DbRecoveryStatus expected)
{
    DbTable table;
    prior(&table);
    DbRecoveryResult result = { 17, 187 };
    CHECK(db_recover(&table, path, bytes, n, &result) == expected);
    CHECK(table.count == 1);
    row(&table.rows[0], 99, "Prior", 11);
    CHECK(result.commits == 17 && result.stop_offset == 187);
}

static void all_prefixes(void)
{
    /* Record starts and ends from the separately written byte fixture. */
    const size_t boundaries[] = { 4, 7, 19, 31, 34, 37, 44, 47 };
    for (size_t n = 0; n <= sizeof log_bytes; ++n) {
        if (n < 4) {
            failed(base_path, log_bytes, n, DB_RECOVERY_LOG_FORMAT);
            continue;
        }
        size_t stop = 4;
        for (size_t i = 1; i < sizeof boundaries / sizeof *boundaries; ++i) {
            if (boundaries[i] > n) break;
            stop = boundaries[i];
        }
        DbRecoveryStatus expected = n != stop ? DB_RECOVERY_SHORT_TAIL :
            (n == 4 || n == 34 || n == 47) ? DB_RECOVERY_OK : DB_RECOVERY_OPEN_TAIL;
        DbTable table;
        prior(&table);
        DbRecoveryResult result = { 17, 187 };
        CHECK(db_recover(&table, base_path, log_bytes, n, &result) == expected);
        CHECK(result.stop_offset == stop);
        CHECK(result.commits == (n < 34 ? 0u : n < 47 ? 1u : 2u));
        CHECK(table.count == (n < 34 ? 2u : n < 47 ? 3u : 2u));
        row(&table.rows[0], 1, "Ada", n < 34 ? 90 : 91);
        if (n < 47) row(&table.rows[1], 7, "Lin", 80);
        if (n >= 34) row(&table.rows[n < 47 ? 2 : 1], 42, "Eve", 70);
    }
}

static void damaged_inputs(void)
{
    unsigned char log[sizeof log_bytes];
    const struct { size_t offset; unsigned char value; } mutations[] = {
        { 0, 0 }, { 34, 99 }, { 35, 0 }, { 35, 1 }, { 35, 3 },
        { 36, 1 }, { 40, 0 }, { 40, 8 }, { 43, 0xff },
        { 44, 1 }, { 45, 1 }, { 22, 7 }, { 14, 101 }, { 15, 0 },
        { 15, 32 }, { 16, 0 }
    };
    for (size_t i = 0; i < sizeof mutations / sizeof *mutations; ++i) {
        memcpy(log, log_bytes, sizeof log);
        log[mutations[i].offset] = mutations[i].value;
        failed(base_path, log, sizeof log, DB_RECOVERY_LOG_FORMAT);
    }
    static const unsigned char no_begin[] = { 0x54, 0x44, 0x4c, 0x31, 5, 1, 0 };
    failed(base_path, no_begin, sizeof no_begin, DB_RECOVERY_LOG_FORMAT);
    failed(base_path, NULL, sizeof log_bytes, DB_RECOVERY_INVALID);
    failed("", log_bytes, sizeof log_bytes, DB_RECOVERY_INVALID);
    failed("missing-base.tdb", log_bytes, sizeof log_bytes, DB_RECOVERY_BASE_IO);
    write_fixture("short-base.tdb", base, 3);
    failed("short-base.tdb", log_bytes, sizeof log_bytes, DB_RECOVERY_BASE_FORMAT);
}

static void base_rows(const DbTable *table)
{
    CHECK(table->count == 2);
    row(&table->rows[0], 1, "Ada", 90);
    row(&table->rows[1], 7, "Lin", 80);
}

static void transaction_order_and_log_limit(void)
{
    static const unsigned char decreasing[] = {
        0x54, 0x44, 0x4c, 0x31,
        1, 3, 1, 5, 3, 1,
        1, 2, 1, 5, 2, 1
    };
    static const unsigned char increasing[] = {
        0x54, 0x44, 0x4c, 0x31,
        1, 255, 0, 5, 255, 0,
        1, 1, 1, 5, 1, 1
    };
    DbTable table;
    prior(&table);
    DbRecoveryResult result = { 17, 187 };
    CHECK(db_recover(&table, base_path, decreasing, sizeof decreasing, &result) ==
          DB_RECOVERY_LOG_FORMAT);
    CHECK(table.count == 1);
    row(&table.rows[0], 99, "Prior", 11);
    CHECK(result.commits == 17 && result.stop_offset == 187);

    CHECK(db_recover(&table, base_path, increasing, sizeof increasing, &result) ==
          DB_RECOVERY_OK);
    CHECK(result.commits == 2 && result.stop_offset == 16);
    base_rows(&table);

    /* 4 magic bytes + 682 empty transactions at 6 bytes each. */
    unsigned char log_limit[4097] = { 0x54, 0x44, 0x4c, 0x31 };
    for (unsigned id = 1; id <= 682; ++id) {
        size_t offset = 4u + 6u * (id - 1u);
        unsigned char lo = (unsigned char)(id % 256u);
        unsigned char hi = (unsigned char)(id / 256u);
        log_limit[offset] = 1;
        log_limit[offset + 1] = lo;
        log_limit[offset + 2] = hi;
        log_limit[offset + 3] = 5;
        log_limit[offset + 4] = lo;
        log_limit[offset + 5] = hi;
    }
    CHECK(db_recover(&table, base_path, log_limit, 4096, &result) == DB_RECOVERY_OK);
    CHECK(result.commits == 682 && result.stop_offset == 4096);
    base_rows(&table);
    failed(base_path, log_limit, sizeof log_limit, DB_RECOVERY_INVALID);
}

static void transfer_and_capacity(void)
{
    const unsigned char transfer[] = {
        0x54, 0x44, 0x4c, 0x31,
        1, 3, 1,
        4, 3, 1, 1, 0, 0, 0,
        3, 3, 1, 7, 0, 0, 0, 81, 2, 0x42, 0x6f,
        5, 3, 1
    };
    DbTable table;
    prior(&table);
    DbRecoveryResult result;
    CHECK(db_recover(&table, base_path, transfer, sizeof transfer, &result) == DB_RECOVERY_OK);
    CHECK(result.commits == 1 && result.stop_offset == sizeof transfer);
    CHECK(table.count == 1);
    row(&table.rows[0], 7, "Bo", 81);

#if INT_MAX >= 65537
    const unsigned char high[] = {
        0x54, 0x44, 0x4c, 0x31, 1, 1, 0,
        2, 1, 0, 1, 0, 1, 0, 60, 2, 0x48, 0x69, 5, 1, 0
    };
    CHECK(db_recover(&table, base_path, high, sizeof high, &result) == DB_RECOVERY_OK);
    CHECK(table.count == 3);
    row(&table.rows[2], 65537, "Hi", 60);
#endif

    db_init(&table);
    for (int i = 1; i <= DB_CAPACITY; ++i) {
        CHECK(db_insert(&table, i, "Full", 20) == DB_OK);
    }
    CHECK(db_save(&table, "full-base.tdb") == FILE_OK);
    /* The full base allows UPDATE, then must fail a distinct INSERT. */
    failed("full-base.tdb", log_bytes, 34, DB_RECOVERY_LOG_FORMAT);

    FILE *file = fopen(base_path, "rb");
    CHECK(file != NULL);
    unsigned char actual[sizeof base];
    CHECK(fread(actual, 1, sizeof actual, file) == sizeof actual);
    CHECK(memcmp(actual, base, sizeof base) == 0);
    CHECK(fgetc(file) == EOF && !ferror(file));
    CHECK(fclose(file) == 0);
}

static void plan_recovered_rows(void)
{
    DbTable table;
    db_init(&table);
    CHECK(db_load(&table, base_path) == FILE_OK);
    DbPager old_pages, pages;
    DbIndex old_index, index;
    DbPlan old_plan, fresh_plan;
    CHECK(db_pack_pages(&table, &old_pages) == PAGER_OK);
    CHECK(db_index_build(&old_pages, &old_index) == DB_OK);
    CHECK(db_plan_create(&old_index, 1, 50, DB_PLAN_INDEX, &old_plan) == DB_OK);

    DbRecoveryResult result;
    CHECK(db_recover(&table, base_path, log_bytes, sizeof log_bytes, &result) == DB_RECOVERY_OK);
    DbQuery query;
    DbRow returned;
    CHECK(db_parse("SELECT * FROM people WHERE id = 42;", &query) == DB_OK);
    CHECK(db_execute(&table, &query, &returned) == DB_OK);
    row(&returned, 42, "Eve", 70);
    CHECK(db_pack_pages(&table, &pages) == PAGER_OK);
    CHECK(db_index_build(&pages, &index) == DB_OK);
    DbIndexRows rows = { .rows = { { 99, "Prior", 11 } }, .count = 1 };
    DbPlanCounts counts = { 17, 19, 23 };
    CHECK(db_plan_execute(&old_plan, &index, &rows, &counts) == DB_INVALID);
    CHECK(rows.count == 1 && counts.scan_rows == 17 && counts.index_calls == 19 &&
          counts.rows_returned == 23);
    row(&rows.rows[0], 99, "Prior", 11);
    CHECK(db_plan_create(&index, 1, 50, DB_PLAN_INDEX, &fresh_plan) == DB_OK);
    CHECK(db_plan_execute(&fresh_plan, &index, &rows, &counts) == DB_OK);
    CHECK(rows.count == 2 && counts.scan_rows == 0 && counts.index_calls == 1 &&
          counts.rows_returned == 2);
    row(&rows.rows[0], 1, "Ada", 91);
    row(&rows.rows[1], 42, "Eve", 70);
}

int main(void)
{
    write_fixture(base_path, base, sizeof base);
    all_prefixes();
    damaged_inputs();
    transaction_order_and_log_limit();
    transfer_and_capacity();
    plan_recovered_rows();
    puts("PASS TinyDB checkpoint 7: all replay prefixes, atomic rejection and new snapshot");
    return 0;
}
