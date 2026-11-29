#include <inttypes.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

enum { BEGIN_REC=1, SET_REC, COMMIT_REC };
typedef struct { uint64_t lsn; unsigned kind,tx; uint32_t value; } LogRecord;
typedef struct { uint64_t applied; uint32_t value; } Checkpoint;
typedef enum { COMPLETE, OPEN_TX, INVALID_SUFFIX } ReplayStatus;
typedef struct { Checkpoint state; ReplayStatus status; size_t skipped,processed; } Replay;

Replay replay(const LogRecord *log,size_t n,Checkpoint base) {
    Replay result={.state=base,.status=COMPLETE};
    unsigned active=0; uint64_t seen=base.applied; uint32_t pending=base.value;
    bool suffix=false;
    for(size_t i=0;i<n;++i) {
        LogRecord r=log[i];
        if(!suffix && r.lsn<=base.applied) { ++result.skipped; continue; }
        suffix=true;
        if(seen==UINT64_MAX || r.lsn!=seen+1 || !r.tx) {
            result.status=INVALID_SUFFIX; return result;
        }
        if(r.kind==BEGIN_REC && !active) { active=r.tx; pending=result.state.value; }
        else if(r.kind==SET_REC && active==r.tx) pending=r.value;
        else if(r.kind==COMMIT_REC && active==r.tx) {
            result.state=(Checkpoint){r.lsn,pending}; active=0;
        } else { result.status=INVALID_SUFFIX; return result; }
        seen=r.lsn; ++result.processed;
    }
    if(active) result.status=OPEN_TX;
    return result;
}
static void show(const char *label,Replay r) {
    const char *status=r.status==COMPLETE?"complete":r.status==OPEN_TX?"open":"invalid";
    printf("%s value=%" PRIu32 " applied=%" PRIu64 " status=%s skipped=%zu processed=%zu\n",
          label,r.state.value,r.state.applied,status,r.skipped,r.processed);
}
int main(void) {
    LogRecord log[]={{1,BEGIN_REC,1,0},{2,SET_REC,1,10},{3,COMMIT_REC,1,0},
                     {4,BEGIN_REC,2,0},{5,SET_REC,2,20},{6,COMMIT_REC,2,0},{6,COMMIT_REC,2,0}};
    Checkpoint base={3,10};
    Replay complete=replay(log,6,base);
    show("complete",complete);
    show("repeat",replay(log,6,complete.state));
    show("open",replay(log,5,base));
    log[5].lsn=7; show("gap",replay(log,6,base)); log[5].lsn=6;
    show("duplicate",replay(log,7,base));
    return 0;
}
