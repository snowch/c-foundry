#!/usr/bin/env python3
"""Local negative/positive archive-oracle controls only, never pilot inputs."""
import archive,sys,tempfile,pathlib,tarfile,io,hashlib
BUNDLE,FINAL=sys.argv[1:3]
def reject(name,fn):
    try:fn()
    except (ValueError,tarfile.TarError,EOFError,FileNotFoundError) as e:
        print('REJECT',name,str(e)[:180]);return
    raise AssertionError('Unexpected accept: '+name)
m=archive.manifest(BUNDLE,16,FINAL,allow_generated=True)
print('PASS historical actual complete archive exact canonical source lineage',len(m['files']),m['archive'],m['state'])
reject('actual full historical artifact as source-only predecessor',lambda:archive.manifest(BUNDLE,3,FINAL))
reject('actual full historical artifact at wrong prefix even in diagnostic mode',lambda:archive.manifest(BUNDLE,3,FINAL,allow_generated=True))
with tempfile.TemporaryDirectory(dir='/dev/shm') as d:
    file=pathlib.Path(d)/'control-fixture.tar.gz'; exp=archive.expected(BUNDLE,3)
    def tar(f,duplicate=False,link=False):
        with tarfile.open(file,'w:gz',compresslevel=1) as t:
            for n,b in f.items():
                i=tarfile.TarInfo('c-foundry/'+n);i.size=len(b);t.addfile(i,io.BytesIO(b))
            if duplicate:
                n,b=next(iter(f.items()));i=tarfile.TarInfo('c-foundry/'+n);i.size=len(b);t.addfile(i,io.BytesIO(b))
            if link:
                i=tarfile.TarInfo('c-foundry/invalid');i.type=tarfile.SYMTYPE;i.linkname='native/projects/tinydb/table.c';t.addfile(i)
    tar(exp); m=archive.manifest(BUNDLE,3,file)
    print('PASS synthetic archive-validator fixture only (NOT a guest export)',m['state'])
    starter=archive.expected(BUNDLE,0);future=archive.expected(BUNDLE,4)
    root=archive.ROOT
    for name,data in [
       ('missing predecessor module',{k:v for k,v in exp.items() if k!=root+'table.c'}),
       ('predecessor still untouched starter',{**exp,root+'table.c':starter[root+'table.c']}),
       ('predecessor substituted bare reference',{**exp,root+'table.c':exp[root+'.reference/table.c']}),
       ('post-prefix source pre-edited',{**exp,root+'pager.c':future[root+'pager.c']}),
       ('wrong immutable test bytes',{**exp,root+'tests.c':b'not the original checks'}),
       ('prebuilt result added',{**exp,'.build/projects/tinydb/student/tests':b'old binary'}),
       ('unknown archive member',{**exp,'../escape':b'x'}),
    ]:
        tar(data);reject(name,lambda:archive.manifest(BUNDLE,3,file))
    tar(exp,duplicate=True);reject('duplicate member',lambda:archive.manifest(BUNDLE,3,file))
    tar(exp,link=True);reject('symlink',lambda:archive.manifest(BUNDLE,3,file))
    file.unlink();reject('missing archive',lambda:archive.manifest(BUNDLE,3,file))
print('PASS archive controls only; no new guest archive/result')
