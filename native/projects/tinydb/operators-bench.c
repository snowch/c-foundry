/* Optional controlled native experiment; never a performance gate. */
#include "operators.h"
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

static volatile unsigned long sink;
static void require(bool condition) {
    if (!condition) { fputs("Benchmark rejected: incorrect result or unavailable CPU clock\n",stderr); exit(EXIT_FAILURE); }
}
static bool selected(DbRow row,DbSelectSpec s) {
    return row.id>=s.id_lo&&row.id<=s.id_hi&&row.score>=s.score_lo&&row.score<=s.score_hi;
}
static void verify_rows(const DbApp *app,DbSelectSpec s,const DbSelectResult *result) {
    size_t expected=0;
    for(size_t i=app->table.count;i>0;--i) {
        DbRow row=app->table.rows[i-1];
        if(!selected(row,s)) continue;
        require(expected<result->rows.count);
        DbRow copy=result->rows.rows[expected++];
        require(copy.id==row.id&&copy.score==row.score&&strcmp(copy.name,row.name)==0);
    }
    require(expected==result->rows.count);
}
static void verify(const DbApp *a,const DbApp *b,DbSelectSpec s,const DbJoinResult *result) {
    size_t expected=0;
    /* Fixture is inserted in descending ID order on both sides. Walk
     * backward for canonical pairs and compare every identity. */
    for(size_t i=a->table.count;i>0;--i) {
        DbRow x=a->table.rows[i-1];
        for(size_t j=b->table.count;j>0;--j) {
            DbRow y=b->table.rows[j-1];
            if(selected(x,s)&&selected(y,s)&&x.score==y.score) {
                require(expected<result->count);
                DbJoinPair p=result->pairs[expected++];
                require(p.left_id==x.id&&p.right_id==y.id&&p.score==x.score);
            }
        }
    }
    require(result->count==expected);
}
static void timing(const char *label,clock_t start,clock_t finish) {
    require(start!=(clock_t)-1 && finish!=(clock_t)-1 && finish>=start);
    printf("%s_cpu_s=%.6f ",label,((double)finish-(double)start)/CLOCKS_PER_SEC);
}
static void trial(size_t n,bool skew,int repeats) {
    DbApp a,b;DbSelectSpec s={1,INT_MAX,25,75,DB_SELECT_AUTO,DB_PLAN_AUTO,DB_COLUMN_PORTABLE};
    clock_t start=clock();
    db_app_init(&a);db_app_init(&b);
    for(size_t i=n;i>0;--i) {
        int score=skew?50:(int)(i%4)*25;
        require(db_insert(&a.table,(int)i,"left",score)==DB_OK);
        require(db_insert(&b.table,(int)i+100,"right",score)==DB_OK);
    }
    clock_t finish=clock();
    DbJoinResult nested={0},merge={0},hash={0};
    require(db_app_join(&a,&s,&b,&s,DB_JOIN_NESTED,&nested).phase==JOIN_DONE);
    require(db_app_join(&a,&s,&b,&s,DB_JOIN_MERGE,&merge).phase==JOIN_DONE);
    require(db_app_join(&a,&s,&b,&s,DB_JOIN_HASH,&hash).phase==JOIN_DONE);
    verify(&a,&b,s,&nested); verify(&a,&b,s,&merge); verify(&a,&b,s,&hash);
    DbSelectSpec id=s,score=s;id.order=DB_SELECT_ID_FIRST;score.order=DB_SELECT_SCORE_FIRST;
    DbSelectResult first={0},second={0};
    require(db_app_select(&a,&id,&first).phase==SELECT_DONE);
    require(db_app_select(&a,&score,&second).phase==SELECT_DONE);
    verify_rows(&a,id,&first);verify_rows(&a,score,&second);
    printf("rows_per_side=%zu skew=%d repeats=%d selected=%zu,%zu pairs=%zu ",
        n,skew,repeats,nested.left_count,nested.right_count,nested.count);
    timing("fixture_setup",start,finish);
    printf("id_candidates=%zu score_candidates=%zu nested_pair=%zu merge_run=%zu row_sort=%zu pair_sort=%zu hash_build=%zu hash_probes=%zu hash_workspace_bytes=%zu hash_pair_sort=%zu\n",
        first.first_candidates,second.first_candidates,
        nested.nested_comparisons,merge.run_comparisons,merge.row_sort_comparisons,merge.pair_sort_comparisons,hash.hash_build_rows,hash.hash_probe_comparisons,hash.hash_workspace_bytes,hash.pair_sort_comparisons);
    for(int repeat_trial=0;repeat_trial<3;++repeat_trial) {
        DbSelectResult l={0},r={0};
        printf("trial=%d ",repeat_trial+1);
        for(int method=0;method<2;++method) {
            DbSelectSpec forced=(method+repeat_trial)%2?score:id;
            start=clock();
            for(int i=0;i<repeats;++i) {
                require(db_app_select(&a,&forced,&l).phase==SELECT_DONE);
                sink+=(unsigned long)l.rows.count;
            }
            finish=clock();
            verify_rows(&a,forced,&l);
            timing(forced.order==DB_SELECT_ID_FIRST?"id_action":"score_action",start,finish);
        }
        start=clock();
        for(int i=0;i<repeats;++i) {
            require(db_app_select(&a,&s,&l).phase==SELECT_DONE);
            require(db_app_select(&b,&s,&r).phase==SELECT_DONE);
            sink+=(unsigned long)(l.rows.count+r.rows.count);
        }
        finish=clock();
        timing("two_selections",start,finish);
        /* Alternate method order to avoid always timing one after the other.
         * Each total includes both selections, preparation, copies and join;
         * do not subtract the separate selection trial to invent join time. */
        for(int method=0;method<3;++method) {
            DbJoinMode mode=(DbJoinMode)((method+repeat_trial)%3);
            DbJoinResult result={0};
            start=clock();
            for(int i=0;i<repeats;++i) {
                require(db_app_join(&a,&s,&b,&s,mode,&result).phase==JOIN_DONE);
                sink+=(unsigned long)result.count;
            }
            finish=clock();
            verify(&a,&b,s,&result);
            timing(mode==DB_JOIN_NESTED?"nested_action":mode==DB_JOIN_MERGE?"merge_action":"hash_action",start,finish);
        }
        puts("");
    }
}
int main(void) {
    printf("DB_CAPACITY=%d sizeof_DbRow=%zu clock_ticks_per_second=%ld\n",
        DB_CAPACITY,sizeof(DbRow),(long)CLOCKS_PER_SEC);
    for(size_t n=4;n<=DB_CAPACITY;n*=2) {
        trial(n,false,1000); trial(n,true,1000);
    }
    printf("consumed_counts=%lu\n",sink);
    return 0;
}
