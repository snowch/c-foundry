/* Include the actual native standalone example with its entry point renamed. */
#define main ship5_example_main
#include "main.c"
#undef main
#include <assert.h>

static unsigned fail_at,calls,closes;
static FILE *open_mock(void) {
  assert(++calls==1);
  return fail_at==1?NULL:tmpfile();
}
static bool save_mock(FILE *f,const Table *t) {
  assert(++calls==2);
  return fail_at!=2&&save(f,t);
}
static bool seek_mock(FILE *f) {
  assert(++calls==3);
  return fail_at!=3&&fseek(f,0,SEEK_SET)==0;
}
static bool load_mock(FILE *f,Table *t) {
  assert(++calls==4);
  return fail_at!=4&&load(f,t)==LOAD_OK;
}
static bool close_mock(FILE *f) {
  ++closes;++calls;
  bool ok=fclose(f)==0;
  return ok&&fail_at!=5;
}
int main(void) {
  Table source={.rows={{1,"Ada",90},{2,"Grace",80}},.count=2};
  Table old={.rows={{9,"Keep",1}},.count=1};
  const ResourceOps mock={open_mock,save_mock,seek_mock,load_mock,close_mock};
  for(fail_at=0;fail_at<=5;++fail_at){
    calls=closes=0;Table out=old;
    bool ok=roundtrip(&source,&out,&mock);
    assert(ok==(fail_at==0));
    assert(closes==(fail_at==1?0:1));
    unsigned expected_calls=fail_at==1?1:fail_at&&fail_at<5?fail_at+1:5;
    assert(calls==expected_calls);
    assert(same_rows(&out,ok?&source:&old));
  }
  puts("resource contract passed; failure stages=5");
  return 0;
}
