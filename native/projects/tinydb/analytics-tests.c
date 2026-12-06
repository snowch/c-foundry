#include "analytics.h"
#include "analytics-column-observer.h"
#include "analytics-packed-observer.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(x) do { if (!(x)) { fprintf(stderr,"FAIL line %d: %s\n",__LINE__,#x); exit(EXIT_FAILURE); } } while (0)

/* Separate observer of the actual SUM stage, not predicate dispatch.
 * Production leaves this test hook unlinked; the strict reference command
 * observes every full-batch horizontally reduced subtotal before gathering. */
typedef struct { size_t base; unsigned mask, subtotal; } PackedObservation;
static PackedObservation packed_seen[DB_COLUMN_BATCHES];
static size_t packed_calls;

void analytics_observe_packed_sum(size_t base, unsigned mask, unsigned subtotal) {
    CHECK(packed_calls < DB_COLUMN_BATCHES);
    packed_seen[packed_calls++] = (PackedObservation){base, mask, subtotal};
}

static void reset_observers(size_t fail_call) {
    analytics_column_reset(fail_call);
    packed_calls = 0;
}

static void expect_packed(const DbTable *table, int lo, int hi, DbColumnMode mode) {
#if defined(__x86_64__) && defined(__SSE2__) && !defined(DB_COLUMN_FORCE_PORTABLE) && defined(DB_COLUMN_REQUIRE_REFERENCE_PATH)
    size_t full = mode == DB_COLUMN_AUTO ? table->count / DB_COLUMN_LANES : 0;
    CHECK(packed_calls == full);
    for (size_t batch = 0; batch < full; ++batch) {
        unsigned subtotal = 0, mask = 0;
        size_t base = batch * DB_COLUMN_LANES;
        for (size_t lane = 0; lane < DB_COLUMN_LANES; ++lane) {
            int score = table->rows[base + lane].score;
            if (score < lo || score > hi) continue;
            mask |= 1u << lane;
            subtotal += (unsigned)score;
        }
        CHECK(packed_seen[batch].base == base);
        CHECK(packed_seen[batch].mask == mask);
        CHECK(packed_seen[batch].subtotal == subtotal);
    }
#else
    (void)table; (void)lo; (void)hi; (void)mode;
    CHECK(packed_calls == 0);
#endif
}

/* Independent row-first oracle. No snapshot, filter, mask composition or
 * production analytics calls; derive bits from the original row position. */
static DbAnalyticsResult row_oracle(const DbTable *table, int lo, int hi) {
    DbAnalyticsResult expected = {0};
    expected.batch_count = (table->count + 3) / 4;
    for (size_t i = 0; i < table->count; ++i) {
        DbRow row = table->rows[i];
        if (row.score < lo || row.score > hi) continue;
        unsigned score = (unsigned)row.score;
        expected.masks[i / 4] |= 1u << (i % 4);
        expected.indices[expected.count] = i;
        expected.ids[expected.count++] = row.id;
        expected.sum += score;
        if (expected.count == 1) expected.min = expected.max = score;
        else {
            if (score < expected.min) expected.min = score;
            if (score > expected.max) expected.max = score;
        }
    }
    expected.has_rows = expected.count != 0;
    return expected;
}

static void compare(DbAnalyticsResult actual, DbAnalyticsResult expected) {
    CHECK(actual.count == expected.count && actual.batch_count == expected.batch_count);
    CHECK(actual.sum == expected.sum && actual.min == expected.min && actual.max == expected.max);
    CHECK(actual.has_rows == expected.has_rows);
    for (size_t i = 0; i < actual.batch_count; ++i) CHECK(actual.masks[i] == expected.masks[i]);
    for (size_t i = 0; i < actual.count; ++i) {
        CHECK(actual.ids[i] == expected.ids[i]);
        CHECK(actual.indices[i] == expected.indices[i]);
    }
}

static void expect_calls(int lo, int hi, DbColumnMode mode, size_t rows) {
    AnalyticsColumnObservation seen = analytics_column_observation();
    CHECK(seen.calls == (hi == 100 ? 1u : 2u));
    CHECK(seen.thresholds[0] == lo);
    if (hi < 100) CHECK(seen.thresholds[1] == hi + 1);
    for (size_t i = 0; i < seen.calls; ++i) {
        CHECK(seen.modes[i] == mode);
#if defined(__x86_64__) && defined(__SSE2__) && !defined(DB_COLUMN_FORCE_PORTABLE)
        if (mode == DB_COLUMN_AUTO && rows >= 4) {
#ifdef DB_COLUMN_REQUIRE_REFERENCE_PATH
            CHECK(seen.paths[i] == DB_COLUMN_SSE2);
#else
            CHECK(seen.paths[i] == DB_COLUMN_SSE2 || seen.paths[i] == DB_COLUMN_SCALAR);
#endif
        } else
#else
        (void)rows;
#endif
            CHECK(seen.paths[i] == DB_COLUMN_SCALAR);
    }
}

static void run_range(const DbTable *table, const DbColumnSnapshot *snapshot, int lo, int hi) {
    unsigned char original[sizeof *snapshot];
    memcpy(original,snapshot,sizeof original);
    for (int m=DB_COLUMN_AUTO;m<=DB_COLUMN_PORTABLE;++m) {
        DbColumnMode mode=(DbColumnMode)m;
        DbAnalyticsResult actual={0};
        reset_observers(0);
        CHECK(db_column_analytics(snapshot,lo,hi,mode,&actual)==DB_OK);
        expect_calls(lo,hi,mode,snapshot->count);
        CHECK(memcmp(original,snapshot,sizeof original)==0);
        compare(actual,row_oracle(table,lo,hi));
        expect_packed(table,lo,hi,mode);
    }
}

int main(void) {
    DbApp app;
    db_app_init(&app);
    const int ids[]={30,10,50,20,40,60,70,80,90};
    const int scores[]={90,20,90,0,100,80,79,85,80};
    for (size_t i=0;i<9;++i) {
        char sql[100];
        int n=snprintf(sql,sizeof sql,"INSERT INTO people VALUES (%d, 'row', %d);",ids[i],scores[i]);
        CHECK(n>0 && (size_t)n<sizeof sql);
        CHECK(db_app_sql(&app,sql,NULL)==DB_OK);
    }
    DbColumnSnapshot snapshot={0};
    CHECK(db_column_snapshot(&app.table,&snapshot)==DB_OK);
    DbTable old_table=app.table;
    DbAnalyticsResult result={0};
    const DbAnalyticsResult literal={.count=5,.batch_count=3,.indices={0,2,5,7,8},
        .ids={30,50,60,80,90},.masks={5,10,1},.sum=425,.min=80,.max=90,.has_rows=true};
    compare(row_oracle(&old_table,80,90),literal);
    run_range(&old_table,&snapshot,80,90);
    reset_observers(0);
    CHECK(db_app_analytics(&app,80,90,DB_COLUMN_AUTO,&result)==DB_OK);
    expect_calls(80,90,DB_COLUMN_AUTO,9);
    compare(result,literal);
    expect_packed(&old_table,80,90,DB_COLUMN_AUTO);
    if (packed_calls == 2) {
        printf("analytics packed fixture: mask=%u subtotal=%u; mask=%u subtotal=%u; scalar tail=%u\n",
               packed_seen[0].mask, packed_seen[0].subtotal,
               packed_seen[1].mask, packed_seen[1].subtotal,
               result.sum - packed_seen[0].subtotal - packed_seen[1].subtotal);
    }
    CHECK(db_update(&app.table,10,"row",88)==DB_OK);
    const DbAnalyticsResult fresh={.count=6,.batch_count=3,.indices={0,1,2,5,7,8},
        .ids={30,10,50,60,80,90},.masks={7,10,1},.sum=513,.min=80,.max=90,.has_rows=true};
    compare(row_oracle(&app.table,80,90),fresh);
    run_range(&old_table,&snapshot,80,90);
    for (int m=DB_COLUMN_AUTO;m<=DB_COLUMN_PORTABLE;++m) {
        reset_observers(0);
        CHECK(db_app_analytics(&app,80,90,(DbColumnMode)m,&result)==DB_OK);
        expect_calls(80,90,(DbColumnMode)m,9);
        compare(result,fresh);
        expect_packed(&app.table,80,90,(DbColumnMode)m);
    }
    puts("analytics range: masks=5,10,1 ids=30,50,60,80,90 count=5 sum=425 min=80 max=90; fresh count=6 sum=513");

    /* Sweep every valid bound pair on the nine-row fixture, both modes.
     * Also sweep every row count and selected endpoint/empty cases. */
    for (int lo=0;lo<=100;++lo)
        for (int hi=lo;hi<=100;++hi) run_range(&old_table,&snapshot,lo,hi);
    DbTable other;
    db_init(&other);
    for (size_t n=0;n<=DB_CAPACITY;++n) {
        DbColumnSnapshot copy={0};
        CHECK(db_column_snapshot(&other,&copy)==DB_OK);
        run_range(&other,&copy,0,100);
        run_range(&other,&copy,50,50);
        run_range(&other,&copy,100,100);
        run_range(&other,&copy,1,1);
        if (n<DB_CAPACITY) CHECK(db_insert(&other,(int)(DB_CAPACITY-n),"x",100)==DB_OK);
    }
    puts("analytics oracle: 5151 ranges x 2 modes; all counts 0..16; max sum=1600");
#if defined(__x86_64__) && defined(__SSE2__) && !defined(DB_COLUMN_FORCE_PORTABLE) && defined(DB_COLUMN_REQUIRE_REFERENCE_PATH)
    puts("analytics packed SUM: observed every native full batch independently; scalar tail and portable agree");
#endif

    /* Every possible full-batch mask, with distinct accepted lane values
     * and rejected values on both sides of the interval. No lane mapping
     * error can hide behind the equal 90 scores in the nine-row fixture. */
    for (unsigned bits = 0; bits < 16; ++bits) {
        DbTable masked;
        db_init(&masked);
        for (unsigned lane = 0; lane < 4; ++lane) {
            int score = (bits & (1u << lane)) ? 80 + (int)lane :
                        lane % 2 == 0 ? 60 + (int)lane : 95 + (int)lane;
            CHECK(db_insert(&masked,(int)lane+1,"mask",score)==DB_OK);
        }
        DbColumnSnapshot copy={0};
        CHECK(db_column_snapshot(&masked,&copy)==DB_OK);
        run_range(&masked,&copy,80,90);
    }
    puts("analytics oracle: all 16 full-batch masks");

    /* Rejection must preserve a single previously initialized output object.
     * Read-only snapshot and actual app bytes remain exactly unchanged. */
    unsigned char saved[sizeof result], input[sizeof snapshot], app_before[sizeof app];
    memcpy(saved,&result,sizeof saved);
    memcpy(input,&snapshot,sizeof input);
    memcpy(app_before,&app,sizeof app_before);
#define BAD(call) do { CHECK((call)==DB_INVALID); CHECK(memcmp(saved,&result,sizeof saved)==0); CHECK(packed_calls==0); } while (0)
    reset_observers(0);
    BAD(db_column_analytics(&snapshot,-1,90,DB_COLUMN_AUTO,&result));
    BAD(db_column_analytics(&snapshot,90,80,DB_COLUMN_AUTO,&result));
    BAD(db_column_analytics(&snapshot,0,101,DB_COLUMN_AUTO,&result));
    BAD(db_column_analytics(&snapshot,0,100,(DbColumnMode)99,&result));
    BAD(db_column_analytics(NULL,80,90,DB_COLUMN_AUTO,&result));
    BAD(db_column_analytics(&snapshot,80,90,DB_COLUMN_AUTO,NULL));
    BAD(db_app_analytics(NULL,80,90,DB_COLUMN_AUTO,&result));
    BAD(db_app_analytics(&app,80,90,DB_COLUMN_AUTO,NULL));
    BAD(db_app_analytics(&app,80,101,DB_COLUMN_AUTO,&result));
#define BAD_SNAPSHOT(change) do { DbColumnSnapshot bad=snapshot; change; \
    BAD(db_column_analytics(&bad,80,90,DB_COLUMN_AUTO,&result)); } while(0)
    BAD_SNAPSHOT(bad.count=DB_CAPACITY+1);
    BAD_SNAPSHOT(bad.ids[8]=0);
    BAD_SNAPSHOT(bad.ids[8]=bad.ids[0]);
    BAD_SNAPSHOT(bad.scores[8]=-1);
    BAD_SNAPSHOT(bad.scores[8]=101);
    DbApp invalid=app;
    invalid.table.rows[8].name[0]=0;
    BAD(db_app_analytics(&invalid,80,90,DB_COLUMN_AUTO,&result));
    for (size_t fail=1;fail<=2;++fail) {
        reset_observers(fail);
        BAD(db_column_analytics(&snapshot,80,90,DB_COLUMN_AUTO,&result));
        CHECK(analytics_column_observation().calls==fail);
        CHECK(packed_calls==0);
        reset_observers(fail);
        BAD(db_app_analytics(&app,80,90,DB_COLUMN_PORTABLE,&result));
        CHECK(analytics_column_observation().calls==fail);
        CHECK(packed_calls==0);
    }
    CHECK(memcmp(input,&snapshot,sizeof input)==0);
    CHECK(memcmp(app_before,&app,sizeof app_before)==0);
    puts("PASS TinyDB checkpoint 10: composed masks, row oracle, aggregates, fresh action and rejection");
    return 0;
}
