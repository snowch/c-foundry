/* Actual native TinyDB SQL/owner/transaction snapshot integration. CPU-only. */
#include "gpu-group.h"
#include "coordinator.h"
#include <stdio.h>
#include <stdlib.h>
#define CHECK(e) do { if (!(e)) { fprintf(stderr, "GROUP OWNER FAIL:%d: %s\n", \
                                    __LINE__, #e); return EXIT_FAILURE; } } while (0)
int main(void) {
    DbApp app;
    db_app_init(&app);
    const int ids[] = {30,10,50,20,40,60,70,80,90};
    const int scores[] = {90,20,90,0,100,80,79,85,80};
    for (size_t i = 0; i < sizeof ids / sizeof ids[0]; ++i) {
        char sql[96];
        int n = snprintf(sql, sizeof sql, "INSERT INTO people VALUES (%d, 'row', %d);",
                         ids[i], scores[i]);
        CHECK(n > 0 && (size_t)n < sizeof sql);
        CHECK(db_app_sql(&app, sql, NULL) == DB_OK);
    }
    DbCoordinator *owner = NULL;
    CHECK(db_coordinator_create(&app, 8, &owner).code == COORD_OK);
    CHECK(db_coordinator_start(owner).code == COORD_OK);
    DbOwnedSnapshot old = {0}, fresh = {0};
    CHECK(db_coordinator_snapshot(owner, &old).code == COORD_OK && old.generation == 0);
    DbColumnSnapshot old_column = {0};
    CHECK(db_column_snapshot(&old.app.table, &old_column) == DB_OK);
    DbTransaction request = {.count=1,.ops={{.kind=DB_TXN_UPDATE,.id=10,
                                          .name="changed",.score=88}}};
    uintmax_t ticket = 0;
    CHECK(db_coordinator_offer(owner, &request, &ticket).code == COORD_OK);
    DbCoordReply reply = {0};
    CHECK(db_coordinator_collect(owner, ticket, true, &reply).code == COORD_OK);
    CHECK(reply.status == DB_OK && reply.generation == 1 && reply.ticket == ticket);
    CHECK(db_coordinator_snapshot(owner, &fresh).code == COORD_OK && fresh.generation == 1);
    CHECK(db_coordinator_close(owner).code == COORD_OK);
    CHECK(db_coordinator_join(owner).code == COORD_OK);
    CHECK(db_coordinator_destroy(&owner).code == COORD_OK && !owner);
    DbGpuGroupResult r = {0};
    CHECK(db_gpu_group(&old_column, DB_GPU_CPU_C, &r) == DB_GPU_OK);
    CHECK(r.backend == DB_GPU_CPU_C && !r.dispatched);
    CHECK(r.bands[0].count == 2 && r.bands[0].sum == 20 &&
          r.bands[0].min == 0 && r.bands[0].max == 20 && r.bands[0].has_rows);
    CHECK(r.bands[0].ids[0] == 10 && r.bands[0].ids[1] == 20);
    CHECK(r.bands[1].count == 1 && r.bands[1].ids[0] == 70 && r.bands[1].sum == 79);
    CHECK(r.bands[2].count == 6 && r.bands[2].sum == 525);
    const int before[] = {30,50,40,60,80,90};
    for (size_t i = 0; i < 6; ++i) CHECK(r.bands[2].ids[i] == before[i]);
    CHECK(db_app_gpu_group(&fresh.app, DB_GPU_CPU_C, &r) == DB_GPU_OK);
    CHECK(r.bands[0].count == 1 && r.bands[0].ids[0] == 20 &&
          r.bands[0].indices[0] == 3 && r.bands[0].sum == 0 && r.bands[0].has_rows);
    CHECK(r.bands[1].count == 1 && r.bands[1].sum == 79);
    CHECK(r.bands[2].count == 7 && r.bands[2].sum == 613);
    const int after[] = {30,10,50,40,60,80,90};
    const size_t positions[] = {0,1,2,4,5,7,8};
    for (size_t i = 0; i < 7; ++i) {
        CHECK(r.bands[2].ids[i] == after[i]);
        CHECK(r.bands[2].indices[i] == positions[i]);
    }
    CHECK(old.app.table.rows[1].score == 20 && old.generation == 0);
    CHECK(fresh.app.table.rows[1].score == 88 && fresh.generation == 1);
    CHECK(app.table.rows[1].score == 20);
    puts("PASS TinyDB grouped actual CPU owner snapshots (generations 0, 1)");
    return EXIT_SUCCESS;
}
