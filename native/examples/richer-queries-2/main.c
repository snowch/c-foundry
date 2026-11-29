#include <limits.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

bool histogram(const unsigned *scores,size_t n,unsigned out[10]){
    #if SIZE_MAX > UINT_MAX
    if(n>UINT_MAX)return false;
    #endif
    unsigned next[10]={0};
    for(size_t i=0;i<n;++i){
        if(scores[i]>=10)return false;
        ++next[scores[i]];
    }
    memcpy(out,next,sizeof next);return true;
}
unsigned count_ones(const unsigned *scores,size_t n){
    unsigned count=0;
    for(size_t i=0;i<n;++i)if(scores[i]==1)++count;
    return count;
}
int main(void){
    unsigned scores[]={1,1,1,1,1,1,1,9},bins[10],refreshed[10];
    if(!histogram(scores,8,bins))return 1;
    printf("uniform=%.2f histogram=%u actual=%u\n",8.0/10.0,bins[1],count_ones(scores,8));
    scores[6]=9;
    if(!histogram(scores,8,refreshed))return 1;
    printf("stale=%u actual_after=%u refreshed=%u\n",bins[1],count_ones(scores,8),refreshed[1]);
    unsigned before[10];memcpy(before,refreshed,sizeof before);
    unsigned invalid[]={10};
    bool rejected=!histogram(invalid,1,refreshed);
    bool preserved=true;
    for(size_t i=0;i<10;++i)if(before[i]!=refreshed[i])preserved=false;
    printf("out_of_domain_rejected=%d preserved=%d\n",rejected,preserved);
    unsigned edges[]={0,9,0,9},edge_bins[10];
    if(!histogram(edges,4,edge_bins))return 1;
    bool edge_ok=edge_bins[0]==2&&edge_bins[9]==2;
    for(size_t i=1;i<9;++i)if(edge_bins[i]!=0)edge_ok=false;
    printf("score0=%u score9=%u middle_zero=%d\n",edge_bins[0],edge_bins[9],edge_ok);
    if(!rejected||!preserved||!edge_ok)return 1;
    return 0;
}
