#include "../../projects/tinydb/coordinator.h"
#include <stdio.h>
#include <inttypes.h>
static int copy_rows(DbOwnedSnapshot *snapshot,size_t count) {
    const int ids[]={30,10,50,20,40,60,70,80,90};
    const int scores[]={90,20,90,0,100,80,79,85,80};
    DbApp app;db_app_init(&app);DbVersionedApp live={0};
    for(size_t i=0;i<count;++i)
        if(db_insert(&app.table,ids[i],"row",scores[i])!=DB_OK)return 0;
    return db_versioned_init(&app,&live)==DB_OK && db_txn_snapshot(&live,snapshot)==DB_OK;
}
int main(void) {
    DbOwnedSnapshot snapshot={0};if(!copy_rows(&snapshot,9))return 1;
    DbParallelAnalytics p={0};const int hi=90;
    if(db_parallel_analytics(&snapshot,80,hi,DB_COLUMN_AUTO,&p).code!=COORD_OK)return 1;
    printf("generation=%" PRIuMAX " cut=%zu two_jobs=%d masks=",p.generation,p.cut,p.used_two_jobs);
    for(size_t i=0;i<p.analytics.batch_count;++i)printf("%s%u",i?",":"",p.analytics.masks[i]);
    printf(" ids=");
    for(size_t i=0;i<p.analytics.count;++i)printf("%s%d",i?",":"",p.analytics.ids[i]);
    printf(" count=%zu sum=%u min=%u max=%u\n",p.analytics.count,p.analytics.sum,p.analytics.min,p.analytics.max);
}
