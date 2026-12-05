#ifndef TINYDB_SERVICE_TEST_HOOKS_H
#define TINYDB_SERVICE_TEST_HOOKS_H
#include <stdbool.h>
#include <stddef.h>
/* Controlled local syscall-return adapter; set only with no active jobs. */
void service_test_io(bool one_byte,size_t fail_send_call);
void service_test_counts(size_t *receives,size_t *sends);
#endif
