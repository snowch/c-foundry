/* Optional controlled native experiment; never a performance gate. */
#ifdef PERF_PARALLEL_POSIX
#define _POSIX_C_SOURCE 200809L
#include "coordinator.h"
#include <inttypes.h>
#endif
#include "operators.h"
#include "analytics.h"
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

static volatile unsigned long sink;
static bool measure;
static clock_t stamp(void) { return measure ? clock() : 0; }
static void require(bool condition) {
    if (!condition) { fputs("Benchmark rejected: incorrect result, invalid argument or unavailable CPU clock\n",stderr); exit(EXIT_FAILURE); }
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
    if (!measure) return;
    require(start!=(clock_t)-1 && finish!=(clock_t)-1 && finish>=start);
    printf("%s_cpu_s=%.6f ",label,((double)finish-(double)start)/CLOCKS_PER_SEC);
}
static void trial(size_t n,bool skew,int repeats) {
    DbApp a,b;DbSelectSpec s={1,INT_MAX,25,75,DB_SELECT_AUTO,DB_PLAN_AUTO,DB_COLUMN_PORTABLE};
    clock_t start=stamp();
    db_app_init(&a);db_app_init(&b);
    for(size_t i=n;i>0;--i) {
        int score=skew?50:(int)(i%4)*25;
        require(db_insert(&a.table,(int)i,"left",score)==DB_OK);
        require(db_insert(&b.table,(int)i+100,"right",score)==DB_OK);
    }
    clock_t finish=stamp();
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
            start=stamp();
            for(int i=0;i<repeats;++i) {
                require(db_app_select(&a,&forced,&l).phase==SELECT_DONE);
                verify_rows(&a,forced,&l);
                sink+=(unsigned long)l.rows.count;
            }
            finish=stamp();
            verify_rows(&a,forced,&l);
            timing(forced.order==DB_SELECT_ID_FIRST?"id_action":"score_action",start,finish);
        }
        start=stamp();
        for(int i=0;i<repeats;++i) {
            require(db_app_select(&a,&s,&l).phase==SELECT_DONE);
            require(db_app_select(&b,&s,&r).phase==SELECT_DONE);
            verify_rows(&a,s,&l);verify_rows(&b,s,&r);
            sink+=(unsigned long)(l.rows.count+r.rows.count);
        }
        finish=stamp();
        timing("two_selections",start,finish);
        /* Alternate method order to avoid always timing one after the other.
         * Each total includes both selections, preparation, copies and join;
         * do not subtract the separate selection trial to invent join time. */
        for(int method=0;method<3;++method) {
            DbJoinMode mode=(DbJoinMode)((method+repeat_trial)%3);
            DbJoinResult result={0};
            start=stamp();
            for(int i=0;i<repeats;++i) {
                require(db_app_join(&a,&s,&b,&s,mode,&result).phase==JOIN_DONE);
                verify(&a,&b,s,&result);
                sink+=(unsigned long)result.count;
            }
            finish=stamp();
            verify(&a,&b,s,&result);
            timing(mode==DB_JOIN_NESTED?"nested_action":mode==DB_JOIN_MERGE?"merge_action":"hash_action",start,finish);
        }
        puts("");
    }
}
typedef struct { DbApp app; DbColumnSnapshot owned; } CorpusItem;

static DbAnalyticsResult direct(const DbApp *app,int lo,int hi) {
    DbAnalyticsResult result={0};
    result.batch_count=(app->table.count+3)/4;
    for(size_t i=0;i<app->table.count;++i) {
        DbRow row=app->table.rows[i];
        if(row.score<lo || row.score>hi) continue;
        unsigned value=(unsigned)row.score;
        result.masks[i/4] |= 1u<<(i%4);
        result.indices[result.count]=i;
        result.ids[result.count++]=row.id;
        result.sum+=value;
        if(!result.has_rows || value<result.min) result.min=value;
        if(!result.has_rows || value>result.max) result.max=value;
        result.has_rows=true;
    }
    return result;
}
static bool matches_column(const DbColumnResult *got,const DbAnalyticsResult *want) {
    if(got->count!=want->count || got->batch_count!=want->batch_count || got->sum!=want->sum) return false;
    for(size_t i=0;i<want->count;++i)
        if(got->ids[i]!=want->ids[i] || got->indices[i]!=want->indices[i]) return false;
    for(size_t i=0;i<want->batch_count;++i)
        if(got->masks[i]!=want->masks[i]) return false;
    return true;
}
static bool matches_analytics(const DbAnalyticsResult *got,const DbAnalyticsResult *want) {
    if(got->count!=want->count || got->batch_count!=want->batch_count ||
       got->sum!=want->sum || got->min!=want->min || got->max!=want->max ||
       got->has_rows!=want->has_rows) return false;
    for(size_t i=0;i<want->count;++i)
        if(got->ids[i]!=want->ids[i] || got->indices[i]!=want->indices[i]) return false;
    for(size_t i=0;i<want->batch_count;++i)
        if(got->masks[i]!=want->masks[i]) return false;
    return true;
}
static bool valid_path(DbColumnPath path,DbColumnMode mode,size_t rows) {
    if(mode==DB_COLUMN_PORTABLE || rows<DB_COLUMN_LANES) return path==DB_COLUMN_SCALAR;
#if defined(__x86_64__) && defined(__SSE2__) && !defined(DB_COLUMN_FORCE_PORTABLE)
#ifdef DB_COLUMN_REQUIRE_REFERENCE_PATH
    return path==DB_COLUMN_SSE2;
#else
    return path==DB_COLUMN_SCALAR || path==DB_COLUMN_SSE2;
#endif
#else
    return path==DB_COLUMN_SCALAR;
#endif
}
static void fixture(CorpusItem *item,size_t variant,bool edge) {
    const int ids[]={30,10,50,20,40,60,70,80,90};
    const int scores[]={90,20,90,0,100,80,79,85,80};
    db_app_init(&item->app);
    size_t n=edge?(variant-1)%(DB_CAPACITY+1):9;
    for(size_t i=0;i<n;++i) {
        size_t index=(i+variant)%9;
        int id=edge?(int)(variant*100+n-i):ids[index]+(int)(variant*100);
        int score=edge?(int)((i*23+variant*7)%101):scores[index];
        require(db_insert(&item->app.table,id,"column",score)==DB_OK);
    }
    require(item->app.table.count==n);
    require(db_column_snapshot(&item->app.table,&item->owned)==DB_OK);
    require(item->owned.count==item->app.table.count);
    for(size_t i=0;i<n;++i) {
        require(item->owned.ids[i]==item->app.table.rows[i].id);
        require(item->owned.scores[i]==item->app.table.rows[i].score);
    }
}
static DbColumnResult filter(const CorpusItem *item,int threshold,unsigned method) {
    DbColumnMode mode=method%2?DB_COLUMN_PORTABLE:DB_COLUMN_AUTO;
    DbColumnResult got={0};
    DbStatus status=method<2?db_app_column(&item->app,threshold,mode,&got):
                            db_column_filter(&item->owned,threshold,mode,&got);
    require(status==DB_OK);
    require(valid_path(got.path,mode,item->app.table.count));
    return got;
}
static void warmup(const CorpusItem *item) {
    for(unsigned method=0;method<4;++method) {
        const int thresholds[]={0,80,100};
        for(size_t t=0;t<3;++t) {
            int lo=thresholds[t],hi=100;
            DbAnalyticsResult expected=direct(&item->app,lo,hi);
            DbColumnResult actual=filter(item,lo,method);
            require(matches_column(&actual,&expected));
            DbAnalyticsResult aggregate={0};
            DbColumnMode mode=method%2?DB_COLUMN_PORTABLE:DB_COLUMN_AUTO;
            /* Range aggregation is separately checked, not called inside the
             * threshold benchmark or attributed to the filter timer. */
            hi=lo==80?90:100;expected=direct(&item->app,lo,hi);
            DbStatus status=method<2?db_app_analytics(&item->app,lo,hi,mode,&aggregate):
                                    db_column_analytics(&item->owned,lo,hi,mode,&aggregate);
            require(status==DB_OK && matches_analytics(&aggregate,&expected));
        }
    }
}
static void oracle_controls(void) {
    CorpusItem item={0};fixture(&item,0,false);
    DbAnalyticsResult want=direct(&item.app,80,100);
    require(want.count==6 && want.sum==525 && want.masks[0]==5 &&
            want.masks[1]==11 && want.masks[2]==1 &&
            want.ids[0]==30 && want.ids[1]==50 && want.ids[2]==40 &&
            want.ids[3]==60 && want.ids[4]==80 && want.ids[5]==90);
    DbColumnResult got=filter(&item,80,0);
    require(matches_column(&got,&want));
    DbColumnResult wrong=got;wrong.ids[0]=10;
    require(!matches_column(&wrong,&want)); /* same count and sum, wrong ID */
    wrong=got;wrong.masks[2]|=8;require(!matches_column(&wrong,&want));
    wrong=got;wrong.indices[0]=1;require(!matches_column(&wrong,&want));
    wrong=got;wrong.sum--;require(!matches_column(&wrong,&want));
    DbAnalyticsResult range=direct(&item.app,80,90);
    require(range.count==5 && range.sum==425 && range.min==80 && range.max==90 &&
            range.masks[0]==5 && range.masks[1]==10 && range.masks[2]==1);
    DbAnalyticsResult actual={0};
    require(db_app_analytics(&item.app,80,90,DB_COLUMN_PORTABLE,&actual)==DB_OK);
    require(matches_analytics(&actual,&range));
    actual.min=81;require(!matches_analytics(&actual,&range));
    for(size_t variant=1;variant<=DB_CAPACITY+1;++variant) {
        fixture(&item,variant,true);
        warmup(&item);
    }
    puts("column oracle: known nine-row IDs/masks/sum, range min/max and wrong-ID/index/mask/sum/min rejected");
}
static void corpus_trial(size_t n) {
    /* Small fixed bound; each independent table still has DB_CAPACITY rows. */
    enum { QUERIES=256 };
    require(n>0 && n<=QUERIES && QUERIES%n==0 && n<=SIZE_MAX/sizeof(CorpusItem));
    CorpusItem *items=calloc(n,sizeof *items);
    require(items!=NULL);
    clock_t start=stamp();
    size_t score_bytes=0,row_bytes=0,copy_payload=0;
    for(size_t i=0;i<n;++i) {
        fixture(&items[i],i,false);
        size_t rows=items[i].app.table.count;
        score_bytes+=rows*sizeof(int32_t);
        row_bytes+=rows*sizeof(DbRow);
        copy_payload+=rows*(sizeof(int)+sizeof(int32_t));
    }
    clock_t finish=stamp();
    printf("corpus=%zu allocated_bytes=%zu logical_score_bytes=%zu row_object_bytes=%zu copied_id_score_payload_bytes=%zu queries_per_method=%d ",
           n,n*sizeof *items,score_bytes,row_bytes,copy_payload,QUERIES);
    timing("prepare_apps_and_owned",start,finish);puts("");
    for(size_t i=0;i<n;++i) warmup(&items[i]);
    const char *labels[]={"fresh_auto","fresh_portable","owned_auto","owned_portable"};
    /* Four trials balance method positions, repeat same query count and
     * alternate corpus order. Every observed result is checked in the
     * interval, so the direct scalar oracle is part of the observer cost. */
    for(unsigned trial=0;trial<4;++trial) {
        for(unsigned position=0;position<4;++position) {
            unsigned method=(trial+position)%4;
            size_t scalar=0,sse2=0,requested=0,rows=0;
            start=stamp();
            for(size_t q=0;q<QUERIES;++q) {
                size_t index=trial%2?n-1-q%n:q%n;
                const CorpusItem *item=&items[index];
                DbAnalyticsResult expected=direct(&item->app,80,100);
                DbColumnResult got=filter(item,80,method);
                require(matches_column(&got,&expected));
                scalar+=got.path==DB_COLUMN_SCALAR;sse2+=got.path==DB_COLUMN_SSE2;
                requested+=item->app.table.count*sizeof(int32_t);
                rows+=item->app.table.count;
                sink+=(unsigned long)got.count;
            }
            finish=stamp();
            printf("trial=%u visit=%s method=%s scalar=%zu sse2=%zu score_payload_bytes=%zu fresh_copy_payload_bytes=%zu ",
                   trial,trial%2?"reverse":"forward",labels[method],scalar,sse2,requested,
                   method<2?rows*(sizeof(int)+sizeof(int32_t)):0);
            timing("verified_action",start,finish);puts("");
        }
    }
    free(items);
}
#ifdef PERF_PARALLEL_POSIX
static uint64_t ns(struct timespec value) {
    require(value.tv_nsec>=0 && value.tv_nsec<1000000000L);
    uintmax_t sec=(uintmax_t)value.tv_sec;
    require(sec<=(UINT64_MAX-(uint64_t)value.tv_nsec)/UINT64_C(1000000000));
    return (uint64_t)sec*UINT64_C(1000000000)+(uint64_t)value.tv_nsec;
}
static uint64_t wall_stamp(void) {
    if(!measure)return 0;
    struct timespec stamp;
    require(clock_gettime(CLOCK_MONOTONIC,&stamp)==0);
    return ns(stamp);
}
static DbParallelAnalytics parallel_action(const DbOwnedSnapshot *snapshot,bool parallel,
                                           const DbAnalyticsResult *want) {
    unsigned char before[sizeof *snapshot];
    memcpy(before,snapshot,sizeof before);
    DbParallelAnalytics result={0};
    if(parallel) {
        DbCoordStatus status=db_parallel_analytics(snapshot,80,90,DB_COLUMN_PORTABLE,&result);
        require(status.code==COORD_OK);
        size_t cut=(snapshot->app.table.count/2/DB_COLUMN_LANES)*DB_COLUMN_LANES;
        require(result.generation==snapshot->generation && result.cut==cut &&
                result.used_two_jobs==(cut!=0));
    } else {
        require(db_app_analytics(&snapshot->app,80,90,DB_COLUMN_PORTABLE,&result.analytics)==DB_OK);
        result.generation=snapshot->generation;
    }
    require(matches_analytics(&result.analytics,want));
    require(memcmp(before,snapshot,sizeof before)==0);
    sink+=(unsigned long)result.analytics.count;
    return result;
}
static void parallel_trials(void) {
    if(measure) {
        struct timespec resolution;
        require(clock_getres(CLOCK_MONOTONIC,&resolution)==0);
        printf("parallel_clock=CLOCK_MONOTONIC resolution_ns=%" PRIu64 "\n",ns(resolution));
    } else puts("parallel_clock=none count-only");
    CorpusItem item={0};fixture(&item,0,false);
    DbOwnedSnapshot full={.app=item.app,.generation=7};
    DbAnalyticsResult wanted=direct(&full.app,80,90);
    require(wanted.count==5 && wanted.sum==425 && wanted.min==80 && wanted.max==90 &&
            wanted.masks[0]==5 && wanted.masks[1]==10 && wanted.masks[2]==1);
    /* Smaller valid independent fixture exercises the exact serial fallback
       rather than reporting a fake two-worker result. */
    DbOwnedSnapshot small={.generation=7};db_app_init(&small.app);
    require(db_insert(&small.app.table,9,"small",80)==DB_OK);
    require(db_insert(&small.app.table,3,"small",90)==DB_OK);
    require(db_insert(&small.app.table,7,"small",100)==DB_OK);
    const DbOwnedSnapshot *const snapshots[]={&full,&small};
#ifdef PERF_GUEST
    enum { REPEATS=4 };
#else
    enum { REPEATS=64 };
#endif
    for(size_t fixture_id=0;fixture_id<2;++fixture_id) {
        const DbOwnedSnapshot *snapshot=snapshots[fixture_id];
        wanted=direct(&snapshot->app,80,90);
        parallel_action(snapshot,false,&wanted);parallel_action(snapshot,true,&wanted);
        for(unsigned trial=0;trial<4;++trial) {
            for(unsigned position=0;position<2;++position) {
                bool parallel=(trial+position)%2!=0;
                size_t two_jobs=0;
                uint64_t start=wall_stamp();
                for(unsigned q=0;q<REPEATS;++q) {
                    DbParallelAnalytics r=parallel_action(snapshot,parallel,&wanted);
                    two_jobs+=r.used_two_jobs;
                }
                uint64_t finish=wall_stamp();require(finish>=start);
                printf("parallel_fixture_rows=%zu trial=%u method=%s generation=%" PRIuMAX
                       " repeats=%d two_jobs=%zu count=%zu sum=%u min=%u max=%u",
                       snapshot->app.table.count,trial,parallel?"parallel":"serial",
                       snapshot->generation,REPEATS,two_jobs,wanted.count,wanted.sum,wanted.min,wanted.max);
                if(measure)printf(" elapsed_ns=%" PRIu64,finish-start);
                puts("");
            }
        }
    }
}
#endif
int main(int argc,char **argv) {
    if(argc==2 && strcmp(argv[1],"--measure")==0) measure=true;
    else require(argc==1);
    printf("clock=%s sizeof_DbApp=%zu sizeof_DbColumnSnapshot=%zu sizeof_CorpusItem=%zu sizeof_int=%zu sizeof_int32_t=%zu\n",
           measure?"process CPU time":"none count-only",sizeof(DbApp),sizeof(DbColumnSnapshot),sizeof(CorpusItem),sizeof(int),sizeof(int32_t));
    printf("DB_CAPACITY=%d sizeof_DbRow=%zu clock_ticks_per_second=%ld\n",
        DB_CAPACITY,sizeof(DbRow),(long)CLOCKS_PER_SEC);
#ifdef PERF_GUEST
    enum { JOIN_REPEATS=8 };
#else
    enum { JOIN_REPEATS=1000 };
#endif
    for(size_t n=4;n<=DB_CAPACITY;n*=2) {
        trial(n,false,JOIN_REPEATS); trial(n,true,JOIN_REPEATS);
    }
    oracle_controls();
    for(size_t n=1;n<=256;n*=16) corpus_trial(n);
#ifdef PERF_PARALLEL_POSIX
    parallel_trials();
#endif
    printf("consumed_counts=%lu\n",sink);
    return 0;
}
