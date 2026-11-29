#include <stdio.h>
#include "build.h"

#ifndef BASE
#define BASE 4
#endif

int main(void)
{
    printf("%d\n", BASE + row_count());
    return 0;
}
