#include "tinydbkit.h"
#include <stdio.h>
#include <string.h>

int main(void) {
    if (tinydbkit_abi() != TINYDBKIT_ABI) return 1;
    TinyDbKit *db = NULL;
    if (tinydbkit_open(&db) != TINYDBKIT_OK) return 2;
    int id = -1, score = -1, exit_code = 3;
    char name[32] = "untouched";
    if (tinydbkit_statement(db, "INSERT INTO people VALUES (8, 'Lin', 10);",
                             NULL, NULL, 0, NULL) != TINYDBKIT_OK) goto done;
    if (tinydbkit_statement(db, "SELECT * FROM people WHERE id = 8;",
                             &id, name, sizeof name, &score) != TINYDBKIT_OK) goto done;
    printf("id=%d name=%s score=%d\n", id, name, score);
    if (tinydbkit_statement(db, "SELECT * FROM people WHERE id = 99;",
                             &id, name, sizeof name, &score) != TINYDBKIT_MISSING) goto done;
    printf("missing retained=%d\n", id == 8 && score == 10 && strcmp(name, "Lin") == 0);
    exit_code = 0;
done:
    tinydbkit_close(db);
    return exit_code;
}
