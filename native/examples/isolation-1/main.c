#define _POSIX_C_SOURCE 200809L
#include <pthread.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>

#define CHECK(call) do { \
    int error=(call); \
    if (error) { fprintf(stderr,"thread error %d\n",error); exit(1); } \
} while (0)
typedef struct {
    int a,b,start_a,start_b;
    pthread_rwlock_t lock;
} Account;
typedef struct { Account *account; size_t reads; bool consistent; } Reader;

void *transfer(void *arg) {
    Account *a=arg;
    for(unsigned i=0;i<1000;++i) {
        CHECK(pthread_rwlock_wrlock(&a->lock));
        if(i%2==0){--a->a;++a->b;}else{++a->a;--a->b;}
        CHECK(pthread_rwlock_unlock(&a->lock));
    }
    return NULL;
}
void *read_total(void *arg) {
    Reader *r=arg; Account *a=r->account;
    for(unsigned i=0;i<1000;++i) {
        CHECK(pthread_rwlock_rdlock(&a->lock));
        int x=a->a,y=a->b;
        bool initial=x==a->start_a && y==a->start_b;
        bool moved=x==a->start_a-1 && y==a->start_b+1;
        if((!initial && !moved) || x+y!=a->start_a+a->start_b) r->consistent=false;
        ++r->reads;
        CHECK(pthread_rwlock_unlock(&a->lock));
    }
    return NULL;
}
int main(void) {
    Account account={.a=100,.b=0};
    account.start_a=account.a; account.start_b=account.b;
    CHECK(pthread_rwlock_init(&account.lock,NULL));
    Reader result[2]={{&account,0,true},{&account,0,true}};
    pthread_t writer,readers[2];
    CHECK(pthread_create(&writer,NULL,transfer,&account));
    for(unsigned i=0;i<2;++i) CHECK(pthread_create(&readers[i],NULL,read_total,&result[i]));
    CHECK(pthread_join(writer,NULL));
    for(unsigned i=0;i<2;++i) CHECK(pthread_join(readers[i],NULL));
    printf("observations=%zu consistent=%d final_a=%d final_b=%d final_total=%d\n",
        result[0].reads+result[1].reads,result[0].consistent&&result[1].consistent,
        account.a,account.b,account.a+account.b);
    CHECK(pthread_rwlock_destroy(&account.lock));
    return 0;
}
