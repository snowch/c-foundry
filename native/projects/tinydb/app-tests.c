#include "app.h"
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Keep failures independently visible even in a release compiler build. */
#undef assert
#define assert(expression) do { if (!(expression)) { \
    fprintf(stderr, "FAIL line %d: %s\n", __LINE__, #expression); \
    exit(1); \
} } while (0)

static const unsigned char base_bytes[] = {
    'T','D','B','3',1,3,
    0,0,0,30,90,3,'A','d','a',
    0,0,0,10,80,3,'L','i','n',
    0,0,0,50,70,3,'E','v','e'
};
/* Independent TDL1 bytes: commit update 30 and delete 10; leave INSERT 42
 * open. Last three bytes can complete the second transaction. */
static const unsigned char log_bytes[] = {
    'T','D','L','1',
    1,1,0, 3,1,0,30,0,0,0,91,3,'A','d','a',
    4,1,0,10,0,0,0, 5,1,0,
    1,2,0, 2,2,0,42,0,0,0,70,3,'E','v','e', 5,2,0
};

static void row_is(const DbRow *r, int id, const char *name, int score)
{
    assert(r->id == id && strcmp(r->name,name) == 0 && r->score == score);
}
static void initial_rows(const DbApp *app)
{
    assert(app->table.count == 3);
    row_is(&app->table.rows[0],30,"Ada",90);
    row_is(&app->table.rows[1],10,"Lin",80);
    row_is(&app->table.rows[2],50,"Eve",70);
}
static void recovered_rows(const DbApp *app)
{
    assert(app->table.count == 2);
    row_is(&app->table.rows[0],30,"Ada",91);
    row_is(&app->table.rows[1],50,"Eve",70);
}
static void fixture(const char *path,const unsigned char *bytes,size_t length)
{
    FILE *f=fopen(path,"wb");
    assert(f && fwrite(bytes,1,length,f)==length && fclose(f)==0);
}
static void check_saved_bytes(void)
{
    unsigned char actual[sizeof base_bytes];
    FILE *f=fopen("app-base.tdb","rb");
    assert(f && fread(actual,1,sizeof actual,f)==sizeof actual);
    assert(fgetc(f)==EOF && !ferror(f) && fclose(f)==0);
    assert(memcmp(actual,base_bytes,sizeof actual)==0);
}
static void range_is(const DbApp *app,DbPlanMode mode)
{
    DbAppRangeResult out={0};
    DbAppRangeStatus status=db_app_range(app,10,30,mode,&out);
    assert(status.phase==APP_RANGE_DONE && status.page_status==PAGER_OK && status.db_status==DB_OK);
    assert(out.rows.count==2 && out.counts.rows_returned==2);
    row_is(&out.rows.rows[0],10,"Lin",80);
    row_is(&out.rows.rows[1],30,"Ada",90);
    /* Three rows, one leaf, four leaf keys and min(21,3) possible. */
    assert(out.scan_estimate==3 && out.index_estimate==8);
    printf("range %s: %d/%s/%d, %d/%s/%d; scan=%zu index=%zu estimates=%zu/%zu\n",
           out.method==DB_PLAN_INDEX?"INDEX":"SCAN",out.rows.rows[0].id,out.rows.rows[0].name,out.rows.rows[0].score,
           out.rows.rows[1].id,out.rows.rows[1].name,out.rows.rows[1].score,out.counts.scan_rows,out.counts.index_calls,
           out.scan_estimate,out.index_estimate);
    if(mode==DB_PLAN_INDEX) {
        assert(out.method==DB_PLAN_INDEX && out.counts.scan_rows==0 && out.counts.index_calls==1);
    } else {
        assert(out.method==DB_PLAN_SCAN && out.counts.scan_rows==3 && out.counts.index_calls==0);
    }
}
static void assembled_journey(void)
{
    DbApp app;
    db_app_init(&app);
    assert(app.table.count==0);
    DbRow row={777,"sentinel",55};
    assert(db_app_sql(&app,"INSERT INTO people VALUES (30, 'Ada', 90);",&row)==DB_OK);
    assert(db_app_sql(&app,"INSERT INTO people VALUES (10, 'Lin', 80);",NULL)==DB_OK);
    assert(db_app_sql(&app,"INSERT INTO people VALUES (50, 'Eve', 70);",NULL)==DB_OK);
    row_is(&row,777,"sentinel",55);
    assert(db_app_sql(&app,"INSERT INTO people VALUES (10, 'No', 1);",NULL)==DB_DUPLICATE);
    assert(db_app_sql(&app,"INSERT INTO people VALUES (60, 'No', 101);",NULL)==DB_INVALID);
    assert(db_app_sql(&app,"INSERT INTO people VALUES (60, 'No', 1)",NULL)==DB_INVALID);
    initial_rows(&app);
    assert(db_app_sql(&app,"SELECT * FROM people WHERE id = 10;",&row)==DB_OK);
    row_is(&row,10,"Lin",80);
    assert(db_app_sql(&app,"SELECT * FROM people WHERE id = 42;",&row)==DB_NOT_FOUND);
    row_is(&row,10,"Lin",80);
    printf("selected %d/%s/%d; missing SELECT preserved the row\n",row.id,row.name,row.score);
    assert(db_app_save(&app,"app-base.tdb")==FILE_OK);
    check_saved_bytes();
    assert(db_app_save(&app,"app-no-directory/never.tdb")==FILE_IO);
    initial_rows(&app);
    DbApp loaded;
    db_app_init(&loaded);
    assert(db_app_load(&loaded,"app-base.tdb")==FILE_OK);
    initial_rows(&loaded);
    range_is(&loaded,DB_PLAN_SCAN);
    range_is(&loaded,DB_PLAN_INDEX);
    range_is(&loaded,DB_PLAN_AUTO);

    DbAppRangeResult out={0};
    out.rows.count=1;out.rows.rows[0]=row;out.counts.index_calls=91;out.method=DB_PLAN_INDEX;
    out.scan_estimate=23;out.index_estimate=24;out.counts.scan_rows=25;out.counts.rows_returned=26;
    DbAppRangeStatus invalid=db_app_range(&loaded,31,10,DB_PLAN_SCAN,&out);
    assert(invalid.phase==APP_RANGE_ARGUMENT && invalid.db_status==DB_INVALID);
    assert(out.rows.count==1 && out.counts.index_calls==91 && out.method==DB_PLAN_INDEX);
    assert(out.scan_estimate==23 && out.index_estimate==24 && out.counts.scan_rows==25 && out.counts.rows_returned==26);
    row_is(&out.rows.rows[0],10,"Lin",80);

    DbRecoveryResult result={99,99};
    assert(sizeof log_bytes==47);
    assert(db_app_recover(&loaded,"app-base.tdb",log_bytes,44,&result)==DB_RECOVERY_OPEN_TAIL);
    assert(result.commits==1 && result.stop_offset==44);
    recovered_rows(&loaded);
    printf("open tail: commits=%zu stop=%zu; %d/%s/%d, %d/%s/%d\n",result.commits,result.stop_offset,
           loaded.table.rows[0].id,loaded.table.rows[0].name,loaded.table.rows[0].score,
           loaded.table.rows[1].id,loaded.table.rows[1].name,loaded.table.rows[1].score);
    assert(db_app_range(&loaded,1,60,DB_PLAN_INDEX,&out).phase==APP_RANGE_DONE);
    assert(out.rows.count==2 && out.counts.index_calls==1);
    row_is(&out.rows.rows[0],30,"Ada",91);
    row_is(&out.rows.rows[1],50,"Eve",70);
    /* Complete the independent second transaction; a fresh snapshot includes 42. */
    assert(db_app_recover(&loaded,"app-base.tdb",log_bytes,sizeof log_bytes,&result)==DB_RECOVERY_OK);
    assert(result.commits==2 && result.stop_offset==sizeof log_bytes);
    assert(loaded.table.count==3);
    row_is(&loaded.table.rows[0],30,"Ada",91);
    row_is(&loaded.table.rows[1],50,"Eve",70);
    row_is(&loaded.table.rows[2],42,"Eve",70);
    assert(db_app_range(&loaded,1,60,DB_PLAN_SCAN,&out).phase==APP_RANGE_DONE);
    assert(out.rows.count==3 && out.counts.scan_rows==3);
    row_is(&out.rows.rows[0],30,"Ada",91);
    row_is(&out.rows.rows[1],42,"Eve",70);
    row_is(&out.rows.rows[2],50,"Eve",70);
    assert(db_app_recover(&loaded,"app-base.tdb",log_bytes,46,&result)==DB_RECOVERY_SHORT_TAIL);
    assert(result.commits==1 && result.stop_offset==44);
    recovered_rows(&loaded);

    unsigned char invalid_log[sizeof log_bytes];
    memcpy(invalid_log,log_bytes,sizeof invalid_log);invalid_log[45]=3;
    result=(DbRecoveryResult){77,88};
    assert(db_app_recover(&loaded,"app-base.tdb",invalid_log,sizeof invalid_log,&result)==DB_RECOVERY_LOG_FORMAT);
    assert(result.commits==77 && result.stop_offset==88);recovered_rows(&loaded);
    assert(db_app_recover(&loaded,"app-base.tdb",log_bytes,3,&result)==DB_RECOVERY_LOG_FORMAT);
    assert(result.commits==77 && result.stop_offset==88);recovered_rows(&loaded);
    assert(db_app_recover(&loaded,"app-absent.tdb",log_bytes,sizeof log_bytes,&result)==DB_RECOVERY_BASE_IO);
    assert(result.commits==77 && result.stop_offset==88);recovered_rows(&loaded);
    fixture("app-bad.tdb",base_bytes,sizeof base_bytes-1);
    assert(db_app_recover(&loaded,"app-bad.tdb",log_bytes,sizeof log_bytes,&result)==DB_RECOVERY_BASE_FORMAT);
    assert(result.commits==77 && result.stop_offset==88);recovered_rows(&loaded);
    assert(db_app_load(&loaded,"app-absent.tdb")==FILE_IO);recovered_rows(&loaded);
    assert(db_app_load(&loaded,"app-bad.tdb")==FILE_FORMAT);recovered_rows(&loaded);
    /* Independent transfer: different transaction, bytes and resulting rows.
     * Start from the original immutable base, update 50, delete 30 and add 22. */
    static const unsigned char transfer[]={
        'T','D','L','1',1,5,0,
        3,5,0,50,0,0,0,72,3,'E','v','e',
        4,5,0,30,0,0,0,
        2,5,0,22,0,0,0,88,2,'B','o',
        5,5,0
    };
    assert(db_app_recover(&loaded,"app-base.tdb",transfer,sizeof transfer,&result)==DB_RECOVERY_OK);
    assert(result.commits==1 && result.stop_offset==sizeof transfer);
    assert(loaded.table.count==3);
    row_is(&loaded.table.rows[0],10,"Lin",80);
    row_is(&loaded.table.rows[1],50,"Eve",72);
    row_is(&loaded.table.rows[2],22,"Bo",88);
    assert(db_app_range(&loaded,1,60,DB_PLAN_INDEX,&out).phase==APP_RANGE_DONE);
    assert(out.rows.count==3 && out.counts.index_calls==1);
    row_is(&out.rows.rows[0],10,"Lin",80);
    row_is(&out.rows.rows[1],22,"Bo",88);
    row_is(&out.rows.rows[2],50,"Eve",72);
    check_saved_bytes();
    assert(remove("app-base.tdb")==0 && remove("app-bad.tdb")==0);
}
static void capacity_and_empty(void)
{
    DbApp app;
    db_app_init(&app);
    DbAppRangeResult out={0};
    assert(db_app_range(&app,1,1,DB_PLAN_AUTO,&out).phase==APP_RANGE_DONE);
    assert(out.rows.count==0 && out.counts.scan_rows==0 && out.method==DB_PLAN_SCAN);
    char sql[100];
    for(int i=1;i<=DB_CAPACITY;i++){
        assert(snprintf(sql,sizeof sql,"INSERT INTO people VALUES (%d, 'A', 1);",i)>0);
        assert(db_app_sql(&app,sql,NULL)==DB_OK);
    }
    assert(db_app_sql(&app,"INSERT INTO people VALUES (17, 'B', 1);",NULL)==DB_FULL);
    assert(db_app_sql(&app,"INSERT INTO people VALUES (1, 'B', 1);",NULL)==DB_DUPLICATE);
    assert(app.table.count==DB_CAPACITY);
    for(int i=1;i<=DB_CAPACITY;i++)row_is(&app.table.rows[i-1],i,"A",1);
    assert(db_app_range(&app,40,50,DB_PLAN_INDEX,&out).phase==APP_RANGE_DONE);
    assert(out.rows.count==0 && out.counts.index_calls==1);
}
int main(void)
{
    assembled_journey();
    capacity_and_empty();
    puts("PASS TinyDB checkpoint 8: assembled SQL, range, persistence, recovery and transfer journey");
    return 0;
}
