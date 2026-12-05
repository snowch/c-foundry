#!/usr/bin/env python3
"""Isolated checkpoint 11 learner/reference and wrong-result verification."""
import argparse
from pathlib import Path
import shlex
import shutil
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--sanitize', action='store_true')
args = parser.parse_args()
root = Path(__file__).resolve().parent.parent
project = root / 'native/projects/tinydb'
names = ('table','query','persistence','pager','index','planner','recovery','app','column','analytics','operators')
starters = {name: (project / (name+'.c')).read_bytes() for name in names}
edited = {name: '/* isolated learner edit */\n' + (project/'.reference'/(name+'.c')).read_text() for name in names}
portable = (project/'.reference/column-portable.c').read_text()
flags = ['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1','-g']
if args.sanitize:
    flags += ['-fsanitize=address,undefined','-fno-omit-frame-pointer']

def passed(result):
    assert result.returncode == 0 and 'PASS TinyDB checkpoint 11' in result.stdout, result.stdout

def rejected(result):
    assert result.returncode != 0 and 'FAIL line ' in result.stdout, result.stdout

with tempfile.TemporaryDirectory(prefix='c-foundry-operators-') as tmp:
    work = Path(tmp)
    for path in project.glob('*.h'):
        shutil.copy2(path,work/path.name)
    for name in ('operators-tests.c','operators-app-observer.c','operators-analytics-adapter.c'):
        shutil.copy2(project/name,work/name)
    def put(name, source):
        (work/(name+'.c')).write_text(source)
    for name, source in edited.items():
        put(name,source)
    def run():
        sources = [{'app':'operators-app-observer.c','analytics':'operators-analytics-adapter.c'}.get(name,name+'.c') for name in names]
        subprocess.run(shlex.split(args.compiler)+flags+['-I',str(work)]+sources+
                       ['operators-tests.c','-o','test'],cwd=work,check=True,timeout=60)
        return subprocess.run([str(work/'test')],cwd=work,text=True,stdout=subprocess.PIPE,
                              stderr=subprocess.STDOUT,timeout=30)
    passed(run())
    put('column',portable)
    passed(run())
    for name in ('app','analytics','operators'):
        put(name,starters[name].decode())
        rejected(run())
        put(name,edited[name])
        print('PASS unfinished selected module:',name)
    source=edited['operators']
    controls=(
        ('exclusive score upper edge','row.score<=spec->score_hi','row.score<spec->score_hi'),
        ('exclusive ID upper edge','row.id<=spec->id_hi','row.id<spec->id_hi'),
        ('stale copied name','DbRow row=app->table.rows[index];','DbRow row=app->table.rows[index]; row.name[0]=\'Z\';'),
        ('wrong canonical order','sort_ids(&result.rows);','if (!result.rows.count) sort_ids(&result.rows);'),
        ('wrong AUTO tie','result.id_estimate<=result.score_estimate','result.id_estimate<result.score_estimate'),
        ('wrong candidate count','result.first_candidates=scores.count;','result.first_candidates=0;'),
        ('wrong forwarded ID method','spec->id_hi,spec->id_mode,&range','spec->id_hi,DB_PLAN_AUTO,&range'),
        ('wrong score status','return select_error(SELECT_ANALYTICS,status);','return select_error(SELECT_ANALYTICS,DB_INVALID);'),
        ('partial selection publication','if (status!=DB_OK) return select_error(SELECT_ANALYTICS,status);','if (status!=DB_OK) { *out=result; return select_error(SELECT_ANALYTICS,status); }'),
        ('omits repeated left matches','x<end_i;++x','x<end_i && x==i;++x'),
        ('omits last right match','y<end_j;++y','y+1<end_j;++y'),
        ('noncanonical merge pair order','sort_pairs(&result);\n    } else {','if (!result.count) sort_pairs(&result);\n    } else {'),
        ('noncanonical hash pair order','sort_pairs(&result);\n    }\n    *out=result;','if (!result.count) sort_pairs(&result);\n    }\n    *out=result;'),
        ('misreports run comparisons','++result.run_comparisons;','result.run_comparisons+=2;'),
        ('hash collision treated as match','row.score==r.rows.rows[k].score','row.score%DB_JOIN_BUCKETS==r.rows.rows[k].score%DB_JOIN_BUCKETS'),
        ('hash drops previous bucket chain','next[k]=head[bucket];','next[k]=none;'),
        ('hash misreports probes','++result.hash_probe_comparisons;','result.hash_probe_comparisons+=2;'),
        ('hash misreports workspace','sizeof head+sizeof next','sizeof head'),
        ('partial join publication','if (status.phase!=SELECT_DONE) return (DbJoinStatus){JOIN_RIGHT,status};',
         'if (status.phase!=SELECT_DONE) { *out=(DbJoinResult){0}; return (DbJoinStatus){JOIN_RIGHT,status}; }'),
    )
    for label,old,new in controls:
        assert source.count(old)==1,label
        put('operators',source.replace(old,new,1))
        rejected(run())
        print('PASS rejected operators control:',label)
    put('operators',source)
    passed(run())

# Run the documented project command against the actual selected learner modules.
# Earlier modules represent a completed isolated learner journey, never overwrite
# the user's originals. A pure portable column solution is sufficient.
with tempfile.TemporaryDirectory(prefix='c-foundry-operators-learner-') as tmp:
    work=Path(tmp)
    shutil.copy2(root/'Makefile',work/'Makefile')
    (work/'tools').mkdir()
    for name in ('project.py','project_profile.py'):
        shutil.copy2(root/'tools'/name,work/'tools'/name)
    folder=work/'native/projects/tinydb'
    shutil.copytree(project,folder)
    for name,source in edited.items():
        if name != 'operators':
            (folder/(name+'.c')).write_text(portable if name=='column' else source)
    cmd=['make','project','PROJECT=tinydb-operators','CC='+args.compiler]+(['SANITIZE=1'] if args.sanitize else [])
    def run_project():
        return subprocess.run(cmd,cwd=work,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=120)
    rejected(run_project())
    (folder/'operators.c').write_text(edited['operators'])
    result=run_project()
    passed(result)
    assert (folder/'operators.c').read_text()==edited['operators']
    assert all((project/(name+'.c')).read_bytes()==starters[name] for name in names)
    print(result.stdout.strip())
print('PASS isolated edited eleven-module learner project, actual collaborators, row/pair oracle and wrong-result controls')
