// Independent caller: initialize every named slot; compare rejected state directly.
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
enum { CAPACITY = 4 };
typedef struct { int values[CAPACITY]; unsigned head, count; } Ring;
extern bool move_front(Ring *source, Ring *destination, int *moved);

static Ring make(unsigned head, unsigned count, const int values[]) {
    Ring r = {{701,702,703,704},head,count};
    for (unsigned i=0;i<count;++i) r.values[(head+i)%CAPACITY]=values[i];
    return r;
}
static bool same(Ring a, Ring b) {
    if(a.head!=b.head||a.count!=b.count)return false;
    for(unsigned i=0;i<CAPACITY;++i)if(a.values[i]!=b.values[i])return false;
    return true;
}
static bool sequence(Ring r,unsigned head,unsigned count,const int values[]) {
    if(r.head!=head||r.count!=count)return false;
    for(unsigned i=0;i<count;++i)if(r.values[(head+i)%CAPACITY]!=values[i])return false;
    return true;
}
static bool reject(Ring s,Ring d) {
    Ring before_s=s,before_d=d;int out=1234;
    return !move_front(&s,&d,&out)&&out==1234&&same(s,before_s)&&same(d,before_d);
}
static bool success(Ring s,Ring d,int moved,unsigned sh,unsigned sc,const int sv[],
                    unsigned dh,unsigned dc,const int dv[]) {
    int out=1234;
    return move_front(&s,&d,&out)&&out==moved&&sequence(s,sh,sc,sv)&&sequence(d,dh,dc,dv);
}
int main(void) {
    const int s[]={-11,6,6},d[]={2,0},sa[]={6,6},da[]={2,0,-11};
    const int full[]={4,3,2,1},single[]={0},almost[]={8,-1,8},last[]={8,-1,8,0};
    if(!success(make(3,3,s),make(2,2,d),-11,0,2,sa,2,3,da)||
       !reject(make(2,3,s),make(1,4,full))||
       !reject(make(3,0,NULL),make(1,2,d))||
       !reject(make(1,0,NULL),make(2,0,NULL))||
       !success(make(3,1,single),make(1,3,almost),0,0,0,NULL,1,4,last)) {
        fputs("ring logical sequence or rejection preservation mismatch\n",stderr);return 1;
    }
    puts("PASS independent sequential ring move, wrap, full/empty and preservation");
    return 0;
}
