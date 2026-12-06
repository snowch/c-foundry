#ifndef TINYDB_ANALYTICS_PACKED_OBSERVER_H
#define TINYDB_ANALYTICS_PACKED_OBSERVER_H
#include <stddef.h>

/* Test-only reference build instrumentation, independent of column filter
 * observations. Report the exact full-batch subtotal added to result.sum.
 * Production and ordinary learner builds need not link this symbol. */
void analytics_observe_packed_sum(size_t base, unsigned mask, unsigned subtotal);
#endif
