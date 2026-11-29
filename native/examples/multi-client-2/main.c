#include <stdbool.h>
#include <stdio.h>

typedef struct {
    unsigned owner;
    bool active;
    int committed, working;
} SessionDB;

bool tx_begin(SessionDB *db, unsigned session) {
    if (!session || db->active) return false;
    db->owner=session; db->working=db->committed; db->active=true;
    return true;
}
bool tx_set(SessionDB *db, unsigned session, int value) {
    if (!db->active || db->owner!=session) return false;
    db->working=value; return true;
}
bool tx_commit(SessionDB *db, unsigned session) {
    if (!db->active || db->owner!=session) return false;
    db->committed=db->working; db->active=false; db->owner=0;
    return true;
}
bool tx_rollback(SessionDB *db, unsigned session) {
    if (!db->active || db->owner!=session) return false;
    db->working=db->committed; db->active=false; db->owner=0;
    return true;
}
bool same_state(SessionDB a, SessionDB b) {
    return a.owner==b.owner && a.active==b.active &&
        a.committed==b.committed && a.working==b.working;
}
int main(void) {
    SessionDB db={0};
    bool zero_rejected=!tx_begin(&db,0);
    if (!tx_begin(&db,1) || !tx_set(&db,1,42)) return 1;
    SessionDB before=db;
    bool begin=!tx_begin(&db,2) && same_state(db,before);
    bool set=!tx_set(&db,2,99) && same_state(db,before);
    bool commit=!tx_commit(&db,2) && same_state(db,before);
    bool rollback=!tx_rollback(&db,2) && same_state(db,before);
    bool right=tx_commit(&db,1);
    printf("zero_rejected=%d other_begin=%d other_set=%d other_commit=%d other_rollback=%d\n",
           zero_rejected,begin,set,commit,rollback);
    printf("owner_committed=%d value=%d active=%d owner=%u\n",
           right,db.committed,db.active,db.owner);
    if (!tx_begin(&db,2) || !tx_set(&db,2,99)) return 1;
    bool rolled=tx_rollback(&db,2);
    printf("next_rollback=%d committed=%d working=%d active=%d owner=%u\n",
           rolled,db.committed,db.working,db.active,db.owner);
    return 0;
}
