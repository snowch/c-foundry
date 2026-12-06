#ifndef TINYDB_SERVICE_H
#define TINYDB_SERVICE_H
#include "table.h"
#include <stdbool.h>
#include <stdint.h>

/* Portable teaching wire format: two big-endian octets, payload 1..128.
 * No native integer, enum, padding or pointers on the wire. */
enum { DB_SERVICE_PAYLOAD=128, DB_SERVICE_FRAME=130, DB_SERVICE_CLIENTS=2,
       DB_SERVICE_FRAMES_PER_CLIENT=4 };
typedef struct { size_t length; unsigned char bytes[DB_SERVICE_PAYLOAD]; } DbServicePayload;
typedef struct { size_t length; unsigned char bytes[DB_SERVICE_FRAME]; } DbServiceFrame;
typedef enum { FRAME_MORE, FRAME_READY, FRAME_INVALID, FRAME_EOF, FRAME_TRUNCATED } DbFrameStatus;
typedef struct { size_t used, expected; unsigned char bytes[DB_SERVICE_FRAME]; bool failed; } DbFrameDecoder;
/* Zero-initialize one decoder per stream. Feed at most one complete frame;
 * consumed tells caller how much of a coalesced buffer was consumed. Invalid
 * length poisons the decoder; do not resynchronize an invalid stream.
 * Output payload is changed only at READY. All objects distinct. */
DbFrameStatus db_frame_feed(DbFrameDecoder *decoder,const unsigned char *data,size_t length,
                            size_t *consumed,DbServicePayload *out);
DbFrameStatus db_frame_eof(const DbFrameDecoder *decoder);
bool db_frame_encode(const DbServicePayload *payload,DbServiceFrame *out);

/* Explicit wire values, independent of DbStatus/DbCoordCode. */
typedef enum { WIRE_INSERT_OK=0, WIRE_SELECT_OK=1, WIRE_INVALID=2,
               WIRE_DUPLICATE=3, WIRE_DB_FULL=4, WIRE_NOT_FOUND=5,
               WIRE_BUSY=6, WIRE_ERROR=7 } DbWireCode;
typedef struct { DbWireCode code; DbRow row; } DbServiceResponse;
/* Non-SELECT codes encode status only, SELECT validates and copies complete
 * named row. Decode requires exact length, preserves output on failure. */
bool db_response_encode(const DbServiceResponse *response,DbServicePayload *out);
bool db_response_decode(const DbServicePayload *payload,DbServiceResponse *out);
#ifdef DB_SERVICE_POSIX
#include "journal-coordinator.h"
/* Caller owns a started F4 journal coordinator, remains responsible for
 * cooperative lifecycle. INSERT uses copied typed journal queue + reply;
 * SELECT executes the parsed query on one owned snapshot. No direct live
 * table access. Complete malformed SQL/NUL gets WIRE_INVALID. */
bool db_service_dispatch(DbCoordinator *owner,const DbServicePayload *request,DbServiceResponse *out);
typedef enum { SERVICE_EOF, SERVICE_LIMIT, SERVICE_BAD_FRAME, SERVICE_TRUNCATED,
               SERVICE_TIMEOUT, SERVICE_IO, SERVICE_SYSTEM } DbServiceEnd;
typedef struct { DbServiceEnd end; size_t requests,responses; } DbServiceReport;
/* Exactly 1..2 distinct owned connected AF_UNIX socketpair or IPv4 loopback
 * stream sockets. Validate all before ownership transfer; false means no
 * ownership transferred, output unchanged. True consumes every descriptor,
 * even after a worker failure; report per-client outcome. No external
 * interfaces/peers, no forced pthread cancellation. Each worker processes
 * at most four requests with finite absolute monotonic socket-I/O deadline
 * (milliseconds, 1..5000); coordinator wait is a separate finite bounded
 * logical operation, not a wall-clock guarantee. Joined before return.
 * Caller then closes/drains/joins its owner separately. A response-write
 * failure never rolls back a transaction already committed. */
bool db_service_serve_clients(DbCoordinator *owner,const int *connected,size_t count,
                              unsigned timeout_ms,DbServiceReport *reports);
#endif
#endif
