#define _POSIX_C_SOURCE 200809L
#include "local.h"
#include <stdio.h>
#include <sys/socket.h>

int main(void) {
    struct Local link;
    unsigned closed = 0;
    unsigned char sent = 'Y', received = 0, extra;
    int ok = local_open(&link);
    if (ok) {
        /* Stop new admissions; the two connected descriptors remain live. */
        ok = local_stop(&link, &closed) &&
             local_write(link.client, &sent, 1) &&
             shutdown(link.client, SHUT_WR) == 0;
    }
    if (ok) {
        struct ReadResult a = local_read(link.peer, &received, 1);
        struct ReadResult b = local_read(link.peer, &extra, 1);
        ok = a.status == IO_BYTES && a.count == 1 && b.status == IO_EOF;
    }
    if (!local_close(&link, &closed)) ok = 0;
    if (!ok || closed != 3 || !link.port) return 1;
    printf("loopback=1 assigned_port=1 accepted=1 byte=%c closed=%u\n",
           (char)received, closed);
    return 0;
}
