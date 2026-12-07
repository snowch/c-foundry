#!/usr/bin/env python3
"""Exact source-only archive oracle for the optional learner-range pilot.
Never extracts or creates production archives. Browser guest creates them."""
import hashlib,json,sys,tarfile,posixpath,os
import pathlib
SHA=lambda b:hashlib.sha256(b).hexdigest()

MODULES=['table','query','persistence','pager','index','planner','recovery','app','column','analytics','operators','transaction','coordinator','versions','journal','service']
ROOT='native/projects/tinydb/'
COUNTER='#include <stdio.h>\n/* café 漢字 $(touch /tmp/SHOULD_NOT_EXIST) */\nint main(void) { puts("C self-hosted source!"); return 0; }\n'.encode()
def require(x,msg):
    if not x: raise ValueError(msg)
def read_archive(file):
    files={}; dirs=set(); members=set()
    with tarfile.open(file,'r:gz') as tar:
        for a in tar:
            name=a.name
            require(name=='c-foundry' or name.startswith('c-foundry/'),'wrong archive root')
            require(name==posixpath.normpath(name) and name not in members,'unsafe/duplicate member '+name)
            members.add(name)
            n=name.removeprefix('c-foundry/')
            if a.isdir():
                dirs.add(n);continue
            require(a.isfile() and name!='c-foundry','nonregular member '+name)
            files[n]=tar.extractfile(a).read()
    allowed={'c-foundry'}
    for name in files:
        p=posixpath.dirname(name)
        while p:
            allowed.add(p);p=posixpath.dirname(p)
    require(dirs<=allowed,'unknown/generated directories')
    return files
def expected(bundle,prefix):
    require(-1<=prefix<=16,'invalid prefix')
    # The actual integrated checkout and site producer bind the current
    # canonical bytes. Only the reviewed source inventory/plan is fixed.
    identity=json.loads(os.environ['LEARNER_IDENTITY_JSON'])
    require(SHA(pathlib.Path(bundle).read_bytes())==identity['bundle_sha256'],'wrong current canonical source bundle')
    f=read_archive(bundle)
    require(SHA(('\n'.join(sorted(f))+'\n').encode())==identity['inventory_sha256'],'unreviewed current canonical source inventory')
    if prefix==-1: return f # pristine NEW guest, before bootstrap source edit
    f['native/demos/counter.c']=COUNTER
    for name in MODULES[:prefix]:
        ref='column-portable' if name=='column' else name
        comment='checkpoint' if name=='table' else name
        f[ROOT+name+'.c']=f[ROOT+'.reference/'+ref+'.c']+f'\n/* {comment} verification edit */\n'.encode()
    return f
def digest(files):
    return SHA(''.join(k+'\n'+SHA(v)+'\n' for k,v in sorted(files.items())).encode())
def manifest(bundle,prefix,archive=None):
    exp=expected(bundle,prefix)
    if archive:
        actual=read_archive(archive)
        require(actual.keys()==exp.keys(), 'wrong/missing/extra files: '+str(sorted(actual.keys()^exp.keys())[:12]))
        for k,v in exp.items(): require(v==actual[k],'wrong exact file bytes: '+k)
    return dict(prefix=prefix,state=digest(exp),files={k:SHA(v) for k,v in exp.items()},
                **({'archive':SHA(pathlib.Path(archive).read_bytes())} if archive else {}))
if __name__=='__main__':
    bundle,num,*rest=sys.argv[1:]
    require(len(rest)<=1,"Unexpected source-only archive argument")
    print(json.dumps(manifest(bundle,int(num),rest[0] if rest else None),sort_keys=True))
