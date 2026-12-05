#include "../../projects/tinydb/coordinator.h"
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
    DbApp a=fixture();DbCoordinator *c=NULL;DbOwnedSnapshot old={0},fresh={0};
    if(db_coordinator_create(&a,UINTMAX_MAX,&c).code!=COORD_OK ||
       db_coordinator_snapshot(c,&old).code!=COORD_OK)return 1;
    DbTransaction request={.count=3,.ops={
        {DB_TXN_UPDATE,30,"Ada",91},{DB_TXN_DELETE,10,"",0},{DB_TXN_INSERT,42,"Bo",88}}};
    uintmax_t ticket=0;DbCoordReply reply={0};
    if(db_coordinator_offer(c,&request,&ticket).code!=COORD_OK)return 1;
    request.ops[2].score=0; /* caller mutation cannot change admitted copy */
    if(db_coordinator_start(c).code!=COORD_OK || db_coordinator_close(c).code!=COORD_OK ||
       db_coordinator_join(c).code!=COORD_OK || db_coordinator_collect(c,ticket,false,&reply).code!=COORD_OK ||
       db_coordinator_snapshot(c,&fresh).code!=COORD_OK)return 1;
    DbAnalyticsResult x={0},y={0};
    if(db_app_analytics(&old.app,80,100,DB_COLUMN_AUTO,&x)!=DB_OK ||
       db_app_analytics(&fresh.app,80,100,DB_COLUMN_AUTO,&y)!=DB_OK)return 1;
    printf("ticket=%" PRIuMAX " success=%d old=%" PRIuMAX "/%u fresh=%" PRIuMAX "/%u\n",
           reply.ticket,reply.status==DB_OK,old.generation,x.sum,fresh.generation,y.sum);
    return db_coordinator_destroy(&c).code!=COORD_OK;
}
