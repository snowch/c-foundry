#ifndef ROWS_H
#define ROWS_H
#include <stdbool.h>
#include <stddef.h>
enum { ROWS=8 };
typedef struct { unsigned id, score; } Row;
typedef struct { unsigned calls, live, fail_at; } Allocator;
typedef struct { Row *rows; bool used[ROWS]; } Pool;
bool compare_layouts(Allocator *allocator,unsigned *sum);
#endif
