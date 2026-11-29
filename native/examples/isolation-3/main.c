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
    Versioned saved=db;
    Versioned first=db;
    if(!compare_commit(&db,db.version,20)) return 1;
    Versioned second=db;
    printf("statement_reads=%d@%u,%d@%u same_value=%d same_version=%d\n",
           first.value,first.version,second.value,second.version,
           first.value==second.value,first.version==second.version);
    printf("snapshot_reads=%d@%u,%d@%u\n",
           saved.value,saved.version,saved.value,saved.version);
    return 0;
}
