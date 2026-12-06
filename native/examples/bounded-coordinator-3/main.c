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
    DbApp a=fixture();DbCoordinator *c=NULL;
    const uintmax_t limit=2;
    if(db_coordinator_create(&a,limit,&c).code!=COORD_OK || db_coordinator_start(c).code!=COORD_OK)return 1;
    DbTransaction request={.count=1,.ops={{DB_TXN_UPDATE,30,"Ada",91}}};
    size_t admitted=0,exhausted=0;DbCoordReply reply={0};
    for(size_t i=0;i<3;++i) {
        uintmax_t ticket=77;DbCoordStatus s=db_coordinator_offer(c,&request,&ticket);
        if(s.code==COORD_EXHAUSTED && ticket==77){++exhausted;continue;}
        if(s.code!=COORD_OK || db_coordinator_collect(c,ticket,true,&reply).code!=COORD_OK)return 1;
        ++admitted;
    }
    DbCoordReply old={99,77,DB_FULL};
    int stale=db_coordinator_collect(c,1,false,&old).code==COORD_NOT_FOUND && old.ticket==99;
    if(db_coordinator_close(c).code!=COORD_OK || db_coordinator_join(c).code!=COORD_OK)return 1;
    printf("admitted=%zu exhausted=%zu stale_rejected=%d generation=%" PRIuMAX "\n",admitted,exhausted,stale,reply.generation);
    return db_coordinator_destroy(&c).code!=COORD_OK;
}
