#include "scan.h"
#include <stdint.h>
bool scan(const uint32_t *values, size_t rows, size_t cols,
          size_t tile_rows, size_t tile_cols, ScanOrder order, ScanResult *out) {
    if (!out || (cols && rows > SIZE_MAX / cols) ||
        (rows && cols && !values) ||
        (order != ROW_ORDER && order != COLUMN_ORDER && order != TILE_ORDER) ||
        (order == TILE_ORDER && (!tile_rows || !tile_cols))) return false;
    size_t n = rows * cols;
    if (n > UINT64_MAX / UINT32_MAX) return false;
    ScanResult r = {0,0};
    if (n == 0) { *out = r; return true; }
    if (order == ROW_ORDER) {
        for (size_t i = 0; i < rows; ++i)
            for (size_t j = 0; j < cols; ++j) { r.sum += values[i*cols+j]; ++r.visits; }
    } else if (order == COLUMN_ORDER) {
        for (size_t j = 0; j < cols; ++j)
            for (size_t i = 0; i < rows; ++i) { r.sum += values[i*cols+j]; ++r.visits; }
    } else {
        for (size_t rb = 0; rb < rows;) {
            size_t re = rb + (tile_rows < rows-rb ? tile_rows : rows-rb);
            for (size_t cb = 0; cb < cols;) {
                size_t ce = cb + (tile_cols < cols-cb ? tile_cols : cols-cb);
                for (size_t i = rb; i < re; ++i)
                    for (size_t j = cb; j < ce; ++j) { r.sum += values[i*cols+j]; ++r.visits; }
                cb = ce;
            }
            rb = re;
        }
    }
    *out = r;
    return true;
}
