#!/usr/bin/env python3
"""Separate concrete oracles for the library chapter; no learner file is overwritten."""
import argparse
from pathlib import Path
import os
import shlex
import shutil
import subprocess
import tempfile
import time
import library_lab as lab

def check(cond, label):
    if not cond:
        raise AssertionError(label)
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--compiler',default='gcc')
    args=p.parse_args()
    cc=shlex.split(args.compiler); flags=lab.STRICT
    pkg=lab.tools_needed()
    expected=['value=9 rejected=1 retained=1','value=12 rejected=1 retained=1',
              'value=15 rejected=1 retained=1','abi=1 value=9','loaded ABI 1',
              'abi=1 value=18','abi=1 value=21','id=8 name=Lin score=10\nmissing retained=1']
    for i,want in enumerate(expected,1):
        with tempfile.TemporaryDirectory(prefix='library-check-') as path:
            check(lab.example(cc,flags,i,Path(path),pkg)==want,f'chapter lesson {i}')
    print('PASS independent eight complete library originals')
    with tempfile.TemporaryDirectory(prefix='library-negative-') as path:
        d=Path(path); src=lab.EXAMPLES/'building-libraries-2'
        caller=d/'client.o'
        lab.compile_obj(cc,flags,src/'main.c',caller)
        lib=d/'libsample.a'
        lab.run(['ar','rcs',lib]+lab.build_sample(cc,flags,src,d,False))
        check(' U sample_get' in lab.run(['nm',caller]).stdout,'caller unresolved name')
        check(' T sample_get' in lab.run(['nm',lib]).stdout,'archive definition')
        bad=lab.run(cc+flags+[lib,caller,'-o',d/'bad'],check=False)
        check(bad.returncode and bad.stderr,'reverse archive order diagnostic')
        good=d/'good';lab.run(cc+flags+[caller,lib,'-o',good])
        check(lab.run([good]).stdout.strip()==expected[1],'repaired link')
        opaque=d/'opaque.c';opaque.write_text('#include "sample.h"\nint main(void) { return sizeof(Sample); }\n')
        bad=lab.run(cc+flags+['-I',src,'-c',opaque,'-o',d/'opaque.o'],check=False)
        check(bad.returncode and bad.stderr,'opaque compile diagnostic')
    print('PASS archive order, repaired link, unresolved and defined symbols; compile-only opacity')
    with tempfile.TemporaryDirectory(prefix='library-loader-') as path:
        d=Path(path); src=lab.EXAMPLES/'building-libraries-5'
        lib=lab.shared_sample(cc,flags,src,d)
        check(lab.export_names(lib)=={'sample_create','sample_set','sample_get','sample_free','sample_abi_version'},'Sample exported names')
        loader=d/'loader';lab.run(cc+flags+[src/'main.c','-ldl','-o',loader])
        check(lab.run([loader,lib]).stdout=='loaded ABI 1\n','successful exact loader')
        missing=lab.run([loader,d/'not-built.so'],check=False)
        check(missing.returncode==3 and missing.stderr.startswith('open refused:'),'missing library branch')
        missing=lab.run([loader,lib,'--missing-symbol'],check=False)
        check(missing.returncode==4 and missing.stderr=='symbol refused\n','missing symbol branch')
        lab.run(cc+flags+['-DIMPLEMENTED_ABI=2','-fPIC','-shared',src/'version.c','-o',d/'wrong.so'])
        wrong=lab.run([loader,d/'wrong.so'],check=False)
        check(wrong.returncode==5 and wrong.stderr=='ABI refused: 2\n','known wrong ABI fixture refused')
    print('PASS actual ELF exports; missing file, missing symbol, wrong ABI refusal')
    with tempfile.TemporaryDirectory(prefix='library-make-') as path:
        d=Path(path); src=d/'source'; shutil.copytree(lab.EXAMPLES/'building-libraries-6',src)
        build=d/'build'; base=['make','-f',lab.SAMPLE/'Makefile',f'SRC={src}',f'BUILD={build}',
                               'CC='+shlex.join(cc),'all']
        lab.run(base)
        first=(build/'sample.o').stat().st_mtime_ns
        check(' -c ' not in lab.run(base).stdout,'no unnecessary rebuild')
        time.sleep(1.1) # portable make timestamp separation
        os.utime(src/'sample.h',None)
        check('sample.c' in lab.run(base).stdout and (build/'sample.o').stat().st_mtime_ns>first,'header rebuild')
        check('libsample.so.1' in lab.run(['readelf','-d',build/'libsample.so.1.0.0']).stdout,'SONAME metadata')
    print('PASS actual Make dependencies and ABI-major SONAME')
    # Exercise independent caller against references separately, then verify learner
    # path using isolated fixture copies and prove it does not silently substitute
    # the reference after an incorrect learner edit.
    for shared in (True,False):
        with tempfile.TemporaryDirectory(prefix='library-reference-') as path:
            result=lab.kit(cc,flags,lab.KIT,Path(path),True,lab.KIT/'contract.c',shared)
            check(result.stdout.startswith('PASS TinyDB library independent caller:'),'reference caller')
    with tempfile.TemporaryDirectory(prefix='library-learner-fixture-') as path:
        d=Path(path); project=d/'project'; project.mkdir(); kit=d/'kit';shutil.copytree(lab.KIT,kit)
        for unit in ('table','query'):
            shutil.copyfile(lab.PROJECT/(unit+'.h'),project/(unit+'.h'))
            shutil.copyfile(lab.PROJECT/'.reference'/(unit+'.c'),project/(unit+'.c'))
        original_project,original_kit=lab.PROJECT,lab.KIT
        lab.PROJECT=project;lab.KIT=kit
        try:
            def learner(name,shared=True):
                out=d/name;out.mkdir()
                return lab.kit(cc,flags,kit,out,False,kit/'contract.c',shared)
            try:
                learner('starter')
            except RuntimeError as error:
                check('contract failed' in str(error),'starter must fail independent caller')
            else:
                raise AssertionError('incomplete wrapper unexpectedly passed')
            shutil.copyfile(kit/'.reference/tinydbkit.c',kit/'tinydbkit.c')
            check(learner('completed').stdout.startswith('PASS TinyDB library'),'isolated completed learner path')
            check(learner('completed-static',False).stdout.startswith('PASS TinyDB library'),'isolated completed learner archive')
            source=(project/'query.c').read_text()
            # Rename the internal executor only and add a controlled invalid return;
            # no memory access or signature mismatch is performed.
            anchor='DbStatus db_execute('
            check(source.count(anchor)==1,'learner query mutation anchor')
            (project/'query.c').write_text(source.replace(anchor,'DbStatus observed_execute(')+
               '\nDbStatus db_execute(DbTable *t,const DbQuery *q,DbRow *r){(void)t;(void)q;(void)r;return DB_INVALID;}\n')
            try:
                learner('mutated')
            except RuntimeError as error:
                check('contract failed' in str(error),'learner query mutation was not exercised')
            else:
                raise AssertionError('learner query mutation unexpectedly passed')
        finally:
            lab.PROJECT=original_project;lab.KIT=original_kit
    print('PASS separate reference caller and isolated learner-path starter/completed/wrong-query checks')
if __name__=='__main__': main()
