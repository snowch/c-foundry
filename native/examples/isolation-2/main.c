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
    /* Separate two +1 intentions; compare stale proposal and recomputation. */
    Versioned retry={10,1};
    unsigned observed=retry.version;
    int stale_proposal=retry.value+1;
    if(!compare_commit(&retry,observed,retry.value+1))return 1;
    Versioned stale_copy=retry,fresh_copy=retry;
    bool stale_ok=compare_commit(&stale_copy,retry.version,stale_proposal);
    int refreshed_value=fresh_copy.value;unsigned refreshed_version=fresh_copy.version;
    bool fresh_ok=compare_commit(&fresh_copy,refreshed_version,refreshed_value+1);
    printf("refreshed_stale=%d@%u recomputed=%d@%u accepted=%d,%d\n",
        stale_copy.value,stale_copy.version,fresh_copy.value,fresh_copy.version,stale_ok,fresh_ok);
    return 0;
}
