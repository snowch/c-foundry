#include "btree.h"
#include <assert.h>
#include <limits.h>
#include <stdint.h>
#include <stdio.h>

typedef struct { Leaf leaf[LEAF_POOL]; Leaf *child[LEAF_POOL]; size_t n; } Snapshot;
static Snapshot capture(const BTree *t) {
  Snapshot s;
  s.n=t->n;
  for(size_t i=0;i<LEAF_POOL;++i){s.leaf[i]=t->pages[i];s.child[i]=t->child[i];}
  return s;
}
static bool unchanged(const BTree *t,const Snapshot *s) {
  if(t->n!=s->n)return false;
  for(size_t i=0;i<LEAF_POOL;++i){
    const Leaf *a=&t->pages[i],*b=&s->leaf[i];
    if(t->child[i]!=s->child[i]||a->n!=b->n||a->used!=b->used||a->next!=b->next)return false;
    for(size_t j=0;j<LEAF_MAX;++j)if(a->key[j]!=b->key[j]||a->value[j]!=b->value[j])return false;
  }
  return true;
}
/* An independent checker enumerates pool addresses and leaf chain directly. */
static void check(const BTree *t) {
  assert(tree_valid(t)&&t->n>=1&&t->n<=LEAF_POOL);
  bool seen[LEAF_POOL]={false},has_key=false;
  int previous=0;
  const Leaf *chain=t->child[0];
  for(size_t i=0;i<t->n;++i){
    size_t id=0;while(id<LEAF_POOL&&chain!=&t->pages[id])++id;
    assert(id<LEAF_POOL&&!seen[id]&&chain==t->child[i]);seen[id]=true;
    assert(chain->used&&chain->n<=LEAF_MAX&&(t->n==1||chain->n>=2));
    for(size_t j=0;j<chain->n;++j){
      assert(!has_key||previous<chain->key[j]);
      previous=chain->key[j];has_key=true;
    }
    chain=chain->next;
  }
  assert(chain==NULL);
  for(size_t i=0;i<LEAF_POOL;++i)assert(t->pages[i].used==seen[i]);
}
static void insert_ascending(BTree *t,int n) {
  tree_init(t);
  for(int i=1;i<=n;++i){assert(tree_put(t,i,i*10));check(t);}
}
static void expect_leaf(const BTree *t,size_t i,const int *keys,size_t n) {
  assert(i<t->n&&t->child[i]->n==n);
  for(size_t j=0;j<n;++j)assert(t->child[i]->key[j]==keys[j]&&t->child[i]->value[j]==keys[j]*10);
}
int main(void) {
  BTree t;
  insert_ascending(&t,5);
  assert(tree_erase(&t,1));check(&t);
  expect_leaf(&t,0,(int[]){2,3},2);expect_leaf(&t,1,(int[]){4,5},2);
  Leaf *released=t.child[1];
  assert(tree_erase(&t,2));check(&t);
  assert(t.n==1&&!released->used);expect_leaf(&t,0,(int[]){3,4,5},3);
  assert(tree_put(&t,6,60)&&tree_put(&t,7,70));check(&t);
  assert(t.child[1]==released&&released->used);
  insert_ascending(&t,5);
  assert(tree_put(&t,0,0)&&tree_erase(&t,3)&&tree_erase(&t,4));check(&t);
  expect_leaf(&t,0,(int[]){0,1},2);expect_leaf(&t,1,(int[]){2,5},2);
  assert(tree_erase(&t,5));check(&t);
  assert(t.n==1);expect_leaf(&t,0,(int[]){0,1,2},3);
  for(int key=0;key<3;++key){assert(tree_erase(&t,key));check(&t);}
  assert(t.n==1&&t.child[0]->n==0);
  int out=42;assert(!tree_find(&t,0,&out)&&out==42);

  insert_ascending(&t,18);assert(t.n==LEAF_POOL);
  Snapshot snap=capture(&t);
  assert(!tree_put(&t,19,190)&&unchanged(&t,&snap));
  assert(!tree_put(&t,5,99)&&unchanged(&t,&snap));
  assert(!tree_erase(&t,99)&&unchanged(&t,&snap));
  check(&t);
  for(int key=1;key<=18;++key)assert(tree_find(&t,key,&out)&&out==key*10);
  tree_init(&t);
  assert(tree_put(&t,INT_MIN,11)&&tree_put(&t,INT_MAX,22));check(&t);
  assert(tree_find(&t,INT_MAX,&out)&&out==22&&tree_find(&t,INT_MIN,&out)&&out==11);
  TreeResult extreme=tree_range(&t,INT_MIN,INT_MAX);
  assert(extreme.count==1&&extreme.pairs[0].key==INT_MIN&&extreme.pairs[0].value==11);

  uint32_t rng=1;
  size_t steps=0;
  for(size_t trial=0;trial<256;++trial){
    tree_init(&t);
    bool present[41]={false};int values[41]={0};
    for(size_t step=0;step<40;++step){
      rng=rng*UINT32_C(1664525)+UINT32_C(1013904223);
      size_t at=(rng>>16)%41;
      int key=(int)at-20,value=(int)((rng>>8)%10000);
      snap=capture(&t);
      if(rng&1u){
        size_t candidate=0;
        for(size_t i=1;i<t.n;++i)if(key>=t.child[i]->key[0])candidate=i;
        bool accept=!present[at]&&(t.n<LEAF_POOL||t.child[candidate]->n<LEAF_MAX);
        assert(tree_put(&t,key,value)==accept);
        if(accept){present[at]=true;values[at]=value;}else assert(unchanged(&t,&snap));
      }else{
        bool accept=present[at];
        assert(tree_erase(&t,key)==accept);
        if(accept)present[at]=false;else assert(unchanged(&t,&snap));
      }
      check(&t);
      size_t next=0;
      for(size_t i=0;i<t.n;++i)for(size_t j=0;j<t.child[i]->n;++j){
        while(next<41&&!present[next])++next;
        assert(next<41&&t.child[i]->key[j]==(int)next-20&&t.child[i]->value[j]==values[next]);
        ++next;
      }
      while(next<41&&!present[next])++next;
      assert(next==41);
      for(size_t i=0;i<41;++i){
        out=99;bool found=tree_find(&t,(int)i-20,&out);
        assert(found==present[i]&&out==(found?values[i]:99));
      }
      int lo=(int)((rng>>6)%45)-22,hi=(int)((rng>>18)%45)-22;
      TreeResult got=tree_range(&t,lo,hi);
      size_t matches=0;
      for(size_t i=0;i<41;++i){
        int k=(int)i-20;
        if(present[i]&&k>=lo&&k<hi){
          assert(matches<got.count&&got.pairs[matches].key==k&&got.pairs[matches].value==values[i]);
          ++matches;
        }
      }
      assert(got.count==matches);
      ++steps;
    }
  }
  assert(steps==10240);
  puts("B+ tree contract passed; operations=10240");
  return 0;
}
