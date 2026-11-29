#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
#include <string.h>

typedef struct { unsigned tenant,id; const char *name; } Customer;
int compare_key(const Customer *a,unsigned tenant,unsigned id){
    if(a->tenant!=tenant)return(a->tenant>tenant)-(a->tenant<tenant);
    return(a->id>id)-(a->id<id);
}
const Customer *lookup_customer(const Customer *rows,size_t n,unsigned tenant,unsigned id){
    size_t lo=0,hi=n;
    while(lo<hi){
        size_t mid=lo+(hi-lo)/2;
        if(compare_key(&rows[mid],tenant,id)<0)lo=mid+1;else hi=mid;
    }
    return lo<n&&compare_key(&rows[lo],tenant,id)==0?&rows[lo]:NULL;
}
typedef struct { bool prepared,bound; unsigned tenant,id; } Prepared;
bool prepare(Prepared *p,const char *sql){
    *p=(Prepared){0};
    if(strcmp(sql,"SELECT name FROM people WHERE tenant = ? AND id = ?;")!=0)return false;
    p->prepared=true;return true;
}
bool bind(Prepared *p,unsigned tenant,unsigned id){
    if(!p->prepared||!tenant||!id)return false;
    p->tenant=tenant;p->id=id;p->bound=true;return true;
}
const Customer *execute_prepared(const Prepared *p,const Customer *rows,size_t n){
    return p->prepared&&p->bound?lookup_customer(rows,n,p->tenant,p->id):NULL;
}
int main(void){
    const Customer customers[]={{1,1,"Ada"},{1,2,"Grace"},{2,1,"Ken"}};
    Prepared p;
    if(!prepare(&p,"SELECT name FROM people WHERE tenant = ? AND id = ?;"))return 1;
    bool unbound=!execute_prepared(&p,customers,3);
    if(!bind(&p,1,2))return 1;
    Prepared before=p;
    bool invalid=!bind(&p,0,1)&&p.prepared==before.prepared&&p.bound==before.bound&&
        p.tenant==before.tenant&&p.id==before.id;
    Prepared wrong=p;
    bool shape=!prepare(&wrong,"SELECT name FROM people;")&&!wrong.prepared&&!wrong.bound&&wrong.tenant==0&&wrong.id==0;
    const Customer *row=execute_prepared(&p,customers,3);
    if(!row)return 1;
    printf("unbound_missing=%d invalid_bind_preserved=%d wrong_shape_cleared=%d\n",unbound,invalid,shape);
    printf("prepared=%s\n",row->name);
    Prepared absent=p;
    bool missing=bind(&absent,2,2)&&!execute_prepared(&absent,customers,3);
    bool original_preserved=p.prepared==before.prepared&&p.bound==before.bound&&
        p.tenant==before.tenant&&p.id==before.id&&execute_prepared(&p,customers,3)==row;
    printf("missing_bound=%d original_preserved=%d\n",missing,original_preserved);
    if(!unbound||!invalid||!shape||!missing||!original_preserved)return 1;
    struct Order{unsigned order,tenant,person,total;} orders[]={{100,1,1,20},{101,1,1,30},{102,2,1,40},{103,2,2,50}};
    size_t matches=0;
    for(size_t i=0;i<4;++i){
        row=lookup_customer(customers,3,orders[i].tenant,orders[i].person);
        if(row){
            ++matches;
            printf("join=%u:%u:%u:%s:%u\n",orders[i].order,row->tenant,row->id,row->name,orders[i].total);
        }
    }
    printf("matches=%zu missing=%zu\n",matches,4-matches);
    return 0;
}
