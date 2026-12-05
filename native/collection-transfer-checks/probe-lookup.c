// Independent literal tables, including misses with no EMPTY slot.
#include <stdbool.h>
#include <stdio.h>
enum { CAPACITY=8 };
typedef enum { EMPTY,LIVE,DELETED } State;
typedef struct { State state; unsigned key; } Slot;
extern bool probe_lookup(const Slot table[CAPACITY], unsigned key,
                         unsigned *index, unsigned *probes);
static bool expect(const Slot table[CAPACITY],unsigned key,bool wanted,
                   unsigned index,unsigned probes) {
    Slot copy[CAPACITY];
    for(unsigned i=0;i<CAPACITY;++i)copy[i]=table[i];
    unsigned out=91,examined=77;
    bool found=probe_lookup(copy,key,&out,&examined);
    for(unsigned i=0;i<CAPACITY;++i)
        if(copy[i].state!=table[i].state||copy[i].key!=table[i].key)return false;
    return found==wanted&&out==index&&examined==probes;
}
int main(void) {
    const Slot chain[8]={{LIVE,23},{EMPTY,0},{EMPTY,0},{EMPTY,0},
                         {EMPTY,0},{EMPTY,0},{EMPTY,0},{DELETED,15}};
    const Slot full[8]={{LIVE,8},{LIVE,9},{LIVE,10},{LIVE,11},
                         {LIVE,12},{LIVE,13},{LIVE,14},{LIVE,15}};
    const Slot deleted[8]={{DELETED,8},{DELETED,9},{DELETED,10},{DELETED,11},
                            {DELETED,12},{DELETED,13},{DELETED,14},{DELETED,15}};
    if(!expect(chain,23,true,0,2)||!expect(chain,15,false,91,3)||
       !expect(chain,31,false,91,3)||!expect(chain,2,false,91,1)||
       !expect(full,24,false,91,8)||!expect(deleted,13,false,91,8)||
       !expect(full,15,true,7,1)) {
        fputs("slot identity/probe count/preservation mismatch\n",stderr);return 1;
    }
    puts("PASS independent bounded probe, live/deleted/empty distinction and full misses");
    return 0;
}
