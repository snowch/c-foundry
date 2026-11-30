#include "persistence.h"
#include "query.h"
#include <limits.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(condition) do { if (!(condition)) { \
    fprintf(stderr, "FAIL line %d: %s\n", __LINE__, #condition); \
    exit(EXIT_FAILURE); } } while (0)

static void put_file(const unsigned char *bytes, size_t length) {
    FILE *file = fopen("fixture.tdb", "wb");
    CHECK(file);
    CHECK(fwrite(bytes, 1, length, file) == length);
    CHECK(fclose(file) == 0);
}

static void check_bytes(const unsigned char *bytes, size_t length) {
    unsigned char actual[128];
    FILE *file = fopen("saved.tdb", "rb");
    CHECK(file);
    CHECK(fread(actual, 1, sizeof actual, file) == length);
    CHECK(!ferror(file) && feof(file));
    CHECK(fclose(file) == 0);
    CHECK(memcmp(actual, bytes, length) == 0);
}

static void equal(const DbTable *a, const DbTable *b) {
    CHECK(a->count == b->count);
    for (size_t i = 0; i < a->count; ++i) {
        CHECK(a->rows[i].id == b->rows[i].id);
        CHECK(a->rows[i].score == b->rows[i].score);
        CHECK(strcmp(a->rows[i].name, b->rows[i].name) == 0);
    }
}

static void rejected(DbTable *destination, const DbTable *before,
                     const unsigned char *bytes, size_t n) {
    put_file(bytes, n);
    CHECK(db_load(destination, "fixture.tdb") == FILE_FORMAT);
    equal(destination, before);
}

int main(void) {
    const unsigned char empty[] = {0x54,0x44,0x42,0x33,1,0};
    const unsigned char expected[] = {
        0x54,0x44,0x42,0x33,1,2,
        0,0,1,2,10,3,'L','i','n',
        0,0,0,7,100,2,0xc3,0xa9
    };
    DbTable source, destination;
    db_init(&source);
    db_init(&destination);
    CHECK(db_save(&source, "saved.tdb") == FILE_OK);
    check_bytes(empty, sizeof empty);
    CHECK(db_insert(&destination, 99, "Keep", 20) == DB_OK);
    CHECK(db_load(&destination, "saved.tdb") == FILE_OK);
    equal(&source, &destination);

    DbQuery query;
    DbRow row;
    CHECK(db_parse("INSERT INTO people VALUES (258, 'Lin', 10);", &query) == DB_OK);
    CHECK(db_execute(&source, &query, NULL) == DB_OK);
    const unsigned char high[] = {0xc3,0xa9,0};
    CHECK(db_insert(&source, 7, (const char *)high, 100) == DB_OK);
    CHECK(db_save(&source, "saved.tdb") == FILE_OK);
    check_bytes(expected, sizeof expected);
    CHECK(db_load(&destination, "saved.tdb") == FILE_OK);
    equal(&source, &destination);
    CHECK(db_parse("SELECT * FROM people WHERE id = 258;", &query) == DB_OK);
    CHECK(db_execute(&destination, &query, &row) == DB_OK);
    CHECK(row.id == 258 && row.score == 10 && strcmp(row.name, "Lin") == 0);

    /* Independent byte fixture, not a save/load pair that could share a bug. */
    put_file(expected, sizeof expected);
    CHECK(db_load(&destination, "fixture.tdb") == FILE_OK);
    equal(&source, &destination);
    db_init(&destination);
    CHECK(db_insert(&destination, 99, "Keep", 20) == DB_OK);
    DbTable before = destination;
    for (size_t n = 0; n < sizeof expected; ++n)
        rejected(&destination, &before, expected, n);
    unsigned char bad[sizeof expected + 1];
    const size_t offsets[] = {0,4,5,10,11,11,12,19};
    const unsigned char values[] = {'X',2,17,101,32,0,0,101};
    for (size_t i = 0; i < sizeof offsets / sizeof offsets[0]; ++i) {
        memcpy(bad, expected, sizeof expected);
        bad[offsets[i]] = values[i];
        rejected(&destination, &before, bad, sizeof expected);
    }
    memcpy(bad, expected, sizeof expected);
    memcpy(bad + 15, expected + 6, 4); /* second ID duplicates first */
    rejected(&destination, &before, bad, sizeof expected);
    memcpy(bad, expected, sizeof expected);
    memset(bad + 6, 0, 4);
    rejected(&destination, &before, bad, sizeof expected);
#if INT_MAX < UINT32_MAX
    memcpy(bad, expected, sizeof expected);
    memset(bad + 6, 0xff, 4); /* ID is outside the supported int range */
    rejected(&destination, &before, bad, sizeof expected);
#endif
    memcpy(bad, expected, sizeof expected);
    bad[sizeof expected] = 0;
    rejected(&destination, &before, bad, sizeof bad);

    CHECK(db_load(&destination, "missing.tdb") == FILE_IO);
    equal(&destination, &before);
    CHECK(db_save(&source, "missing-dir/file.tdb") == FILE_IO);
    CHECK(db_load(&destination, NULL) == FILE_INVALID);
    equal(&destination, &before);
    CHECK(db_save(NULL, "saved.tdb") == FILE_INVALID);
    check_bytes(expected, sizeof expected);
    /* Deliberately malformed table objects test save's validation boundary.
     * Normal db_insert calls reject invalid fields and duplicate IDs. */
    DbTable invalid = source;
    invalid.count = DB_CAPACITY + 1;
    CHECK(db_save(&invalid, "saved.tdb") == FILE_INVALID);
    check_bytes(expected, sizeof expected);
    invalid = source;
    invalid.rows[0].id = 0;
    CHECK(db_save(&invalid, "saved.tdb") == FILE_INVALID);
    check_bytes(expected, sizeof expected);
    invalid = source;
    invalid.rows[1].id = invalid.rows[0].id;
    CHECK(db_save(&invalid, "saved.tdb") == FILE_INVALID);
    check_bytes(expected, sizeof expected);
    invalid = source;
    invalid.rows[0].score = 101;
    CHECK(db_save(&invalid, "saved.tdb") == FILE_INVALID);
    check_bytes(expected, sizeof expected);
    invalid = source;
    invalid.rows[0].score = -1;
    CHECK(db_save(&invalid, "saved.tdb") == FILE_INVALID);
    check_bytes(expected, sizeof expected);
    invalid = source;
    invalid.rows[0].name[0] = '\0';
    CHECK(db_save(&invalid, "saved.tdb") == FILE_INVALID);
    check_bytes(expected, sizeof expected);
    invalid = source;
    memset(invalid.rows[0].name, 'X', sizeof invalid.rows[0].name);
    CHECK(db_save(&invalid, "saved.tdb") == FILE_INVALID);
    check_bytes(expected, sizeof expected);
    puts("PASS invalid save inputs rejected before changing exact destination bytes");

    /* Native Linux and the Linux guest expose these actual stream failures.
     * Other hosts can still run the portable file contract above. */
#if defined(__linux__)
    CHECK(db_load(&destination, ".") == FILE_IO);
    equal(&destination, &before);
    FILE *full = fopen("/dev/full", "wb");
    if (full) {
        CHECK(setvbuf(full, NULL, _IOFBF, BUFSIZ) == 0);
        CHECK(fwrite("x", 1, 1, full) == 1);
        CHECK(fclose(full) != 0);
        CHECK(db_save(&source, "/dev/full") == FILE_IO);
        full = fopen("/dev/full", "wb");
        CHECK(full);
        CHECK(setvbuf(full, NULL, _IONBF, 0) == 0);
        CHECK(fwrite("x", 1, 1, full) == 0 && ferror(full));
        (void)fclose(full);
        puts("PASS actual Linux unbuffered write failure");
        puts("PASS actual Linux buffered close failure and save failure");
    }
#endif
#if INT_MAX >= 0x01020304
    /* Every ID byte is nonzero. Compare the encoder to an independent
     * fixture and separately decode those literal bytes into a live table. */
    const unsigned char wide[] = {
        0x54,0x44,0x42,0x33,1,1,
        0x01,0x02,0x03,0x04,42,2,'B','o'
    };
    db_init(&source);
    CHECK(db_insert(&source, 0x01020304, "Bo", 42) == DB_OK);
    CHECK(db_save(&source, "saved.tdb") == FILE_OK);
    check_bytes(wide, sizeof wide);
    put_file(wide, sizeof wide);
    db_init(&destination);
    CHECK(db_insert(&destination, 99, "Keep", 20) == DB_OK);
    CHECK(db_load(&destination, "fixture.tdb") == FILE_OK);
    equal(&source, &destination);
    CHECK(destination.count == 1 && destination.rows[0].id == 0x01020304 &&
          destination.rows[0].score == 42 &&
          strcmp(destination.rows[0].name, "Bo") == 0);
    puts("PASS independent full-width ID fixture: 01 02 03 04");
#endif
    db_init(&source);
    for (int id = 1; id <= DB_CAPACITY; ++id)
        CHECK(db_insert(&source, id, "1234567890123456789012345678901", 0) == DB_OK);
    CHECK(db_save(&source, "saved.tdb") == FILE_OK);
    CHECK(db_load(&destination, "saved.tdb") == FILE_OK);
    equal(&source, &destination);
    CHECK(remove("saved.tdb") == 0 && remove("fixture.tdb") == 0);
    puts("PASS TinyDB checkpoint 3: portable bytes, cumulative query/table, roundtrip, validation and unchanged destination");
    return 0;
}
