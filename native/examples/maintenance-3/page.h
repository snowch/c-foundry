#ifndef CF_MAINT_PAGE_H
#define CF_MAINT_PAGE_H
#include <stdbool.h>
#include <stddef.h>
enum { PSIZE=64, MAX_SLOTS=8 };
typedef struct { unsigned char bytes[PSIZE]; size_t offset[MAX_SLOTS],length[MAX_SLOTS],count,free_end; } Page;
/* APIs use a live Page and writable outputs; insert data must be a separate readable span.
 * A borrowed page_read pointer is valid only until mutation. */
void page_init(Page *p);
bool page_valid(const Page *p);
bool page_insert(Page *p,const unsigned char *data,size_t n,size_t *slot);
bool page_delete(Page *p,size_t slot);
bool page_compact(Page *p);
bool page_same(const Page *a,const Page *b);
bool page_read(const Page *p,size_t slot,const unsigned char **data,size_t *length);
#endif
