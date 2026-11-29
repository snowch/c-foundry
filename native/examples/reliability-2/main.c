#include "rows.h"
#include "cache.h"
#include <stdio.h>
int main(void) {
    Allocator a={0};
    unsigned sum=0;
    if(!compare_layouts(&a,&sum) || a.calls!=9 || a.live!=0) return 1;
    printf("individual_allocations=%u pooled_allocations=%u row_sum=%u\n",ROWS,a.calls-ROWS,sum);
    unsigned checked=0;
    for(unsigned fail=1;fail<=9;++fail) {
        Allocator injected={.fail_at=fail};
        unsigned untouched=77;
        if(compare_layouts(&injected,&untouched) || injected.live ||
           injected.calls!=fail || untouched!=77) return 1;
        ++checked;
    }
    printf("allocation_failure_cases=%u all_released=1\n",checked);
    Cache c={.backing={0,10,20,30}};
    if(get_page(&c,1)!=10 || get_page(&c,2)!=20) return 1;
    unsigned last=1;
    if(get_page(&c,last)!=last*10) return 1;
    printf("modeled_page_reads=%u\n",c.reads);
    Cache dirty={.backing={0,10,20,30}};
    set_page(&dirty,1,99);
    if(dirty.backing[1]!=10 || get_page(&dirty,2)!=20 ||
       get_page(&dirty,3)!=30 || dirty.backing[1]!=99 ||
       dirty.writes!=1 || get_page(&dirty,1)!=99 || dirty.reads!=4) return 1;
    printf("dirty_evictions=%u backing1=%u reload=%u\n",dirty.writes,dirty.backing[1],get_page(&dirty,1));
    return 0;
}
