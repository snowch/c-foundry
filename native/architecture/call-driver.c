#include <stdio.h>
#include "call.h"

int main(void)
{
    printf("plus_one(3) = %d; double_next(3) = %d\n", plus_one(3), double_next(3));
    printf("plus_one(7) = %d; double_next(7) = %d\n", plus_one(7), double_next(7));
    printf("plus_one(-2) = %d; double_next(-2) = %d\n", plus_one(-2), double_next(-2));
    return 0;
}
