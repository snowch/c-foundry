#ifndef EXECUTOR_H
#define EXECUTOR_H
#include "parser.h"
typedef struct { Row rows[TABLE_CAP]; size_t count; } Result;
Error execute(Table *t, const Statement *s, Result *out);
Error query(Table *t, const char *sql, Result *out);
void order_limit(Result *result, size_t limit);
#endif
