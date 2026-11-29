#include "storage.h"
#include <assert.h>
#include <string.h>

/* Independently specified TDB1 bytes: offsets are designated, all other bytes zero. */
static const unsigned char fixture[88] = {
  [0]=0x54,[1]=0x44,[2]=0x42,[3]=0x31,[4]=1,[5]=40,[6]=2,
  [8]=1,[12]=0x41,[13]=0x64,[14]=0x61,[44]=90,
  [48]=2,[52]=0x47,[53]=0x72,[54]=0x61,[55]=0x63,[56]=0x65,[84]=80
};
static Table expected(void) {
  return (Table){.rows={{1,"Ada",90},{2,"Grace",80}},.count=2};
}
static bool equals(Table a, Table b) {
  if (a.count!=b.count) return false;
  for(size_t i=0;i<a.count;++i)
    if(a.rows[i].id!=b.rows[i].id||a.rows[i].score!=b.rows[i].score||
       strcmp(a.rows[i].name,b.rows[i].name)) return false;
  return true;
}
static void verify_load(const unsigned char *bytes,size_t n,LoadStatus wanted,
                        Table wanted_rows) {
  FILE *f=tmpfile();assert(f);
  assert(fwrite(bytes,1,n,f)==n && fseek(f,0,SEEK_SET)==0);
  Table live={.rows={{9,"Keep",1}},.count=1},before=live;
  assert(load(f,&live)==wanted);
  assert(equals(live,wanted==LOAD_OK?wanted_rows:before));
  assert(fclose(f)==0);
}

int main(void) {
  Table rows=expected();
  unsigned char bytes[89]={0};
  FILE *f=tmpfile();assert(f);
  assert(save(f,&rows) && fseek(f,0,SEEK_SET)==0);
  assert(fread(bytes,1,sizeof bytes,f)==88 && !ferror(f));
  assert(!memcmp(bytes,fixture,sizeof fixture) && fclose(f)==0);
  for(size_t n=0;n<88;++n)
    verify_load(fixture,n,n<8?SHORT_HEADER:SHORT_ROW,rows);
  verify_load(fixture,88,LOAD_OK,rows);
  size_t headers[]={0,4,5,6,7};
  unsigned char invalid[]={0,2,39,9,1};
  for(size_t i=0;i<5;++i) {
    memcpy(bytes,fixture,88);bytes[headers[i]]=invalid[i];
    verify_load(bytes,88,BAD_HEADER,rows);
  }
  memcpy(bytes,fixture,88);bytes[48]=1;verify_load(bytes,88,DUPLICATE_ROW,rows);
  memcpy(bytes,fixture,88);memset(bytes+8,0,4);verify_load(bytes,88,BAD_ROW,rows);
  memcpy(bytes,fixture,88);bytes[12]=0;verify_load(bytes,88,BAD_ROW,rows);
  memcpy(bytes,fixture,88);memset(bytes+12,'x',32);verify_load(bytes,88,BAD_ROW,rows);
  memcpy(bytes,fixture,88);bytes[88]=7;verify_load(bytes,89,TRAILING,rows);
  memcpy(bytes,fixture,88);bytes[16]=99;verify_load(bytes,88,LOAD_OK,rows);
  memcpy(bytes,fixture,8);bytes[6]=0;verify_load(bytes,8,LOAD_OK,(Table){.count=0});

  unsigned char maxfile[8+8*40]={0};
  memcpy(maxfile,fixture,8);maxfile[6]=8;
  Table maxrows={.count=8};
  for(size_t i=0;i<8;++i) {
    size_t at=8+40*i;
    maxfile[at]=(unsigned char)(i+1);maxfile[at+4]=0x58;maxfile[at+36]=(unsigned char)i;
    maxrows.rows[i]=(Row){(uint32_t)(i+1),"X",(uint32_t)i};
  }
  verify_load(maxfile,sizeof maxfile,LOAD_OK,maxrows);
  f=tmpfile();assert(f);
  assert(save(f,&maxrows)&&fseek(f,0,SEEK_SET)==0);
  unsigned char maxcopy[sizeof maxfile];
  assert(fread(maxcopy,1,sizeof maxcopy,f)==sizeof maxcopy&&fgetc(f)==EOF);
  assert(!memcmp(maxfile,maxcopy,sizeof maxfile)&&fclose(f)==0);

  Row r={513,"Ada",90},decoded={0};
  unsigned char encoded[40],want[40]={[0]=1,[1]=2,[4]=0x41,[5]=0x64,[6]=0x61,[36]=90};
  assert(encode_row(encoded,&r)&&!memcmp(encoded,want,40));
  assert(decode_row(want,40,&decoded)&&decoded.id==513&&decoded.score==90&&!strcmp(decoded.name,"Ada"));
  want[8]=1;assert(decode_row(want,40,&decoded)&&!strcmp(decoded.name,"Ada")&&decoded.name[4]==0);
  r=(Row){UINT32_MAX,"abcdefghijklmnopqrstuvwxyzABCDE",UINT32_MAX};
  assert(encode_row(encoded,&r)&&encoded[0]==255&&encoded[3]==255&&encoded[35]==0&&encoded[39]==255);
  assert(decode_row(encoded,40,&decoded)&&decoded.id==UINT32_MAX&&decoded.score==UINT32_MAX&&!strcmp(decoded.name,r.name));
  Row sentinel={7,"Sentinel",3};
  decoded=sentinel;
  assert(!decode_row(encoded,39,&decoded)&&decoded.id==7&&decoded.score==3&&!strcmp(decoded.name,"Sentinel"));
  memset(r.name,'x',sizeof r.name);memset(encoded,0x6a,sizeof encoded);
  assert(!encode_row(encoded,&r));
  for(size_t i=0;i<sizeof encoded;++i)assert(encoded[i]==0x6a);
  r=(Row){0,"Ada",0};assert(!encode_row(encoded,&r));
  for(size_t i=0;i<sizeof encoded;++i)assert(encoded[i]==0x6a);
  puts("storage contract passed; 88 truncations");
  return 0;
}
