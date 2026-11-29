/* Native Linux test-only wrappers: deterministic failure returns, not crashes. */
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>
#include <sys/types.h>
#include <unistd.h>
int __real_fsync(int);
int __real_rename(const char *, const char *);
int __real_ftruncate(int, off_t);
size_t __real_fwrite(const void *, size_t, size_t, FILE *);
int __real_fflush(FILE *);
static unsigned sync_calls,write_calls,flush_calls;
static int selected(const char *stage) {
    const char *wanted = getenv("CHECKPOINT_TEST_FAILURE");
    if (wanted && strcmp(wanted, stage) == 0) { errno = EIO; return 1; }
    return 0;
}
size_t __wrap_fwrite(const void *data,size_t size,size_t count,FILE *file) {
    static const char *const stages[]={"wal-write","temp-write"};
    unsigned index=write_calls++;
    if(index<sizeof stages/sizeof stages[0] && selected(stages[index])) return 0;
    return __real_fwrite(data,size,count,file);
}
int __wrap_fflush(FILE *file) {
    static const char *const stages[]={"wal-flush","temp-flush"};
    unsigned index=flush_calls++;
    if(index<sizeof stages/sizeof stages[0] && selected(stages[index])) return EOF;
    return __real_fflush(file);
}
int __wrap_fsync(int fd) {
    static const char *const stages[] = {"wal-initial-sync", "temp-sync",
                                         "directory-sync", "wal-final-sync"};
    unsigned index = sync_calls++;
    if (index < sizeof stages / sizeof stages[0] && selected(stages[index]))
        return -1;
    return __real_fsync(fd);
}
int __wrap_rename(const char *oldpath, const char *newpath) {
    if (selected("rename")) return -1;
    return __real_rename(oldpath, newpath);
}
int __wrap_ftruncate(int fd, off_t length) {
    if (selected("truncate")) return -1;
    return __real_ftruncate(fd, length);
}
