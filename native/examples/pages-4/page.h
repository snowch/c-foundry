#ifndef PAGE_H
#define PAGE_H
#include <stdbool.h>
#include <stddef.h>
enum { PSIZE = 64, MAX_SLOTS = 8 };
typedef struct {
  unsigned char bytes[PSIZE];
  size_t offset[MAX_SLOTS], length[MAX_SLOTS], count, free_end;
} Page;
void page_init(Page *p);
bool validate_page(const Page *p);
bool page_insert(Page *p, const unsigned char *data, size_t n, size_t *slot);
bool page_read(const Page *p, size_t slot, const unsigned char **data, size_t *length);
bool page_delete(Page *p, size_t slot);
bool compact(Page *p);
size_t live_bytes(const Page *p);
#endif
