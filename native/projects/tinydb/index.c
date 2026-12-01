#include "index.h"

DbStatus db_index_build(const DbPager *snapshot, DbIndex *out) {
    /* TODO: validate, build the sorted directory in temporary storage,
     * and commit the index with its own copy of the pager. */
    (void)snapshot;
    (void)out;
    return DB_INVALID;
}

DbStatus db_index_find(const DbIndex *index, int key, DbRow *out) {
    /* TODO: route to one leaf and resolve the stored locator. */
    (void)index;
    (void)key;
    (void)out;
    return DB_INVALID;
}

DbStatus db_index_range(const DbIndex *index, int lo, int hi, DbIndexRows *out) {
    /* TODO: start at lo, follow the leaf links and copy matching rows. */
    (void)index;
    (void)lo;
    (void)hi;
    (void)out;
    return DB_INVALID;
}
