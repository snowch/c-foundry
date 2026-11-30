#include <stdatomic.h>

unsigned increment(_Atomic unsigned *counter) {
    return atomic_fetch_add_explicit(counter, 1u, memory_order_relaxed);
}

void publish(_Atomic unsigned *ready, unsigned *payload, unsigned value) {
    *payload = value;
    atomic_store_explicit(ready, 1u, memory_order_release);
}

unsigned observe(_Atomic unsigned *ready, const unsigned *payload) {
    if (atomic_load_explicit(ready, memory_order_acquire)) return *payload;
    return 0u;
}
