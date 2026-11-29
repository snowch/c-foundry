#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
#include <string.h>

enum { ROWS=8, QUERIES=5, MAX_PAIRS=ROWS*QUERIES };
typedef struct { unsigned tenant,key,id; } Row;
typedef struct { unsigned query,row; } Pair;
int key_cmp(Row a,Row b){
    if(a.tenant!=b.tenant)return(a.tenant>b.tenant)-(a.tenant<b.tenant);
    return(a.key>b.key)-(a.key<b.key);
}
size_t build_index(Row index[ROWS],const Row rows[ROWS]){
    memcpy(index,rows,ROWS*sizeof *index);
    size_t comparisons=0;
    for(size_t i=1;i<ROWS;++i){
        Row item=index[i];size_t j=i;
        while(j){
            ++comparisons;
            if(key_cmp(index[j-1],item)<=0)break;
            index[j]=index[j-1];--j;
        }
        index[j]=item;
    }
    return comparisons;
}
void sort_pairs(Pair *p,size_t n){
    for(size_t i=1;i<n;++i){
        Pair item=p[i];size_t j=i;
        while(j&&(p[j-1].query>item.query||
              (p[j-1].query==item.query&&p[j-1].row>item.row))){
            p[j]=p[j-1];--j;
        }
        p[j]=item;
    }
}
int main(void){
    const Row rows[ROWS]={{2,2,203},{1,4,104},{1,2,103},{2,8,208},
                          {1,1,101},{2,1,201},{1,2,102},{2,2,202}};
    const Row queries[QUERIES]={{1,2,11},{2,2,12},{1,2,13},{2,8,14},{1,8,15}};
    Row index[ROWS];size_t built=build_index(index,rows),nested=0,indexed=0;
    Pair a[MAX_PAIRS],b[MAX_PAIRS];size_t na=0,nb=0;
    for(size_t k=0;k<QUERIES;++k){
        for(size_t i=0;i<ROWS;++i){
            ++nested;
            if(key_cmp(rows[i],queries[k])==0)a[na++]=(Pair){queries[k].id,rows[i].id};
        }
        size_t lo=0,hi=ROWS;
        while(lo<hi){
            ++indexed;size_t mid=lo+(hi-lo)/2;
            if(key_cmp(index[mid],queries[k])<0)lo=mid+1;else hi=mid;
        }
        for(size_t i=lo;i<ROWS;++i){
            ++indexed;
            if(key_cmp(index[i],queries[k])!=0)break;
            b[nb++]=(Pair){queries[k].id,index[i].id};
        }
    }
    sort_pairs(a,na);sort_pairs(b,nb);
    bool same=na==nb;
    for(size_t i=0;same&&i<na;++i)
        same=a[i].query==b[i].query&&a[i].row==b[i].row;
    printf("pairs=");
    for(size_t i=0;i<nb;++i)printf("%s%u:%u",i?",":"",b[i].query,b[i].row);
    printf("\nnested=%zu indexed=%zu index_build=%zu results=%zu pairs_equal=%d\n",nested,indexed,built,nb,same);
    return same?0:1;
}
