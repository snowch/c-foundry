#include "table.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(test) do { if (!(test)) { fprintf(stderr, "FAIL line %d: %s\n", __LINE__, #test); exit(1); } } while (0)

/* Compare logical fields, not padding bytes. */
static void expect_row(const DbRow *row, int id, const char *name, int score) {
    CHECK(row->id == id);
    CHECK(memchr(row->name, '\0', sizeof row->name) != NULL);
    CHECK(strcmp(row->name, name) == 0);
    CHECK(row->score == score);
}
static void expect_same(const DbTable *table, const DbTable *before) {
    CHECK(table->count == before->count);
    for (size_t i = 0; i < table->count; ++i)
        expect_row(&table->rows[i], before->rows[i].id, before->rows[i].name, before->rows[i].score);
}

int main(void) {
    DbTable db;
    db_init(&db);
    CHECK(db.count == 0);
    DbRow out = {99, "untouched", 23};
    CHECK(db_find(&db, 4, &out) == DB_NOT_FOUND);
    expect_row(&out, 99, "untouched", 23);
    CHECK(db_delete(&db, 4) == DB_NOT_FOUND);
    CHECK(db_update(&db, 4, "Grace", 28) == DB_NOT_FOUND);

    char input[] = "Ada";
    CHECK(db_insert(&db, 4, input, 0) == DB_OK);
    input[0] = 'X';
    CHECK(db_insert(&db, 7, "Grace", 100) == DB_OK);
    CHECK(db_find(&db, 4, &out) == DB_OK);
    expect_row(&out, 4, "Ada", 0);
    out.name[0] = 'Y';
    CHECK(db_find(&db, 4, &out) == DB_OK);
    expect_row(&out, 4, "Ada", 0);
    CHECK(db_find(&db, 7, &out) == DB_OK);
    expect_row(&out, 7, "Grace", 100);

    DbTable before = db;
    CHECK(db_insert(&db, 4, "duplicate", 13) == DB_DUPLICATE);
    CHECK(db_insert(&db, 0, "invalid", 13) == DB_INVALID);
    CHECK(db_insert(&db, 5, NULL, 13) == DB_INVALID);
    CHECK(db_insert(&db, 5, "", 13) == DB_INVALID);
    CHECK(db_insert(&db, 5, "12345678901234567890123456789012", 13) == DB_INVALID);
    CHECK(db_insert(&db, 5, "valid", -1) == DB_INVALID);
    CHECK(db_insert(&db, 5, "valid", 101) == DB_INVALID);
    expect_same(&db, &before);
    /* Validation must precede lookup, including when the ID is absent.
     * Check the entire logical table immediately after each failed update. */
    CHECK(db_update(&db, 0, "valid", 13) == DB_INVALID);
    expect_same(&db, &before);
    CHECK(db_update(&db, -1, "valid", 13) == DB_INVALID);
    expect_same(&db, &before);
    CHECK(db_update(&db, 4, NULL, 13) == DB_INVALID);
    expect_same(&db, &before);
    CHECK(db_update(&db, 4, "valid", 101) == DB_INVALID);
    expect_same(&db, &before);
    CHECK(db_update(&db, 8, "", 20) == DB_INVALID);
    expect_same(&db, &before);
    CHECK(db_update(&db, 8, "absent", -1) == DB_INVALID);
    expect_same(&db, &before);
    CHECK(db_update(&db, 8, "absent", 20) == DB_NOT_FOUND);
    expect_same(&db, &before);
    /* The nonempty table must also preserve a prior successful output row. */
    CHECK(db_find(&db, 17, &out) == DB_NOT_FOUND);
    expect_row(&out, 7, "Grace", 100);
    expect_same(&db, &before);
    CHECK(db_delete(&db, -1) == DB_INVALID);
    CHECK(db_delete(&db, 8) == DB_NOT_FOUND);
    CHECK(db_find(&db, -1, &out) == DB_INVALID);
    expect_row(&out, 7, "Grace", 100);
    CHECK(db_find(&db, 4, NULL) == DB_INVALID);
    expect_same(&db, &before);

    CHECK(db_update(&db, 4, "1234567890123456789012345678901", 42) == DB_OK);
    CHECK(db_find(&db, 4, &out) == DB_OK);
    expect_row(&out, 4, "1234567890123456789012345678901", 42);
    CHECK(db.rows[0].id == 4 && db.rows[1].id == 7);
    for (int id = 10; id < 10 + DB_CAPACITY - 2; ++id)
        CHECK(db_insert(&db, id, "fill", id) == DB_OK);
    CHECK(db.count == DB_CAPACITY);
    before = db;
    CHECK(db_insert(&db, 99, "overflow", 70) == DB_FULL);
    CHECK(db_insert(&db, 4, "dupe while full", 70) == DB_DUPLICATE);
    CHECK(db_insert(&db, 99, "", 70) == DB_INVALID);
    expect_same(&db, &before);
    CHECK(db_delete(&db, 11) == DB_OK);
    CHECK(db.count == DB_CAPACITY - 1);
    for (size_t i = 0; i < db.count; ++i) {
        size_t original = i < 3 ? i : i + 1;
        expect_row(&db.rows[i], before.rows[original].id, before.rows[original].name, before.rows[original].score);
    }
    CHECK(db_find(&db, 11, &out) == DB_NOT_FOUND);
    CHECK(db_insert(&db, 99, "reused slot", 70) == DB_OK);
    expect_row(&db.rows[DB_CAPACITY - 1], 99, "reused slot", 70);
    CHECK(db_delete(&db, 4) == DB_OK);
    CHECK(db.rows[0].id == 7);
    CHECK(db_delete(&db, 99) == DB_OK);
    while (db.count) CHECK(db_delete(&db, db.rows[0].id) == DB_OK);
    CHECK(db_find(&db, 7, &out) == DB_NOT_FOUND);
    CHECK(db_insert(&db, 12, "new", 33) == DB_OK);
    CHECK(db_find(&db, 12, &out) == DB_OK);
    expect_row(&out, 12, "new", 33);
    puts("PASS TinyDB checkpoint 1: copy ownership, validation, insert/find/update/delete, order, capacity, failure invariants and reuse");
    return 0;
}
