# Checkpoints and log truncation

Complete Linux example, ready to edit and run in the browser terminal.

## 56.2 Checkpoints and log truncation

A checkpoint permits old log removal only after the snapshot is safely published. Reversing that order can erase the only recoverable copy.

The Linux/POSIX fixture has one owner in a fresh scratch directory, no actual concurrent writers to pause. It requires absent destination files; exclusive creation avoids overwriting an existing WAL/temp, and the checkpoint-existence check assumes no competing paths. Encode SNP1 magic, eight little-endian LSN bytes and four value bytes. Write/flush/sync the old log, write/flush/sync/close the temporary snapshot, rename it, then sync and close the containing directory. Only after those operations succeed may this fixture truncate and sync its old log. Check actual byte count with fstat and reopen the exact checkpoint bytes, check EOF, decode the real value and LSN for output. The optional retain_log edit keeps the old log after publication as a controlled protocol boundary, not a crash or power-loss test. The literal seven-byte old-log is only a marker, not encoded transaction records or an actual recovery source. The native test injects error returns at write, flush, sync, rename and truncate boundaries; subsequent real fclose may still flush buffered bytes. It independently checks current exact file bytes, not durability or actual process interruption.

### Checkpoint before retiring recovery information

Log retirement depends on persisted state and the readers that still need it.

The actual isolated POSIX fixture writes, flushes and syncs old WAL; writes, flushes, syncs and closes checkpoint.tmp; renames it to checkpoint.db and syncs the directory; then truncates and syncs wal.log. It reads actual snapshot bytes and WAL size. A separate retain-log edit stops retirement after publication; no power-failure guarantee.

One isolated owner, no competing path writers. Calls and actual file readback are verified; no power-loss crash test or complete filesystem protocol is claimed.

### main.c

```c
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <fcntl.h>
#include <inttypes.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

static void put_le(unsigned char *out,uint64_t value,size_t width) {
    for(size_t i=0;i<width;++i) out[i]=(unsigned char)(value>>(8*i));
}
static uint64_t get_le(const unsigned char *in,size_t width) {
    uint64_t value=0;
    for(size_t i=0;i<width;++i) value|=(uint64_t)in[i]<<(8*i);
    return value;
}
int main(void) {
    uint64_t lsn=3; uint32_t value=10;
    bool retain_log=false;
    unsigned char snapshot[16]={0x53,0x4e,0x50,0x31};
    put_le(snapshot+4,lsn,8); put_le(snapshot+12,value,4);
    /* Only run in a fresh isolated fixture directory; no competing writers. */
    FILE *existing=fopen("checkpoint.db","rb");
    if(existing){fclose(existing);return 1;}
    if(errno!=ENOENT) return 1;
    FILE *log=fopen("wal.log","w+bx");
    if(!log) return 1;
    if(fwrite("old-log",1,7,log)!=7 || fflush(log) || fsync(fileno(log))) {
        fclose(log);return 1;
    }
    FILE *temp=fopen("checkpoint.tmp","wbx");
    if(!temp){fclose(log);return 1;}
    bool ok=fwrite(snapshot,1,sizeof snapshot,temp)==sizeof snapshot &&
            fflush(temp)==0 && fsync(fileno(temp))==0;
    int closed=fclose(temp);
    if(!ok || closed || rename("checkpoint.tmp","checkpoint.db")) {
        fclose(log);return 1;
    }
    int dir=open(".",O_RDONLY);
    if(dir<0){fclose(log);return 1;}
    int synced=fsync(dir),dir_closed=close(dir);
    if(synced || dir_closed){fclose(log);return 1;}
    /* Controlled retained-log variant stops retirement after publication. */
    if(!retain_log && (ftruncate(fileno(log),0)||fsync(fileno(log)))) {
        fclose(log);return 1;
    }
    struct stat statbuf;
    ok=fstat(fileno(log),&statbuf)==0 && statbuf.st_size==(retain_log?7:0);
    if(fclose(log)!=0 || !ok) return 1;
    FILE *read=fopen("checkpoint.db","rb");
    if(!read) return 1;
    unsigned char bytes[16];
    ok=fread(bytes,1,sizeof bytes,read)==sizeof bytes &&
       memcmp(bytes,snapshot,sizeof bytes)==0 && fgetc(read)==EOF && !ferror(read);
    if(fclose(read)!=0 || !ok) return 1;
    printf("checkpoint=%" PRIu64 " applied_lsn=%" PRIu64 " wal_bytes=%jd wal_truncated=%d\n",
           get_le(bytes+12,4),get_le(bytes+4,8),(intmax_t)statbuf.st_size,statbuf.st_size==0);
    return 0;
}
```

Output:

```text
checkpoint=10 applied_lsn=3 wal_bytes=0 wal_truncated=1
```

The result prints decoded checkpoint10/LSN3 and actual WAL size zero. The original named files are retained by the runner when KEEP_FILES=1. The first absent directory is .build/files/maintenance-2; every repeated retained run creates a new suffixed sibling and prints Retained program files: followed by its exact path. Existing snapshots, WALs and unrelated files are never reused or removed. A separate retained-log run leaves the same checkpoint but seven old-log bytes. No fixture simulates a power failure or proves a filesystem's durability under every crash. The native-host test tools/check_checkpoint_protocol.py injects known syscall failure returns and checks actual isolated files: old WAL remains seven bytes for temp write/flush/sync, rename, directory sync and truncate failures. After successful truncation followed by final-sync failure the WAL is already zero bytes. A visible renamed snapshot after directory-sync failure is not evidence of durable publication.

**Watch for:** The isolated path check is not a general replacement/locking protocol. Never retire the only old log before a valid checkpoint is safely published under the real storage contract.

**Check:** When may the old log be truncated?

1. Before writing the snapshot to save space
2. After the covering checkpoint is durably published

<details><summary>Answer</summary>

After the covering checkpoint is durably published. Recovery needs at least one complete surviving representation of every acknowledged change.

</details>

**Try:** Edit the example in Browser Linux.  In Browser Linux run make example EXAMPLE=maintenance-2 KEEP_FILES=1. Read the Retained program files: path. On a first run in an absent .build/files/maintenance-2, run python3 tools/check_checkpoint_fixture.py .build/files/maintenance-2; on repeated runs use the exact printed directory instead. Expect PASS independent checkpoint bytes and WAL length. For an edited variant set value=17; choose Run edited source in Linux, expect checkpoint=17 applied_lsn=3 wal_bytes=0 wal_truncated=1; check the new printed directory with the independent checker and --value 17. Separately set retain_log=true; expect wal_bytes=7 wal_truncated=0; check that new directory with --wal-bytes 7 and the value used. Never edit the original retained files. Each retained launch creates an absent directory; ordinary non-retained runs use a new temporary directory.

**Extend the example:** For a separate future encoded-log and restart project, first define actual transaction records and a decoder, a consistent covering snapshot and explicit recovery-visible paths. Add independent restart expectations and actual supported interruption tests. Here the independent checker validates the SNP1 fixture and literal old-log bytes; controlled return failures do not prove recoverability or durability.

### References and help

Offline C manuals: run `python3 tools/man.py 3 printf` at the repository root, or use [the bundled manual reader](https://snowch.github.io/c-foundry/#/manual). Browser Linux also provides `man 3 printf` and `man -k keyword`.

- Course notes: write-ahead logging (included in the explanation above) — Compare logging, checkpoints, and durability assumptions with the bounded redo models.
- Course notes: integrity checks (included in the explanation above) — Compare structural checks with the invariants tested in the teaching database.

**Optional further reading (internet required):**

- [SQLite documentation: write-ahead logging](https://www.sqlite.org/wal.html)
- [SQLite documentation: integrity checks](https://www.sqlite.org/pragma.html#pragma_integrity_check)

**Use the documentation (optional):** What is the role of a checkpoint, and can active readers affect reclaiming log data?

<details><summary>Compare your answer</summary>

A checkpoint transfers eligible log changes toward the main database representation. A live reader can still need an older view, so reclaiming log/version data must respect the implementation’s reader rules.

</details>

Native source: `native/examples/maintenance-2/`. The command below builds that source and prints its output in the terminal. Run from the repository root:

```sh
make example EXAMPLE=maintenance-2 KEEP_FILES=1 RUN_ONLY=1
```

Remove RUN_ONLY=1 to compare the starter with its original output.

