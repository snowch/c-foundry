#include "pager.h"
#include "persistence.h"
#include "query.h"
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(condition) do { if (!(condition)) { \
    fprintf(stderr, "FAIL line %d: %s\n", __LINE__, #condition); \
    exit(EXIT_FAILURE); } } while (0)

static void equal_table(const DbTable *a, const DbTable *b) {
    CHECK(a->count == b->count);
    for (size_t i = 0; i < a->count; ++i) {
        CHECK(a->rows[i].id == b->rows[i].id);
        CHECK(a->rows[i].score == b->rows[i].score);
        CHECK(strcmp(a->rows[i].name, b->rows[i].name) == 0);
    }
}

static void equal_pager(const DbPager *a, const DbPager *b) {
    CHECK(a->count == b->count);
    for (size_t i = 0; i < a->count; ++i)
        CHECK(memcmp(a->pages[i].bytes, b->pages[i].bytes, DB_PAGE_BYTES) == 0);
}

static void insert_query(DbTable *table, const char *sql) {
    DbQuery query;
    CHECK(db_parse(sql, &query) == DB_OK);
    CHECK(db_execute(table, &query, NULL) == DB_OK);
}

static void get(const DbPager *pager, DbLocator locator,
                int id, const char *name, int score, size_t expected_offset) {
    DbRow result;
    size_t offset = 999;
    CHECK(db_pager_get(pager, locator, &result, &offset) == PAGER_OK);
    CHECK(result.id == id && result.score == score && strcmp(result.name, name) == 0);
    CHECK(offset == expected_offset);
}

static void reject_snapshot(const DbPager *invalid, DbTable *destination,
                            const DbTable *before) {
    DbRow result = {.id = 99, .score = 19, .name = "Keep"};
    size_t offset = 777;
    CHECK(db_unpack_pages(invalid, destination) == PAGER_INVALID);
    equal_table(destination, before);
    CHECK(db_pager_get(invalid, (DbLocator){0, 0}, &result, &offset) == PAGER_INVALID);
    CHECK(result.id == 99 && result.score == 19 && strcmp(result.name, "Keep") == 0);
    CHECK(offset == 777);
}

int main(void) {
    const unsigned char exact[DB_PAGE_BYTES] = {
        2,27,37,5,22,
        0,0,0,7,42,16,'A','B','C','D','E','F','G','H',
        'I','J','K','L','M','N','O','P',
        0,0,1,2,10,31,
        '1','2','3','4','5','6','7','8','9','0',
        '1','2','3','4','5','6','7','8','9','0',
        '1','2','3','4','5','6','7','8','9','0','1'
    };
    const unsigned char second[DB_PAGE_BYTES] = {
        1,57,7, [57] = 0,0,2,1,90,1,'Q'
    };
    DbTable source, loaded, destination;
    db_init(&source);
    db_init(&loaded);
    db_init(&destination);
    DbPager pager = {0};
    CHECK(db_pack_pages(&source, &pager) == PAGER_OK);
    CHECK(pager.count == 0);
    CHECK(db_insert(&destination, 99, "Keep", 20) == DB_OK);
    CHECK(db_unpack_pages(&pager, &destination) == PAGER_OK);
    CHECK(destination.count == 0);

    /* Real prior student dependencies: parser -> table -> validated TDB3 load. */
    insert_query(&source, "INSERT INTO people VALUES (258, '1234567890123456789012345678901', 10);");
    insert_query(&source, "INSERT INTO people VALUES (7, 'ABCDEFGHIJKLMNOP', 42);");
    insert_query(&source, "INSERT INTO people VALUES (513, 'Q', 90);");
    CHECK(db_save(&source, "rows.tdb") == FILE_OK);
    CHECK(db_load(&loaded, "rows.tdb") == FILE_OK);
    equal_table(&source, &loaded);

    DbPage page;
    db_page_init(&page);
    const unsigned char zero[DB_PAGE_BYTES] = {0};
    CHECK(memcmp(page.bytes, zero, sizeof zero) == 0);
    size_t slot = 999;
    CHECK(db_page_add(&page, &loaded.rows[0], &slot) == PAGER_OK && slot == 0);
    CHECK(page.bytes[0] == 1 && page.bytes[1] == 27 && page.bytes[2] == 37);
    DbPage before_page = page;
    DbRow over = loaded.rows[1];
    strcpy(over.name, "ABCDEFGHIJKLMNOPQ");
    slot = 999;
    CHECK(db_page_add(&page, &over, &slot) == PAGER_FULL);
    CHECK(slot == 999 && memcmp(page.bytes, before_page.bytes, DB_PAGE_BYTES) == 0);
    CHECK(db_page_add(&page, &loaded.rows[1], &slot) == PAGER_OK && slot == 1);
    CHECK(memcmp(page.bytes, exact, sizeof exact) == 0);
    before_page = page;
    slot = 999;
    CHECK(db_page_add(&page, &loaded.rows[2], &slot) == PAGER_FULL);
    CHECK(slot == 999 && memcmp(page.bytes, before_page.bytes, DB_PAGE_BYTES) == 0);
    DbRow invalid_row = loaded.rows[2];
    invalid_row.score = 101;
    CHECK(db_page_add(&page, &invalid_row, &slot) == PAGER_INVALID);
    CHECK(slot == 999 && memcmp(page.bytes, before_page.bytes, DB_PAGE_BYTES) == 0);
    CHECK(db_page_add(&page, &loaded.rows[0], &slot) == PAGER_INVALID);
    CHECK(slot == 999 && memcmp(page.bytes, before_page.bytes, DB_PAGE_BYTES) == 0);
    puts("PASS independent exact-fit page and one-byte-over boundary");

    CHECK(db_pack_pages(&loaded, &pager) == PAGER_OK && pager.count == 2);
    CHECK(memcmp(pager.pages[0].bytes, exact, sizeof exact) == 0);
    CHECK(memcmp(pager.pages[1].bytes, second, sizeof second) == 0);
    CHECK(db_unpack_pages(&pager, &destination) == PAGER_OK);
    equal_table(&source, &destination);
    get(&pager, (DbLocator){0,0}, 258, "1234567890123456789012345678901", 10, 27);
    get(&pager, (DbLocator){0,1}, 7, "ABCDEFGHIJKLMNOP", 42, 5);
    get(&pager, (DbLocator){1,0}, 513, "Q", 90, 121);
    puts("PASS independent page/slot offsets: 27, 5, 121");

    /* Literal page bytes are independently accepted, not only encode/decode pairs. */
    DbPager fixture = {.count = 2};
    memcpy(fixture.pages[0].bytes, exact, sizeof exact);
    memcpy(fixture.pages[1].bytes, second, sizeof second);
    CHECK(db_unpack_pages(&fixture, &destination) == PAGER_OK);
    equal_table(&source, &destination);
    get(&fixture, (DbLocator){1,0}, 513, "Q", 90, 121);

    /* Distinct live locator on an immutable snapshot, copied output. */
    DbRow copy;
    size_t offset;
    CHECK(db_pager_get(&pager, (DbLocator){0,1}, &copy, &offset) == PAGER_OK);
    copy.name[0] = 'Z';
    CHECK(db_update(&loaded, 7, "Changed", 5) == DB_OK);
    get(&pager, (DbLocator){0,1}, 7, "ABCDEFGHIJKLMNOP", 42, 5);

    DbPager before_pager = pager;
    DbTable bad_table = source;
    bad_table.count = DB_CAPACITY + 1;
    CHECK(db_pack_pages(&bad_table, &pager) == PAGER_INVALID);
    equal_pager(&pager, &before_pager);
    bad_table = source;
    bad_table.rows[2].id = 258;
    CHECK(db_pack_pages(&bad_table, &pager) == PAGER_INVALID);
    equal_pager(&pager, &before_pager);
    bad_table = source;
    memset(bad_table.rows[0].name, 'X', sizeof bad_table.rows[0].name);
    CHECK(db_pack_pages(&bad_table, &pager) == PAGER_INVALID);
    equal_pager(&pager, &before_pager);

    db_init(&destination);
    CHECK(db_insert(&destination, 99, "Keep", 19) == DB_OK);
    DbTable before = destination;
    const size_t positions[] = {0,1,2,3,4,10};
    const unsigned char values[] = {255,4,6,27,255,31};
    for (size_t i = 0; i < sizeof positions / sizeof positions[0]; ++i) {
        DbPager bad = fixture;
        bad.pages[0].bytes[positions[i]] = values[i];
        reject_snapshot(&bad, &destination, &before);
        DbPage unchanged = bad.pages[0];
        slot = 999;
        CHECK(db_page_add(&bad.pages[0], &source.rows[2], &slot) == PAGER_INVALID);
        CHECK(slot == 999 && memcmp(bad.pages[0].bytes, unchanged.bytes, DB_PAGE_BYTES) == 0);
    }
    DbPager bad = fixture;
    /* Length stays 16, but an interior NUL must not truncate "A...". */
    bad.pages[0].bytes[12] = 0;
    reject_snapshot(&bad, &destination, &before);
    puts("PASS embedded NUL rejected without truncating the encoded name");

    /* Each page is individually valid, but the table's limit is global. */
    DbPager excess = {.count = 3};
    for (size_t page_id = 0; page_id < excess.count; ++page_id)
        db_page_init(&excess.pages[page_id]);
    for (int id = 1; id <= DB_CAPACITY; ++id) {
        DbRow row = {.id = id, .score = id, .name = "A"};
        size_t page_id = (size_t)(id - 1) / 7;
        size_t expected_slot = (size_t)(id - 1) % 7;
        CHECK(db_page_add(&excess.pages[page_id], &row, &slot) == PAGER_OK);
        CHECK(slot == expected_slot);
    }
    CHECK(excess.pages[0].bytes[0] == 7 && excess.pages[1].bytes[0] == 7 &&
          excess.pages[2].bytes[0] == 2);
    DbTable at_limit;
    db_init(&at_limit);
    CHECK(db_unpack_pages(&excess, &at_limit) == PAGER_OK);
    CHECK(at_limit.count == DB_CAPACITY);
    for (size_t i = 0; i < at_limit.count; ++i)
        CHECK(at_limit.rows[i].id == (int)i + 1);
    get(&excess, (DbLocator){2,1}, 16, "A", 16, 178);
    DbRow extra = {.id = 17, .score = 17, .name = "A"};
    CHECK(db_page_add(&excess.pages[2], &extra, &slot) == PAGER_OK);
    CHECK(slot == 2 && excess.pages[2].bytes[0] == 3);
    reject_snapshot(&excess, &destination, &before);
    puts("PASS total-row capacity: 7+7+2 accepted, 7+7+3 rejected");

    bad = fixture;
    bad.count = DB_PAGE_LIMIT + 1;
    reject_snapshot(&bad, &destination, &before);
    bad = fixture;
    bad.pages[1].bytes[0] = 0;
    reject_snapshot(&bad, &destination, &before);
    bad = fixture;
    memcpy(bad.pages[1].bytes + 57, exact + 27, 4); /* duplicate across pages */
    reject_snapshot(&bad, &destination, &before);
    bad = fixture;
    /* A bounded record moved one byte earlier leaves a forbidden gap. */
    memmove(bad.pages[1].bytes + 56, bad.pages[1].bytes + 57, 7);
    bad.pages[1].bytes[1] = 56;
    reject_snapshot(&bad, &destination, &before);

    copy = (DbRow){.id = 99, .score = 19, .name = "Keep"};
    offset = 777;
    CHECK(db_pager_get(&fixture, (DbLocator){2,0}, &copy, &offset) == PAGER_INVALID);
    CHECK(db_pager_get(&fixture, (DbLocator){0,2}, &copy, &offset) == PAGER_INVALID);
    CHECK(copy.id == 99 && copy.score == 19 && strcmp(copy.name, "Keep") == 0 && offset == 777);

    DbTable one;
    db_init(&one);
    CHECK(db_insert(&one, 258, "1234567890123456789012345678901", 10) == DB_OK);
    CHECK(db_pack_pages(&one, &pager) == PAGER_OK && pager.count == 1);
    get(&pager, (DbLocator){0,0}, 258, "1234567890123456789012345678901", 10, 27);
    CHECK(db_insert(&one, 7, "ABCDEFGHIJKLMNOPQ", 42) == DB_OK);
    CHECK(db_pack_pages(&one, &pager) == PAGER_OK && pager.count == 2);
    get(&pager, (DbLocator){1,0}, 7, "ABCDEFGHIJKLMNOPQ", 42, 105);
    CHECK(db_unpack_pages(&pager, &destination) == PAGER_OK);
    equal_table(&one, &destination);

#if INT_MAX >= 0x01020304
    const unsigned char wide_page[DB_PAGE_BYTES] = {
        1,56,8, [56] = 1,2,3,4,42,2,0xc3,0xa9
    };
    const unsigned char high_name[] = {0xc3,0xa9,0};
    db_init(&source);
    CHECK(db_insert(&source, 0x01020304, (const char *)high_name, 42) == DB_OK);
    CHECK(db_pack_pages(&source, &pager) == PAGER_OK && pager.count == 1);
    CHECK(memcmp(pager.pages[0].bytes, wide_page, sizeof wide_page) == 0);
    DbPager wide = {.count = 1};
    memcpy(wide.pages[0].bytes, wide_page, sizeof wide_page);
    CHECK(db_unpack_pages(&wide, &destination) == PAGER_OK);
    equal_table(&source, &destination);
    get(&wide, (DbLocator){0,0}, 0x01020304, (const char *)high_name, 42, 56);
    puts("PASS independent full-width page ID and high-bit name bytes");
#endif
    db_init(&source);
    for (int id = 1; id <= 7; ++id)
        CHECK(db_insert(&source, id, "A", id) == DB_OK);
    CHECK(db_pack_pages(&source, &pager) == PAGER_OK && pager.count == 1);
    CHECK(pager.pages[0].bytes[0] == 7 && pager.pages[0].bytes[13] == 15);
    get(&pager, (DbLocator){0,6}, 7, "A", 7, 15);

    db_init(&source);
    for (int id = 1; id <= DB_CAPACITY; ++id)
        CHECK(db_insert(&source, id, "1234567890123456789012345678901", id) == DB_OK);
    CHECK(db_pack_pages(&source, &pager) == PAGER_OK && pager.count == DB_PAGE_LIMIT);
    CHECK(db_unpack_pages(&pager, &destination) == PAGER_OK);
    equal_table(&source, &destination);
    get(&pager, (DbLocator){15,0}, 16, "1234567890123456789012345678901", 16, 987);
    CHECK(remove("rows.tdb") == 0);
    puts("PASS TinyDB checkpoint 4: packed pages, stable locators, validation and cumulative modules");
    return 0;
}
