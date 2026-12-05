#define _POSIX_C_SOURCE 200809L
#include "../../projects/tinydb/service.h"
#include <inttypes.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <sys/socket.h>
#include <sys/time.h>
static DbCoordinator *create(const char *path,size_t log_limit){
    DbOwnedSnapshot initial={0};db_app_init(&initial.app);DbCoordinator *owner=NULL;
    if(db_save(&initial.app.table,path)!=FILE_OK)return NULL;
    DbJournalOwnerStatus result=db_coordinator_create_journal(&initial,path,log_limit,UINTMAX_MAX,UINTMAX_MAX,&owner);
    if(result.coordination.code!=COORD_OK||result.journal.code!=JOURNAL_OK||db_coordinator_start(owner).code!=COORD_OK)return NULL;
    return owner;
}
static int close_owner(DbCoordinator **owner){
    return db_coordinator_close(*owner).code==COORD_OK&&db_coordinator_join(*owner).code==COORD_OK&&db_coordinator_destroy(owner).code==COORD_OK;
}
int main(void){
    DbCoordinator *o=create("dispatch-base.tdb",4096);if(!o)return 1;
    const char *sql[]={"INSERT INTO people VALUES (8, 'Lin', 10);","SELECT * FROM people WHERE id = 8;"};
    DbServiceResponse r={0};
    for(size_t i=0;i<2;++i){DbServicePayload p={.length=strlen(sql[i])};memcpy(p.bytes,sql[i],p.length);
        if(!db_service_dispatch(o,&p,&r))return 1;
        printf("code=%d",(int)r.code);if(r.code==WIRE_SELECT_OK)printf(" row=%d,%s,%d",r.row.id,r.row.name,r.row.score);puts("");
    }
    DbOwnedSnapshot s={0};if(db_coordinator_snapshot(o,&s).code!=COORD_OK)return 1;
    printf("generation=%" PRIuMAX "\n",s.generation);return !close_owner(&o);
}
