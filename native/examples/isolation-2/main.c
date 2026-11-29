#include <limits.h>
#include <stdbool.h>
#include <stdio.h>

typedef struct { int value; unsigned version; } Versioned;

bool compare_commit(Versioned *db, unsigned observed, int value) {
    if(db->version!=observed || db->version==UINT_MAX) return false;
    db->value=value; ++db->version;
    return true;
}

int main(void) {
    Versioned db={10,1};
    unsigned first=db.version, second=db.version;
    bool a=compare_commit(&db,first,11);
    Versioned before=db;
    bool refresh=false;
    if(refresh) second=db.version;
    bool b=compare_commit(&db,second,12);
    bool preserved=db.value==before.value && db.version==before.version;
    printf("first=%d second_accepted=%d second_preserved=%d value=%d version=%u\n",
           a,b,preserved,db.value,db.version);
    Versioned last={7,UINT_MAX};
    bool saturated=!compare_commit(&last,UINT_MAX,9);
    printf("saturation_rejected=%d preserved=%d\n",
           saturated,last.value==7&&last.version==UINT_MAX);
    return 0;
}
