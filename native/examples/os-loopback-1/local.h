#ifndef LOCAL_H
#define LOCAL_H

#include <signal.h>
#include <stddef.h>
#include <stdint.h>

/* One listener, one client, one accepted socket, all fixture-owned. */
struct Local {
    int listener, client, peer;
    uint16_t port;
    int pipe_policy;
    struct sigaction previous;
};

enum Io { IO_BYTES, IO_EOF, IO_TIMEOUT, IO_ERROR, IO_BUDGET };
struct ReadResult { enum Io status; size_t count; };

/* Call local_close after any local_open result, even partial acquisition. */
int local_open(struct Local *link);
int local_stop(struct Local *link, unsigned *closed);
int local_close(struct Local *link, unsigned *closed);
int local_write(int fd, const unsigned char *bytes, size_t n);
struct ReadResult local_read(int fd, unsigned char *bytes, size_t capacity);

#endif
