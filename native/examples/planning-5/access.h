#ifndef ACCESS_H
#define ACCESS_H
#include <stdbool.h>
#include <stddef.h>
enum { MAX_ROWS=8, ROWS_PER_PAGE=4 };
typedef struct { size_t requests,hits,reads,last; bool valid; } PageModel;
typedef struct {
  int keys[MAX_ROWS];size_t count,row_visits,predicate_tests,index_comparisons;
  PageModel pages;
} Access;
Access scan(const int *rows,size_t n,int threshold);
Access indexed(const int *rows,size_t n,int threshold);
bool same_access(const Access *a,const Access *b);
#endif
