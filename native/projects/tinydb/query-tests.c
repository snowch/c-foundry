#include "query.h"
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(test) do { if (!(test)) { fprintf(stderr, "FAIL line %d: %s\n", __LINE__, #test); exit(1); } } while (0)

static void row_is(const DbRow *row, int id, const char *name, int score) {
    CHECK(row->id == id && row->score == score);
    CHECK(memchr(row->name, '\0', sizeof row->name) != NULL);
    CHECK(strcmp(row->name, name) == 0);
}
static void table_same(const DbTable *table, const DbTable *before) {
    CHECK(table->count == before->count);
    for (size_t i = 0; i < before->count; ++i)
        row_is(&table->rows[i], before->rows[i].id, before->rows[i].name, before->rows[i].score);
}
static void query_is(const DbQuery *q, DbQueryKind kind, int id, const char *name, int score) {
    CHECK(q->kind == kind && q->id == id && q->score == score);
    CHECK(memchr(q->name, '\0', sizeof q->name) != NULL);
    CHECK(strcmp(q->name, name) == 0);
}

int main(void) {
    DbQuery q = {QUERY_SELECT, 99, "unchanged", 17};
    CHECK(db_parse("INSERT INTO people VALUES (8, 'Lin', 10);", &q) == DB_OK);
    query_is(&q, QUERY_INSERT, 8, "Lin", 10);
    CHECK(db_parse("\tINSERT INTO people VALUES(03,'Sam Lee',100);  ", &q) == DB_OK);
    query_is(&q, QUERY_INSERT, 3, "Sam Lee", 100);
    CHECK(db_parse("INSERT INTO people VALUES (3, ' A7 ', 1);", &q) == DB_OK);
    query_is(&q, QUERY_INSERT, 3, " A7 ", 1);
    CHECK(db_parse("INSERT INTO people VALUES (1, '1234567890123456789012345678901', 0);", &q) == DB_OK);
    query_is(&q, QUERY_INSERT, 1, "1234567890123456789012345678901", 0);
    char largest[96];
    int length = snprintf(largest, sizeof largest, "SELECT * FROM people WHERE id = %d;", INT_MAX);
    CHECK(length > 0 && (size_t)length < sizeof largest);
    CHECK(db_parse(largest, &q) == DB_OK);
    query_is(&q, QUERY_SELECT, INT_MAX, "", 0);
    const char *invalid[] = {
        "", "insert INTO people VALUES (8, 'Lin', 10);",
        "INSERTINTO people VALUES (8, 'Lin', 10);", "INSERT INTO other VALUES (8, 'Lin', 10);",
        "INSERT INTO people VALUES (0, 'Lin', 10);",
        "INSERT INTO people VALUES (8, '', 10);",
        "INSERT INTO people VALUES (8, '12345678901234567890123456789012', 10);",
        "INSERT INTO people VALUES (8, 'Lin', 101);",
        "INSERT INTO people VALUES (8, 'Lin', -1);",
        "INSERT INTO people VALUES (8, 'Lin', 10)",
        "INSERT INTO people VALUES (8 'Lin', 10);",
        "INSERT INTO people VALUES (8, 'Lin, 10);",
        "INSERT INTO people VALUES (8, 'Lin!', 10);",
        "INSERT INTO people VALUES (8, 'Lin\tLee', 10);",
        "INSERT INTO people VALUES (8, 'Lin', 10); trailing",
        "SELECT id FROM people WHERE id = 8;", "SELECT * FROM people WHERE id = 0;",
        "SELECT * FROM people WHERE id = 999999999999999999999999999999999999;",
        "SELECT * FROM people WHERE id = +8;", "SELECT * FROM people WHERE id = 8; SELECT",
        "UPDATE people SET score=10 WHERE id=8;"
    };
    for (size_t i = 0; i < sizeof invalid / sizeof invalid[0]; ++i) {
        CHECK(db_parse(invalid[i], &q) == DB_INVALID);
        query_is(&q, QUERY_SELECT, INT_MAX, "", 0);
    }
    char overflow[96];
    length = snprintf(overflow, sizeof overflow, "SELECT * FROM people WHERE id = %d0;", INT_MAX);
    CHECK(length > 0 && (size_t)length < sizeof overflow);
    CHECK(db_parse(overflow, &q) == DB_INVALID);
    query_is(&q, QUERY_SELECT, INT_MAX, "", 0);
    CHECK(db_parse(NULL, &q) == DB_INVALID);
    query_is(&q, QUERY_SELECT, INT_MAX, "", 0);
    CHECK(db_parse("SELECT * FROM people WHERE id=8;", NULL) == DB_INVALID);

    DbTable table;
    db_init(&table);
    DbRow out = {99, "untouched", 23};
    CHECK(db_parse("INSERT INTO people VALUES (8, 'Lin', 10);", &q) == DB_OK);
    CHECK(db_execute(&table, &q, &out) == DB_OK);
    row_is(&out, 99, "untouched", 23);
    CHECK(table.count == 1);
    DbTable before = table;
    CHECK(db_execute(&table, &q, NULL) == DB_DUPLICATE);
    table_same(&table, &before);
    CHECK(db_parse("SELECT * FROM people WHERE id=8;", &q) == DB_OK);
    CHECK(db_execute(&table, &q, &out) == DB_OK);
    row_is(&out, 8, "Lin", 10);
    out.name[0] = 'X';
    CHECK(db_execute(&table, &q, &out) == DB_OK);
    row_is(&out, 8, "Lin", 10);
    CHECK(db_execute(&table, &q, NULL) == DB_INVALID);
    CHECK(db_parse("SELECT * FROM people WHERE id=17;", &q) == DB_OK);
    CHECK(db_execute(&table, &q, &out) == DB_NOT_FOUND);
    row_is(&out, 8, "Lin", 10);
    table_same(&table, &before);
    CHECK(db_execute(&table, NULL, &out) == DB_INVALID);
    DbQuery unsupported = {.kind = (DbQueryKind)99};
    CHECK(db_execute(&table, &unsupported, &out) == DB_INVALID);
    row_is(&out, 8, "Lin", 10);
    table_same(&table, &before);
    for (int id = 100; id < 100 + DB_CAPACITY - 1; ++id) {
        char text[96];
        CHECK(snprintf(text, sizeof text, "INSERT INTO people VALUES (%d, 'row', 0);", id) > 0);
        CHECK(db_parse(text, &q) == DB_OK);
        CHECK(db_execute(&table, &q, NULL) == DB_OK);
    }
    CHECK(table.count == DB_CAPACITY);
    before = table;
    CHECK(db_parse("INSERT INTO people VALUES (99, 'extra', 70);", &q) == DB_OK);
    CHECK(db_execute(&table, &q, &out) == DB_FULL);
    row_is(&out, 8, "Lin", 10);
    table_same(&table, &before);
    CHECK(db_parse("INSERT INTO people VALUES (8, 'duplicate', 70);", &q) == DB_OK);
    CHECK(db_execute(&table, &q, NULL) == DB_DUPLICATE);
    table_same(&table, &before);
    puts("PASS TinyDB checkpoint 2: complete syntax, bounded integers/names, failed parse output, real table dispatch and failure invariants");
    return 0;
}
