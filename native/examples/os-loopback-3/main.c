#define _POSIX_C_SOURCE 200809L
#include "framed.h"
#include <stdio.h>
#include <sys/socket.h>

int main(void) {
    struct Local link;
    unsigned closed = 0;
    struct Decoder request = { .count = 0 }, reply = { .count = 0 };
    const unsigned char partial[] = {4,'C','1','7','!',3,'X'};
    const unsigned char rejection[] = {1,'N'};
    int ok = local_open(&link);
    if (ok) {
        ok = local_stop(&link, &closed) &&
             local_write(link.client, partial, sizeof partial) &&
             shutdown(link.client, SHUT_WR) == 0 &&
             receive_frames(link.peer, &request) == INCOMPLETE &&
             request.count == 1 && request.frames[0].length == 4;
    }
    if (ok) {
        /* This fixed rejection response does not undo an earlier complete frame. */
        ok = local_write(link.peer, rejection, sizeof rejection) &&
             shutdown(link.peer, SHUT_WR) == 0 &&
             receive_frames(link.client, &reply) == BOUNDARY_OK &&
             reply.count == 1 && reply.frames[0].length == 1;
    }
    if (!local_close(&link, &closed)) ok = 0;
    if (!ok || closed != 3) return 1;
    printf("complete=%.*s frames=1 incomplete=1 reply=%c closed=%u\n",
           (int)request.frames[0].length, (char *)request.frames[0].data,
           (char)reply.frames[0].data[0], closed);
    return 0;
}
