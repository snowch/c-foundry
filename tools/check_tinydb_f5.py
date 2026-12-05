#!/usr/bin/env python3
"""Actual isolated 16-module learner, portable codec and local service negative controls."""
import argparse,os,shlex,shutil,subprocess,tempfile
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--compiler',default='gcc');p.add_argument('--sanitize',action='store_true');args=p.parse_args()
root=Path(__file__).resolve().parent.parent
project=root/'native/projects/tinydb'
names=('table','query','persistence','pager','index','planner','recovery','app','column','analytics','operators','transaction','coordinator','versions','journal','service')
original={name:(project/(name+'.c')).read_bytes() for name in names}
flags=['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1','-g']
if args.sanitize:flags+=['-fsanitize=address,undefined','-fno-omit-frame-pointer']
with tempfile.TemporaryDirectory(prefix='tinydb-f5-') as tmp:
    work=Path(tmp);shutil.copy2(root/'Makefile',work/'Makefile');(work/'tools').mkdir()
    for name in ('project.py','project_profile.py'):shutil.copy2(root/'tools'/name,work/'tools'/name)
    dest=work/'native/projects/tinydb';shutil.copytree(project,dest)
    for name in names[:-1]:
        ref='column-portable' if name=='column' else name
        (dest/(name+'.c')).write_text('/* isolated learner edit */\n'+(project/'.reference'/(ref+'.c')).read_text())
    edited='/* isolated learner edit */\n'+(project/'.reference/service.c').read_text()
    def run(passed):
        cmd=['make','project','PROJECT=tinydb-service','CC='+args.compiler]
        if args.sanitize:cmd+=['SANITIZE=1']
        r=subprocess.run(cmd,cwd=work,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=30)
        assert (r.returncode==0)==passed and ('PASS TinyDB checkpoint 16' if passed else 'FAIL line ') in r.stdout,r.stdout
        if passed:print(r.stdout.strip())
    def portable():
        binary=work/'codec'
        subprocess.run(shlex.split(args.compiler)+flags+['-I',str(dest),str(dest/'service.c'),str(dest/'service-tests.c'),'-o',str(binary)],check=True)
        r=subprocess.run([str(binary)],cwd=work,text=True,capture_output=True,check=True,timeout=10)
        assert 'PASS TinyDB portable service' in r.stdout,r.stdout
        print(r.stdout.strip())
    if os.name=='posix':run(False)
    (dest/'service.c').write_text(edited);portable()
    if os.name=='posix':
        run(True)
        # Safe wrong-result mutations on complete small local fixtures; never
        # mutate bounds into unsafe memory accesses or contact external peers.
        controls=[
            ('p.bytes[4]=(unsigned char)id;','p.bytes[4]=(unsigned char)(id+1);'),
            ('p.bytes[5]=(unsigned char)r->row.score;','p.bytes[5]=(unsigned char)(r->row.score+1);'),
            ('p.bytes[6]=(unsigned char)n;','p.bytes[6]=(unsigned char)(n+1);'),
            ('p->bytes[0]>WIRE_ERROR','p->bytes[0]>=WIRE_ERROR'),
            ('d->used?FRAME_TRUNCATED:FRAME_EOF','d->used?FRAME_EOF:FRAME_EOF'),
            ('case DB_DUPLICATE:return WIRE_DUPLICATE','case DB_DUPLICATE:return WIRE_INVALID'),
            ('s.code==JOURNAL_FULL||s.code==JOURNAL_EXHAUSTED','s.code==JOURNAL_EXHAUSTED'),
            ('if(s.code==JOURNAL_OK)return WIRE_INSERT_OK;','if(s.code==JOURNAL_OK)return WIRE_INVALID;'),
            ('result.code=db_wire(db_execute(&snapshot.app.table,&query,&result.row),WIRE_SELECT_OK);','{result.code=db_wire(db_execute(&snapshot.app.table,&query,&result.row),WIRE_SELECT_OK);if(result.code==WIRE_SELECT_OK)result.row.score=0;}'),
            ('++r->responses;','r->responses+=2;'),
        ]
        for a,b in controls:
            assert edited.count(a)==1,a
            (dest/'service.c').write_text(edited.replace(a,b,1));run(False);print('PASS rejected safe service control:',a)
        (dest/'service.c').write_text(edited)
    assert all((project/(name+'.c')).read_bytes()==original[name] for name in names)
print('PASS isolated learner/reference F5; original sixteen starters unchanged')
