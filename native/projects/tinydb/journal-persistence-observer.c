#include "journal-test-hooks.h"
#define db_save journal_real_save
#define db_load journal_real_load
#include <persistence.c>
#undef db_save
#undef db_load
static JournalFault current_fault;
static const char *target;
void journal_test_fault(JournalFault fault,const char *candidate){current_fault=fault;target=candidate;}
DbFileStatus db_save(const DbTable *table,const char *path){
    if(target&&path&&!strcmp(path,target)){
        if(current_fault==J_TEST_SAVE_PARTIAL){
            FILE *f=fopen(path,"wb");if(f){(void)fputc('P',f);(void)fclose(f);}return FILE_IO;
        }
        if(current_fault==J_TEST_SAVE_WRONG_ROW){
            DbTable wrong=*table; if(wrong.count)wrong.rows[0].score=(wrong.rows[0].score+1)%101;
            return journal_real_save(&wrong,path);
        }
    }
    return journal_real_save(table,path);
}
DbFileStatus db_load(DbTable *table,const char *path){
    if(target&&path&&!strcmp(path,target)&&current_fault==J_TEST_LOAD_FAIL)return FILE_IO;
    return journal_real_load(table,path);
}
