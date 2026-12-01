#include "index.h"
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
    CHECK(db_save(&input, "index-fixture.tdb") == FILE_OK);
    CHECK(db_load(loaded, "index-fixture.tdb") == FILE_OK);
    CHECK(remove("index-fixture.tdb") == 0);
    CHECK(loaded->count == count);
    for (size_t i = 0; i < count; ++i) {
        const DbRow expected = {.id = ids[i], .score = (int)i + 10};
        CHECK(loaded->rows[i].id == expected.id);
        CHECK(loaded->rows[i].score == expected.score);
        CHECK(strcmp(loaded->rows[i].name, name) == 0);
    }
    CHECK(db_pack_pages(loaded, pager) == PAGER_OK);
}

static void point(const DbIndex *index, const DbTable *source, int key) {
    DbRow actual = {.id = 123, .name = "Retained", .score = 99};
    const DbRow sentinel = actual;
    const DbRow *expected = NULL;
    for (size_t i = 0; i < source->count; ++i)
        if (source->rows[i].id == key) expected = &source->rows[i];
    DbStatus result = db_index_find(index, key, &actual);
    CHECK(result == (expected ? DB_OK : DB_NOT_FOUND));
    equal_row(&actual, expected ? expected : &sentinel);
}

static void range(const DbIndex *index, const DbTable *source, int lo, int hi) {
    DbIndexRows actual;
    CHECK(db_index_range(index, lo, hi, &actual) == DB_OK);
    size_t count = 0;
    int previous = 0;
    for (;;) {
        const DbRow *next = NULL;
        for (size_t i = 0; i < source->count; ++i) {
            const DbRow *row = &source->rows[i];
            if (row->id >= lo && row->id <= hi && row->id > previous &&
                (!next || row->id < next->id))
                next = row;
        }
        if (!next) break;
        CHECK(count < actual.count);
        equal_row(&actual.rows[count++], next);
        previous = next->id;
    }
    CHECK(actual.count == count);
}

static void layout(const DbIndex *index, const DbTable *source) {
    CHECK(index->count <= DB_INDEX_LEAF_LIMIT);
    int seen_leaf[DB_INDEX_LEAF_LIMIT] = {0};
    int seen_row[DB_CAPACITY] = {0};
    size_t entries = 0;
    int previous = 0;
    for (size_t i = 0; i < index->count; ++i) {
        const DbIndexChild child = index->root[i];
        CHECK(child.leaf < index->count && !seen_leaf[child.leaf]);
        seen_leaf[child.leaf] = 1;
        const DbIndexLeaf *leaf = &index->leaves[child.leaf];
        CHECK(leaf->count >= (index->count > 1 ? 2u : 1u));
        CHECK(leaf->count <= DB_INDEX_LEAF_KEYS);
        CHECK(child.minimum == leaf->items[0].key);
        CHECK(leaf->next == (i + 1 < index->count ? index->root[i+1].leaf : DB_INDEX_LEAF_LIMIT));
        for (size_t j = 0; j < leaf->count; ++j) {
            const DbIndexEntry entry = leaf->items[j];
            CHECK(entry.key > previous);
            previous = entry.key;
            DbRow row;
            size_t offset;
            CHECK(db_pager_get(&index->snapshot, entry.locator, &row, &offset) == PAGER_OK);
            CHECK(row.id == entry.key);
            size_t k = 0;
            while (k < source->count && source->rows[k].id != entry.key) ++k;
            CHECK(k < source->count && !seen_row[k]);
            seen_row[k] = 1;
            equal_row(&row, &source->rows[k]);
            ++entries;
        }
    }
    CHECK(entries == source->count);
}

static void maximum(const int ids[DB_CAPACITY], const char *name) {
    DbTable source;
    DbPager pager;
    DbIndex index;
    prepare(ids, DB_CAPACITY, name, &source, &pager);
    CHECK(db_index_build(&pager, &index) == DB_OK);
    layout(&index, &source);
    for (int key = 1; key <= DB_CAPACITY + 1; ++key) point(&index, &source, key);
    range(&index, &source, 4, 13);
    range(&index, &source, 1, DB_CAPACITY);
}

int main(void) {
    DbTable source;
    DbPager snapshot = {0};
    DbIndex index;
    CHECK(db_index_build(&snapshot, &index) == DB_OK);
    CHECK(index.count == 0);
    db_init(&source);
    point(&index, &source, 1);
    range(&index, &source, 1, 10);
    const int high_key = INT_MAX < 2147483647L ? INT_MAX : 2147483647L;
    const int singleton[] = {high_key};
    prepare(singleton, 1, "One", &source, &snapshot);
    CHECK(db_index_build(&snapshot, &index) == DB_OK);
    layout(&index, &source);
    point(&index, &source, high_key);
    range(&index, &source, high_key, high_key);

    const int insertion[] = {30, 10, 50, 20, 40, 60, 5, 45, 35};
    const int sorted[] = {5, 10, 20, 30, 35, 40, 45, 50, 60};
    const size_t pages[] = {6, 1, 3, 0, 8, 4, 7, 2, 5};
    const int minima[] = {5, 30, 45};
    prepare(insertion, sizeof insertion / sizeof insertion[0], full_name, &source, &snapshot);
    CHECK(snapshot.count == 9);
    CHECK(db_index_build(&snapshot, &index) == DB_OK);
    CHECK(index.count == 3);
    size_t n = 0;
    for (size_t i = 0; i < index.count; ++i) {
        CHECK(index.root[i].minimum == minima[i]);
        CHECK(index.root[i].leaf == i);
        const DbIndexLeaf *leaf = &index.leaves[i];
        CHECK(leaf->count == 3);
        for (size_t j = 0; j < leaf->count; ++j, ++n) {
            CHECK(leaf->items[j].key == sorted[n]);
            CHECK(leaf->items[j].locator.page == pages[n]);
            CHECK(leaf->items[j].locator.slot == 0);
        }
    }
    layout(&index, &source);
    point(&index, &source, 30);
    point(&index, &source, 45);
    point(&index, &source, 5);
    point(&index, &source, 60);
    point(&index, &source, 1);
    point(&index, &source, 42);
    point(&index, &source, 61);
    range(&index, &source, 20, 50);
    range(&index, &source, 30, 45);
    range(&index, &source, 21, 29);
    range(&index, &source, 61, INT_MAX);
    puts("PASS independent separators 5,30,45; sorted leaves, literal locators and inclusive ranges");

    DbPager malformed = snapshot;
    malformed.pages[8].bytes[1] = 63;
    const DbStatus rejected = db_index_build(&malformed, &index);
    CHECK(rejected == DB_INVALID);
    CHECK(index.count == 3 && index.root[2].minimum == 45);
    layout(&index, &source);
    range(&index, &source, 1, INT_MAX);

    DbRow result = {.id = 123, .name = "Retained", .score = 99};
    const DbRow sentinel = result;
    CHECK(db_index_find(&index, 0, &result) == DB_INVALID);
    equal_row(&result, &sentinel);
    DbIndexRows result_set = {.count = 1, .rows = {{123, "Retained", 99}}};
    CHECK(db_index_range(&index, 50, 20, &result_set) == DB_INVALID);
    CHECK(result_set.count == 1);
    equal_row(&result_set.rows[0], &sentinel);
    CHECK(db_index_range(&index, 0, 50, &result_set) == DB_INVALID);
    CHECK(result_set.count == 1);
    equal_row(&result_set.rows[0], &sentinel);
    CHECK(db_index_range(&index, -1, 50, &result_set) == DB_INVALID);
    CHECK(result_set.count == 1);
    equal_row(&result_set.rows[0], &sentinel);
    puts("PASS nonpositive lower bounds preserve range output");

    const DbIndex copy = index;
    const int changed[] = {99, 30};
    DbTable changed_table;
    prepare(changed, 2, "Changed", &changed_table, &snapshot);
    CHECK(db_index_build(&snapshot, &index) == DB_OK);
    point(&index, &changed_table, 30);
    point(&copy, &source, 30);
    CHECK(db_index_find(&copy, 30, &result) == DB_OK);
    result.name[0] = 'Z';
    point(&copy, &source, 30);
    range(&copy, &source, 20, 50);
    puts("PASS invalid build preserves index; copied rows and snapshot isolated after repack");

    int ascending[DB_CAPACITY], descending[DB_CAPACITY], mixed[DB_CAPACITY];
    for (int i = 0; i < DB_CAPACITY; ++i) {
        ascending[i] = i + 1;
        descending[i] = DB_CAPACITY - i;
        mixed[i] = 1 + (i * 5 + 3) % DB_CAPACITY;
    }
    maximum(ascending, full_name);
    maximum(descending, full_name);
    maximum(mixed, "Short"); /* More than one row per page exercises slot != 0. */
    puts("PASS maximum 16 rows in ascending, descending and mixed order");

#if INT_MAX >= 65537L
    const int wide_query[] = {1, 2, 3, 4, 65537};
    prepare(wide_query, 5, full_name, &source, &snapshot);
    CHECK(db_index_build(&snapshot, &index) == DB_OK);
    CHECK(index.count == 2);
    CHECK(index.root[0].minimum == 1 && index.root[1].minimum == 3);
    layout(&index, &source);
    DbRow wide_row;
    CHECK(db_index_find(&index, 65537, &wide_row) == DB_OK);
    equal_row(&wide_row, &source.rows[4]);
    range(&index, &source, 65537, 65537);
    point(&index, &source, 1);
    puts("PASS full-width multi-leaf routing");
#endif
#if INT_MAX >= 65538L
    const int wide_separator[] = {1, 2, 65536, 65537, 65538};
    prepare(wide_separator, 5, full_name, &source, &snapshot);
    CHECK(db_index_build(&snapshot, &index) == DB_OK);
    CHECK(index.count == 2);
    CHECK(index.root[0].minimum == 1 && index.root[1].minimum == 65536);
    layout(&index, &source);
    point(&index, &source, 1);
    point(&index, &source, 65536);
    point(&index, &source, 65537);
    range(&index, &source, 65536, 65538);
    puts("PASS wide separator and low-bit collisions");
#endif
    puts("PASS TinyDB checkpoint 5: bounded index, copied rows and inclusive ranges");
    return EXIT_SUCCESS;
}
