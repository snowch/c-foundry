#ifndef FRAMED_H
#define FRAMED_H

#include "local.h"
#include "frame.h"

enum Boundary { BOUNDARY_OK, INVALID_FRAME, INCOMPLETE, TRANSFER_ERROR, LIMIT_REACHED };

static enum Boundary receive_frames(int fd, struct Decoder *d) {
    unsigned char bytes[3];
    /* At most 34 wire bytes (two maximum frames), plus EOF or rejection. */
    for (unsigned i = 0; i < 35; ++i) {
        struct ReadResult read = local_read(fd, bytes, sizeof bytes);
        if (read.status == IO_BYTES) {
            if (!feed(d, bytes, read.count)) return INVALID_FRAME;
        } else if (read.status == IO_EOF) {
            return end(d) ? BOUNDARY_OK : INCOMPLETE;
        } else return TRANSFER_ERROR;
    }
    return LIMIT_REACHED;
}
#endif
