/* Native POSIX integration caller: actual TinyDB app/parser/owner/snapshot.
 * No GPU or owner simulation; CPU-only check, separate from CUDA qualification. */
#include "gpu.h"
#include "coordinator.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CHECK(e) do { if (!(e)) { fprintf(stderr,"OWNER FAIL:%d: %s\n",__LINE__,#e); \
                             exit(EXIT_FAILURE); } } while (0)
int main(void) {
    DbApp app;
    db_app_init(&app);
    const int ids[] = {30,10,50,20,40,60,70,80,90};
    const int scores[] = {90,20,90,0,100,80,79,85,80};
    for (size_t i = 0; i < sizeof ids / sizeof ids[0]; ++i) {
        char sql[96];
        int written = snprintf(sql, sizeof sql, "INSERT INTO people VALUES (%d, 'row', %d);",
                               ids[i], scores[i]);
        CHECK(written > 0 && (size_t)written < sizeof sql);
        CHECK(db_app_sql(&app, sql, NULL) == DB_OK);
    }
    DbCoordinator *owner = NULL;
    CHECK(db_coordinator_create(&app, 8, &owner).code == COORD_OK);
    CHECK(db_coordinator_start(owner).code == COORD_OK);
    DbOwnedSnapshot old = {0}, fresh = {0};
    CHECK(db_coordinator_snapshot(owner, &old).code == COORD_OK && old.generation == 0);
    DbColumnSnapshot old_column = {0};
    CHECK(db_column_snapshot(&old.app.table, &old_column) == DB_OK);
    DbTransaction request = {.count=1, .ops={{.kind=DB_TXN_UPDATE, .id=10,
                                             .name="changed", .score=88}}};
    uintmax_t ticket = 0;
    CHECK(db_coordinator_offer(owner, &request, &ticket).code == COORD_OK);
    DbCoordReply reply = {0};
    CHECK(db_coordinator_collect(owner, ticket, true, &reply).code == COORD_OK);
    CHECK(reply.status == DB_OK && reply.generation == 1 && reply.ticket == ticket);
    CHECK(db_coordinator_snapshot(owner, &fresh).code == COORD_OK && fresh.generation == 1);
    CHECK(db_coordinator_close(owner).code == COORD_OK);
    CHECK(db_coordinator_join(owner).code == COORD_OK);
    CHECK(db_coordinator_destroy(&owner).code == COORD_OK && !owner);

    /* The owned snapshot and columns survive destruction of the owner. */
    DbGpuResult r = {0};
    CHECK(db_gpu_analytics(&old_column, 80, 90, DB_GPU_CPU_C, &r) == DB_GPU_OK);
    CHECK(r.backend == DB_GPU_CPU_C && !r.dispatched);
    CHECK(r.analytics.count == 5 && r.analytics.sum == 425 &&
          r.analytics.min == 80 && r.analytics.max == 90 && r.analytics.has_rows);
    const int old_ids[] = {30,50,60,80,90};
    for (size_t i = 0; i < 5; ++i) CHECK(r.analytics.ids[i] == old_ids[i]);
    CHECK(r.analytics.masks[0] == 5 && r.analytics.masks[1] == 10 && r.analytics.masks[2] == 1);
    CHECK(old.app.table.rows[1].score == 20 && old.generation == 0);
    CHECK(db_app_gpu_analytics(&fresh.app, 80, 90, DB_GPU_CPU_C, &r) == DB_GPU_OK);
    CHECK(r.analytics.count == 6 && r.analytics.sum == 513 &&
          r.analytics.min == 80 && r.analytics.max == 90);
    const int fresh_ids[] = {30,10,50,60,80,90};
    for (size_t i = 0; i < 6; ++i) CHECK(r.analytics.ids[i] == fresh_ids[i]);
    CHECK(r.analytics.masks[0] == 7 && r.analytics.masks[1] == 10 && r.analytics.masks[2] == 1);
    CHECK(fresh.app.table.rows[1].score == 88 && fresh.generation == 1);
    CHECK(app.table.rows[1].score == 20); // owner's state was an independent copy
    puts("PASS TinyDB GPU extension native CPU owner snapshots (generations 0, 1)");
    return EXIT_SUCCESS;
}
