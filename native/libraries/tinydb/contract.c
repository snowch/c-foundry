#include "tinydbkit.h"
#include <stdio.h>
#include <string.h>
#define CHECK(x) do { if (!(x)) { fprintf(stderr,"contract failed at line %d: %s\n", __LINE__, #x); goto done; } } while (0)
int main(void) {
    TinyDbKit *a = NULL, *b = NULL;
    int result = 1, id = -1, score = -1;
    char name[32] = "sentinel";
    CHECK(tinydbkit_abi() == 1u);
    CHECK(tinydbkit_open(NULL) == TINYDBKIT_INVALID);
    CHECK(tinydbkit_open(&a) == TINYDBKIT_OK && a != NULL);
    TinyDbKit *original = a;
    int again = tinydbkit_open(&a);
    if (a != original) { /* A faulty replacement must not leak the original. */
        tinydbkit_close(a); a = original;
        fprintf(stderr, "occupied open replaced its owner\n");
        goto done;
    }
    CHECK(again == TINYDBKIT_INVALID);
    CHECK(tinydbkit_open(&b) == TINYDBKIT_OK && b != NULL && a != b);
    CHECK(tinydbkit_statement(a, "INSERT INTO people VALUES (8, 'Lin', 10);",
                               &id, name, sizeof name, &score) == TINYDBKIT_OK);
    CHECK(id == -1 && score == -1 && strcmp(name, "sentinel") == 0);
    CHECK(tinydbkit_statement(NULL, "SELECT * FROM people WHERE id = 8;",
                               &id,name,sizeof name,&score) == TINYDBKIT_INVALID);
    CHECK(tinydbkit_statement(a,NULL,&id,name,sizeof name,&score) == TINYDBKIT_INVALID);
    CHECK(tinydbkit_statement(a,"SELECT * FROM people WHERE id = 8;",
                               NULL,name,sizeof name,&score) == TINYDBKIT_INVALID);
    CHECK(tinydbkit_statement(a,"SELECT * FROM people WHERE id = 8;",
                               &id,NULL,sizeof name,&score) == TINYDBKIT_INVALID);
    CHECK(tinydbkit_statement(a,"SELECT * FROM people WHERE id = 8;",
                               &id,name,sizeof name,NULL) == TINYDBKIT_INVALID);
    CHECK(tinydbkit_statement(a,"SELECT * FROM people WHERE id = 8;",
                               &id,name,0,&score) == TINYDBKIT_INVALID);
    CHECK(id == -1 && score == -1 && strcmp(name, "sentinel") == 0);
    CHECK(tinydbkit_statement(a, "INSERT INTO people VALUES (8, 'No', 99);",
                               NULL, NULL, 0, NULL) == TINYDBKIT_DUPLICATE);
    CHECK(tinydbkit_statement(a, "INSERT INTO people VALUES (7, 'No', 101);",
                               NULL, NULL, 0, NULL) == TINYDBKIT_INVALID);
    CHECK(tinydbkit_statement(b, "SELECT * FROM people WHERE id = 8;",
                               &id, name, sizeof name, &score) == TINYDBKIT_MISSING);
    CHECK(tinydbkit_statement(a, "SELECT * FROM people WHERE id = 8;",
                               &id, name, 3, &score) == TINYDBKIT_INVALID);
    CHECK(id == -1 && score == -1 && strcmp(name, "sentinel") == 0);
    CHECK(tinydbkit_statement(a, "SELECT * FROM people WHERE id = 8;",
                               &id, name, 4, &score) == TINYDBKIT_OK);
    CHECK(id == 8 && score == 10 && strcmp(name, "Lin") == 0);
    name[0] = 'X';
    CHECK(tinydbkit_statement(a, "SELECT * FROM people WHERE id = 8;",
                               &id, name, sizeof name, &score) == TINYDBKIT_OK);
    CHECK(strcmp(name,"Lin") == 0);
    for (int i = 1; i <= 16; ++i) {
        if (i == 8) continue;
        char statement[64];
        int n = snprintf(statement,sizeof statement,"INSERT INTO people VALUES (%d, 'A', %d);",i,i);
        CHECK(n > 0 && (size_t)n < sizeof statement);
        CHECK(tinydbkit_statement(a,statement,NULL,NULL,0,NULL) == TINYDBKIT_OK);
    }
    CHECK(tinydbkit_statement(a,"INSERT INTO people VALUES (17, 'A', 1);",
                               NULL,NULL,0,NULL) == TINYDBKIT_FULL);
    CHECK(tinydbkit_statement(a,"INSERT INTO people VALUES (8, 'A', 1);",
                               NULL,NULL,0,NULL) == TINYDBKIT_DUPLICATE);
    CHECK(tinydbkit_statement(a,"SELECT * FROM people WHERE id = 17;",
                               &id,name,sizeof name,&score) == TINYDBKIT_MISSING);
    CHECK(id == 8 && score == 10 && strcmp(name,"Lin") == 0);
    tinydbkit_close(a); a = NULL;
    CHECK(id == 8 && score == 10 && strcmp(name, "Lin") == 0);
    puts("PASS TinyDB library independent caller: copied rows, ownership, errors, capacity");
    result = 0;
done:
    tinydbkit_close(a); tinydbkit_close(b); tinydbkit_close(NULL);
    return result;
}
