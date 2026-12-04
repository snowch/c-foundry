#ifndef FOUNDRY_PERF_SCAN_H
#define FOUNDRY_PERF_SCAN_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
typedef struct { uint64_t sum; size_t visits; } ScanResult;
typedef enum { ROW_ORDER, COLUMN_ORDER, TILE_ORDER } ScanOrder;
/* For a valid nonempty extent, caller provides initialized storage for all
   elements. Invalid dimensions/order/tile/sum bounds reject before access
   or publication; a null output is invalid. */
bool scan(const uint32_t *values, size_t rows, size_t cols,
          size_t tile_rows, size_t tile_cols, ScanOrder order, ScanResult *out);
#endif
