#include "versions.h"
/* TODO: validate and stage complete owned history, pin tokens and horizon. */
DbVersionStatus db_versions_init(const DbOwnedSnapshot *initial,uintmax_t limit,DbVersions *out) {(void)initial;(void)limit;(void)out;return (DbVersionStatus){VERSION_ARGUMENT,DB_INVALID};}
DbVersionStatus db_versions_apply(DbVersions *s,const DbTransaction *r,uintmax_t *g) {(void)s;(void)r;(void)g;return (DbVersionStatus){VERSION_ARGUMENT,DB_INVALID};}
DbVersionStatus db_versions_pin(DbVersions *s,DbPinHandle *out) {(void)s;(void)out;return (DbVersionStatus){VERSION_ARGUMENT,DB_INVALID};}
DbVersionStatus db_versions_read(const DbVersions *s,DbPinHandle h,DbOwnedSnapshot *out) {(void)s;(void)h;(void)out;return (DbVersionStatus){VERSION_ARGUMENT,DB_INVALID};}
DbVersionStatus db_versions_release(DbVersions *s,DbPinHandle h) {(void)s;(void)h;return (DbVersionStatus){VERSION_ARGUMENT,DB_INVALID};}
DbVersionStatus db_versions_reclaim(DbVersions *s,size_t *n) {(void)s;(void)n;return (DbVersionStatus){VERSION_ARGUMENT,DB_INVALID};}
DbVersionStatus db_versions_current(const DbVersions *s,DbOwnedSnapshot *out) {(void)s;(void)out;return (DbVersionStatus){VERSION_ARGUMENT,DB_INVALID};}
