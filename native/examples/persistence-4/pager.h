#ifndef PAGER_H
#define PAGER_H
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
enum { PAGE_BYTES = 128 };
typedef struct { FILE *file; size_t pages; } Pager;
bool page_offset(size_t id, long *out);
bool write_page(Pager *p, size_t id, const unsigned char *data);
bool read_page(Pager *p, size_t id, unsigned char *out);
#endif
