#ifndef TINYDB_PAGER_H
#define TINYDB_PAGER_H
#include "table.h"

enum { DB_PAGE_BYTES = 64, DB_PAGE_LIMIT = DB_CAPACITY };
typedef struct { unsigned char bytes[DB_PAGE_BYTES]; } DbPage;
typedef struct { DbPage pages[DB_PAGE_LIMIT]; size_t count; } DbPager;
typedef struct { size_t page, slot; } DbLocator;
typedef enum { PAGER_OK, PAGER_INVALID, PAGER_FULL } DbPageStatus;

/* See PAGER.md for the canonical in-memory layout. Initialize a page before
 * adding rows. Page/row/output parameters must be separate valid objects. */
void db_page_init(DbPage *page);

/* Append one validated row to a page. Return its zero-based stable slot.
 * Invalid row/page/duplicate returns PAGER_INVALID; valid nonfitting row
 * returns PAGER_FULL. Both failures preserve the page bytes and slot. */
DbPageStatus db_page_add(DbPage *page, const DbRow *row, size_t *slot);

/* Build a complete new packed snapshot from the initialized logical table.
 * Preserve row order. Empty table -> zero active pages. On failure, leave
 * the output pager unchanged. No pointers into the source table are kept. */
DbPageStatus db_pack_pages(const DbTable *table, DbPager *out);

/* Validate all active page metadata and records, including global duplicate
 * IDs/capacity. Replace the initialized destination only on success. */
DbPageStatus db_unpack_pages(const DbPager *pager, DbTable *out);

/* Read a valid page/slot into a separate caller-owned row, and report the
 * logical byte offset page * DB_PAGE_BYTES + slot payload offset.
 * Reject any invalid snapshot or locator; leave both outputs unchanged.
 * Locators belong only to this packed snapshot, not a later repack. */
DbPageStatus db_pager_get(const DbPager *pager, DbLocator locator,
                          DbRow *out, size_t *offset);
#endif
