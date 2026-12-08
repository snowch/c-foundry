#include "tinydbkit.h"
#include <stdio.h>
#include <string.h>

/* Public-only transfer example; the mandatory contract.c remains separate. */
int main(void) {
    TinyDbKit *a = NULL, *b = NULL;
    int id = -1, score = -1, rc = 1;
    char name[32] = "sentinel";
    if (tinydbkit_open(&a) != TINYDBKIT_OK ||
        tinydbkit_open(&b) != TINYDBKIT_OK) goto done;
    if (tinydbkit_statement(a,"INSERT INTO people VALUES (3, 'Ada', 42);",
                            NULL,NULL,0,NULL) != TINYDBKIT_OK ||
        tinydbkit_statement(b,"SELECT * FROM people WHERE id = 3;",
                            &id,name,sizeof name,&score) != TINYDBKIT_MISSING ||
        tinydbkit_statement(a,"SELECT * FROM people WHERE id = 3;",
                            &id,name,sizeof name,&score) != TINYDBKIT_OK) goto done;
    tinydbkit_close(a); a = NULL;
    if (id != 3 || score != 42 || strcmp(name,"Ada") != 0) goto done;
    printf("transfer copied row remains: %d %s %d\n",id,name,score);
    rc = 0;
done:
    tinydbkit_close(a); tinydbkit_close(b);
    return rc;
}
