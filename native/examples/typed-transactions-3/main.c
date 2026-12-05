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
static int query(const DbOwnedSnapshot *s) {
    DbAnalyticsResult a={0};DbSelectResult r={0};
    DbSelectSpec spec={1,100,80,100,DB_SELECT_SCORE_FIRST,DB_PLAN_AUTO,DB_COLUMN_PORTABLE};
    if(db_app_analytics(&s->app,80,100,DB_COLUMN_PORTABLE,&a)!=DB_OK ||
       db_app_select(&s->app,&spec,&r).phase!=SELECT_DONE)return 0;
    printf("generation=%" PRIuMAX " sum=%u sorted=",s->generation,a.sum);
    for(size_t i=0;i<r.rows.count;++i)printf("%s%d",i?",":"",r.rows.rows[i].id);
    puts("");return 1;
}
int main(void) {
    DbApp a=fixture();DbVersionedApp live={0};DbOwnedSnapshot old={0},fresh={0};
    if(db_versioned_init(&a,&live)!=DB_OK || db_txn_snapshot(&live,&old)!=DB_OK)return 1;
    DbTransaction request={.count=3,.ops={
        {DB_TXN_UPDATE,30,"Ada",91},{DB_TXN_DELETE,10,"",0},{DB_TXN_INSERT,42,"Bo",88}}};
    uintmax_t generation;
    if(db_txn_apply(&live,&request,&generation)!=DB_OK || db_txn_snapshot(&live,&fresh)!=DB_OK)return 1;
    return !(query(&old)&&query(&fresh));
}
