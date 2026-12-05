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
    if(db_coordinator_create(&a,UINTMAX_MAX,&c).code!=COORD_OK)return 1;
    const size_t offers=5;
    uintmax_t tickets[4]={0};size_t admitted=0,full=0;
    DbTransaction request={.count=1,.ops={{DB_TXN_UPDATE,30,"Ada",91}}};
    for(size_t i=0;i<offers;++i) {
        uintmax_t ticket=77;
        DbCoordStatus s=db_coordinator_offer(c,&request,&ticket);
        if(s.code==COORD_OK)tickets[admitted++]=ticket;
        else if(s.code==COORD_FULL && ticket==77)++full;else return 1;
    }
    if(db_coordinator_start(c).code!=COORD_OK || db_coordinator_close(c).code!=COORD_OK ||
       db_coordinator_join(c).code!=COORD_OK)return 1;
    DbCoordReply reply={0};
    for(size_t i=0;i<admitted;++i)
        if(db_coordinator_collect(c,tickets[i],false,&reply).code!=COORD_OK || reply.status!=DB_OK)return 1;
    printf("admitted=%zu full=%zu final_generation=%" PRIuMAX "\n",admitted,full,reply.generation);
    return db_coordinator_destroy(&c).code!=COORD_OK;
}
