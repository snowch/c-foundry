#ifdef DB_SERVICE_POSIX
#define _POSIX_C_SOURCE 200809L
#endif
#include "service.h"
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CHECK(x) do{if(!(x)){fprintf(stderr,"FAIL line %d: %s\n",__LINE__,#x);exit(EXIT_FAILURE);}}while(0)
/* Independent literal request/response bytes. Deliberately not encoder-built. */
static const unsigned char a[]="\0\x29""INSERT INTO people VALUES (8, 'Lin', 10);";
static const unsigned char b[]="\0\x22""SELECT * FROM people WHERE id = 8;";
static const unsigned char c[]="\0\x28""INSERT INTO people VALUES (8, 'Bo', 20);";
static const unsigned char d[]="\0\x23""SELECT * FROM people WHERE id = 17;";
static const unsigned char select8[]={0,10,1,0,0,0,8,10,3,'L','i','n'};
#ifdef DB_SERVICE_POSIX
static const unsigned char insert_select[]={0,1,0,0,10,1,0,0,0,8,10,3,'L','i','n'};
static const unsigned char duplicate_missing_select_invalid[]={0,1,3,0,1,5,0,10,1,0,0,0,8,10,3,'L','i','n',0,1,2};
#endif
static void codec(void){
    CHECK(sizeof a-1==43&&sizeof b-1==36&&sizeof c-1==42&&sizeof d-1==37);
    for(size_t n=1;n<=128;++n){
        unsigned char wire[130]={0,(unsigned char)n};for(size_t i=0;i<n;++i)wire[i+2]=(unsigned char)(i+1);
        for(size_t cut=0;cut<=n+2;++cut){
            DbFrameDecoder dec={0};DbServicePayload output;memset(&output,0x6B,sizeof output);
            DbServicePayload before;memcpy(&before,&output,sizeof before);size_t used=99;
            DbFrameStatus st=db_frame_feed(&dec,wire,cut,&used,&output);CHECK(used==cut);
            if(cut<n+2){CHECK(st==FRAME_MORE&&!memcmp(&before,&output,sizeof output));CHECK(db_frame_eof(&dec)==(cut?FRAME_TRUNCATED:FRAME_EOF));
                CHECK(db_frame_feed(&dec,wire+cut,n+2-cut,&used,&output)==FRAME_READY&&used==n+2-cut);}
            else CHECK(st==FRAME_READY);
            CHECK(output.length==n&&!memcmp(output.bytes,wire+2,n)&&db_frame_eof(&dec)==FRAME_EOF);
            DbServiceFrame f={0};CHECK(db_frame_encode(&output,&f)&&f.length==n+2&&!memcmp(f.bytes,wire,n+2));
        }
    }
    unsigned char joined[sizeof a+sizeof b-2];memcpy(joined,a,sizeof a-1);memcpy(joined+sizeof a-1,b,sizeof b-1);
    DbFrameDecoder dec={0};DbServicePayload p={0};size_t used=0;
    CHECK(db_frame_feed(&dec,joined,sizeof joined,&used,&p)==FRAME_READY&&used==43&&p.length==41&&!memcmp(p.bytes,a+2,41));
    CHECK(db_frame_feed(&dec,joined+used,sizeof joined-used,&used,&p)==FRAME_READY&&used==36&&p.length==34);
    CHECK(db_frame_feed(&dec,c,sizeof c-1,&used,&p)==FRAME_READY&&used==42&&p.length==40&&!memcmp(p.bytes,c+2,40));
    CHECK(db_frame_feed(&dec,d,sizeof d-1,&used,&p)==FRAME_READY&&used==37&&p.length==35&&!memcmp(p.bytes,d+2,35));
    const unsigned char invalids[][2]={{0,0},{0,129},{1,0},{255,255}};
    for(size_t k=0;k<sizeof invalids/sizeof invalids[0];++k){
        DbFrameDecoder bad={0};DbServicePayload old=p;
        CHECK(db_frame_feed(&bad,invalids[k],2,&used,&p)==FRAME_INVALID&&used==2&&!memcmp(&p,&old,sizeof p));
        CHECK(db_frame_eof(&bad)==FRAME_INVALID&&db_frame_feed(&bad,a,sizeof a-1,&used,&p)==FRAME_INVALID);
    }
    DbServiceResponse row={.code=WIRE_SELECT_OK,.row={8,"Lin",10}},decoded={0};DbServiceFrame frame;
    CHECK(db_response_encode(&row,&p)&&db_frame_encode(&p,&frame)&&frame.length==sizeof select8&&!memcmp(frame.bytes,select8,sizeof select8));
    CHECK(db_response_decode(&p,&decoded)&&decoded.code==WIRE_SELECT_OK&&decoded.row.id==8&&decoded.row.score==10&&!strcmp(decoded.row.name,"Lin"));
    for(int code=0;code<=7;++code)if(code!=1){
        row.code=(DbWireCode)code;CHECK(db_response_encode(&row,&p)&&p.length==1&&p.bytes[0]==code);
        CHECK(db_response_decode(&p,&decoded)&&decoded.code==row.code);
    }
    for(size_t k=1;k<=DB_NAME_MAX;++k){
        row=(DbServiceResponse){.code=WIRE_SELECT_OK,.row={INT_MAX,"",100}};
        memset(row.row.name,'x',k);CHECK(db_response_encode(&row,&p)&&p.length==7+k);
        CHECK(db_response_decode(&p,&decoded)&&decoded.row.id==INT_MAX&&decoded.row.score==100&&strlen(decoded.row.name)==k);
    }
    const DbServicePayload bads[]={{.length=0},{.length=1,.bytes={9}},{.length=2,.bytes={0,0}},
      {.length=8,.bytes={1,0,0,0,0,1,1,'x'}},{.length=8,.bytes={1,0,0,0,1,101,1,'x'}},
      {.length=8,.bytes={1,0,0,0,1,10,2,'x'}},{.length=8,.bytes={1,0,0,0,1,10,1,0}}};
    for(size_t i=0;i<sizeof bads/sizeof bads[0];++i){
        DbServiceResponse saved;memcpy(&saved,&decoded,sizeof saved);
        CHECK(!db_response_decode(&bads[i],&decoded)&&!memcmp(&saved,&decoded,sizeof saved));
    }
    puts("service codec: all 1..128 lengths and every split, coalesced frames, exact SELECT bytes, status and rejection preservation");
}
#ifdef DB_SERVICE_POSIX
#include "service-test-hooks.h"
#include <unistd.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <arpa/inet.h>
#include <netinet/in.h>
#include <poll.h>
#include <pthread.h>
#include <errno.h>
#include <fcntl.h>
static void timeout_fd(int fd){
    struct timeval t={.tv_sec=4};CHECK(setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&t,sizeof t)==0&&setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&t,sizeof t)==0);
}
static void send_all(int fd,const unsigned char *p,size_t n){
    while(n){ssize_t k=send(fd,p,n,0);CHECK(k>0);p+=k;n-=(size_t)k;}
}
static void read_exact(int fd,const unsigned char *expected,size_t n){
    unsigned char got[256]={0};CHECK(n<=sizeof got);size_t done=0;
    while(done<n){ssize_t k=recv(fd,got+done,n-done,0);CHECK(k>0);done+=(size_t)k;}
    CHECK(!memcmp(got,expected,n));
}
static void eof(int fd){unsigned char x;CHECK(recv(fd,&x,1,0)==0);CHECK(close(fd)==0);}
static void pair(int sockets[2]){CHECK(socketpair(AF_UNIX,SOCK_STREAM,0,sockets)==0);timeout_fd(sockets[0]);timeout_fd(sockets[1]);}
/* Real loopback-only TCP communication, no fixed port/external endpoint.
 * Connect to an already listening local socket and bounded accept readiness. */
static void tcp_pair(int sockets[2]){
    int listener=socket(AF_INET,SOCK_STREAM,0);CHECK(listener>=0);
    struct sockaddr_in address={.sin_family=AF_INET};
    CHECK(inet_pton(AF_INET,"127.0.0.1",&address.sin_addr)==1);
    CHECK(bind(listener,(struct sockaddr *)&address,sizeof address)==0&&listen(listener,1)==0);
    const unsigned char loopback[]={127,0,0,1}; /* Independent network-byte oracle. */
    address=(struct sockaddr_in){0};socklen_t n=sizeof address;
    CHECK(getsockname(listener,(struct sockaddr *)&address,&n)==0&&n>=sizeof address&&address.sin_family==AF_INET&&address.sin_port!=0);
    CHECK(sizeof address.sin_addr.s_addr==sizeof loopback&&!memcmp(&address.sin_addr.s_addr,loopback,sizeof loopback));
    int client=socket(AF_INET,SOCK_STREAM,0);CHECK(client>=0);timeout_fd(client);
    int flags=fcntl(client,F_GETFL);CHECK(flags>=0&&fcntl(client,F_SETFL,flags|O_NONBLOCK)==0);
    if(connect(client,(struct sockaddr *)&address,sizeof address)<0){
        CHECK(errno==EINPROGRESS);struct pollfd connected={.fd=client,.events=POLLOUT};CHECK(poll(&connected,1,3000)==1);
        int error=0;socklen_t size=sizeof error;CHECK(getsockopt(client,SOL_SOCKET,SO_ERROR,&error,&size)==0&&error==0);
    }
    CHECK(fcntl(client,F_SETFL,flags)==0);
    struct pollfd p={.fd=listener,.events=POLLIN};CHECK(poll(&p,1,3000)==1&&(p.revents&POLLIN));
    int server=accept(listener,NULL,NULL);CHECK(server>=0&&close(listener)==0);timeout_fd(server);sockets[0]=client;sockets[1]=server;
}
static DbCoordinator *new_owner(const char *path,size_t log_limit,size_t rows){
    DbOwnedSnapshot initial={0};db_app_init(&initial.app);
    for(size_t k=0;k<rows;++k)CHECK(db_insert(&initial.app.table,(int)(100+k),"row",70)==DB_OK);
    CHECK(db_save(&initial.app.table,path)==FILE_OK);
    DbCoordinator *owner=NULL;DbJournalOwnerStatus s=db_coordinator_create_journal(&initial,path,log_limit,UINTMAX_MAX,UINTMAX_MAX,&owner);
    CHECK(s.coordination.code==COORD_OK&&s.journal.code==JOURNAL_OK&&owner);
    CHECK(db_coordinator_start(owner).code==COORD_OK);return owner;
}
static void stopped(DbCoordinator *owner){CHECK(db_coordinator_close(owner).code==COORD_OK&&db_coordinator_join(owner).code==COORD_OK);}
static void destroy(DbCoordinator **owner){CHECK(db_coordinator_destroy(owner).code==COORD_OK&&!*owner);}
static DbServiceResponse dispatch(DbCoordinator *owner,const unsigned char *frame,size_t n){
    DbServicePayload p={.length=n-2};CHECK(n>=3&&n<=130);memcpy(p.bytes,frame+2,n-2);
    DbServiceResponse r={0};CHECK(db_service_dispatch(owner,&p,&r));return r;
}
typedef struct {DbCoordinator *owner;int fds[2];size_t count;unsigned timeout;DbServiceReport reports[2];bool ok;} Request;
static void *serve_clients(void *opaque){Request *r=opaque;r->ok=db_service_serve_clients(r->owner,r->fds,r->count,r->timeout,r->reports);return NULL;}
static void started(Request *r,pthread_t *thread){CHECK(pthread_create(thread,NULL,serve_clients,r)==0);}
static void joined(Request *r,pthread_t thread){CHECK(pthread_join(thread,NULL)==0&&r->ok);}
static void verify_replay(DbCoordinator *owner,uintmax_t generation,size_t count){
    DbOwnedSnapshot snapshot={0};DbRetiredJournal journal={0};CHECK(db_coordinator_snapshot(owner,&snapshot).code==COORD_OK&&snapshot.generation==generation&&snapshot.app.table.count==count);
    CHECK(db_coordinator_journal_log_copy(owner,&journal).coordination.code==COORD_OK);
    DbTable replay={0};DbRecoveryResult result={0};CHECK(db_recover(&replay,journal.base_path,journal.log,journal.length,&result)==DB_RECOVERY_OK);
    CHECK(result.commits==generation-journal.base_generation&&replay.count==snapshot.app.table.count);
    for(size_t i=0;i<replay.count;++i)CHECK(replay.rows[i].id==snapshot.app.table.rows[i].id&&replay.rows[i].score==snapshot.app.table.rows[i].score&&!strcmp(replay.rows[i].name,snapshot.app.table.rows[i].name));
}
static void stream(void){
    DbCoordinator *owner=new_owner("service-base.tdb",4096,0);int first[2],second[2];pair(first);tcp_pair(second);
    DbServiceReport untouched={.end=SERVICE_IO,.requests=99,.responses=98};
    int same[]={first[1],first[1]};CHECK(!db_service_serve_clients(owner,same,2,3000,&untouched)&&untouched.requests==99);
    Request r={.owner=owner,.fds={first[1],second[1]},.count=2,.timeout=5000};pthread_t worker;service_test_io(true,0);started(&r,&worker);
    /* Independent handshake: client 2 observes client 1's acknowledged commit,
     * not an assumed OS packet boundary or sleep. */
    send_all(first[0],a,1);unsigned char tail[sizeof a+sizeof b-3];memcpy(tail,a+1,sizeof a-2);memcpy(tail+sizeof a-2,b,sizeof b-1);
    send_all(first[0],tail,sizeof tail);read_exact(first[0],insert_select,sizeof insert_select);
    unsigned char all[sizeof c+sizeof d+sizeof b-3+3];size_t off=0;
    memcpy(all+off,c,sizeof c-1);off+=sizeof c-1;memcpy(all+off,d,sizeof d-1);off+=sizeof d-1;memcpy(all+off,b,sizeof b-1);off+=sizeof b-1;
    all[off++]=0;all[off++]=1;all[off++]='?';CHECK(off==sizeof all);
    send_all(second[0],all,sizeof all);read_exact(second[0],duplicate_missing_select_invalid,sizeof duplicate_missing_select_invalid);eof(second[0]);
    const unsigned char nul_and_partial[]={0,3,'S',0,'Q',0,5,'x'};const unsigned char invalid[]={0,1,2};
    send_all(first[0],nul_and_partial,sizeof nul_and_partial);CHECK(shutdown(first[0],SHUT_WR)==0);read_exact(first[0],invalid,sizeof invalid);eof(first[0]);
    joined(&r,worker);CHECK(r.reports[0].end==SERVICE_TRUNCATED&&r.reports[0].requests==3&&r.reports[0].responses==3);
    CHECK(r.reports[1].end==SERVICE_LIMIT&&r.reports[1].requests==4&&r.reports[1].responses==4);
    size_t reads,writes;service_test_counts(&reads,&writes);CHECK(reads>100&&writes>20);
    verify_replay(owner,1,1);DbOwnedSnapshot now;CHECK(db_coordinator_snapshot(owner,&now).code==COORD_OK);
    CHECK(now.app.table.rows[0].id==8&&now.app.table.rows[0].score==10&&!strcmp(now.app.table.rows[0].name,"Lin"));
    const unsigned char exact_log[]={84,68,76,49,1,1,0,2,1,0,8,0,0,0,10,3,'L','i','n',5,1,0};
    DbRetiredJournal log;CHECK(db_coordinator_journal_log_copy(owner,&log).coordination.code==COORD_OK&&log.length==sizeof exact_log&&!memcmp(log.log,exact_log,sizeof exact_log));
    stopped(owner);DbRetiredJournal retired={0};CHECK(db_coordinator_journal_checkpoint(owner,"service-checkpoint.tdb",&retired).journal.code==JOURNAL_OK&&retired.length==sizeof exact_log);
    destroy(&owner);DbTable restored={0};CHECK(db_load(&restored,"service-checkpoint.tdb")==FILE_OK&&restored.count==1&&restored.rows[0].id==8);
    DbOwnedSnapshot restart={.app={.table=restored},.generation=1};CHECK(db_coordinator_create_journal(&restart,"service-checkpoint.tdb",4096,UINTMAX_MAX,UINTMAX_MAX,&owner).coordination.code==COORD_OK);
    CHECK(db_coordinator_start(owner).code==COORD_OK);DbServiceResponse response=dispatch(owner,b,sizeof b-1);
    CHECK(response.code==WIRE_SELECT_OK&&response.row.id==8&&response.row.score==10&&!strcmp(response.row.name,"Lin"));
    verify_replay(owner,1,1);stopped(owner);destroy(&owner);
    puts("service streams: local socketpair + IPv4 loopback, 1-byte I/O/EINTR/EAGAIN, two clients, literal replies, journal replay and verified restart generation=1");
}
static void pressure(void){
    DbCoordinator *owner=new_owner("service-pressure.tdb",4096,0);
    DbTransaction request={.count=1,.ops={{DB_TXN_DELETE,99,"",0}}};uintmax_t tickets[4];
    for(size_t k=0;k<4;++k)CHECK(db_coordinator_offer(owner,&request,&tickets[k]).code==COORD_OK);
    CHECK(dispatch(owner,a,sizeof a-1).code==WIRE_BUSY);
    for(size_t k=0;k<4;++k){DbJournalReply reply;CHECK(db_coordinator_collect_journal(owner,tickets[k],true,&reply).code==COORD_OK&&reply.status.code==JOURNAL_VERSION);}
    verify_replay(owner,0,0);CHECK(dispatch(owner,a,sizeof a-1).code==WIRE_INSERT_OK);
    verify_replay(owner,1,1);stopped(owner);destroy(&owner);
    owner=new_owner("service-full.tdb",4096,16);CHECK(dispatch(owner,a,sizeof a-1).code==WIRE_DB_FULL);verify_replay(owner,0,16);stopped(owner);destroy(&owner);
    owner=new_owner("service-log-full.tdb",4,0);CHECK(dispatch(owner,a,sizeof a-1).code==WIRE_BUSY);verify_replay(owner,0,0);stopped(owner);destroy(&owner);
    puts("service capacity: reserved queue pressure and journal full => BUSY; actual table full => DB_FULL; no mutation on rejection");
}
static void failures(void){
    DbCoordinator *owner=new_owner("service-errors.tdb",4096,0);int fds[2];pair(fds);
    service_test_io(false,1);Request r={.owner=owner,.fds={fds[1]},.count=1,.timeout=3000};pthread_t thread;
    started(&r,&thread);send_all(fds[0],a,sizeof a-1);eof(fds[0]);joined(&r,thread);
    CHECK(r.reports[0].end==SERVICE_IO&&r.reports[0].requests==1&&r.reports[0].responses==0);verify_replay(owner,1,1);
    CHECK(dispatch(owner,b,sizeof b-1).code==WIRE_SELECT_OK);
    const unsigned char next[]="\0\x29""INSERT INTO people VALUES (9, 'Lin', 10);";
    pair(fds);service_test_io(true,3);r=(Request){.owner=owner,.fds={fds[1]},.count=1,.timeout=3000};
    started(&r,&thread);send_all(fds[0],next,sizeof next-1);
    const unsigned char first_byte[]={0};read_exact(fds[0],first_byte,1);eof(fds[0]);joined(&r,thread);
    CHECK(r.reports[0].end==SERVICE_IO&&r.reports[0].requests==1&&r.reports[0].responses==0);verify_replay(owner,2,2);
    service_test_io(false,0);const unsigned char bad[]={0,129};pair(fds);r=(Request){.owner=owner,.fds={fds[1]},.count=1,.timeout=3000};
    started(&r,&thread);send_all(fds[0],bad,sizeof bad);eof(fds[0]);joined(&r,thread);
    CHECK(r.reports[0].end==SERVICE_BAD_FRAME&&r.reports[0].requests==0);
    pair(fds);r=(Request){.owner=owner,.fds={fds[1]},.count=1,.timeout=3000};started(&r,&thread);
    CHECK(shutdown(fds[0],SHUT_WR)==0);eof(fds[0]);joined(&r,thread);CHECK(r.reports[0].end==SERVICE_EOF&&r.reports[0].requests==0);
    pair(fds);r=(Request){.owner=owner,.fds={fds[1]},.count=1,.timeout=20};started(&r,&thread);
    joined(&r,thread);CHECK(r.reports[0].end==SERVICE_TIMEOUT&&r.reports[0].requests==0);eof(fds[0]);
    verify_replay(owner,2,2);stopped(owner);destroy(&owner);
    puts("service failures: zero/partial response EPIPE leaves generation=2 and no complete acknowledgements; invalid length, clean EOF and bounded timeout dispatch nothing");
}
#endif
int main(void){
    codec();
#ifdef DB_SERVICE_POSIX
    stream();pressure();failures();puts("PASS TinyDB checkpoint 16: bounded local stream service, actual journal owner and verified restart");
#else
    puts("PASS TinyDB portable service frame and response codec");
#endif
}
