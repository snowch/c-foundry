#ifndef TINYDB_OPERATORS_H
#define TINYDB_OPERATORS_H
#include "analytics.h"

typedef enum { DB_SELECT_AUTO, DB_SELECT_ID_FIRST, DB_SELECT_SCORE_FIRST } DbSelectOrder;
typedef struct {
    int id_lo, id_hi, score_lo, score_hi;
    DbSelectOrder order;
    DbPlanMode id_mode;
    DbColumnMode score_mode;
} DbSelectSpec;
typedef enum {
    SELECT_DONE, SELECT_ARGUMENT, SELECT_RANGE, SELECT_ANALYTICS, SELECT_INCONSISTENT
} DbSelectPhase;
typedef struct {
    DbSelectPhase phase;
    DbAppRangeStatus range_status;
    DbStatus db_status;
} DbSelectStatus;
typedef struct {
    DbIndexRows rows; /* full copied rows, ascending ID */
    DbSelectOrder order; /* actual chosen order, never AUTO */
    size_t id_estimate, score_estimate, first_candidates;
    bool has_id_plan;
    DbPlanMode id_method;
    size_t scan_estimate, index_estimate;
    DbPlanCounts id_counts;
} DbSelectResult;

/* Typed conjunction, not new SQL grammar. Positive ID bounds are inclusive,
 * score bounds inclusive within 0..100; validate all three modes, even unused.
 * AUTO compares min(n, inclusive ID width) with ceil(n*score_width/101),
 * ID-first on tie. Estimates refer to first-predicate rows, not time.
 * ID-first calls db_app_range with id_mode; has_id_plan describes its actual
 * planner method/proxies/counts. Score-first calls db_app_analytics with
 * score_mode, gathers full rows from the same unchanged app, then sorts by ID.
 * Score-first has no ID plan (has_id_plan=false; its ID plan fields are zero).
 * All calls require initialized application and separate valid output storage,
 * no concurrent mutation. Failure preserves out and app. range_status is
 * meaningful for SELECT_RANGE and db_status for other non-DONE phases. */
DbSelectStatus db_app_select(const DbApp *app, const DbSelectSpec *spec,
                             DbSelectResult *out);

enum { DB_JOIN_CAPACITY = DB_CAPACITY * DB_CAPACITY, DB_JOIN_BUCKETS = 4 };
typedef enum { DB_JOIN_NESTED, DB_JOIN_MERGE, DB_JOIN_HASH } DbJoinMode;
typedef struct { int left_id, right_id, score; } DbJoinPair;
typedef struct {
    DbJoinPair pairs[DB_JOIN_CAPACITY]; /* ascending (left_id, right_id) */
    size_t count, left_count, right_count;
    DbJoinMode mode;
    size_t nested_comparisons, row_sort_comparisons, run_comparisons;
    size_t pair_sort_comparisons, pairs_emitted;
    size_t hash_build_rows, hash_probe_comparisons, hash_workspace_bytes;
} DbJoinResult;
typedef enum { JOIN_DONE, JOIN_ARGUMENT, JOIN_LEFT, JOIN_RIGHT } DbJoinPhase;
typedef struct { DbJoinPhase phase; DbSelectStatus selection; } DbJoinStatus;

/* Apply the real typed selection to both initialized read-only applications,
 * then equijoin full selected rows on score. Repeated scores emit every
 * left/right pair; empty is success. NESTED counts score pair comparisons.
 * MERGE counts row-sort comparisons, run-head score comparisons and final
 * pair-sort comparisons separately (not run membership checks or all work).
 * HASH builds four bounded bucket heads and DB_CAPACITY index links for
 * the owned right selection. Distinct scores can collide: count candidate
 * score equality comparisons, not hash-table hits. Report right rows
 * inserted and sizeof the two local index arrays, excluding copied rows.
 * All count emitted pairs. A join stores no borrowed pointers. All nonnull
 * objects have valid storage, outputs separate from inputs; no mutation
 * during calls. Failure preserves output; JOIN_LEFT/RIGHT identifies the
 * failed selection and its exact status. No SQL syntax or timing claim. */
DbJoinStatus db_app_join(const DbApp *left, const DbSelectSpec *left_spec,
                         const DbApp *right, const DbSelectSpec *right_spec,
                         DbJoinMode mode, DbJoinResult *out);
#endif
