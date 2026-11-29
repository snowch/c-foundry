#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
enum { MAX_ROWS=128 };
bool find(const int *rows,size_t n,int key,size_t *comparisons) {
  *comparisons=0;
  for(size_t i=0;i<n;++i){
    ++*comparisons;
    if(rows[i]==key)return true;
  }
  return false;
}
int main(void) {
  size_t limit=32;
  int ids[MAX_ROWS];
  for(size_t n=8;n<=limit&&n<=MAX_ROWS;n*=4){
    for(size_t i=0;i<n;++i)ids[i]=(int)i+1;
    size_t comparisons;
    bool found=find(ids,n,-1,&comparisons);
    if(found||comparisons!=n)return 1;
    printf("rows=%zu absent_scan_comparisons=%zu found=%d\n",n,comparisons,found);
  }
  return 0;
}
