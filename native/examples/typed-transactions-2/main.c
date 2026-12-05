#include "../../projects/tinydb/transaction.h"
#include <stdio.h>
#include <inttypes.h>
static DbApp fixture(void) {
    DbApp a;db_app_init(&a);
    if(db_insert(&a.table,30,"Ada",90)!=DB_OK ||
       db_insert(&a.table,10,"Lin",80)!=DB_OK ||
       db_insert(&a.table,50,"Eve",70)!=DB_OK) { a.table.count=0; }
    return a;
}
int main(void) {
    DbApp a=fixture();DbVersionedApp live={0};
    if(db_versioned_init(&a,&live)!=DB_OK)return 1;
    DbTransaction request={.count=2,.ops={{DB_TXN_UPDATE,30,"Ada",91},{DB_TXN_INSERT,10,"Bo",88}}};
    uintmax_t success=77;
    DbStatus status=db_txn_apply(&live,&request,&success);
    printf("duplicate=%d success=%d generation=%" PRIuMAX " score30=%d count=%zu output=%" PRIuMAX "\n",
           status==DB_DUPLICATE,status==DB_OK,live.generation,live.app.table.rows[0].score,live.app.table.count,success);
}
