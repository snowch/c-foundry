#include "index.h"

static size_t route(const DbIndex *index, int key) {
    size_t child = 0;
    while (child + 1 < index->count && key >= index->root[child + 1].minimum)
        ++child;
    return child;
}

static DbStatus insert(DbIndex *index, DbIndexEntry entry) {
    if (!index->count) {
        index->root[0].leaf = 0;
        index->leaves[0].next = DB_INDEX_LEAF_LIMIT;
        index->count = 1;
    }
    const size_t child = route(index, entry.key);
    DbIndexLeaf *leaf = &index->leaves[index->root[child].leaf];
    DbIndexEntry sorted[DB_INDEX_LEAF_KEYS + 1];
    size_t position = 0;
    while (position < leaf->count && leaf->items[position].key < entry.key) {
        sorted[position] = leaf->items[position];
        ++position;
    }
    sorted[position] = entry;
    for (size_t i = position; i < leaf->count; ++i)
        sorted[i + 1] = leaf->items[i];

    const size_t count = leaf->count + 1;
    if (count <= DB_INDEX_LEAF_KEYS) {
        for (size_t i = 0; i < count; ++i) leaf->items[i] = sorted[i];
        leaf->count = count;
        index->root[child].minimum = sorted[0].key;
        return DB_OK;
    }

    if (index->count == DB_INDEX_LEAF_LIMIT) return DB_FULL;
    const size_t right_id = index->count;
    DbIndexLeaf *right = &index->leaves[right_id];
    right->next = leaf->next;
    leaf->next = right_id;
    leaf->count = count / 2;
    right->count = count - leaf->count;
    for (size_t i = 0; i < leaf->count; ++i) leaf->items[i] = sorted[i];
    for (size_t i = 0; i < right->count; ++i)
        right->items[i] = sorted[leaf->count + i];

    for (size_t i = index->count; i > child + 1; --i)
        index->root[i] = index->root[i - 1];
    index->root[child].minimum = leaf->items[0].key;
    index->root[child + 1] = (DbIndexChild){right->items[0].key, right_id};
    ++index->count;
    return DB_OK;
}

DbStatus db_index_build(const DbPager *snapshot, DbIndex *out) {
    if (!snapshot || !out) return DB_INVALID;
    DbTable decoded;
    db_init(&decoded);
    if (db_unpack_pages(snapshot, &decoded) != PAGER_OK)
        return DB_INVALID;

    DbIndex temporary = {0};
    temporary.snapshot = *snapshot;
    size_t row = 0;
    for (size_t page = 0; page < snapshot->count; ++page) {
        /* The validated page count byte enumerates rows in decoded order. */
        for (size_t slot = 0; slot < snapshot->pages[page].bytes[0]; ++slot) {
            const DbIndexEntry entry = {decoded.rows[row++].id, {page, slot}};
            DbStatus status = insert(&temporary, entry);
            if (status != DB_OK) return status;
        }
    }
    *out = temporary;
    return DB_OK;
}

static DbStatus copy_entry(const DbIndex *index, DbIndexEntry entry, DbRow *out) {
    DbRow row;
    size_t offset;
    if (db_pager_get(&index->snapshot, entry.locator, &row, &offset) != PAGER_OK ||
        row.id != entry.key)
        return DB_INVALID;
    *out = row;
    return DB_OK;
}

DbStatus db_index_find(const DbIndex *index, int key, DbRow *out) {
    if (!index || !out || key <= 0) return DB_INVALID;
    if (!index->count) return DB_NOT_FOUND;
    const DbIndexLeaf *leaf = &index->leaves[index->root[route(index, key)].leaf];
    for (size_t i = 0; i < leaf->count; ++i) {
        const DbIndexEntry entry = leaf->items[i];
        if (entry.key == key) return copy_entry(index, entry, out);
    }
    return DB_NOT_FOUND;
}

DbStatus db_index_range(const DbIndex *index, int lo, int hi, DbIndexRows *out) {
    if (!index || !out || lo <= 0 || hi < lo) return DB_INVALID;
    DbIndexRows result = {0};
    size_t leaf_id = index->count
        ? index->root[route(index, lo)].leaf : DB_INDEX_LEAF_LIMIT;
    while (leaf_id != DB_INDEX_LEAF_LIMIT) {
        const DbIndexLeaf *leaf = &index->leaves[leaf_id];
        for (size_t i = 0; i < leaf->count; ++i) {
            const DbIndexEntry entry = leaf->items[i];
            if (entry.key > hi) {
                *out = result;
                return DB_OK;
            }
            if (entry.key >= lo) {
                DbStatus status = copy_entry(index, entry, &result.rows[result.count]);
                if (status != DB_OK) return status;
                ++result.count;
            }
        }
        leaf_id = leaf->next;
    }
    *out = result;
    return DB_OK;
}
