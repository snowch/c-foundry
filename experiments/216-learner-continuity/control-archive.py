#!/usr/bin/env python3
"""Use historical actual full archive and mutation controls; never new guest evidence."""
import full_archive as f,tarfile,tempfile,pathlib,sys,io,copy
BUNDLE,FINAL=sys.argv[1:3]
baseline=f.inspect(BUNDLE,FINAL)
print('PASS historical actual strict whole-work archive',baseline['sourceFiles'],baseline['generatedFiles'],baseline['directoryCount'],baseline['fullState'])
with tempfile.TemporaryDirectory(dir='/dev/shm') as d:
    out=pathlib.Path(d)/'mutated-control.tar.gz'
    def mutate(change):
        with tarfile.open(FINAL,'r:gz') as src,tarfile.open(out,'w:gz',compresslevel=1) as dst:
            for member in src:
                data=src.extractfile(member).read() if member.isfile() else None
                m,data=change(copy.copy(member),data)
                if m is not None:dst.addfile(m,io.BytesIO(data) if data is not None else None)
    target='c-foundry/.build/projects/tinydb-service/student/tests'
    def on_target(fn):return lambda m,b:fn(m,b) if m.name==target else (m,b)
    def reject(name,fn):
        mutate(fn)
        try:f.inspect(BUNDLE,out)
        except ValueError as e:print('REJECT',name,str(e)[:130]);return
        raise AssertionError('unexpected pass '+name)
    reject('missing actual generated service binary',on_target(lambda m,b:(None,None)))
    def mode(m,b):m.mode=0o644;return m,b
    reject('wrong generated executable permissions',on_target(mode))
    def owner(m,b):m.uid=1000;return m,b
    reject('wrong generated ownership',on_target(owner))
    reject('wrong real ELF header',on_target(lambda m,b:(m,b'BAD!'+b[4:])))
    def changed_source(m,b):
        if m.name=='c-foundry/native/projects/tinydb/table.c':b=b'X'+b[1:]
        return m,b
    reject('changed learner source',changed_source)
    def changed_pyc(m,b):
        if m.name=='c-foundry/tools/__pycache__/project_profile.cpython-312.pyc':return None,None
        return m,b
    reject('missing original generated Python bytecode',changed_pyc)
    # Shape alone cannot prove generated binary payload. Same-shape mutation
    # must differ from the current actual pre-export/restored guest full digest.
    mutate(on_target(lambda m,b:(m,b[:-1]+bytes([b[-1]^1]))))
    other=f.inspect(BUNDLE,out)
    assert other['sourceState']==baseline['sourceState'] and other['fullState']!=baseline['fullState']
    assert other['generated'][target.removeprefix('c-foundry/')]['sha256']!=baseline['generated'][target.removeprefix('c-foundry/')]['sha256']
    print('PASS same-shape binary mutation changes full metadata/content state; actual pre/post guest snapshot binding rejects')
print('PASS local archive controls only')
