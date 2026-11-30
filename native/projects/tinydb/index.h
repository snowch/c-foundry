#ifndef TINYDB_INDEX_H
#define TINYDB_INDEX_H
#include "pager.h"

enum { DB_INDEX_LEAF_KEYS = 4, DB_INDEX_LEAF_LIMIT = DB_CAPACITY / 2 };
typedef struct { int key; DbLocator locator; } DbIndexEntry;
typedef struct {
    DbIndexEntry items[DB_INDEX_LEAF_KEYS];
    size_t count;
    size_t next;
} DbIndexLeaf;
typedef struct { int minimum; size_t leaf; } DbIndexChild;
typedef struct {
    DbPager snapshot;
    DbIndexChild root[DB_INDEX_LEAF_LIMIT];
    DbIndexLeaf leaves[DB_INDEX_LEAF_LIMIT];
    size_t count;
} DbIndex;
typedef struct { DbRow rows[DB_CAPACITY]; size_t count; } DbIndexRows;

/* Build a bounded root directory and linked leaves from a validated pager.
 * Own a copy of the snapshot. The index can be copied by value. Failure
 * leaves out unchanged. Treat a successfully built index as immutable. */
DbStatus db_index_build(const DbPager *snapshot, DbIndex *out);

/* Find one positive key in a successfully built index. Return a copied row.
 * Missing or invalid requests leave the separate output object unchanged. */
DbStatus db_index_find(const DbIndex *index, int key, DbRow *out);

/* Copy matching rows in key order over the inclusive interval [lo, hi].
 * Positive lo <= hi is required. An empty range succeeds with count zero.
 * Failure leaves the separate output unchanged. */
DbStatus db_index_range(const DbIndex *index, int lo, int hi, DbIndexRows *out);
#endif
