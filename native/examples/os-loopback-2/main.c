#define _POSIX_C_SOURCE 200809L
#include "framed.h"
#include <stdio.h>
#include <sys/socket.h>

int main(void) {
    struct Local link;
    unsigned closed = 0;
    struct Decoder request = { .count = 0 }, reply = { .count = 0 };
    const unsigned char wire[] = {4,'C','1','7','!',2,'O','K'};
    const unsigned char response[] = {1,'Y'};
    int ok = local_open(&link);
    if (ok) {
        ok = local_stop(&link, &closed) &&
             local_write(link.client, wire, sizeof wire) &&
             shutdown(link.client, SHUT_WR) == 0 &&
             receive_frames(link.peer, &request) == BOUNDARY_OK &&
             request.count == 2;
    }
    if (ok) {
        /* Request EOF does not prevent sending the reply. */
        ok = local_write(link.peer, response, sizeof response) &&
             shutdown(link.peer, SHUT_WR) == 0 &&
             receive_frames(link.client, &reply) == BOUNDARY_OK &&
             reply.count == 1 && reply.frames[0].length == 1;
    }
    if (!local_close(&link, &closed)) ok = 0;
    if (!ok || closed != 3) return 1;
    printf("frames=%.*s,%.*s request_eof=1 reply=%c reply_eof=1 closed=%u\n",
           (int)request.frames[0].length, (char *)request.frames[0].data,
           (int)request.frames[1].length, (char *)request.frames[1].data,
           (char)reply.frames[0].data[0], closed);
    return 0;
}
