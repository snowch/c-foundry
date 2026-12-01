/* Independent TDB3 byte fixture for a recovery decision. Run in scratch space. */
#include "persistence.h"
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(condition) do { if (!(condition)) { \
    fprintf(stderr, "FAIL line %d: %s\n", __LINE__, #condition); \
    exit(EXIT_FAILURE); } } while (0)

static const unsigned char complete[] = {
    0x54, 0x44, 0x42, 0x33, 1, 1,   /* TDB3, version 1, one row */
    0, 0, 0, 42, 87, 3,             /* ID, score, three name bytes */
    0x4c, 0x69, 0x6e                 /* Lin */
};

static void fixture(const char *path, size_t length) {
    FILE *file = fopen(path, "wb");
    CHECK(file != NULL);
    const int written = fwrite(complete, 1, length, file) == length;
    CHECK(fclose(file) == 0);
    CHECK(written);
}

static void retained(const DbTable *table) {
    CHECK(table->count == 1);
    CHECK(table->rows[0].id == 7);
    CHECK(strcmp(table->rows[0].name, "Keep") == 0);
    CHECK(table->rows[0].score == 88);
}

int main(void) {
    DbTable table;
    db_init(&table);
    CHECK(db_insert(&table, 7, "Keep", 88) == DB_OK);

    /* The checker runs in a fresh empty directory. */
    CHECK(db_load(&table, "missing.tdb") == FILE_IO);
    retained(&table);
    puts("missing=FILE_IO preserved=1");

    fixture("rows.tdb", sizeof complete - 1);
    CHECK(db_load(&table, "rows.tdb") == FILE_FORMAT);
    retained(&table);
    puts("truncated=FILE_FORMAT preserved=1");

    /* Correct the input. A nonzero errno is not a status for db_load. */
    fixture("rows.tdb", sizeof complete);
    errno = ERANGE;
    CHECK(db_load(&table, "rows.tdb") == FILE_OK);
    CHECK(table.count == 1);
    CHECK(table.rows[0].id == 42);
    CHECK(strcmp(table.rows[0].name, "Lin") == 0);
    CHECK(table.rows[0].score == 87);
    puts("corrected=FILE_OK id=42 name=Lin score=87");
    return EXIT_SUCCESS;
}
