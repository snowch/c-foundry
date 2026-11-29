#include "checks.h"
int main(void) {
    if (!test_recovery() || !test_codec() || !test_parser()) return 1;
    return 0;
}
