#!/usr/bin/env python3
"""Separate concrete oracles for the library chapter; no learner file is overwritten."""
import argparse
from pathlib import Path
import os
import json
import shlex
import shutil
import subprocess
import tempfile
import time
import sys
from unittest.mock import patch
from contextlib import redirect_stdout
from io import StringIO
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
    # The shipped manifest is a second literal contract, not silently ignored.
    for extra in (['--learner','--reference'],
                  ['--example','1','--learner'],
                  ['--reference','--caller',str(lab.KIT/'transfer.c')]):
        bad=lab.run([sys.executable,lab.ROOT/'tools/library_lab.py','--compiler','not-a-compiler']+extra,check=False)
        check(bad.returncode==2 and 'error:' in bad.stderr,'contradictory CLI accepted')
    bad=lab.run([sys.executable,lab.ROOT/'tools/library_lab.py','--example','1',
                 '--manifest-expected','incorrect expected value'],check=False)
    check(bad.returncode==1 and 'manifest expected output disagrees' in bad.stderr,'manifest drift accepted')
    print('PASS mutually exclusive learner/reference/example modes; manifest drift refused')
    # Exercise both real generic native command entrypoints in an isolated
    # one-example manifest. Wrong expected output must fail before any build.
    with tempfile.TemporaryDirectory(prefix='library-manifest-') as path:
        root=Path(path);tools=root/'tools';tools.mkdir();native=root/'native'
        examples=native/'examples';examples.mkdir(parents=True)
        for filename in ('lab.py','check_examples.py','library_lab.py'):
            shutil.copyfile(lab.ROOT/'tools'/filename,tools/filename)
        shutil.copyfile(lab.ROOT/'native/course.json',native/'course.json')
        name='building-libraries-1'
        shutil.copytree(lab.EXAMPLES/name,examples/name)
        manifest=json.loads((lab.EXAMPLES/'tests.json').read_text())
        selected={name:manifest[name]}
        tests=examples/'tests.json';tests.write_text(json.dumps(selected))
        commands=[
            [sys.executable,tools/'lab.py','--example',name,'--compiler',args.compiler],
            [sys.executable,tools/'check_examples.py','--part','7','--compiler',args.compiler],
        ]
        for command in commands:
            check('PASS library lesson 1' in lab.run(command).stdout,'generic manifest accepted exact case')
        selected[name][0]['expected']='incorrect expected output'
        tests.write_text(json.dumps(selected))
        for command in commands:
            result=lab.run(command,check=False)
            check(result.returncode!=0 and 'manifest expected output disagrees' in result.stderr,
                  'generic native command ignored manifest drift')
    print('PASS actual lab.py/check_examples.py dispatch binds the exact shipped manifest; mutation refused')

    with tempfile.TemporaryDirectory(prefix='library-edits-') as path:
        root=Path(path); original_examples=lab.EXAMPLES
        lab.EXAMPLES=root/'examples'; lab.EXAMPLES.mkdir()
        try:
            cases=[(1,'9','7','value=7 rejected=1 retained=1'),
                   (2,'12','13','value=13 rejected=1 retained=1'),
                   (3,'15','16','value=16 rejected=1 retained=1'),
                   (4,'9','11','abi=1 value=11'),
                   (6,'18','19','abi=1 value=19'),
                   (7,'21','22','abi=1 value=22')]
            for i,old,new,want in cases:
                name=f'building-libraries-{i}'
                dest=lab.EXAMPLES/name;shutil.copytree(original_examples/name,dest)
                main=dest/'main.c';text=main.read_text()
                anchor=f'sample_set(s, 1, {old})'
                check(text.count(anchor)==1,'edit anchor')
                text=text.replace(anchor,f'sample_set(s, 1, {new})')
                if i<=3:
                    anchor=f'value == {old}'
                    check(text.count(anchor)==1,'retention edit anchor')
                    text=text.replace(anchor,f'value == {new}')
                main.write_text(text)
                out=root/f'run-{i}';out.mkdir()
                check(lab.example(cc,flags,i,out,pkg)==want,'edited example literal contract')
            name='building-libraries-8';dest=lab.EXAMPLES/name
            shutil.copytree(original_examples/name,dest)
            main=dest/'main.c';text=main.read_text();anchor='id = 99;'
            check(text.count(anchor)==1,'missing lookup edit anchor')
            main.write_text(text.replace(anchor,'id = 9;'))
            out=root/'run-8';out.mkdir()
            check(lab.example(cc,flags,8,out,pkg)==expected[7],'edited missing lookup preserved result')
        finally:lab.EXAMPLES=original_examples
    print('PASS independent controlled edits in seven worked examples')
    # Compile the actual seven lesson implementations and the alternate private layout
    # with an independent allocation adapter. No previous chapter fixture is altered.
    sample_units=[(lab.EXAMPLES/f'building-libraries-{i}','sample.c') for i in range(1,8)]
    sample_units.append((lab.EXAMPLES/'building-libraries-4','sample_v2.c'))
    for src,unit in sample_units:
        with tempfile.TemporaryDirectory(prefix='sample-owner-') as path:
            d=Path(path); obj=d/'sample.o'; exe=d/'probe'
            lab.compile_obj(cc,flags+['-Dcalloc=library_probe_calloc','-Dfree=library_probe_free'],
                            src/unit,obj,(src,))
            lab.run(cc+flags+['-I',src,lab.SAMPLE/'ownership_contract.c',obj,'-o',exe])
            check(lab.run([exe]).stdout=='PASS Sample ownership: occupied/NULL/overflow refusal before allocation; attempts=3 allocations=2 releases=2\n',
                  'Sample allocation/ownership oracle')
    with tempfile.TemporaryDirectory(prefix='sample-owner-mutant-') as path:
        d=Path(path);src=lab.EXAMPLES/'building-libraries-1';mutant=d/'sample.c'
        text=(src/'sample.c').read_text();anchor='if(!out || *out || n>'
        check(text.count(anchor)==1,'occupied guard mutation anchor')
        mutant.write_text(text.replace(anchor,'if(!out || n>'))
        obj=d/'sample.o';exe=d/'probe'
        lab.compile_obj(cc,flags+['-Dcalloc=library_probe_calloc','-Dfree=library_probe_free'],mutant,obj,(src,))
        lab.run(cc+flags+['-I',src,lab.SAMPLE/'ownership_contract.c',obj,'-o',exe])
        check(lab.run([exe],check=False).returncode!=0,'occupied replacement mutation accepted')
    print('PASS occupied/NULL/overflow/allocator failure and exact Sample releases in all mirrors; unsafe replacement rejected without executing UB')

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
    # A controlled non-public definition is safe to link, but must not become
    # a dynamic API export. The exact public names are independently specified,
    # not inferred from the version map or implementation.
    with tempfile.TemporaryDirectory(prefix='library-export-boundary-') as path:
        d=Path(path);src=d/'source';shutil.copytree(lab.EXAMPLES/'building-libraries-3',src)
        unit=src/'sample.c'
        unit.write_text(unit.read_text()+'\nint sample_internal_probe(void) { return 0; }\n')
        want={'sample_create','sample_set','sample_get','sample_free','sample_abi_version'}
        mapped=lab.shared_sample(cc,flags,src,d)
        check(lab.export_names(mapped)==want,'non-public symbol escaped explicit map')
        check('sample_internal_probe' in lab.run(['nm',mapped]).stdout,
              'controlled non-public definition was not linked')
        unmapped=d/'unmapped.so'
        lab.run(cc+flags+['-shared']+lab.build_sample(cc,flags,src,d,shared=True)+['-o',unmapped])
        check('sample_internal_probe' in lab.export_names(unmapped) and lab.export_names(unmapped)!=want,
              'exact export oracle accepted deliberate map omission')
        build=d/'objects'
        lab.run(['make','-f',lab.SAMPLE/'Makefile',f'SRC={src}',f'BUILD={build}',
                 'CC='+shlex.join(cc),'all'])
        check(lab.export_names(build/'libsample.so.1.0.0')==want,
              'Make shared library omitted explicit public export policy')
    print('PASS actual Sample public export map hides linked non-public definition, strict omission control; Make and direct shared links')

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
        check(lab.export_names(build/'libsample.so.1.0.0')=={'sample_create','sample_set','sample_get','sample_free','sample_abi_version'},'Make exact public exports')
    print('PASS actual Make dependencies and ABI-major SONAME')
    # Exercise independent caller against references separately, then verify learner
    # path using isolated fixture copies and prove it does not silently substitute
    # the reference after an incorrect learner edit.
    for shared in (True,False):
        with tempfile.TemporaryDirectory(prefix='library-reference-') as path:
            result=lab.kit(cc,flags,lab.KIT,Path(path),True,lab.KIT/'contract.c',shared)
            check(result.stdout.startswith('PASS TinyDB library independent caller:'),'reference caller')
    with tempfile.TemporaryDirectory(prefix='kit-reference-owner-') as path:
        check(lab.check_kit_ownership(cc,flags,lab.KIT,Path(path),True).startswith('PASS TinyDB ownership:'),
              'reference allocation caller')
    mirror=lab.EXAMPLES/'building-libraries-8'
    check((mirror/'tinydbkit.h').read_bytes()==(lab.KIT/'tinydbkit.h').read_bytes(),'public header mirror')
    check((mirror/'tinydbkit.c').read_bytes()==(lab.KIT/'.reference/tinydbkit.c').read_bytes(),'reference wrapper mirror')
    with tempfile.TemporaryDirectory(prefix='kit-mirror-owner-') as path:
        check(lab.check_kit_ownership(cc,flags,mirror,Path(path),True).startswith('PASS TinyDB ownership:'),
              'worked mirror allocation caller')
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
            alloc=d/'learner-owner';alloc.mkdir()
            check(lab.check_kit_ownership(cc,flags,kit,alloc,False).startswith('PASS TinyDB ownership:'),
                  'isolated actual learner allocation caller')
            custom=kit/'transfer.c';custom_output=StringIO()
            with patch.object(sys,'argv',['library_lab.py','--learner','--caller',str(custom),'--compiler',args.compiler]),redirect_stdout(custom_output):
                lab.main()
            check(custom_output.getvalue()=='Learner custom caller (not the independent acceptance gate):\ntransfer copied row remains: 3 Ada 42\n',
                  'actual custom CLI caller')
            # Use a safely changed open guard: both independent fixed caller and
            # controlled adapter must reject replacement of a live owner.
            wrapper=kit/'tinydbkit.c';correct=wrapper.read_text()
            anchor='if (!out || *out) return TINYDBKIT_INVALID;'
            check(correct.count(anchor)==1,'kit occupied guard mutation anchor')
            wrapper.write_text(correct.replace(anchor,'if (!out) return TINYDBKIT_INVALID;'))
            try:
                learner('wrong-owner')
            except RuntimeError as error:
                check('occupied open replaced its owner' in str(error),'occupied wrong-owner result')
            else:
                raise AssertionError('occupied wrong-owner unexpectedly passed')
            alloc=d/'wrong-owner-alloc';alloc.mkdir()
            try:
                lab.check_kit_ownership(cc,flags,kit,alloc,False)
            except RuntimeError:
                pass
            else:
                raise AssertionError('occupied allocation mutation unexpectedly passed')
            wrapper.write_text(correct)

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
    print('PASS separate reference and learner-path fixed/custom callers, allocation ownership, starter/completed/wrong-owner/wrong-query checks')
if __name__=='__main__': main()
