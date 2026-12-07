/* Independent direct pair oracle; F2 typed join is an additional real oracle.
 * No device stubs, CPU fallback, or source substitutions in this executable. */
#include "gpu-join.h"
#include "gpu-join-device.h"
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CHECK(c) do { if (!(c)) { fprintf(stderr,"JOIN FAIL:%d: %s\n",__LINE__,#c); exit(EXIT_FAILURE); } } while (0)

static bool require_cuda;
static unsigned dispatches;
static int pair_cmp(const void *a, const void *b) {
    const DbJoinPair *p = a, *q = b;
    if (p->left_id != q->left_id) return p->left_id < q->left_id ? -1 : 1;
    if (p->right_id != q->right_id) return p->right_id < q->right_id ? -1 : 1;
    return 0;
}
static void equal_pairs(const DbGpuJoinResult *got, const DbJoinResult *want) {
    CHECK(got->count == want->count && got->left_count == want->left_count &&
          got->right_count == want->right_count);
    for (size_t i = 0; i < want->count; ++i) {
        CHECK(got->pairs[i].left_id == want->pairs[i].left_id);
        CHECK(got->pairs[i].right_id == want->pairs[i].right_id);
        CHECK(got->pairs[i].score == want->pairs[i].score);
        if (i) CHECK(pair_cmp(&got->pairs[i-1], &got->pairs[i]) < 0);
    }
}
/* Does not call the mask implementation, use the wire format, or sort inputs.
 * Enumerate direct score-equal independent pairs in insertion order and
 * qsort only complete expected pairs by their F2 key. */
static DbJoinResult expected(const DbColumnSnapshot *l, const DbColumnSnapshot *r) {
    DbJoinResult want = {.left_count=l->count,.right_count=r->count};
    for (size_t i = 0; i < l->count; ++i)
        for (size_t j = 0; j < r->count; ++j)
            if (l->scores[i] == r->scores[j])
                want.pairs[want.count++] = (DbJoinPair){l->ids[i],r->ids[j],l->scores[i]};
    qsort(want.pairs, want.count, sizeof want.pairs[0], pair_cmp);
    return want;
}
static void raw_case(const DbColumnSnapshot *l, const DbColumnSnapshot *r) {
    unsigned char before_l[sizeof *l], before_r[sizeof *r], before_out[sizeof(DbGpuJoinResult)];
    memcpy(before_l,l,sizeof *l); memcpy(before_r,r,sizeof *r);
    DbJoinResult want = expected(l,r);
    DbGpuJoinResult got = {0};
    CHECK(db_gpu_join(l,r,DB_GPU_CPU_C,&got) == DB_GPU_OK);
    CHECK(got.backend == DB_GPU_CPU_C && !got.dispatched);
    equal_pairs(&got,&want);
    memcpy(before_out,&got,sizeof got);
    DbGpuStatus status = db_gpu_join(l,r,DB_GPU_CUDA,&got);
    if (!require_cuda) {
        CHECK(status == DB_GPU_UNAVAILABLE && !memcmp(before_out,&got,sizeof got));
    } else {
        CHECK(status == DB_GPU_OK && got.backend == DB_GPU_CUDA);
        CHECK(got.dispatched == (l->count != 0 && r->count != 0));
        dispatches += got.dispatched;
        equal_pairs(&got,&want);
    }
    CHECK(!memcmp(before_l,l,sizeof *l) && !memcmp(before_r,r,sizeof *r));
}
static void invalid_cases(void) {
    DbColumnSnapshot l = {.count=1,.ids={1},.scores={0}}, bad = l;
    DbGpuJoinResult got;
    memset(&got,0x5a,sizeof got);
    unsigned char before[sizeof got];
    memcpy(before,&got,sizeof got);
    for (int b=DB_GPU_CPU_C;b<=DB_GPU_CUDA;++b) {
        DbGpuBackend backend=(DbGpuBackend)b;
        CHECK(db_gpu_join(NULL,&l,backend,&got)==DB_GPU_INVALID);
        CHECK(db_gpu_join(&l,NULL,backend,&got)==DB_GPU_INVALID);
        CHECK(db_gpu_join(&l,&l,backend,NULL)==DB_GPU_INVALID);
        CHECK(db_gpu_join(&l,&l,(DbGpuBackend)99,&got)==DB_GPU_INVALID);
        bad=l; bad.count=DB_CAPACITY+1;
        CHECK(db_gpu_join(&bad,&l,backend,&got)==DB_GPU_INVALID);
        CHECK(db_gpu_join(&l,&bad,backend,&got)==DB_GPU_INVALID);
        bad=l; bad.ids[0]=0;
        CHECK(db_gpu_join(&bad,&l,backend,&got)==DB_GPU_INVALID);
        bad=l; bad.scores[0]=-1;
        CHECK(db_gpu_join(&l,&bad,backend,&got)==DB_GPU_INVALID);
        bad=l; bad.scores[0]=101;
        CHECK(db_gpu_join(&bad,&l,backend,&got)==DB_GPU_INVALID);
        bad=l; bad.count=2; bad.ids[1]=bad.ids[0];
        CHECK(db_gpu_join(&l,&bad,backend,&got)==DB_GPU_INVALID);
        CHECK(!memcmp(before,&got,sizeof got));
    }
#ifdef DB_GPU_HAVE_CUDA
    int32_t score=-1, valid=100;
    uint32_t mask=0xdeadbeefu;
    CHECK(db_gpu_cuda_join_masks(&valid,1,&score,1,&mask)==DB_GPU_DEVICE_FAILURE);
    CHECK(db_gpu_cuda_join_masks(&score,1,&valid,1,&mask)==DB_GPU_DEVICE_FAILURE);
    CHECK(db_gpu_cuda_join_masks(&valid,0,&valid,1,&mask)==DB_GPU_DEVICE_FAILURE);
    CHECK(db_gpu_cuda_join_masks(&valid,1,&valid,DB_GPU_MAX_ROWS+1,&mask)==DB_GPU_DEVICE_FAILURE);
    CHECK(mask==0xdeadbeefu);
#endif
}
static void insert(DbApp *app, int id, int score) {
    char sql[100];
    int n = snprintf(sql,sizeof sql,"INSERT INTO people VALUES (%d, 'row', %d);",id,score);
    CHECK(n > 0 && (size_t)n < sizeof sql);
    CHECK(db_app_sql(app,sql,NULL) == DB_OK);
}
/* Oracle for typed selection uses the explicit interval on actual table
 * rows, not db_app_select or the GPU wrapper. */
static DbColumnSnapshot selected(const DbApp *app, const DbSelectSpec *spec) {
    DbColumnSnapshot s={0};
    for (size_t i=0;i<app->table.count;++i) {
        DbRow row=app->table.rows[i];
        if (row.id >= spec->id_lo && row.id <= spec->id_hi &&
            row.score >= spec->score_lo && row.score <= spec->score_hi) {
            s.ids[s.count]=row.id;
            s.scores[s.count++]=row.score;
        }
    }
    return s;
}
static void typed_case(const DbApp *l, const DbSelectSpec *ls, const DbApp *r,
                       const DbSelectSpec *rs) {
    unsigned char before_l[sizeof *l], before_r[sizeof *r], before[sizeof(DbGpuJoinResult)];
    memcpy(before_l,l,sizeof *l); memcpy(before_r,r,sizeof *r);
    DbColumnSnapshot lc=selected(l,ls), rc=selected(r,rs);
    DbJoinResult want=expected(&lc,&rc);
    DbGpuJoinResult got={0};
    DbGpuJoinStatus status=db_app_gpu_join(l,ls,r,rs,DB_GPU_CPU_C,&got);
    CHECK(status.phase==GPU_JOIN_DONE && status.status==DB_GPU_OK);
    CHECK(got.backend==DB_GPU_CPU_C && !got.dispatched);
    equal_pairs(&got,&want);
    for (int m=DB_JOIN_NESTED;m<=DB_JOIN_HASH;++m) {
        DbJoinResult real={0};
        CHECK(db_app_join(l,ls,r,rs,(DbJoinMode)m,&real).phase==JOIN_DONE);
        equal_pairs(&got,&real);
    }
    memcpy(before,&got,sizeof got);
    status=db_app_gpu_join(l,ls,r,rs,DB_GPU_CUDA,&got);
    if (require_cuda) {
        CHECK(status.phase==GPU_JOIN_DONE && status.status==DB_GPU_OK);
        CHECK(got.backend==DB_GPU_CUDA && got.dispatched==(lc.count!=0 && rc.count!=0));
        dispatches += got.dispatched;
        equal_pairs(&got,&want);
    } else {
        CHECK(status.phase==GPU_JOIN_COMPUTE && status.status==DB_GPU_UNAVAILABLE);
        CHECK(!memcmp(before,&got,sizeof got));
    }
    CHECK(!memcmp(before_l,l,sizeof *l) && !memcmp(before_r,r,sizeof *r));
}
static void typed_cases(void) {
    DbApp l,r; db_app_init(&l); db_app_init(&r);
    insert(&l,42,100); insert(&l,3,0); insert(&l,20,50); insert(&l,10,50); insert(&l,5,99);
    insert(&r,12,50); insert(&r,20,50); insert(&r,99,100); insert(&r,3,0); insert(&r,1,99);
    DbSelectSpec ls={.id_lo=1,.id_hi=INT_MAX,.score_lo=0,.score_hi=100,
        .order=DB_SELECT_ID_FIRST,.id_mode=DB_PLAN_INDEX,.score_mode=DB_COLUMN_PORTABLE};
    DbSelectSpec rs=ls;
    rs.order=DB_SELECT_SCORE_FIRST; rs.id_mode=DB_PLAN_SCAN;
    typed_case(&l,&ls,&r,&rs);
    ls.id_lo=4; ls.id_hi=42; ls.score_lo=50;
    rs.id_lo=10; rs.id_hi=99; rs.score_hi=50;
    typed_case(&l,&ls,&r,&rs);
    rs.id_lo=100; rs.id_hi=101; typed_case(&l,&ls,&r,&rs);
    DbGpuJoinResult out;
    memset(&out,0x9b,sizeof out);
    unsigned char before[sizeof out]; memcpy(before,&out,sizeof out);
    DbApp malformed=l; malformed.table.rows[0].name[0]='\0';
    DbGpuJoinStatus st=db_app_gpu_join(&malformed,&ls,&r,&rs,DB_GPU_CUDA,&out);
    CHECK(st.phase==GPU_JOIN_LEFT && st.status==DB_GPU_INVALID);
    st=db_app_gpu_join(&l,&ls,&malformed,&rs,DB_GPU_CUDA,&out);
    CHECK(st.phase==GPU_JOIN_RIGHT && st.status==DB_GPU_INVALID);
    rs.score_mode=(DbColumnMode)99;
    st=db_app_gpu_join(&malformed,&ls,&r,&rs,DB_GPU_CUDA,&out);
    CHECK(st.phase==GPU_JOIN_ARGUMENT && st.status==DB_GPU_INVALID);
    CHECK(!memcmp(before,&out,sizeof out));
}
int main(int argc, char **argv) {
    CHECK(argc==2);
    require_cuda=!strcmp(argv[1],"--require-cuda");
    CHECK(require_cuda || !strcmp(argv[1],"--expect-unavailable"));
    DbColumnSnapshot empty={0}, one={.count=1,.ids={INT_MAX},.scores={0}};
    DbColumnSnapshot l={.count=5,.ids={42,3,20,10,5},.scores={100,0,50,50,99}};
    DbColumnSnapshot r={.count=7,.ids={12,20,99,3,1,84,100},.scores={50,50,100,0,99,0,45}};
    raw_case(&empty,&empty); raw_case(&one,&empty); raw_case(&empty,&one);
    raw_case(&one,&one); raw_case(&l,&r); raw_case(&r,&l); raw_case(&one,&r);
    DbColumnSnapshot full_l={.count=DB_CAPACITY}, full_r={.count=DB_CAPACITY};
    for (size_t i=0;i<DB_CAPACITY;++i) {
        full_l.ids[i]=(int)(DB_CAPACITY-i);
        full_r.ids[i]=(int)(2*DB_CAPACITY-i);
        full_l.scores[i]=100;
        full_r.scores[i]=100;
    }
    raw_case(&full_l,&full_r); // full 256 pairs, bit 15 required
    full_r.scores[0]=0; full_r.count=1;
    raw_case(&full_l,&full_r); // nonempty dispatch with zero pairs
    if (!require_cuda) {
        /* Exhaustive bounded shapes and deterministic permutation in cheap
         * native mode. CUDA simulator uses only representative shapes. */
        for (size_t i=0;i<DB_CAPACITY;++i) {
            full_l.scores[i]=(int32_t)((i*7)%5);
            full_r.scores[i]=(int32_t)((i*3)%5);
        }
        for (size_t a=0;a<=DB_CAPACITY;++a)
            for (size_t b=0;b<=DB_CAPACITY;++b) {
                full_l.count=a; full_r.count=b;
                raw_case(&full_l,&full_r);
            }
    }
    invalid_cases();
    typed_cases();
    CHECK(dispatches==(require_cuda ? 8u : 0u));
    printf("PASS TinyDB GPU join exact pairs, independent oracle, real F2 oracle; dispatches=%u\n",dispatches);
    return EXIT_SUCCESS;
}
