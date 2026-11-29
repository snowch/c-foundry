#include "tx.h"
#include <string.h>

bool insert_row(Table *t,Row row) {
  if(!row.id||!row.name[0]||!memchr(row.name,0,sizeof row.name)||t->count>=TABLE_CAP)return false;
  for(size_t i=0;i<t->count;++i)if(t->rows[i].id==row.id)return false;
  t->rows[t->count++]=row;return true;
}
bool begin(Transaction *tx,Database *db) {
  if(tx->active||db->writer)return false;
  tx->working=db->live;tx->db=db;tx->active=true;
  db->writer=tx;return true;
}
static bool owns(const Transaction *tx) {
  return tx->active&&tx->db&&tx->db->writer==tx;
}
bool update(Transaction *tx,uint32_t id,uint32_t score) {
  if(!owns(tx))return false;
  for(size_t i=0;i<tx->working.count;++i)if(tx->working.rows[i].id==id){
    tx->working.rows[i].score=score;return true;
  }
  return false;
}
bool commit(Transaction *tx) {
  if(!owns(tx))return false;
  tx->db->live=tx->working;
  tx->db->writer=NULL;tx->db=NULL;tx->active=false;
  return true;
}
void rollback(Transaction *tx) {
  if(owns(tx))tx->db->writer=NULL;
  tx->db=NULL;tx->active=false;
}
