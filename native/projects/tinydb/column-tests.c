#include "column.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(x) do { if (!(x)) { fprintf(stderr,"FAIL line %d: %s\n",__LINE__,#x); exit(EXIT_FAILURE); } } while (0)

static void expect(const DbColumnResult *r, size_t count, unsigned sum,
                   size_t batches, const unsigned *masks,
                   const size_t *indices, const int *ids) {
    CHECK(r->count == count && r->sum == sum && r->batch_count == batches);
    for (size_t i = 0; i < batches; ++i) CHECK(r->masks[i] == masks[i]);
    for (size_t i = 0; i < count; ++i) {
        CHECK(r->indices[i] == indices[i]);
        CHECK(r->ids[i] == ids[i]);
    }
}

/* The ordinary learner command accepts a portable implementation even on
 * an SSE2 target. The explicit reference command certifies its specialization. */
static void expect_path(const DbColumnResult *r, DbColumnMode mode, size_t rows) {
    if (mode == DB_COLUMN_PORTABLE || rows < DB_COLUMN_LANES) {
        CHECK(r->path == DB_COLUMN_SCALAR);
        return;
    }
#if defined(__x86_64__) && defined(__SSE2__) && !defined(DB_COLUMN_FORCE_PORTABLE)
#ifdef DB_COLUMN_REQUIRE_REFERENCE_PATH
    CHECK(r->path == DB_COLUMN_SSE2);
#else
    CHECK(r->path == DB_COLUMN_SCALAR || r->path == DB_COLUMN_SSE2);
#endif
#else
    CHECK(r->path == DB_COLUMN_SCALAR);
#endif
}

int main(void) {
    DbApp app;
    db_app_init(&app);
    const int ids[] = {30,10,50,20,40,60,70,80,90};
    const int scores[] = {90,20,90,0,100,80,79,85,80};
    DbRow unused = {0};
    for (size_t i=0;i<9;++i) {
        char sql[100];
        int n=snprintf(sql,sizeof sql,"INSERT INTO people VALUES (%d, 'row', %d);",ids[i],scores[i]);
        CHECK(n>0 && (size_t)n<sizeof sql);
        CHECK(db_app_sql(&app,sql,&unused)==DB_OK);
    }
    DbColumnSnapshot snapshot={0};
    CHECK(db_column_snapshot(&app.table,&snapshot)==DB_OK);
    CHECK(snapshot.count==9);
    for (size_t i=0;i<9;++i) CHECK(snapshot.ids[i]==ids[i] && snapshot.scores[i]==scores[i]);
    DbColumnResult automatic={0}, portable={0};
    const unsigned masks[]={5,11,1};
    const size_t indices[]={0,2,4,5,7,8};
    const int selected[]={30,50,40,60,80,90};
    CHECK(db_column_filter(&snapshot,80,DB_COLUMN_AUTO,&automatic)==DB_OK);
    CHECK(db_column_filter(&snapshot,80,DB_COLUMN_PORTABLE,&portable)==DB_OK);
    expect(&automatic,6,525,3,masks,indices,selected);
    expect(&portable,6,525,3,masks,indices,selected);
    expect_path(&automatic, DB_COLUMN_AUTO, snapshot.count);
    expect_path(&portable, DB_COLUMN_PORTABLE, snapshot.count);
    printf("column paths: auto=%s portable=scalar\n",
           automatic.path == DB_COLUMN_SSE2 ? "sse2" : "scalar");
    CHECK(db_app_column(&app,80,DB_COLUMN_AUTO,&automatic)==DB_OK);
    expect_path(&automatic, DB_COLUMN_AUTO, app.table.count);
    expect(&automatic,6,525,3,masks,indices,selected);
    CHECK(db_update(&app.table,10,"row",100)==DB_OK);
    CHECK(db_column_filter(&snapshot,80,DB_COLUMN_AUTO,&automatic)==DB_OK);
    expect_path(&automatic, DB_COLUMN_AUTO, snapshot.count);
    expect(&automatic,6,525,3,masks,indices,selected);
    const unsigned fresh_masks[]={7,11,1};
    const size_t fresh_indices[]={0,1,2,4,5,7,8};
    const int fresh_ids[]={30,10,50,40,60,80,90};
    CHECK(db_app_column(&app,80,DB_COLUMN_AUTO,&automatic)==DB_OK);
    expect_path(&automatic, DB_COLUMN_AUTO, app.table.count);
    expect(&automatic,7,625,3,fresh_masks,fresh_indices,fresh_ids);
    CHECK(db_app_column(&app,80,DB_COLUMN_PORTABLE,&portable)==DB_OK);
    expect_path(&portable, DB_COLUMN_PORTABLE, app.table.count);
    expect(&portable,7,625,3,fresh_masks,fresh_indices,fresh_ids);
    puts("column snapshot: masks=5,11,1 ids=30,50,40,60,80,90 sum=525; fresh sum=625");

    /* Independent transfer, short tail and exact equality/domain endpoints. */
    DbTable other;
    db_init(&other);
    CHECK(db_insert(&other,9,"a",0)==DB_OK);
    CHECK(db_insert(&other,3,"b",100)==DB_OK);
    CHECK(db_insert(&other,7,"c",99)==DB_OK);
    DbColumnSnapshot small={0};
    CHECK(db_column_snapshot(&other,&small)==DB_OK);
    const unsigned edge_masks[]={2};
    const size_t edge_indices[]={1};
    const int edge_ids[]={3};
    CHECK(db_column_filter(&small,100,DB_COLUMN_AUTO,&automatic)==DB_OK);
    expect(&automatic,1,100,1,edge_masks,edge_indices,edge_ids);
    expect_path(&automatic, DB_COLUMN_AUTO, small.count);
    const unsigned all_small[]={7};
    const size_t all_indices[]={0,1,2};
    const int all_ids[]={9,3,7};
    CHECK(db_column_filter(&small,0,DB_COLUMN_PORTABLE,&portable)==DB_OK);
    expect_path(&portable, DB_COLUMN_PORTABLE, small.count);
    expect(&portable,3,199,1,all_small,all_indices,all_ids);

    DbTable empty;
    db_init(&empty);
    DbColumnSnapshot zero={0};
    CHECK(db_column_snapshot(&empty,&zero)==DB_OK);
    CHECK(db_column_filter(&zero,80,DB_COLUMN_AUTO,&automatic)==DB_OK);
    expect_path(&automatic, DB_COLUMN_AUTO, zero.count);
    expect(&automatic,0,0,0,NULL,NULL,NULL);
    for (int i=0;i<DB_CAPACITY;++i) CHECK(db_insert(&empty,i+1,"x",0)==DB_OK);
    DbColumnSnapshot full={0};
    CHECK(db_column_snapshot(&empty,&full)==DB_OK);
    CHECK(db_column_filter(&full,100,DB_COLUMN_AUTO,&automatic)==DB_OK);
    expect_path(&automatic, DB_COLUMN_AUTO, full.count);
    const unsigned none[]={0,0,0,0};
    expect(&automatic,0,0,4,none,NULL,NULL);
    for (int i=0;i<DB_CAPACITY;++i) CHECK(db_update(&empty,i+1,"x",100)==DB_OK);
    CHECK(db_column_snapshot(&empty,&full)==DB_OK);
    const unsigned full_masks[]={15,15,15,15};
    const size_t full_indices[]={0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15};
    const int full_ids[]={1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16};
    CHECK(db_column_filter(&full,100,DB_COLUMN_AUTO,&automatic)==DB_OK);
    expect_path(&automatic, DB_COLUMN_AUTO, full.count);
    expect(&automatic,16,1600,4,full_masks,full_indices,full_ids);
    CHECK(db_column_filter(&full,100,DB_COLUMN_PORTABLE,&portable)==DB_OK);
    expect_path(&portable, DB_COLUMN_PORTABLE, full.count);
    expect(&portable,16,1600,4,full_masks,full_indices,full_ids);

    /* Rejection tests compare exactly the pre-existing object bytes, not
       padding from independently constructed structs. */
    unsigned char old_snapshot[sizeof snapshot],old_result[sizeof portable];
    memcpy(old_snapshot,&snapshot,sizeof snapshot);
    memcpy(old_result,&portable,sizeof portable);
#define BAD_TABLE(change) do { DbTable bad=app.table; change; \
    CHECK(db_column_snapshot(&bad,&snapshot)==DB_INVALID); \
    CHECK(memcmp(&snapshot,old_snapshot,sizeof snapshot)==0); } while(0)
    BAD_TABLE(bad.count=DB_CAPACITY+1);
    BAD_TABLE(bad.rows[8].id=0);
    BAD_TABLE(bad.rows[8].id=bad.rows[0].id);
    BAD_TABLE(bad.rows[8].score=101);
    BAD_TABLE(bad.rows[8].name[0]=0);
    BAD_TABLE(memset(bad.rows[8].name,'x',sizeof bad.rows[8].name));
    CHECK(db_column_snapshot(NULL,&snapshot)==DB_INVALID);
    CHECK(db_column_snapshot(&app.table,NULL)==DB_INVALID);
    CHECK(memcmp(&snapshot,old_snapshot,sizeof snapshot)==0);
#define BAD_FILTER(change) do { DbColumnSnapshot bad=snapshot; change; \
    CHECK(db_column_filter(&bad,80,DB_COLUMN_AUTO,&portable)==DB_INVALID); \
    CHECK(memcmp(&portable,old_result,sizeof portable)==0); } while(0)
    BAD_FILTER(bad.count=DB_CAPACITY+1);
    BAD_FILTER(bad.ids[8]=0);
    BAD_FILTER(bad.ids[8]=bad.ids[0]);
    BAD_FILTER(bad.scores[8]=-1);
    BAD_FILTER(bad.scores[8]=101);
    CHECK(db_column_filter(&snapshot,-1,DB_COLUMN_AUTO,&portable)==DB_INVALID);
    CHECK(db_column_filter(&snapshot,101,DB_COLUMN_AUTO,&portable)==DB_INVALID);
    CHECK(db_column_filter(&snapshot,80,(DbColumnMode)7,&portable)==DB_INVALID);
    CHECK(db_column_filter(NULL,80,DB_COLUMN_AUTO,&portable)==DB_INVALID);
    CHECK(db_column_filter(&snapshot,80,DB_COLUMN_AUTO,NULL)==DB_INVALID);
    CHECK(memcmp(&portable,old_result,sizeof portable)==0);
    DbApp bad=app; bad.table.rows[8].score=101;
    CHECK(db_app_column(&bad,80,DB_COLUMN_AUTO,&portable)==DB_INVALID);
    CHECK(db_app_column(&app,101,DB_COLUMN_AUTO,&portable)==DB_INVALID);
    CHECK(db_app_column(NULL,80,DB_COLUMN_AUTO,&portable)==DB_INVALID);
    CHECK(db_app_column(&app,80,DB_COLUMN_AUTO,NULL)==DB_INVALID);
    CHECK(memcmp(&portable,old_result,sizeof portable)==0);
    puts("PASS TinyDB checkpoint 9: copied columns, ordered masks, inclusive filter, fresh action and rejection");
    return 0;
}
