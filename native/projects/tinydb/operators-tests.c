#include "operators.h"
#include "operators-app-observer.h"
#include <limits.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CHECK(x) do { if (!(x)) { fprintf(stderr,"FAIL line %d: %s\n",__LINE__,#x); exit(EXIT_FAILURE); } } while(0)

static int by_id(const void *a,const void *b) {
    int x=((const DbRow *)a)->id,y=((const DbRow *)b)->id;
    return (x>y)-(x<y);
}
static int by_pair(const void *a,const void *b) {
    const DbJoinPair *x=a,*y=b;
    if(x->left_id!=y->left_id) return (x->left_id>y->left_id)-(x->left_id<y->left_id);
    return (x->right_id>y->right_id)-(x->right_id<y->right_id);
}
/* Independent direct row oracle. Does not invoke planner, analytics,
 * operator composition or implementation sorting. */
static bool id_ok(DbRow r,DbSelectSpec s) { return r.id>=s.id_lo && r.id<=s.id_hi; }
static bool score_ok(DbRow r,DbSelectSpec s) { return r.score>=s.score_lo && r.score<=s.score_hi; }
static DbIndexRows row_oracle(const DbTable *t,DbSelectSpec s) {
    DbIndexRows rows={0};
    for(size_t i=0;i<t->count;++i)
        if(id_ok(t->rows[i],s)&&score_ok(t->rows[i],s)) rows.rows[rows.count++]=t->rows[i];
    qsort(rows.rows,rows.count,sizeof *rows.rows,by_id);
    return rows;
}
static DbJoinResult pair_oracle(const DbTable *l,DbSelectSpec ls,const DbTable *r,DbSelectSpec rs) {
    DbJoinResult result={0};
    for(size_t i=0;i<l->count;++i) {
        DbRow a=l->rows[i];
        if(!id_ok(a,ls)||!score_ok(a,ls)) continue;
        ++result.left_count;
        for(size_t j=0;j<r->count;++j) {
            DbRow b=r->rows[j];
            if(id_ok(b,rs)&&score_ok(b,rs)&&a.score==b.score)
                result.pairs[result.count++]=(DbJoinPair){a.id,b.id,a.score};
        }
    }
    for(size_t j=0;j<r->count;++j)
        if(id_ok(r->rows[j],rs)&&score_ok(r->rows[j],rs)) ++result.right_count;
    qsort(result.pairs,result.count,sizeof *result.pairs,by_pair);
    return result;
}
static void same_rows(DbIndexRows a,DbIndexRows b) {
    CHECK(a.count==b.count);
    for(size_t i=0;i<a.count;++i) {
        CHECK(a.rows[i].id==b.rows[i].id);
        CHECK(a.rows[i].score==b.rows[i].score);
        CHECK(strcmp(a.rows[i].name,b.rows[i].name)==0);
    }
}
static void same_pairs(const DbJoinResult *a,const DbJoinResult *b) {
    CHECK(a->count==b->count && a->left_count==b->left_count && a->right_count==b->right_count);
    for(size_t i=0;i<a->count;++i) {
        CHECK(a->pairs[i].left_id==b->pairs[i].left_id);
        CHECK(a->pairs[i].right_id==b->pairs[i].right_id);
        CHECK(a->pairs[i].score==b->pairs[i].score);
    }
}
static DbSelectResult check_select(const DbApp *app,DbSelectSpec spec) {
    unsigned char saved[sizeof *app]; memcpy(saved,app,sizeof saved);
    DbSelectResult actual={0};
    size_t n=app->table.count,id_count=0,score_count=0;
    /* independently count first predicate survivors */
    for(size_t i=0;i<n;++i) {
        if(id_ok(app->table.rows[i],spec))++id_count;
        if(score_ok(app->table.rows[i],spec))++score_count;
    }
    size_t estimate_id=n;
    uintmax_t span=(uintmax_t)spec.id_hi-(uintmax_t)spec.id_lo;
    if(span<n) estimate_id=(size_t)span+1;
    size_t product=n*(size_t)(spec.score_hi-spec.score_lo+1);
    size_t estimate_score=product/101+(product%101!=0);
    DbSelectOrder order=spec.order==DB_SELECT_AUTO?
        (estimate_id<=estimate_score?DB_SELECT_ID_FIRST:DB_SELECT_SCORE_FIRST):spec.order;
    DbAppRangeResult direct={0};
    operators_observe_reset(OBSERVE_NORMAL);
    if(order==DB_SELECT_ID_FIRST)
        CHECK(db_app_range(app,spec.id_lo,spec.id_hi,spec.id_mode,&direct).phase==APP_RANGE_DONE);
    operators_observe_reset(OBSERVE_NORMAL);
    CHECK(db_app_select(app,&spec,&actual).phase==SELECT_DONE);
    CHECK(memcmp(saved,app,sizeof saved)==0);
    same_rows(actual.rows,row_oracle(&app->table,spec));
    CHECK(actual.order==order);
    CHECK(actual.id_estimate==estimate_id && actual.score_estimate==estimate_score);
    OperatorsObservation seen=operators_observation();
    if(order==DB_SELECT_ID_FIRST) {
        CHECK(seen.range_calls==1 && seen.score_calls==0);
        CHECK(seen.id_lo==spec.id_lo && seen.id_hi==spec.id_hi && seen.id_mode==spec.id_mode);
        CHECK(actual.has_id_plan && actual.first_candidates==id_count);
        CHECK(actual.id_method==direct.method && actual.scan_estimate==direct.scan_estimate &&
            actual.index_estimate==direct.index_estimate);
        CHECK(actual.id_counts.scan_rows==direct.counts.scan_rows &&
            actual.id_counts.index_calls==direct.counts.index_calls &&
            actual.id_counts.rows_returned==direct.counts.rows_returned);
    } else {
        CHECK(seen.range_calls==0 && seen.score_calls==1);
        CHECK(seen.score_lo==spec.score_lo && seen.score_hi==spec.score_hi && seen.score_mode==spec.score_mode);
        CHECK(!actual.has_id_plan && actual.first_candidates==score_count);
        CHECK(actual.id_method==0 && actual.scan_estimate==0 && actual.index_estimate==0);
        CHECK(actual.id_counts.scan_rows==0 && actual.id_counts.index_calls==0 && actual.id_counts.rows_returned==0);
    }
    return actual;
}
static DbJoinResult check_join(const DbApp *a,DbSelectSpec as,const DbApp *b,DbSelectSpec bs,DbJoinMode mode) {
    unsigned char first[sizeof *a],second[sizeof *b]; memcpy(first,a,sizeof first);memcpy(second,b,sizeof second);
    DbJoinResult actual={0},expected=pair_oracle(&a->table,as,&b->table,bs);
    operators_observe_reset(OBSERVE_NORMAL);
    CHECK(db_app_join(a,&as,b,&bs,mode,&actual).phase==JOIN_DONE);
    CHECK(memcmp(first,a,sizeof first)==0 && memcmp(second,b,sizeof second)==0);
    CHECK(actual.mode==mode && actual.pairs_emitted==expected.count);
    same_pairs(&actual,&expected);
    OperatorsObservation seen=operators_observation();
    CHECK(seen.range_calls+seen.score_calls==2);
    if(mode==DB_JOIN_NESTED) {
        CHECK(actual.nested_comparisons==expected.left_count*expected.right_count);
        CHECK(actual.row_sort_comparisons==0 && actual.run_comparisons==0 && actual.pair_sort_comparisons==0);
    } else if(mode==DB_JOIN_MERGE) {
        CHECK(actual.nested_comparisons==0 && actual.run_comparisons<=expected.left_count+expected.right_count);
        if(expected.left_count&&expected.right_count) CHECK(actual.run_comparisons>0);
        else CHECK(actual.run_comparisons==0);
        if(expected.left_count>1||expected.right_count>1) CHECK(actual.row_sort_comparisons>0);
        if(expected.count>1) CHECK(actual.pair_sort_comparisons>0);
    } else {
        size_t probes=0;
        /* Independent same-bucket candidate count, including collisions
         * that do not match; no hash table or production helper. */
        for(size_t i=0;i<a->table.count;++i)
            for(size_t j=0;j<b->table.count;++j) {
                DbRow l=a->table.rows[i],r=b->table.rows[j];
                if(id_ok(l,as)&&score_ok(l,as)&&id_ok(r,bs)&&score_ok(r,bs)&&
                   l.score%DB_JOIN_BUCKETS==r.score%DB_JOIN_BUCKETS) ++probes;
            }
        CHECK(actual.hash_build_rows==expected.right_count && actual.hash_probe_comparisons==probes);
        CHECK(actual.hash_workspace_bytes==(DB_JOIN_BUCKETS+DB_CAPACITY)*sizeof(size_t));
        CHECK(actual.nested_comparisons==0 && actual.run_comparisons==0 && actual.row_sort_comparisons==0);
        if(expected.count>1) CHECK(actual.pair_sort_comparisons>0);
    }
    if(mode!=DB_JOIN_HASH) CHECK(actual.hash_build_rows==0&&actual.hash_probe_comparisons==0&&actual.hash_workspace_bytes==0);
    return actual;
}
static void insert(DbApp *app,int id,int score,const char *name) {
    char sql[120];
    int n=snprintf(sql,sizeof sql,"INSERT INTO people VALUES (%d, '%s', %d);",id,name,score);
    CHECK(n>0&&(size_t)n<sizeof sql);
    CHECK(db_app_sql(app,sql,NULL)==DB_OK);
}

int main(void) {
    DbApp left,right; db_app_init(&left);db_app_init(&right);
    const int ids[]={30,10,50,20,40,60,70,80,90};
    const int scores[]={90,20,90,0,100,80,79,85,80};
    const char *names[]={"Ada","Lin","Eve","Bo","Mia","Kai","Jan","Ali","Rae"};
    for(size_t i=0;i<9;++i) insert(&left,ids[i],scores[i],names[i]);
    const int rid[]={7,2,9,4,6},rscore[]={90,80,90,70,85};
    for(size_t i=0;i<5;++i) insert(&right,rid[i],rscore[i],"right");
    DbSelectSpec ls={20,80,80,90,DB_SELECT_AUTO,DB_PLAN_AUTO,DB_COLUMN_AUTO};
    DbSelectSpec rs={1,INT_MAX,0,100,DB_SELECT_AUTO,DB_PLAN_AUTO,DB_COLUMN_PORTABLE};
    DbSelectResult selected=check_select(&left,ls);
    DbIndexRows literal={.rows={{30,"Ada",90},{50,"Eve",90},{60,"Kai",80},{80,"Ali",85}},.count=4};
    same_rows(selected.rows,literal);
    CHECK(selected.order==DB_SELECT_SCORE_FIRST && selected.id_estimate==9 &&
          selected.score_estimate==1 && selected.first_candidates==5);
    ls.order=DB_SELECT_ID_FIRST;ls.id_mode=DB_PLAN_INDEX;
    DbSelectResult id_first=check_select(&left,ls);
    same_rows(id_first.rows,literal);
    CHECK(id_first.first_candidates==7 && id_first.id_method==DB_PLAN_INDEX);
    ls.id_mode=DB_PLAN_SCAN;
    CHECK(check_select(&left,ls).id_method==DB_PLAN_SCAN);
    ls.order=DB_SELECT_SCORE_FIRST;ls.score_mode=DB_COLUMN_PORTABLE;
    same_rows(check_select(&left,ls).rows,literal);
    puts("operators selection: IDs=30,50,60,80 count=4 estimates=9,1 first candidates=7,5 AUTO=score");
    ls.order=DB_SELECT_AUTO;ls.id_mode=DB_PLAN_AUTO;
    DbSelectSpec point={30,30,0,100,DB_SELECT_AUTO,DB_PLAN_AUTO,DB_COLUMN_AUTO};
    CHECK(check_select(&left,point).order==DB_SELECT_ID_FIRST);
    CHECK(check_select(&left,rs).order==DB_SELECT_ID_FIRST);
    const DbJoinResult literal_join={.pairs={{30,7,90},{30,9,90},{50,7,90},{50,9,90},{60,2,80},{80,6,85}},
        .count=6,.left_count=4,.right_count=5};
    DbJoinResult nested=check_join(&left,ls,&right,rs,DB_JOIN_NESTED);
    DbJoinResult merged=check_join(&left,ls,&right,rs,DB_JOIN_MERGE);
    DbJoinResult hashed=check_join(&left,ls,&right,rs,DB_JOIN_HASH);
    same_pairs(&nested,&literal_join);same_pairs(&merged,&literal_join);same_pairs(&hashed,&literal_join);
    CHECK(nested.nested_comparisons==20);
    CHECK(merged.run_comparisons==4 && merged.row_sort_comparisons==10 && merged.pair_sort_comparisons==12);
    printf("operators join: pairs=6 nested comparisons=%zu merge runs=%zu row-sort=%zu pair-sort=%zu\n",
        nested.nested_comparisons,merged.run_comparisons,merged.row_sort_comparisons,merged.pair_sort_comparisons);
    CHECK(db_update(&left.table,30,"Ada edit",88)==DB_OK);
    CHECK(db_update(&left.table,50,"Eve edit",90)==DB_OK);
    same_rows(selected.rows,literal); /* owned prior output */
    DbSelectResult changed=check_select(&left,ls);
    CHECK(changed.rows.rows[0].score==88&&!strcmp(changed.rows.rows[0].name,"Ada edit"));
    CHECK(!strcmp(changed.rows.rows[1].name,"Eve edit"));
    CHECK(check_join(&left,ls,&right,rs,DB_JOIN_MERGE).count==4);

    /* Full pair capacity, exact order and repeated IDs/scores across sides. */
    DbApp full,other;db_app_init(&full);db_app_init(&other);
    for(size_t i=0;i<DB_CAPACITY;++i) {
        insert(&full,(int)(DB_CAPACITY-i),100,"full");
        insert(&other,i==0?INT_MAX:(int)i,100,"other");
    }
    for(int m=DB_JOIN_NESTED;m<=DB_JOIN_HASH;++m) {
        DbJoinResult all=check_join(&full,rs,&other,rs,(DbJoinMode)m);
        CHECK(all.count==DB_JOIN_CAPACITY && all.pairs[0].left_id==1 && all.pairs[255].right_id==INT_MAX);
    }
    DbApp empty;db_app_init(&empty);
    for(int m=DB_JOIN_NESTED;m<=DB_JOIN_HASH;++m)
        CHECK(check_join(&empty,rs,&full,rs,(DbJoinMode)m).count==0);
    DbSelectSpec no={1,INT_MAX,0,0,DB_SELECT_SCORE_FIRST,DB_PLAN_SCAN,DB_COLUMN_PORTABLE};
    for(int m=DB_JOIN_NESTED;m<=DB_JOIN_HASH;++m)
        CHECK(check_join(&full,no,&other,rs,(DbJoinMode)m).count==0);
    CHECK(check_select(&full,no).rows.count==0);

    /* Deliberate same-bucket distinct score collisions and repeated
     * equal-score rows. Check literal pair identities independently. */
    DbApp collision_left,collision_right;db_app_init(&collision_left);db_app_init(&collision_right);
    insert(&collision_left,30,80,"l");insert(&collision_left,10,84,"l");
    insert(&collision_left,40,80,"l");insert(&collision_left,20,100,"l");
    insert(&collision_right,7,84,"r");insert(&collision_right,2,80,"r");
    insert(&collision_right,9,88,"r");insert(&collision_right,4,81,"r");
    insert(&collision_right,6,100,"r");
    const DbJoinResult collision_literal={.pairs={{10,7,84},{20,6,100},{30,2,80},{40,2,80}},
        .count=4,.left_count=4,.right_count=5};
    for(int m=DB_JOIN_NESTED;m<=DB_JOIN_HASH;++m) {
        DbJoinResult actual=check_join(&collision_left,rs,&collision_right,rs,(DbJoinMode)m);
        same_pairs(&actual,&collision_literal);
        if(m==DB_JOIN_HASH) CHECK(actual.hash_probe_comparisons==16 && actual.hash_build_rows==5);
    }
    DbApp no_match;db_app_init(&no_match);insert(&no_match,1,88,"only collision");
    DbSelectSpec one80={1,INT_MAX,80,80,DB_SELECT_SCORE_FIRST,DB_PLAN_SCAN,DB_COLUMN_PORTABLE};
    for(int m=DB_JOIN_NESTED;m<=DB_JOIN_HASH;++m)
        CHECK(check_join(&collision_left,one80,&no_match,rs,(DbJoinMode)m).count==0);
    puts("operators hash: 4 buckets, 5 build rows, 16 candidate probes, 4 exact pairs; collision-only no match");

    /* Deterministic differential cases for all row counts, both access orders,
     * modes and reversed insertion order. Every row and pair identity checked. */
    DbApp a,b;db_app_init(&a);db_app_init(&b);
    for(size_t n=0;n<=DB_CAPACITY;++n) {
        for(int order=DB_SELECT_AUTO;order<=DB_SELECT_SCORE_FIRST;++order) {
            DbSelectSpec x={1,INT_MAX,20,80,(DbSelectOrder)order,
                (DbPlanMode)(n%3),(DbColumnMode)(n%2)};
            DbSelectSpec y={2,20,0,100,(DbSelectOrder)order,DB_PLAN_AUTO,DB_COLUMN_AUTO};
            (void)check_select(&a,x);(void)check_select(&b,y);
            for(int m=DB_JOIN_NESTED;m<=DB_JOIN_HASH;++m)
                (void)check_join(&a,x,&b,y,(DbJoinMode)m);
        }
        if(n<DB_CAPACITY) {
            insert(&a,(int)(DB_CAPACITY-n),(int)((n*37)%101),"a");
            insert(&b,(int)(n+1),(int)(((n+3)*37)%101),"b");
        }
    }

    unsigned char saved[sizeof selected],saved_join[sizeof merged],before[sizeof left];
    memcpy(saved,&selected,sizeof saved);memcpy(saved_join,&merged,sizeof saved_join);memcpy(before,&left,sizeof before);
#define BAD_SPEC(change) do {DbSelectSpec bad=ls;change;operators_observe_reset(OBSERVE_NORMAL); \
    CHECK(db_app_select(&left,&bad,&selected).phase==SELECT_ARGUMENT); \
    CHECK(memcmp(saved,&selected,sizeof saved)==0);CHECK(operators_observation().range_calls+operators_observation().score_calls==0); }while(0)
    BAD_SPEC(bad.id_lo=0); BAD_SPEC(bad.id_hi=1); BAD_SPEC(bad.score_lo=-1);
    BAD_SPEC(bad.score_hi=101); BAD_SPEC(bad.score_lo=91); BAD_SPEC(bad.order=(DbSelectOrder)99);
    BAD_SPEC(bad.order=DB_SELECT_SCORE_FIRST;bad.id_mode=(DbPlanMode)99);
    BAD_SPEC(bad.order=DB_SELECT_ID_FIRST;bad.score_mode=(DbColumnMode)99);
    CHECK(db_app_select(NULL,&ls,&selected).phase==SELECT_ARGUMENT);
    CHECK(db_app_select(&left,NULL,&selected).phase==SELECT_ARGUMENT);
    CHECK(db_app_select(&left,&ls,NULL).phase==SELECT_ARGUMENT);
    DbApp invalid=left;invalid.table.count=DB_CAPACITY+1;
    CHECK(db_app_select(&invalid,&ls,&selected).phase==SELECT_ARGUMENT);
    invalid=left;invalid.table.rows[0].name[0]=0;
    ls.order=DB_SELECT_SCORE_FIRST;
    CHECK(db_app_select(&invalid,&ls,&selected).phase==SELECT_ANALYTICS);
    ls.order=DB_SELECT_ID_FIRST;
    CHECK(db_app_select(&invalid,&ls,&selected).phase==SELECT_RANGE);
    operators_observe_reset(OBSERVE_RANGE_FAILURE);
    DbSelectStatus failure=db_app_select(&left,&ls,&selected);
    CHECK(failure.phase==SELECT_RANGE && failure.range_status.phase==APP_RANGE_PACK &&
        failure.range_status.page_status==PAGER_FULL && failure.range_status.db_status==DB_OK);
    CHECK(memcmp(saved,&selected,sizeof saved)==0);
    ls.order=DB_SELECT_SCORE_FIRST;
    operators_observe_reset(OBSERVE_SCORE_FAILURE);
    failure=db_app_select(&left,&ls,&selected);
    CHECK(failure.phase==SELECT_ANALYTICS && failure.db_status==DB_NOT_FOUND);
    operators_observe_reset(OBSERVE_SCORE_BAD_INDEX);
    CHECK(db_app_select(&left,&ls,&selected).phase==SELECT_INCONSISTENT);
    operators_observe_reset(OBSERVE_SCORE_WRONG_ID);
    CHECK(db_app_select(&left,&ls,&selected).phase==SELECT_INCONSISTENT);
    CHECK(memcmp(saved,&selected,sizeof saved)==0);
    operators_observe_reset(OBSERVE_NORMAL);
    CHECK(db_app_join(&left,&ls,&right,&rs,(DbJoinMode)99,&merged).phase==JOIN_ARGUMENT);
    CHECK(db_app_join(&left,&ls,&right,NULL,DB_JOIN_NESTED,&merged).phase==JOIN_ARGUMENT);
    operators_observe_reset(OBSERVE_SCORE_FAILURE);
    DbJoinStatus jfail=db_app_join(&left,&ls,&right,&rs,DB_JOIN_MERGE,&merged);
    CHECK(jfail.phase==JOIN_LEFT && jfail.selection.phase==SELECT_ANALYTICS &&
          jfail.selection.db_status==DB_NOT_FOUND);
    operators_observe_reset(OBSERVE_RANGE_FAILURE);
    jfail=db_app_join(&left,&ls,&right,&rs,DB_JOIN_MERGE,&merged);
    CHECK(jfail.phase==JOIN_RIGHT && jfail.selection.phase==SELECT_RANGE &&
          jfail.selection.range_status.page_status==PAGER_FULL);
    CHECK(memcmp(saved_join,&merged,sizeof saved_join)==0 && memcmp(before,&left,sizeof before)==0);
    operators_observe_reset(OBSERVE_RANGE_FAILURE);
    jfail=db_app_join(&left,&ls,&right,&rs,DB_JOIN_HASH,&merged);
    CHECK(jfail.phase==JOIN_RIGHT && jfail.selection.phase==SELECT_RANGE);
    CHECK(memcmp(saved_join,&merged,sizeof saved_join)==0);
    puts("operators oracle: full 256 pairs, all row counts 0..16, owned rows, invalid/failure preservation");
    puts("PASS TinyDB checkpoint 11: typed selection, both access orders, nested, merge and hash joins");
    return 0;
}
