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
