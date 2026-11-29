#include <stdio.h>
#include <stdbool.h>
#include <limits.h>
#include <stdint.h>

bool to_signed_char(int value,signed char *out){
  if(value<SCHAR_MIN||value>SCHAR_MAX)return false;
  *out=(signed char)value;return true;
}
int main(void) {
  _Static_assert(CHAR_BIT==8&&SCHAR_MIN==-128&&SCHAR_MAX==127,"eight-bit signed char fixture");
  signed char out=7;
  bool accepted=to_signed_char(130,&out);
  printf("unsigned_narrow=%u signed_rejected=%d output=%d\n",(unsigned)(uint8_t)260,!accepted,(int)out);
  out=7;bool low=to_signed_char(SCHAR_MIN,&out);int low_value=out;
  out=7;bool high=to_signed_char(SCHAR_MAX,&out);
  printf("low_accepted=%d low=%d high_accepted=%d high=%d\n",low,low_value,high,(int)out);
  out=7;bool below=to_signed_char(SCHAR_MIN-1,&out);bool below_kept=out==7;
  out=7;bool above=to_signed_char(SCHAR_MAX+1,&out);
  printf("below_rejected=%d below_preserved=%d above_rejected=%d above_preserved=%d negative_unsigned=%u\n",
         !below,below_kept,!above,out==7,(unsigned)(uint8_t)-1);
  return 0;
}
