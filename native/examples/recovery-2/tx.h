#ifndef TX_H
#define TX_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
enum { TABLE_CAP=8 };
typedef struct { uint32_t id;char name[32];uint32_t score; } Row;
typedef struct { Row rows[TABLE_CAP];size_t count; } Table;
typedef struct Transaction Transaction;
typedef struct { Table live;Transaction *writer; } Database;
struct Transaction { Table working;Database *db;bool active; };
bool insert_row(Table *t,Row row);
bool begin(Transaction *tx,Database *db);
bool update(Transaction *tx,uint32_t id,uint32_t score);
bool commit(Transaction *tx);
void rollback(Transaction *tx);
#endif
