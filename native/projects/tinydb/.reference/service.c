#ifdef DB_SERVICE_POSIX
#define _POSIX_C_SOURCE 200809L
#endif
#include "service.h"
#include <limits.h>
#include <string.h>

DbFrameStatus db_frame_feed(DbFrameDecoder *d,const unsigned char *data,size_t length,
                            size_t *consumed,DbServicePayload *out) {
    if(!d||(!data&&length)||!consumed||!out||d->failed)return FRAME_INVALID;
    *consumed=0;
    while(*consumed<length){
        d->bytes[d->used++]=data[(*consumed)++];
        if(d->used==2){
            const size_t expected=(size_t)d->bytes[0]*256u+d->bytes[1];
            if(!expected||expected>DB_SERVICE_PAYLOAD){d->failed=true;return FRAME_INVALID;}
            d->expected=expected;
        }
        if(d->expected && d->used==d->expected+2){
            DbServicePayload candidate={.length=d->expected};
            memcpy(candidate.bytes,d->bytes+2,candidate.length);
            *out=candidate;d->used=0;d->expected=0;return FRAME_READY;
        }
    }
    return FRAME_MORE;
}
DbFrameStatus db_frame_eof(const DbFrameDecoder *d){
    if(!d||d->failed)return FRAME_INVALID;
    return d->used?FRAME_TRUNCATED:FRAME_EOF;
}
bool db_frame_encode(const DbServicePayload *p,DbServiceFrame *out){
    if(!p||!out||p->length<1||p->length>DB_SERVICE_PAYLOAD)return false;
    DbServiceFrame f={.length=p->length+2};
    f.bytes[0]=(unsigned char)(p->length/256);f.bytes[1]=(unsigned char)p->length;
    memcpy(f.bytes+2,p->bytes,p->length);*out=f;return true;
}
static bool row_length(const DbRow *row,size_t *length){
    if(row->id<=0||(uintmax_t)row->id>UINT32_MAX||row->score<0||row->score>100)return false;
    const char *end=memchr(row->name,0,sizeof row->name);
    if(!end||end==row->name)return false;
    *length=(size_t)(end-row->name);return true;
}
bool db_response_encode(const DbServiceResponse *r,DbServicePayload *out){
    if(!r||!out||r->code<WIRE_INSERT_OK||r->code>WIRE_ERROR)return false;
    DbServicePayload p={.length=1,.bytes={(unsigned char)r->code}};
    if(r->code==WIRE_SELECT_OK){
        size_t n;if(!row_length(&r->row,&n))return false;
        uint32_t id=(uint32_t)r->row.id;
        p.bytes[1]=(unsigned char)(id>>24);p.bytes[2]=(unsigned char)(id>>16);
        p.bytes[3]=(unsigned char)(id>>8);p.bytes[4]=(unsigned char)id;
        p.bytes[5]=(unsigned char)r->row.score;p.bytes[6]=(unsigned char)n;
        memcpy(p.bytes+7,r->row.name,n);p.length=7+n;
    }
    *out=p;return true;
}
bool db_response_decode(const DbServicePayload *p,DbServiceResponse *out){
    if(!p||!out||!p->length||p->length>DB_SERVICE_PAYLOAD||p->bytes[0]>WIRE_ERROR)return false;
    DbServiceResponse r={.code=(DbWireCode)p->bytes[0]};
    if(r.code==WIRE_SELECT_OK){
        if(p->length<8)return false;
        uint32_t id=(uint32_t)p->bytes[1]<<24|(uint32_t)p->bytes[2]<<16|
                    (uint32_t)p->bytes[3]<<8|(uint32_t)p->bytes[4];
        size_t n=p->bytes[6];
        if(!id|| (uintmax_t)id>(uintmax_t)INT_MAX||p->bytes[5]>100||!n||
           n>DB_NAME_MAX||p->length!=7+n||memchr(p->bytes+7,0,n))return false;
        r.row.id=(int)id;r.row.score=p->bytes[5];memcpy(r.row.name,p->bytes+7,n);
    }else if(p->length!=1)return false;
    *out=r;return true;
}

#ifdef DB_SERVICE_POSIX
#include <arpa/inet.h>
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <poll.h>
#include <pthread.h>
#include <signal.h>
#include <stdlib.h>
#include <sys/socket.h>
#include <time.h>
#include <unistd.h>
static DbWireCode db_wire(DbStatus status,DbWireCode ok){
    switch(status){
    case DB_OK:return ok;case DB_INVALID:return WIRE_INVALID;case DB_DUPLICATE:return WIRE_DUPLICATE;
    case DB_FULL:return WIRE_DB_FULL;case DB_NOT_FOUND:return WIRE_NOT_FOUND;default:return WIRE_ERROR;
    }
}
static DbWireCode owner_wire(DbCoordStatus s){
    return s.code==COORD_FULL||s.code==COORD_EXHAUSTED||s.code==COORD_CLOSED?WIRE_BUSY:WIRE_ERROR;
}
static DbWireCode reply_wire(DbJournalStatus s){
    if(s.code==JOURNAL_OK)return WIRE_INSERT_OK;
    if(s.code==JOURNAL_FULL||s.code==JOURNAL_EXHAUSTED)return WIRE_BUSY;
    if(s.code==JOURNAL_VERSION){
        if(s.version_status.code==VERSION_TXN)return db_wire(s.version_status.db_status,WIRE_ERROR);
        if(s.version_status.code==VERSION_FULL||s.version_status.code==VERSION_EXHAUSTED)return WIRE_BUSY;
    }
    return WIRE_ERROR;
}
bool db_service_dispatch(DbCoordinator *owner,const DbServicePayload *request,DbServiceResponse *out){
    if(!owner||!request||!out||!request->length||request->length>DB_SERVICE_PAYLOAD)return false;
    DbServiceResponse result={.code=WIRE_INVALID};char sql[DB_SERVICE_PAYLOAD+1]={0};DbQuery query;
    if(!memchr(request->bytes,0,request->length)){
        memcpy(sql,request->bytes,request->length);
        if(db_parse(sql,&query)==DB_OK){
            if(query.kind==QUERY_INSERT){
                DbTransaction txn={.count=1,.ops={{.kind=DB_TXN_INSERT,.id=query.id,.score=query.score}}};
                memcpy(txn.ops[0].name,query.name,sizeof query.name);
                uintmax_t ticket;DbCoordStatus s=db_coordinator_offer(owner,&txn,&ticket);
                if(s.code!=COORD_OK)result.code=owner_wire(s);
                else {
                    DbJournalReply reply;
                    s=db_coordinator_collect_journal(owner,ticket,true,&reply);
                    result.code=s.code==COORD_OK?reply_wire(reply.status):WIRE_ERROR;
                }
            }else if(query.kind==QUERY_SELECT){
                DbOwnedSnapshot snapshot;DbCoordStatus s=db_coordinator_snapshot(owner,&snapshot);
                if(s.code!=COORD_OK)result.code=owner_wire(s);
                else result.code=db_wire(db_execute(&snapshot.app.table,&query,&result.row),WIRE_SELECT_OK);
            }else result.code=WIRE_ERROR;
        }
    }
    *out=result;return true;
}
/* Explicit connected endpoint admission: AF_UNIX pair or IPv4 loopback on
 * both ends; no listener, arbitrary destination or external interface. */
static bool local_endpoint(int fd,bool peer){
    struct sockaddr_storage address={0};socklen_t length=sizeof address;
    int rc=peer?getpeername(fd,(struct sockaddr *)&address,&length):getsockname(fd,(struct sockaddr *)&address,&length);
    if(rc<0)return false;
    if(address.ss_family==AF_UNIX)return true;
    if(address.ss_family==AF_INET&&length>=sizeof(struct sockaddr_in)){
        struct sockaddr_in ipv4;memcpy(&ipv4,&address,sizeof ipv4);
        return ntohl(ipv4.sin_addr.s_addr)==UINT32_C(0x7f000001); /* Exactly 127.0.0.1. */
    }
    return false;
}
static bool local_stream(int fd){
    int type=0;socklen_t length=sizeof type;
    return fd>=0&&getsockopt(fd,SOL_SOCKET,SO_TYPE,&type,&length)==0&&type==SOCK_STREAM&&
           local_endpoint(fd,false)&&local_endpoint(fd,true);
}
static bool now_ms(uint64_t *out){
    struct timespec ts;if(clock_gettime(CLOCK_MONOTONIC,&ts)!=0||ts.tv_sec<0)return false;
    if((uintmax_t)ts.tv_sec>UINT64_MAX/1000u-1)return false;
    *out=(uint64_t)ts.tv_sec*1000u+(uint64_t)ts.tv_nsec/1000000u;return true;
}
static DbServiceEnd readiness(int fd,short events,uint64_t deadline,bool *ready){
    *ready=false;
    for(;;){
        uint64_t now;if(!now_ms(&now))return SERVICE_SYSTEM;
        if(now>=deadline)return SERVICE_TIMEOUT;
        struct pollfd p={.fd=fd,.events=events};int rc=poll(&p,1,(int)(deadline-now));
        if(rc<0){if(errno==EINTR)continue;return SERVICE_IO;}
        if(!rc)return SERVICE_TIMEOUT;
        if(p.revents&POLLNVAL)return SERVICE_IO;
        if(p.revents&(events|POLLHUP|POLLERR)){*ready=true;return SERVICE_EOF;}
    }
}
static DbServiceEnd send_frame(int fd,const DbServiceFrame *frame,uint64_t deadline,bool *sent){
    *sent=false;size_t offset=0;
    while(offset<frame->length){
        bool ready;DbServiceEnd end=readiness(fd,POLLOUT,deadline,&ready);if(!ready)return end;
        ssize_t n=send(fd,frame->bytes+offset,frame->length-offset,0);
        if(n<0&&(errno==EINTR||errno==EAGAIN||errno==EWOULDBLOCK))continue;
        if(n<=0)return SERVICE_IO;
        offset+=(size_t)n;
    }
    *sent=true;return SERVICE_EOF;
}
typedef struct { DbCoordinator *owner;int fd;unsigned timeout;DbServiceReport report; } Job;
static void *serve(void *opaque){
    Job *j=opaque;DbServiceReport *r=&j->report;r->end=SERVICE_SYSTEM;
    /* Block SIGPIPE only in this short-lived worker; no process-global
     * disposition change. A failed send is an ordinary I/O outcome. */
    sigset_t set;if(sigemptyset(&set)||sigaddset(&set,SIGPIPE)||pthread_sigmask(SIG_BLOCK,&set,NULL))goto done;
    int flags=fcntl(j->fd,F_GETFL);
    if(flags<0||fcntl(j->fd,F_SETFL,flags|O_NONBLOCK)<0){r->end=SERVICE_IO;goto done;}
    uint64_t now;if(!now_ms(&now)||now>UINT64_MAX-j->timeout)goto done;
    const uint64_t deadline=now+j->timeout;
    DbFrameDecoder decoder={0};unsigned char input[DB_SERVICE_FRAME];
    while(r->requests<DB_SERVICE_FRAMES_PER_CLIENT){
        bool ready;r->end=readiness(j->fd,POLLIN,deadline,&ready);if(!ready)goto done;
        ssize_t n=recv(j->fd,input,sizeof input,0);
        if(n<0&&(errno==EINTR||errno==EAGAIN||errno==EWOULDBLOCK))continue;
        if(n<0){r->end=SERVICE_IO;goto done;}
        if(!n){r->end=db_frame_eof(&decoder)==FRAME_EOF?SERVICE_EOF:SERVICE_TRUNCATED;goto done;}
        size_t offset=0;
        while(offset<(size_t)n&&r->requests<DB_SERVICE_FRAMES_PER_CLIENT){
            size_t used=0;DbServicePayload request;DbFrameStatus status=db_frame_feed(&decoder,input+offset,(size_t)n-offset,&used,&request);
            offset+=used;
            if(status==FRAME_INVALID){r->end=SERVICE_BAD_FRAME;goto done;}
            if(status==FRAME_READY){
                DbServiceResponse response;DbServicePayload payload;DbServiceFrame frame;
                ++r->requests;
                if(!db_service_dispatch(j->owner,&request,&response)||!db_response_encode(&response,&payload)||!db_frame_encode(&payload,&frame)){
                    r->end=SERVICE_SYSTEM;goto done;
                }
                bool sent;r->end=send_frame(j->fd,&frame,deadline,&sent);if(!sent)goto done;
                ++r->responses;
            }
        }
    }
    r->end=SERVICE_LIMIT;
done:
    /* Never retry close after EINTR; the descriptor may already be closed. */
    (void)shutdown(j->fd,SHUT_RDWR);(void)close(j->fd);return NULL;
}
bool db_service_serve_clients(DbCoordinator *owner,const int *fds,size_t count,unsigned timeout,DbServiceReport *reports){
    if(!owner||!fds||!reports||!count||count>DB_SERVICE_CLIENTS||!timeout||timeout>5000)return false;
    for(size_t i=0;i<count;++i){
        if(!local_stream(fds[i]))return false;
        for(size_t k=0;k<i;++k)if(fds[i]==fds[k])return false;
    }
    Job jobs[DB_SERVICE_CLIENTS]={0};pthread_t threads[DB_SERVICE_CLIENTS];size_t created=0;
    for(size_t i=0;i<count;++i){
        jobs[i]=(Job){.owner=owner,.fd=fds[i],.timeout=timeout,.report={.end=SERVICE_SYSTEM}};
        if(pthread_create(&threads[i],NULL,serve,&jobs[i])!=0)break;
        ++created;
    }
    for(size_t i=created;i<count;++i){jobs[i].report.end=SERVICE_SYSTEM;(void)close(fds[i]);}
    /* Joining actual created jobs is essential before stack/output reuse.
     * A real join failure cannot establish termination; fail fast. */
    for(size_t i=0;i<created;++i)if(pthread_join(threads[i],NULL)!=0)abort();
    for(size_t i=0;i<count;++i)reports[i]=jobs[i].report;
    return true;
}
#endif
