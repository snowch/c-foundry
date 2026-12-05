#include "operators.h"

DbSelectStatus db_app_select(const DbApp *app, const DbSelectSpec *spec,
                             DbSelectResult *out) {
    (void)app; (void)spec; (void)out;
    /* TODO: validate, choose the first predicate, compose actual accepted
     * app range/analytics, gather copied full rows, publish on success. */
    return (DbSelectStatus){.phase=SELECT_ARGUMENT,.db_status=DB_INVALID};
}

DbJoinStatus db_app_join(const DbApp *left, const DbSelectSpec *left_spec,
                         const DbApp *right, const DbSelectSpec *right_spec,
                         DbJoinMode mode, DbJoinResult *out) {
    (void)left; (void)left_spec; (void)right; (void)right_spec; (void)mode; (void)out;
    /* TODO: select both sides, nested, sorted-run merge and bounded hash buckets, canonical
     * pairs and separately named counts; publish only complete results. */
    return (DbJoinStatus){.phase=JOIN_ARGUMENT};
}
