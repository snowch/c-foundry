#ifndef TINYDB_JOURNAL_TEST_HOOKS_H
#define TINYDB_JOURNAL_TEST_HOOKS_H
typedef enum { J_TEST_NORMAL,J_TEST_SAVE_PARTIAL,J_TEST_LOAD_FAIL,J_TEST_SAVE_WRONG_ROW } JournalFault;
void journal_test_fault(JournalFault fault,const char *candidate);
#endif
