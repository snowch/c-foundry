#include "operators.h"
#include <stdint.h>

static bool valid_spec(const DbSelectSpec *s) {
    return s && s->id_lo > 0 && s->id_lo <= s->id_hi &&
        s->score_lo >= 0 && s->score_lo <= s->score_hi && s->score_hi <= 100 &&
        (s->order == DB_SELECT_AUTO || s->order == DB_SELECT_ID_FIRST || s->order == DB_SELECT_SCORE_FIRST) &&
        (s->id_mode == DB_PLAN_AUTO || s->id_mode == DB_PLAN_SCAN || s->id_mode == DB_PLAN_INDEX) &&
        (s->score_mode == DB_COLUMN_AUTO || s->score_mode == DB_COLUMN_PORTABLE);
}

static DbSelectStatus select_error(DbSelectPhase phase, DbStatus status) {
    return (DbSelectStatus){.phase=phase,.db_status=status};
}

static void sort_ids(DbIndexRows *rows) {
    for (size_t i=1; i<rows->count; ++i) {
        DbRow row=rows->rows[i];
        size_t j=i;
        while (j && rows->rows[j-1].id > row.id) {
            rows->rows[j]=rows->rows[j-1];
            --j;
        }
        rows->rows[j]=row;
    }
}

DbSelectStatus db_app_select(const DbApp *app, const DbSelectSpec *spec,
                             DbSelectResult *out) {
    if (!app || !out || !valid_spec(spec) || app->table.count > DB_CAPACITY)
        return select_error(SELECT_ARGUMENT,DB_INVALID);
    DbSelectResult result={0};
    size_t n=app->table.count;
    uintmax_t width=(uintmax_t)spec->id_hi-(uintmax_t)spec->id_lo+1;
    result.id_estimate=width<n ? (size_t)width : n;
    size_t score_width=(size_t)(spec->score_hi-spec->score_lo+1);
    result.score_estimate=(n*score_width+100)/101;
    result.order=spec->order;
    if (result.order==DB_SELECT_AUTO)
        result.order=result.id_estimate<=result.score_estimate ? DB_SELECT_ID_FIRST : DB_SELECT_SCORE_FIRST;

    if (result.order==DB_SELECT_ID_FIRST) {
        DbAppRangeResult range={0};
        DbAppRangeStatus status=db_app_range(app,spec->id_lo,spec->id_hi,spec->id_mode,&range);
        if (status.phase!=APP_RANGE_DONE)
            return (DbSelectStatus){.phase=SELECT_RANGE,.range_status=status,.db_status=status.db_status};
        if (range.rows.count>n) return select_error(SELECT_INCONSISTENT,DB_INVALID);
        result.first_candidates=range.rows.count;
        result.has_id_plan=true;
        result.id_method=range.method;
        result.scan_estimate=range.scan_estimate;
        result.index_estimate=range.index_estimate;
        result.id_counts=range.counts;
        for (size_t i=0;i<range.rows.count;++i) {
            DbRow row=range.rows.rows[i];
            if (row.id<spec->id_lo || row.id>spec->id_hi ||
                (i && row.id<=range.rows.rows[i-1].id))
                return select_error(SELECT_INCONSISTENT,DB_INVALID);
            if (row.score>=spec->score_lo && row.score<=spec->score_hi)
                result.rows.rows[result.rows.count++]=row;
        }
    } else {
        DbAnalyticsResult scores={0};
        DbStatus status=db_app_analytics(app,spec->score_lo,spec->score_hi,spec->score_mode,&scores);
        if (status!=DB_OK) return select_error(SELECT_ANALYTICS,status);
        if (scores.count>n) return select_error(SELECT_INCONSISTENT,DB_INVALID);
        result.first_candidates=scores.count;
        for (size_t i=0;i<scores.count;++i) {
            size_t index=scores.indices[i];
            if (index>=n || (i && index<=scores.indices[i-1]))
                return select_error(SELECT_INCONSISTENT,DB_INVALID);
            DbRow row=app->table.rows[index];
            if (row.id!=scores.ids[i] || row.score<spec->score_lo || row.score>spec->score_hi)
                return select_error(SELECT_INCONSISTENT,DB_INVALID);
            if (row.id>=spec->id_lo && row.id<=spec->id_hi)
                result.rows.rows[result.rows.count++]=row;
        }
        sort_ids(&result.rows);
    }
    *out=result;
    return select_error(SELECT_DONE,DB_OK);
}

static bool row_after(DbRow a, DbRow b) {
    return a.score>b.score || (a.score==b.score && a.id>b.id);
}
static void sort_scores(DbIndexRows *rows, size_t *comparisons) {
    for (size_t i=1;i<rows->count;++i) {
        DbRow row=rows->rows[i];
        size_t j=i;
        while (j) {
            ++*comparisons;
            if (!row_after(rows->rows[j-1],row)) break;
            rows->rows[j]=rows->rows[j-1];
            --j;
        }
        rows->rows[j]=row;
    }
}
static bool pair_after(DbJoinPair a, DbJoinPair b) {
    return a.left_id>b.left_id || (a.left_id==b.left_id && a.right_id>b.right_id);
}
static void sort_pairs(DbJoinResult *r) {
    for (size_t i=1;i<r->count;++i) {
        DbJoinPair pair=r->pairs[i];
        size_t j=i;
        while (j) {
            ++r->pair_sort_comparisons;
            if (!pair_after(r->pairs[j-1],pair)) break;
            r->pairs[j]=r->pairs[j-1];
            --j;
        }
        r->pairs[j]=pair;
    }
}
static void emit(DbJoinResult *r, DbRow left, DbRow right) {
    /* Both selected arrays have at most DB_CAPACITY rows. No pair is
     * emitted twice by either algorithm, so capacity is proven by product. */
    r->pairs[r->count++]=(DbJoinPair){left.id,right.id,left.score};
    ++r->pairs_emitted;
}
static size_t run_end(const DbIndexRows *rows, size_t start) {
    size_t end=start+1;
    while (end<rows->count && rows->rows[end].score==rows->rows[start].score) ++end;
    return end;
}
DbJoinStatus db_app_join(const DbApp *left, const DbSelectSpec *left_spec,
                         const DbApp *right, const DbSelectSpec *right_spec,
                         DbJoinMode mode, DbJoinResult *out) {
    if (!left || !right || !out || !valid_spec(left_spec) || !valid_spec(right_spec) ||
        (mode!=DB_JOIN_NESTED && mode!=DB_JOIN_MERGE && mode!=DB_JOIN_HASH))
        return (DbJoinStatus){.phase=JOIN_ARGUMENT};
    DbSelectResult l={0},r={0};
    DbSelectStatus status=db_app_select(left,left_spec,&l);
    if (status.phase!=SELECT_DONE) return (DbJoinStatus){JOIN_LEFT,status};
    status=db_app_select(right,right_spec,&r);
    if (status.phase!=SELECT_DONE) return (DbJoinStatus){JOIN_RIGHT,status};
    DbJoinResult result={.mode=mode,.left_count=l.rows.count,.right_count=r.rows.count};
    if (mode==DB_JOIN_NESTED) {
        /* Both arrays are already in ID order, hence nested emission
         * produces canonical pair order without another sort. */
        for (size_t i=0;i<l.rows.count;++i)
            for (size_t j=0;j<r.rows.count;++j) {
                ++result.nested_comparisons;
                if (l.rows.rows[i].score==r.rows.rows[j].score)
                    emit(&result,l.rows.rows[i],r.rows.rows[j]);
            }
    } else if (mode==DB_JOIN_MERGE) {
        sort_scores(&l.rows,&result.row_sort_comparisons);
        sort_scores(&r.rows,&result.row_sort_comparisons);
        size_t i=0,j=0;
        while (i<l.rows.count && j<r.rows.count) {
            ++result.run_comparisons;
            int a=l.rows.rows[i].score,b=r.rows.rows[j].score;
            if (a<b) i=run_end(&l.rows,i);
            else if (a>b) j=run_end(&r.rows,j);
            else {
                size_t end_i=run_end(&l.rows,i),end_j=run_end(&r.rows,j);
                for (size_t x=i;x<end_i;++x)
                    for (size_t y=j;y<end_j;++y)
                        emit(&result,l.rows.rows[x],r.rows.rows[y]);
                i=end_i;
                j=end_j;
            }
        }
        sort_pairs(&result);
    } else {
        size_t head[DB_JOIN_BUCKETS],next[DB_CAPACITY];
        const size_t none=DB_CAPACITY;
        result.hash_workspace_bytes=sizeof head+sizeof next;
        for (size_t k=0;k<DB_JOIN_BUCKETS;++k) head[k]=none;
        for (size_t k=0;k<r.rows.count;++k) {
            size_t bucket=(size_t)r.rows.rows[k].score%DB_JOIN_BUCKETS;
            next[k]=head[bucket];
            head[bucket]=k;
            ++result.hash_build_rows;
        }
        for (size_t i=0;i<l.rows.count;++i) {
            DbRow row=l.rows.rows[i];
            size_t bucket=(size_t)row.score%DB_JOIN_BUCKETS;
            for (size_t k=head[bucket];k!=none;k=next[k]) {
                ++result.hash_probe_comparisons;
                if (row.score==r.rows.rows[k].score)
                    emit(&result,row,r.rows.rows[k]);
            }
        }
        sort_pairs(&result);
    }
    *out=result;
    return (DbJoinStatus){.phase=JOIN_DONE};
}
