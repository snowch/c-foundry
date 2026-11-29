#include <stdio.h>
#ifdef __STDC_VERSION__
#define REVISION __STDC_VERSION__
#else
#define REVISION 0L
#endif
int main(void) {
  printf("revision=%ld branch=%s\n",(long)REVISION,
         REVISION>=202311L?"revision_at_least_202311":"revision_below_202311");
  return 0;
}
