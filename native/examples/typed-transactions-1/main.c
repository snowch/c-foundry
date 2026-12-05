#include "../../projects/tinydb/transaction.h"
#include <stdio.h>
#include <inttypes.h>
static DbApp fixture(void) {
    DbApp a;db_app_init(&a);
    if(db_insert(&a.table,30,"Ada",90)!=DB_OK ||
       db_insert(&a.table,10,"Lin",80)!=DB_OK ||
       db_insert(&a.table,50,"Eve",70)!=DB_OK) { a.table.count=0; }
    return a;
}
int main(void) {
    DbApp a=fixture();DbVersionedApp live={0};DbOwnedSnapshot old={0};
    if(db_versioned_init(&a,&live)!=DB_OK || db_txn_snapshot(&live,&old)!=DB_OK)return 1;
    DbTransaction request={.count=3,.ops={
        {DB_TXN_UPDATE,30,"Ada",91},{DB_TXN_DELETE,10,"",0},{DB_TXN_INSERT,42,"Bo",88}}};
    uintmax_t generation=77;
    if(db_txn_apply(&live,&request,&generation)!=DB_OK)return 1;
    printf("old generation=%" PRIuMAX " ids=",old.generation);
    for(size_t i=0;i<old.app.table.count;++i)printf("%s%d",i?",":"",old.app.table.rows[i].id);
    printf("\nfresh generation=%" PRIuMAX " ids=",generation);
    for(size_t i=0;i<live.app.table.count;++i)printf("%s%d",i?",":"",live.app.table.rows[i].id);
    printf(" last_score=%d\n",live.app.table.rows[2].score);
}
