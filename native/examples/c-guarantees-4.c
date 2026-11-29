#include <stdio.h>
#include <stdbool.h>
#include <limits.h>
#include <stdint.h>
#include <stddef.h>

bool mathematical_less(int signed_value,unsigned limit){
  return signed_value<0||(uintmax_t)signed_value<(uintmax_t)limit;
}
bool valid_index(int signed_value,size_t count){
  return signed_value>=0&&(uintmax_t)signed_value<(uintmax_t)count;
}
int main(void) {
  int signed_value=-1;
  unsigned limit=1;
  unsigned converted=(unsigned)signed_value;
  size_t count=3;
  uint8_t a=250,b=10;
  int promoted=a+b;
  printf("converted_less=%d mathematical_less=%d valid_index=%d\n",
         converted<limit,mathematical_less(signed_value,limit),valid_index(signed_value,count));
  printf("promoted_sum=%d narrowed_sum=%u\n",promoted,(unsigned)(uint8_t)promoted);
  return 0;
}
