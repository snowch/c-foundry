#include "portable.h"
#include <stdio.h>
#include <inttypes.h>
#include <string.h>

int main(void) {
    PortTable table; memset(&table, 0, sizeof table);
    table.count = 2; table.rows[0].id = 1; table.rows[0].score = 90;
    table.rows[1].id = 2; table.rows[1].score = 80;
    strcpy(table.rows[0].name, "Ada"); strcpy(table.rows[1].name, "Grace");
    unsigned char bytes[PORT_BYTES]; size_t size = 0;
    if (!port_encode(&table, bytes, sizeof bytes, &size) || !port_write_new("audit-output.tdb", bytes, size)) return 1;
    unsigned char readback[PORT_BYTES]; size_t read_size = 0; PortTable restored; memset(&restored, 0, sizeof restored);
    if (!port_read("audit-output.tdb", readback, sizeof readback, &read_size) ||
        read_size != size || memcmp(readback, bytes, size) != 0 ||
        !port_decode(readback, read_size, &restored)) return 1;
    bool same = restored.count == table.count;
    for (size_t i = 0; same && i < table.count; ++i)
        same = restored.rows[i].id == table.rows[i].id &&
            strcmp(restored.rows[i].name, table.rows[i].name) == 0 &&
            restored.rows[i].score == table.rows[i].score;
    printf("rows=%zu bytes=%zu score=%" PRIu32 " readback=%d\n", table.count, size, table.rows[0].score, same);
    return 0;
}
