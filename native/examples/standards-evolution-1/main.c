#include <stdio.h>
#ifdef __STDC_VERSION__
#define REVISION __STDC_VERSION__
#else
#define REVISION 0L
#endif
int main(void) {
  printf("revision=%ld C17_or_later=%d C11_or_later=%d\n",
         (long)REVISION,REVISION>=201710L,REVISION>=201112L);
  return 0;
}
