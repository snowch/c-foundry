#!/usr/bin/env python3
"""Independent cumulative portable transaction and POSIX owner acceptance."""
import argparse
from pathlib import Path
import shlex
import shutil
import subprocess
import tempfile

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler',default='gcc')
parser.add_argument('--sanitize',action='store_true')
args=parser.parse_args()
root=Path(__file__).resolve().parent.parent
project=root/'native/projects/tinydb'
names=('table','query','persistence','pager','index','planner','recovery','app','column','analytics','operators','transaction','coordinator')
starters={n:(project/(n+'.c')).read_bytes() for n in names}
edited={n:'/* isolated learner edit */\n'+(project/'.reference'/(n+'.c')).read_text() for n in names}
pure=(project/'.reference/column-portable.c').read_text()
flags=['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1','-g']
if args.sanitize:flags+=['-fsanitize=address,undefined','-fno-omit-frame-pointer']

def passed(result,chapter):
    assert result.returncode==0 and f'PASS TinyDB checkpoint {chapter}' in result.stdout,result.stdout
def rejected(result):
    assert result.returncode!=0 and 'FAIL line ' in result.stdout,result.stdout

with tempfile.TemporaryDirectory(prefix='c-foundry-f3-') as tmp:
    work=Path(tmp)
    for p in project.glob('*.h'):shutil.copy2(p,work/p.name)
    for n in ('transaction-tests.c','coordinator-tests.c','coordinator-test-adapter.c'):
        shutil.copy2(project/n,work/n)
    def put(name,source):(work/(name+'.c')).write_text(source)
    for n,source in edited.items():put(n,source)
    def run(coordinator,portable=False):
        sources=[n+'.c' for n in names[:-1]]
        if coordinator:sources+=['coordinator-test-adapter.c','coordinator-tests.c']
        else:sources+=['transaction-tests.c']
        subprocess.run(shlex.split(args.compiler)+flags+(['-pthread'] if coordinator else [])+
                       (['-DDB_COLUMN_FORCE_PORTABLE'] if portable else [])+
                       ['-I',str(work)]+sources+['-o','test'],cwd=work,check=True,timeout=60)
        return subprocess.run([str(work/'test')],cwd=work,text=True,stdout=subprocess.PIPE,
                              stderr=subprocess.STDOUT,timeout=30)
    passed(run(False),12);passed(run(True),13)
    passed(run(False,True),12);passed(run(True,True),13)
    put('column',pure);passed(run(False),12);passed(run(True),13)
    for n in ('app','column','analytics','operators','transaction'):
        put(n,starters[n].decode());rejected(run(False));put(n,pure if n=='column' else edited[n])
        print('PASS unfinished actual transaction dependency:',n)
    put('coordinator',starters['coordinator'].decode());rejected(run(True));put('coordinator',edited['coordinator'])
    print('PASS unfinished coordinator')
    tx_controls=(
        ('publish after first operation','if (status != DB_OK) return status;\n    }',
         'if (status != DB_OK) return status;\n        state->app=candidate;\n    }'),
        ('generation skips one','state->generation + 1','state->generation + 2'),
        ('stale snapshot generation','{state->app, state->generation}','{state->app, 0}'),
        ('ignore failed operation','if (status != DB_OK) return status;\n    }',
         '(void)status;\n    }'),
        ('ignored delete fields treated as invalid','if (op->kind == DB_TXN_DELETE)\n            status',
         'if (op->kind == DB_TXN_DELETE && op->score!=0) return DB_INVALID;\n        if (op->kind == DB_TXN_DELETE)\n            status'),
        ('partial success output on rejection','if (status != DB_OK) return status;\n    }',
         'if (status != DB_OK) { *success_generation=0; return status; }\n    }')
    )
    c_controls=(
        ('request not copied','slot->request=*request;','slot->request=(DbTransaction){0};'),
        ('wrong execution order','size_t index = c->fifo[c->head];\n        c->head = (c->head+1)%DB_COORD_CAPACITY;',
         'size_t index = c->fifo[(c->head+c->queued-1)%DB_COORD_CAPACITY];'),
        ('premature capacity rejection','c->reserved == DB_COORD_CAPACITY','c->reserved == DB_COORD_CAPACITY-1'),
        ('wrong ticket','slot->ticket=c->last_ticket;','slot->ticket=c->last_ticket+1;'),
        ('reply collectable repeatedly','slot->state=SLOT_FREE;','slot->state=SLOT_DONE;'),
        ('forget close admission','if (c->closed) return unlock(c,cs(COORD_CLOSED));','if (c->closed) return unlock(c,cs(COORD_FULL));'),
        ('wrong generation on snapshot','DbStatus status = db_txn_snapshot(&c->state,out);','DbStatus status = db_txn_snapshot(&c->state,out); if(status==DB_OK)out->generation=0;'),
        ('forget shard offset','base+part->indices[i]','part->indices[i]'),
        ('forget mask base','out->masks[base/DB_COLUMN_LANES+i]','out->masks[i]'),
        ('skip second shard','append(&result.analytics,&run->jobs[1].result,cut);','/* second result omitted */'),
        ('wrong sum','out->sum+=part->sum;','out->sum+=part->sum+1;'),
        ('wrong empty extrema','if(part->has_rows) {','if(part->has_rows || !part->has_rows) {'),
        ('misreport path','result.used_two_jobs=true;','result.used_two_jobs=false;'),
        ('forget worker mode','job->lo=lo;job->hi=hi;job->mode=mode;','job->lo=lo;job->hi=hi;job->mode=mode==DB_COLUMN_AUTO?DB_COLUMN_PORTABLE:mode;'),
        ('partial publication after failed second create','if(second) {free(run);return syserr(second);}',
         'if(second) {*out=result;free(run);return syserr(second);}')
    )
    for n,controls,coord in [('transaction',tx_controls,False),('coordinator',c_controls,True)]:
        source=edited[n]
        for label,a,b in controls:
            assert source.count(a)==1,label
            put(n,source.replace(a,b,1))
            rejected(run(coord))
            print('PASS rejected safe '+n+' control:',label)
        put(n,source)
    passed(run(False),12);passed(run(True),13)

# Exercise actual ordinary project targets in a disposable tree. The selected
# prior learner files are edited copies; no source in the real tree changes.
with tempfile.TemporaryDirectory(prefix='c-foundry-f3-learner-') as tmp:
    work=Path(tmp);shutil.copy2(root/'Makefile',work/'Makefile');(work/'tools').mkdir()
    for n in ('project.py','project_profile.py'):shutil.copy2(root/'tools'/n,work/'tools'/n)
    folder=work/'native/projects/tinydb';shutil.copytree(project,folder)
    for n in names[:-2]:(folder/(n+'.c')).write_text(pure if n=='column' else edited[n])
    for n,chapter in [('transaction',12),('coordinator',13)]:
        cmd=['make','project','PROJECT=tinydb-'+n,'CC='+args.compiler]+(['SANITIZE=1'] if args.sanitize else [])
        def ordinary():return subprocess.run(cmd,cwd=work,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=120)
        rejected(ordinary())
        (folder/(n+'.c')).write_text(edited[n])
        result=ordinary();passed(result,chapter)
        assert (folder/(n+'.c')).read_text()==edited[n]
        print(result.stdout.strip())
    assert all((project/(n+'.c')).read_bytes()==starters[n] for n in names)
print('PASS actual edited transaction and coordinator project targets; all prior learner sources preserved')
