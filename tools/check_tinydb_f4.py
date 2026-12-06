#!/usr/bin/env python3
"""Isolated learner/reference F4 and safe wrong-result controls."""
import argparse,os,shutil,subprocess,tempfile
from pathlib import Path
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--compiler',default='gcc');args=parser.parse_args()
root=Path(__file__).resolve().parent.parent
source=root/'native/projects/tinydb'
modules=('table','query','persistence','pager','index','planner','recovery','app','column','analytics','operators','transaction','coordinator','versions','journal')
original={n:(source/(n+'.c')).read_bytes() for n in modules}
with tempfile.TemporaryDirectory(prefix='tinydb-f4-learner-') as tmp:
    work=Path(tmp);shutil.copy2(root/'Makefile',work/'Makefile');(work/'tools').mkdir()
    for name in ('project.py','project_profile.py'):shutil.copy2(root/'tools'/name,work/'tools'/name)
    project=work/'native/projects/tinydb';shutil.copytree(source,project)
    edited={}
    for n in modules:
        ref='column-portable' if n=='column' else n
        edited[n]='/* isolated learner edit */\n'+(source/'.reference'/(ref+'.c')).read_text()
        if n not in ('versions','journal'):(project/(n+'.c')).write_text(edited[n])
    def run(target,passed):
        r=subprocess.run(['make','project','PROJECT='+target,'CC='+args.compiler],cwd=work,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=120)
        assert (r.returncode==0)==passed and ('PASS' if passed else 'FAIL line ') in r.stdout,r.stdout
        if passed:print(r.stdout.strip())
    run('tinydb-versions',False)
    (project/'versions.c').write_text(edited['versions']);run('tinydb-versions',True)
    run('tinydb-journal',False)
    (project/'journal.c').write_text(edited['journal']);run('tinydb-journal',True)
    if os.name=='posix':run('tinydb-journal-owner',True)
    controls=[
      ('versions','entries[removed].generation<horizon','entries[removed].generation<=horizon'),
      ('versions','s->last_token+1','1'),
      ('versions','if(candidate.count==DB_VERSION_CAPACITY) return vs(VERSION_FULL);','if(candidate.count==DB_VERSION_CAPACITY) { *s=candidate; return vs(VERSION_FULL); }'),
      ('journal','header(b,&n,5,id);','header(b,&n,4,id);'),
      ('journal','if(recover!=DB_RECOVERY_OK||result.stop_offset!=s->length)','if(result.stop_offset!=s->length)'),
      ('journal','if(!same_rows(&readback,&replay))return js(JOURNAL_MISMATCH);','if(false && !same_rows(&readback,&replay))return js(JOURNAL_MISMATCH);'),
      ('journal','if(file!=FILE_OK)return (DbJournalStatus){.code=JOURNAL_SAVE,.file_status=file};','if(file!=FILE_OK){s->length=4;return (DbJournalStatus){.code=JOURNAL_SAVE,.file_status=file};}'),
    ]
    for name,a,b in controls:
        code=edited[name];assert code.count(a)==1,(name,a)
        (project/(name+'.c')).write_text(code.replace(a,b,1))
        run('tinydb-'+name,False)
        (project/(name+'.c')).write_text(code)
        print('PASS rejected F4 control:',a)
    assert all((source/(n+'.c')).read_bytes()==original[n] for n in modules)
print('PASS actual isolated learner F4 and preserved original sources')
