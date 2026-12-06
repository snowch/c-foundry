#include "service.h"
/* TODO: portable framing, response bytes and exact output preservation. */
DbFrameStatus db_frame_feed(DbFrameDecoder *d,const unsigned char *data,size_t n,size_t *used,DbServicePayload *out){
    (void)d;(void)data;(void)n;(void)used;(void)out;return FRAME_INVALID;
}
DbFrameStatus db_frame_eof(const DbFrameDecoder *d){(void)d;return FRAME_INVALID;}
bool db_frame_encode(const DbServicePayload *p,DbServiceFrame *out){(void)p;(void)out;return false;}
bool db_response_encode(const DbServiceResponse *r,DbServicePayload *out){(void)r;(void)out;return false;}
bool db_response_decode(const DbServicePayload *p,DbServiceResponse *out){(void)p;(void)out;return false;}
#ifdef DB_SERVICE_POSIX
/* TODO: parse and dispatch through actual journal coordinator; bounded
 * local stream ownership, partial I/O, readiness, joined cleanup. */
bool db_service_dispatch(DbCoordinator *owner,const DbServicePayload *request,DbServiceResponse *out){
    (void)owner;(void)request;(void)out;return false;
}
bool db_service_serve_clients(DbCoordinator *owner,const int *fds,size_t count,unsigned timeout,DbServiceReport *reports){
    (void)owner;(void)fds;(void)count;(void)timeout;(void)reports;return false;
}
#endif
