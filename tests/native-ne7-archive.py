#!/usr/bin/env python3
"""Actual accepted whole-work tar command proof, sixteen disposable edits; no guest/P2 claim."""
import argparse
import json
import os
import pathlib
import runpy
import shutil
import sys
import tempfile
import tarfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
host = runpy.run_path(str(ROOT/'tests/native-ne7-host.py'))
capture,sha,file_hashes,audit = (host[k] for k in ('capture','sha','file_hashes','audit'))
MODULES = ('table','query','persistence','pager','index','planner','recovery','app',
           'column','analytics','operators','transaction','coordinator','versions','journal','service')
TARGETS = ('tinydb', *(f'tinydb-{n}' for n in MODULES[1:-1]),'tinydb-journal-owner','tinydb-service')
PROJECT = pathlib.Path('native/projects/tinydb')
AUXILIARY = ('Makefile','tools/project.py','tools/project_profile.py')
ARCHIVE = 'c-foundry-work.tar.gz'


def complete(result):
    assert result['exit']==0 and all(result[k] is False for k in
        ('timedOut','cancelled','stdoutTruncated','stderrTruncated')),result
    assert result['stderr']=='',result


def run(compiler):
    audit()
    with tempfile.TemporaryDirectory(prefix='ne7-archive-') as temp:
        d=pathlib.Path(temp)
        producer=d/'producer';consumer=d/'consumer'
        submitted=producer/'work/c-foundry';submitted.mkdir(parents=True)
        consumer.mkdir()
        shutil.copytree(ROOT/PROJECT,submitted/PROJECT)
        for name in AUXILIARY:
            p=submitted/name;p.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(ROOT/name,p)
        for i,name in enumerate(MODULES,1):
            p=submitted/PROJECT/(name+'.c')
            reference='column-portable' if name=='column' else name
            p.write_text(f'/* Disposable backup/restore fixture; checkpoint {i}, not actual learner work. */\n'
                         +(ROOT/PROJECT/'.reference'/(reference+'.c')).read_text())
        (submitted/'fixture-note.txt').write_text('Distinct host-only restore fixture; all sixteen edited modules.\n')
        original=file_hashes(submitted,submitted)
        for name in MODULES:
            rel=str(PROJECT/(name+'.c'))
            assert original[rel]!=host['DATA']['projectFiles'][rel]
        # Clear optional object-restoration inputs: each ordinary target is a fresh build.
        env={k:v for k,v in os.environ.items() if k not in ('FOUNDRY_RESTORED_OBJECT_DIR',
            'FOUNDRY_PROJECT_PROFILE_FILE','MAKEFLAGS','MAKEOVERRIDES','REFERENCE','SANITIZE')}
        env['PYTHONDONTWRITEBYTECODE']='1'
        # Use the exact accepted whole-work SAVE/RESTORE tar commands,
        # not the absent pending P2 work_archive.py helper. Both producer
        # and consumer here are disposable host fixtures with no learner work.
        archive=producer/ARCHIVE
        save=capture(['tar','czf',archive,'c-foundry'],producer/'work',env={**env,'HOME':str(producer)})
        complete(save)
        assert archive.is_file()
        # Independent raw archive member proof before the actual restore.
        # Do not extract untrusted members to inspect the byte inventory.
        with tarfile.open(archive,'r:gz') as stream:
            actual={}
            for member in stream:
                parts=pathlib.PurePosixPath(member.name).parts
                assert parts and parts[0]=='c-foundry' and all(x not in ('.','..') for x in parts) and not member.name.startswith('/')
                assert member.isdir() or member.isfile()
                if member.isfile():
                    name=pathlib.PurePosixPath(*parts[1:]).as_posix()
                    assert name not in actual and member.size>=0
                    actual[name]=sha(stream.extractfile(member).read())
            assert actual==original
        uploaded=consumer/ARCHIVE
        shutil.copy2(archive,uploaded)
        assert not (consumer/'work/c-foundry').exists()
        (consumer/'work').mkdir()
        restore=capture(['tar','xzf',uploaded,'-C',consumer/'work'],d,env={**env,'HOME':str(consumer)})
        complete(restore)
        restored=consumer/'work/c-foundry'
        assert file_hashes(restored,restored)==original==file_hashes(submitted,submitted)
        assert not (restored/'.build').exists()
        results=[];profile=d/'profile.jsonl'
        for target in TARGETS:
            result=capture(['make','project','PROJECT='+target,'CC='+compiler,'REFERENCE=0'],restored,
                           timeout=60,env={**env,'HOME':str(consumer),'FOUNDRY_PROJECT_PROFILE_FILE':str(profile)})
            complete(result)
            if target=='tinydb-journal-owner':
                assert 'PASS actual F3 drain/join/destroy, owned generation1 handoff, journal generation2 and verified base; no second live owner' in result['stdout'],result
                assert 'PASS same F3 worker/lock journal mode: g0/g1 pins, version/log-full preserve publication, reclaim g3, quiesced verified checkpoint' in result['stdout'],result
            else:
                checkpoint=1 if target=='tinydb' else MODULES.index(target.removeprefix('tinydb-'))+1
                assert f'PASS TinyDB checkpoint {checkpoint}:' in result['stdout'],result
            results.append(result)
            print(target,result['stdout'].strip().splitlines()[-1],flush=True)
        records=[json.loads(line) for line in profile.read_text().splitlines()]
        assert len(records)==len(TARGETS)
        for target,record in zip(TARGETS,records):
            assert record['project']==target and record['reference'] is False
            assert record['compile_exit']==record['test_exit']==0
            assert not any('/.reference/' in f for f in record['inputs'])
            assert all(original[f]==digest for f,digest in record['input_sha256'].items())
        assert file_hashes(restored,restored/PROJECT)==file_hashes(submitted,submitted/PROJECT)
        assert file_hashes(submitted,submitted)==original
        audit()
        return dict(scope='actual accepted whole-work tar host fixture only; not pending P2 helper, full site or actual learner/guest work',
            compiler=compiler,version=capture([compiler,'--version'],d),archiveSha256=sha(archive.read_bytes()),
            restoredFileSha256=original,save=save,restore=restore,checks=results,profiles=records)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler',choices=('gcc','clang'),default='gcc')
    parser.add_argument('--output',type=pathlib.Path,required=True)
    args=parser.parse_args()
    compiler=shutil.which(args.compiler)
    assert compiler, f'{args.compiler} unavailable; no substitute'
    args.output.write_text(json.dumps(run(compiler),indent=2)+'\n')
    print('PASS actual accepted whole-work tar backup/restore, identical full sixteen-module host fixture, all ordinary project targets and unchanged shipped sources')


if __name__=='__main__':
    main()
