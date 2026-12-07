/* Actual parser, transaction coordinator and independent owned snapshots. */
#include "gpu-join.h"
#include "coordinator.h"
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CHECK(c) do { if (!(c)) { fprintf(stderr,"JOIN OWNER FAIL:%d: %s\n",__LINE__,#c); exit(EXIT_FAILURE); } } while (0)
int main(void) {
    DbApp app;
    db_app_init(&app);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (50, 'a', 90);",NULL)==DB_OK);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (5, 'b', 20);",NULL)==DB_OK);
    CHECK(db_app_sql(&app,"INSERT INTO people VALUES (30, 'c', 90);",NULL)==DB_OK);
    DbCoordinator *owner=NULL;
    CHECK(db_coordinator_create(&app,8,&owner).code==COORD_OK);
    CHECK(db_coordinator_start(owner).code==COORD_OK);
    DbOwnedSnapshot old={0},fresh={0};
    CHECK(db_coordinator_snapshot(owner,&old).code==COORD_OK && old.generation==0);
    DbColumnSnapshot old_col={0},fresh_col={0};
    CHECK(db_column_snapshot(&old.app.table,&old_col)==DB_OK);
    DbTransaction txn={.count=1,.ops={{.kind=DB_TXN_UPDATE,.id=5,.name="changed",.score=90}}};
    uintmax_t ticket=0; DbCoordReply reply={0};
    CHECK(db_coordinator_offer(owner,&txn,&ticket).code==COORD_OK);
    CHECK(db_coordinator_collect(owner,ticket,true,&reply).code==COORD_OK);
    CHECK(reply.status==DB_OK && reply.generation==1 && reply.ticket==ticket);
    CHECK(db_coordinator_snapshot(owner,&fresh).code==COORD_OK && fresh.generation==1);
    CHECK(db_column_snapshot(&fresh.app.table,&fresh_col)==DB_OK);
    CHECK(db_coordinator_close(owner).code==COORD_OK);
    CHECK(db_coordinator_join(owner).code==COORD_OK);
    CHECK(db_coordinator_destroy(&owner).code==COORD_OK && !owner);
    DbGpuJoinResult result={0};
    CHECK(db_gpu_join(&old_col,&old_col,DB_GPU_CPU_C,&result)==DB_GPU_OK);
    CHECK(result.count==5 && result.pairs[0].left_id==5 && result.pairs[0].right_id==5);
    CHECK(db_gpu_join(&fresh_col,&old_col,DB_GPU_CPU_C,&result)==DB_GPU_OK);
    CHECK(result.count==6 && !result.dispatched && result.backend==DB_GPU_CPU_C);
    const int left[]={5,5,30,30,50,50},right[]={30,50,30,50,30,50};
    for (size_t i=0;i<6;++i) {
        CHECK(result.pairs[i].left_id==left[i] && result.pairs[i].right_id==right[i] && result.pairs[i].score==90);
    }
    DbSelectSpec all={.id_lo=1,.id_hi=INT_MAX,.score_lo=0,.score_hi=100,
        .order=DB_SELECT_ID_FIRST,.id_mode=DB_PLAN_SCAN,.score_mode=DB_COLUMN_PORTABLE};
    CHECK(db_app_gpu_join(&fresh.app,&all,&old.app,&all,DB_GPU_CPU_C,&result).phase==GPU_JOIN_DONE);
    CHECK(result.count==6);
    for (size_t i=0;i<6;++i)
        CHECK(result.pairs[i].left_id==left[i] && result.pairs[i].right_id==right[i] && result.pairs[i].score==90);
    CHECK(app.table.rows[1].score==20 && old.app.table.rows[1].score==20 && fresh.app.table.rows[1].score==90);
    puts("PASS TinyDB GPU join native CPU coordinator snapshots, generations 0 and 1");
    return EXIT_SUCCESS;
}
