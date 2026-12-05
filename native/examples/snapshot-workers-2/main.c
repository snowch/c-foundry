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
    const size_t count=7;DbOwnedSnapshot snapshot={0};if(!copy_rows(&snapshot,count))return 1;
    DbParallelAnalytics p={0};
    if(db_parallel_analytics(&snapshot,80,90,DB_COLUMN_PORTABLE,&p).code!=COORD_OK)return 1;
    size_t selected=0;unsigned sum=0;int match=1;
    for(size_t i=0;i<count;++i){
        DbRow row=snapshot.app.table.rows[i];
        if(row.score<80||row.score>90)continue;
        sum+=(unsigned)row.score;
        if(selected>=p.analytics.count||p.analytics.indices[selected]!=i||p.analytics.ids[selected]!=row.id)match=0;
        ++selected;
    }
    match=match&&selected==p.analytics.count&&sum==p.analytics.sum;
    printf("rows=%zu cut=%zu two_jobs=%d selected=%zu sum=%u oracle=%d\n",
           count,p.cut,p.used_two_jobs,selected,sum,match);
    return !match;
}
