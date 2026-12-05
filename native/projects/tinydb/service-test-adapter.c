#define _POSIX_C_SOURCE 200809L
#include "service-test-hooks.h"
#include <stdatomic.h>
#include <errno.h>
#include <sys/socket.h>
static bool split;
static size_t fail_send;
static atomic_size_t receives,sends;
void service_test_io(bool one_byte,size_t fail_send_call){
    split=one_byte;fail_send=fail_send_call;atomic_store(&receives,0);atomic_store(&sends,0);
}
void service_test_counts(size_t *r,size_t *s){*r=atomic_load(&receives);*s=atomic_load(&sends);}
ssize_t observed_recv(int fd,void *buf,size_t len,int flags){
    size_t n=atomic_fetch_add(&receives,1);
    if(split&&n==0){errno=EINTR;return -1;}
    return recv(fd,buf,split&&len>1?1:len,flags);
}
ssize_t observed_send(int fd,const void *buf,size_t len,int flags){
    size_t n=atomic_fetch_add(&sends,1);
    if(fail_send&&n+1==fail_send){errno=EPIPE;return -1;}
    if(split&&n==0){errno=EAGAIN;return -1;}
    return send(fd,buf,split&&len>1?1:len,flags);
}
#define recv observed_recv
#define send observed_send
#include <service.c>
#undef send
#undef recv
