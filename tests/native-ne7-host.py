#!/usr/bin/env python3
"""Actual private NE7 host builds and independent literal oracles, not guest evidence."""
import argparse
import hashlib
import json
import os
import pathlib
import shutil
import signal
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT/'tests/native-ne7-cases.json').read_text())
MANIFEST_PATH = ROOT/'native/examples/tests.json'
MANIFEST = json.loads(MANIFEST_PATH.read_text())
STRICT = ['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O1','-g']
IDS = ('service-frames-1','service-frames-2','service-frames-3',
       'local-db-service-1','local-db-service-2','local-db-service-3','local-db-service-4')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def file_hashes(root, directory):
    return {str(p.relative_to(root)):sha(p.read_bytes()) for p in sorted(directory.rglob('*')) if p.is_file()}


def capture(argv,cwd,stdin='',timeout=30,env=None):
    # Every fixed build and program owns a process group. Timeouts fail the test;
    # nothing leaves a worker/child behind. No unbounded or racy examples.
    with subprocess.Popen([str(x) for x in argv], cwd=cwd, env={**(os.environ if env is None else env),'LC_ALL':'C','LANG':'C'},
                          start_new_session=True, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE) as p:
        timed_out=False
        try:
            out,err=p.communicate(stdin.encode(),timeout=timeout)
        except subprocess.TimeoutExpired:
            timed_out=True
            os.killpg(p.pid,signal.SIGKILL)
            out,err=p.communicate(timeout=5)
        return dict(argv=[str(x) for x in argv],exit=p.returncode,stdout=out.decode('utf8','strict'),
                    stderr=err.decode('utf8','strict'),timedOut=timed_out,cancelled=False,
                    stdoutTruncated=False,stderrTruncated=False)


def matches(observed,variant):
    return (observed['exit']==variant['exit'] and observed['stdout']==variant['stdout']
            and observed['stderr']=='' and observed['timedOut'] is False
            and observed['cancelled'] is False and observed['stdoutTruncated'] is False
            and observed['stderrTruncated'] is False)


def audit():
    assert tuple(c['id'] for c in DATA['cases'])==IDS
    assert set(MANIFEST) >= set(IDS)
    assert sha(MANIFEST_PATH.read_bytes())==DATA['manifestSha256']
    assert file_hashes(ROOT,ROOT/'native/projects/tinydb')==DATA['projectFiles']
    for case in DATA['cases']:
        id=case['id']; entry,=MANIFEST[id]
        assert case['input']==entry['input']==''
        assert case['flags']==entry['flags']
        assert case['sources']==['native/examples/'+x for x in entry['sources']]
        assert len(case['sources'])==(2 if id.startswith('service-frames-') else 17)
        assert case['sources'][0]==case['file']
        assert case['variants'][0]['stdout']==entry['expected']+'\n'
        assert {p:sha((ROOT/p).read_bytes()) for p in case['sources']}==case['sourceFiles']
        # Actual distinct reference-wrapper translation units include actual
        # accepted collaborator files; no link to mutable learner .c sources.
        for p in case['sources'][1:]:
            name=pathlib.Path(p).stem.removeprefix('reference_')
            reference='native/projects/tinydb/.reference/'+name+'.c'
            learner='native/projects/tinydb/'+name+'.c'
            assert reference in DATA['projectFiles'] and learner in DATA['projectFiles']
            assert DATA['projectFiles'][reference]!=DATA['projectFiles'][learner]
            assert (ROOT/p).read_text()==('/* Explicit worked comparison, not the learner project. */\n'
                                          '#include "../../projects/tinydb/.reference/'+name+'.c"\n')


def run_variant(compiler,case,variant,replay=False):
    id=case['id']; folder=pathlib.Path('native/examples')/id
    original=file_hashes(ROOT,ROOT/folder)
    source=(ROOT/case['file']).read_text()
    for edit in variant['edits']:
        assert edit['from']!=edit['to'] and source.count(edit['from'])==1
        source=source.replace(edit['from'],edit['to'],1)
    submitted=sha(source.encode())
    assert (submitted==case['sourceFiles'][case['file']])==(variant['name']=='starter')
    with tempfile.TemporaryDirectory(prefix='ne7-') as tmp:
        private=pathlib.Path(tmp)
        shutil.copytree(ROOT/folder,private/folder)
        shutil.copytree(ROOT/'native/projects/tinydb',private/'native/projects/tinydb')
        if variant['edits']:
            (private/case['file']).write_text(source)
        selected=file_hashes(private,private/folder)
        assert selected=={**original,case['file']:submitted}
        assert file_hashes(private,private/'native/projects/tinydb')==DATA['projectFiles']
        binary=private/'example'
        build=capture([compiler,*STRICT,*case['sources'],'-o',binary,*case['flags']],private,timeout=60)
        result=dict(id=id,variant=variant['name'],replay=replay,sourceSha256=submitted,
                    submittedSourceHashes={p:selected[p] for p in case['sources']},
                    privateProjectSha256=sha(json.dumps(DATA['projectFiles'],sort_keys=True).encode()),
                    build=build)
        assert all(build[k] is False for k in ('timedOut','cancelled','stdoutTruncated','stderrTruncated')),result
        if not variant['build']:
            assert build['exit']>0 and build['stderr'] and not binary.exists(),result
            result['status']='expected-compile-failure'
        else:
            assert build['exit']==0 and build['stdout']==build['stderr']=='',result
            work=private/'run';work.mkdir()
            run=capture([binary],work,case['input'],timeout=30)
            result['run']=run
            assert matches(run,variant),result
            if variant['name']=='wrong-result':
                assert not matches(run,case['variants'][1]),result
                result['status']='rejected-by-edited-literal-oracle'
            elif variant['name']=='program-rejection':
                assert not matches(run,case['variants'][1]),result
                result['status']='expected-program-nonzero'
            else:
                result['status']='literal-match'
            # Service examples create an empty disposable TDB3 base file;
            # the bounded journal is in memory here, not a persisted log.
            assert sorted(p.name for p in work.iterdir())==case['runFiles'],result
            assert all(p.is_file() and not p.is_symlink() for p in work.iterdir())
            result['runFiles']=file_hashes(work,work)
        # Compare all shipped project files (including learner-owned modules)
        # both before and after; the temporary copy is not an edited archive.
        assert file_hashes(private,private/'native/projects/tinydb')==DATA['projectFiles']
        assert file_hashes(private,private/folder)==selected
        assert file_hashes(ROOT,ROOT/folder)==original
        print(compiler,id,variant['name'],'replay' if replay else '',result['status'],
              result.get('run',{}).get('stdout','').strip().replace('\n',' | '),flush=True)
        return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler',action='append',choices=('gcc','clang'))
    parser.add_argument('--output',required=True,type=pathlib.Path)
    args=parser.parse_args()
    audit()
    report={'base':DATA['base'],'manifestSha256':DATA['manifestSha256'],
            'projectFiles':DATA['projectFiles'],'scope':'actual private native host only',
            'compilers':{}}
    for name in args.compiler or ['gcc','clang']:
        compiler=shutil.which(name)
        if not compiler:
            print(name,'UNAVAILABLE; no substituted compiler',flush=True)
            report['compilers'][name]={'available':False};continue
        record=report['compilers'][name]={'available':True,'version':capture([compiler,'--version'],ROOT),
                                       'variants':[]}
        for case in DATA['cases']:
            for variant in case['variants']:
                record['variants'].append(run_variant(compiler,case,variant))
            record['variants'].append(run_variant(compiler,case,case['variants'][0],True))
        audit()
    assert any(c['available'] for c in report['compilers'].values())
    args.output.write_text(json.dumps(report,indent=2)+'\n')
    print('PASS literal original/edit, wrong-result and compile/program failure controls, independent starter replay and unchanged project files',flush=True)


if __name__=='__main__':
    main()
