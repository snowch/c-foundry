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
static int socket_timeouts(int fd){
    struct timeval timeout={.tv_sec=4};return setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof timeout)==0&&setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof timeout)==0;
}
int main(void){
    DbCoordinator *o=create("uncertain-base.tdb",4096);if(!o)return 1;
    int fd[2];if(socketpair(AF_UNIX,SOCK_STREAM,0,fd)||!socket_timeouts(fd[0]))return 1;
    const unsigned char wire[]="\0\x29""INSERT INTO people VALUES (8, 'Lin', 10);";
    if(!send_all(fd[0],wire,sizeof wire-1)||close(fd[0]))return 1;
    DbServiceReport report={0};if(!db_service_serve_clients(o,&fd[1],1,3000,&report))return 1;
    DbOwnedSnapshot snapshot={0};if(db_coordinator_snapshot(o,&snapshot).code!=COORD_OK)return 1;
    DbRow row={0};if(db_app_sql(&snapshot.app,"SELECT * FROM people WHERE id = 8;",&row)!=DB_OK)return 1;
    printf("requests=%zu complete_replies=%zu generation=%" PRIuMAX " row=%d,%s,%d\n",report.requests,report.responses,snapshot.generation,row.id,row.name,row.score);
    return !close_owner(&o);
}
