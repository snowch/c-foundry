#include "parser.h"
#include <inttypes.h>
#include <stdio.h>
#include <string.h>

bool same_statement(Statement a,Statement b){
  return a.kind==b.kind&&a.filtered==b.filtered&&a.key==b.key&&
    a.row.id==b.row.id&&a.row.score==b.row.score&&!strcmp(a.row.name,b.row.name);
}
int main(void) {
  uint32_t rng=17;
  size_t accepted=0,rejected=0,preserved=0,verified=0;
  const char *names[]={"Ada","Grace","Ken"};
  for(unsigned n=0;n<256;++n){
    rng=rng*UINT32_C(1664525)+UINT32_C(1013904223);
    uint32_t id=1+rng%100,score=(rng>>16)%1000;
    const char *name=names[(rng>>8)%3];
    unsigned shape=n%4;
    char text[96];
    int len;
    if(shape==0||shape==2)
      len=snprintf(text,sizeof text,"INSERT INTO people VALUES (%" PRIu32 ", '%s', %" PRIu32 ")%s",
                   id,name,score,shape==0?";":"");
    else len=snprintf(text,sizeof text,"SELECT %s FROM people WHERE id = %" PRIu32 ";",
                      shape==1?"*":"name",id);
    if(len<0||(size_t)len>=sizeof text)return 1;
    Statement sentinel={SELECT_STMT,{77,"Keep",88},true,99},out=sentinel;
    Error error;
    bool parsed=parse(text,&out,&error);
    bool should_accept=shape<2;
    if(parsed!=should_accept || (!parsed&&(!same_statement(out,sentinel)||error.stage!=GRAMMAR))){
      printf("FAIL seed=17 case=%u input=[%s]\n",n,text);return 1;
    }
    if(parsed){
      ++accepted;
      bool typed=shape==0?(out.kind==INSERT_STMT&&out.row.id==id&&out.row.score==score&&!strcmp(out.row.name,name)):
                 (out.kind==SELECT_STMT&&out.filtered&&out.key==id);
      if(!typed||!validate(&out,&error)){printf("FAIL typed case=%u\n",n);return 1;}
    }else {++rejected;++preserved;}
    ++verified;
  }
  printf("generated_cases=%zu accepted=%zu rejected=%zu preserved=%zu verified=%zu\n",
         accepted+rejected,accepted,rejected,preserved,verified);
  return 0;
}
