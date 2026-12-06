#define _POSIX_C_SOURCE 200809L
#include "../../projects/tinydb/service.h"
#include <inttypes.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <sys/socket.h>
#include <sys/time.h>
static DbCoordinator *create(const char *path,size_t log_limit){
    DbOwnedSnapshot initial={0};db_app_init(&initial.app);DbCoordinator *owner=NULL;
    if(db_save(&initial.app.table,path)!=FILE_OK)return NULL;
    DbJournalOwnerStatus result=db_coordinator_create_journal(&initial,path,log_limit,UINTMAX_MAX,UINTMAX_MAX,&owner);
    if(result.coordination.code!=COORD_OK||result.journal.code!=JOURNAL_OK||db_coordinator_start(owner).code!=COORD_OK)return NULL;
    return owner;
}
static int close_owner(DbCoordinator **owner){
    return db_coordinator_close(*owner).code==COORD_OK&&db_coordinator_join(*owner).code==COORD_OK&&db_coordinator_destroy(owner).code==COORD_OK;
}
static int send_all(int fd,const unsigned char *data,size_t length){
    while(length){ssize_t n=send(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;
}
static int read_all(int fd,unsigned char *data,size_t length){
    while(length){ssize_t n=recv(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;
}
static int socket_timeouts(int fd){
    struct timeval timeout={.tv_sec=4};return setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof timeout)==0&&setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof timeout)==0;
}

#include <arpa/inet.h>
#include <netinet/in.h>
#include <poll.h>
#include <fcntl.h>
#include <errno.h>
static int tcp_pair(int fd[2]){
    int listener=socket(AF_INET,SOCK_STREAM,0);if(listener<0)return 0;
    struct sockaddr_in local={.sin_family=AF_INET};
    if(inet_pton(AF_INET,"127.0.0.1",&local.sin_addr)!=1)return 0;
    socklen_t n=sizeof local;if(bind(listener,(struct sockaddr *)&local,n)||listen(listener,1)||getsockname(listener,(struct sockaddr *)&local,&n)||!local.sin_port)return 0;
    fd[0]=socket(AF_INET,SOCK_STREAM,0);if(fd[0]<0||!socket_timeouts(fd[0]))return 0;
    int flags=fcntl(fd[0],F_GETFL);if(flags<0||fcntl(fd[0],F_SETFL,flags|O_NONBLOCK))return 0;
    if(connect(fd[0],(struct sockaddr *)&local,sizeof local)<0){
        if(errno!=EINPROGRESS)return 0;
        struct pollfd p={.fd=fd[0],.events=POLLOUT};if(poll(&p,1,3000)!=1)return 0;
        int error=0;socklen_t size=sizeof error;if(getsockopt(fd[0],SOL_SOCKET,SO_ERROR,&error,&size)||error)return 0;
    }
    if(fcntl(fd[0],F_SETFL,flags))return 0;
    struct pollfd p={.fd=listener,.events=POLLIN};if(poll(&p,1,3000)!=1||!(p.revents&POLLIN))return 0;
    fd[1]=accept(listener,NULL,NULL);return fd[1]>=0&&close(listener)==0;
}
int main(void){
    DbCoordinator *o=create("local-base.tdb",4096);if(!o)return 1;
    const char sql[]="INSERT INTO people VALUES (8, 'Lin', 10);";
    DbServicePayload ins={.length=sizeof sql-1};memcpy(ins.bytes,sql,ins.length);DbServiceResponse response;
    if(!db_service_dispatch(o,&ins,&response)||response.code!=WIRE_INSERT_OK)return 1;
    int a[2],b[2];if(socketpair(AF_UNIX,SOCK_STREAM,0,a)||!socket_timeouts(a[0])||!tcp_pair(b))return 1;
    const unsigned char request[]="\0\x22""SELECT * FROM people WHERE id = 8;";
    if(!send_all(a[0],request,sizeof request-1)||!send_all(b[0],request,sizeof request-1)||shutdown(a[0],SHUT_WR)||shutdown(b[0],SHUT_WR))return 1;
    int fds[]={a[1],b[1]};DbServiceReport reports[2];unsigned char left[12],right[12];
    if(!db_service_serve_clients(o,fds,2,3000,reports)||!read_all(a[0],left,sizeof left)||!read_all(b[0],right,sizeof right)||close(a[0])||close(b[0]))return 1;
    printf("clients=2 replies=%zu,%zu same=%d score=%u\n",reports[0].responses,reports[1].responses,!memcmp(left,right,sizeof left),(unsigned)left[7]);
    return !close_owner(&o);
}
