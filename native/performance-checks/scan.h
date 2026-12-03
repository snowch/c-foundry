#ifndef FOUNDRY_PERF_SCAN_H
#define FOUNDRY_PERF_SCAN_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
typedef struct { uint64_t sum; size_t visits; } ScanResult;
typedef enum { ROW_ORDER, COLUMN_ORDER, TILE_ORDER } ScanOrder;
/* Caller provides an initialized array of at least rows * cols elements. */
bool scan(const uint32_t *values, size_t rows, size_t cols,
          size_t tile_rows, size_t tile_cols, ScanOrder order, ScanResult *out);
#endif
