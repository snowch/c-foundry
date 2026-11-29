#ifndef WAL_H
#define WAL_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <limits.h>
_Static_assert(CHAR_BIT==8,"log requires eight-bit bytes");
enum { BEGIN_REC=1,SET_REC=2,COMMIT_REC=3,LOG_BYTES=8 };
typedef enum { REPLAY_OK,SHORT_TAIL,OPEN_TX,INVALID_RECORD } ReplayStatus;
typedef struct { uint32_t value;size_t stop;ReplayStatus status; } Replay;
bool log_record(unsigned char *out,unsigned kind,unsigned tx,uint32_t value);
Replay recover(const unsigned char *log,size_t length,uint32_t base);
const char *replay_name(ReplayStatus status);
#endif
