#!/usr/bin/env python3
"""Check that the downloadable browser course carries exactly its declared files."""
import hashlib
import io
import json
import subprocess
import sys
import tarfile
from pathlib import Path, PurePosixPath

root=Path(__file__).resolve().parent.parent
manifest=json.loads((root/'dist/assets/c-foundry-browser-manifest.json').read_text())
blob=(root/'dist/assets/c-foundry-browser.tar.gz').read_bytes()
assert hashlib.sha256(blob).hexdigest()==manifest['sha256']
with tarfile.open(fileobj=io.BytesIO(blob),mode='r:gz') as archive:
    items=archive.getmembers()
    assert len(items)==len(manifest['files'])
    names=[entry.name for entry in items]
    assert len(names)==len(set(names))
    records={entry['path']:entry for entry in manifest['files']}
    for item in items:
        assert item.isfile() and not item.issym() and not item.islnk()
        path=PurePosixPath(item.name)
        assert not path.is_absolute() and '..' not in path.parts and path.parts[0]=='c-foundry'
        assert '.git' not in path.parts and 'node_modules' not in path.parts and '.build' not in path.parts
        relative='/'.join(path.parts[1:])
        data=archive.extractfile(item).read()
        assert hashlib.sha256(data).hexdigest()==records[relative]['sha256']
        assert data==(root/relative).read_bytes()
    course=json.loads(archive.extractfile('c-foundry/native/course.json').read())
    part8=[c for c in course['chapters'] if c['part']==7]
    assert len(part8)==10 and sum(len(c['topics']) for c in part8)==29
    for chapter in part8:
        assert chapter['execution']['mode']==('both' if chapter['id']=='os-ipc' else 'linux')
        for topic in chapter['topics']:
            assert f"c-foundry/native/examples/{chapter['id']}-{topic['id']}/main.c" in names
    assert 'c-foundry/tools/check_examples.py' in names
    assert 'c-foundry/tools/check_os_e24.py' in names
    assert 'c-foundry/tools/check_os_loopback.py' in names
    for i in range(1,4):
        for file in ('main.c','local.c','local.h') + (('frame.h','framed.h') if i > 1 else ()):
            assert f'c-foundry/native/examples/os-loopback-{i}/{file}' in names
    for lab in ('basics','tinydb'):
        for file in ('main.c','README.md','.reference/main.c'):
            assert 'c-foundry/native/debugging/'+lab+'/'+file in names
    for project in ('record-store','binary-record','tinydb'):
        assert 'c-foundry/native/projects/'+project+'/tests.c' in names
    for file in ('query.c','query.h','query-tests.c','QUERY.md','.reference/query.c','persistence.c','persistence.h','persistence-tests.c','PERSISTENCE.md','.reference/persistence.c','pager.c','pager.h','pager-tests.c','PAGER.md','.reference/pager.c','index.c','index.h','index-tests.c','INDEX.md','.reference/index.c','planner.c','planner.h','planner-tests.c','PLANNER.md','.reference/planner.c','planner-index-observer.h','planner-index-observer.c','recovery.c','recovery.h','recovery-tests.c','RECOVERY.md','.reference/recovery.c','app.c','app.h','app-tests.c','APP.md','.reference/app.c','column.c','column.h','column-tests.c','COLUMN.md','.reference/column.c','.reference/column-portable.c','analytics.c','analytics.h','analytics-tests.c','ANALYTICS.md','.reference/analytics.c','analytics-column-observer.c','operators.h','operators.c','operators-tests.c','operators-app-observer.h','operators-app-observer.c','operators-analytics-adapter.c','operators-bench.c','OPERATORS.md','.reference/operators.c','analytics-column-observer.h','analytics-packed-observer.h','transaction.c','transaction.h','transaction-tests.c','TRANSACTION.md','.reference/transaction.c','coordinator.c','coordinator.h','coordinator-tests.c','COORDINATOR.md','.reference/coordinator.c','versions.h','versions.c','versions-tests.c','VERSIONS.md','.reference/versions.c','journal.h','journal.c','journal-tests.c','journal-persistence-observer.c','journal-test-hooks.h','journal-coordinator.h','journal-owner-tests.c','JOURNAL.md','.reference/journal.c','coordinator-test-adapter.c','coordinator-test-hooks.h','service.c','service.h','SERVICE.md','service-tests.c','.reference/service.c','service-test-adapter.c','service-test-hooks.h'):
        assert 'c-foundry/native/projects/tinydb/'+file in names
    assert 'c-foundry/tools/check_tinydb_column.py' in names
    assert 'c-foundry/tools/check_tinydb_analytics.py' in names
    assert 'c-foundry/tools/check_tinydb_operators.py' in names
    assert 'c-foundry/tools/check_tinydb_f3.py' in names
    assert 'c-foundry/tools/check_tinydb_f5.py' in names
    assert 'c-foundry/tools/check_tinydb_f4.py' in names
    assert 'c-foundry/tools/bench_tinydb_operators.py' in names
# The learner-facing Part 11 practice command must be accepted by the exact
# downloadable native example runner, without a stale manually maintained limit.
checker=[sys.executable,str(root/'tools/check_examples.py')]
choices='{'+','.join(map(str,range(1,len(course['parts'])+1)))+'}'
help_text=subprocess.run(checker+['--help'],capture_output=True,text=True,check=True).stdout
assert '--part '+choices in help_text,help_text
for invalid in (0,len(course['parts'])+1):
    result=subprocess.run(checker+['--part',str(invalid)],capture_output=True,text=True)
    assert result.returncode==2 and 'invalid choice' in result.stderr,result.stderr
print('PASS example runner accepts all current curriculum part choices, including Part 11')
source_index=json.loads((root/'dist/assets/browser-linux-sources.json').read_text())
assert source_index['format']==1
assert 'native/projects/tinydb/column.c' in source_index['files']
assert 'native/projects/tinydb/analytics.c' in source_index['files']
assert 'native/projects/tinydb/analytics-packed-observer.h' in source_index['files']
assert 'native/projects/tinydb/operators.c' in source_index['files']
assert 'native/projects/tinydb/transaction.c' in source_index['files']
assert 'native/projects/tinydb/coordinator.c' in source_index['files']
assert 'native/projects/tinydb/service.c' in source_index['files']
assert 'native/projects/tinydb/versions.c' in source_index['files']
assert 'native/projects/tinydb/journal.c' in source_index['files']
for path,code in source_index['files'].items():
    assert path.startswith('native/') and Path(path).suffix in {'.c','.h'}
    assert code==(root/path).read_text()
print('PASS exact browser bundle provenance, safe archive paths, all twenty-nine process/concurrency sources, GDB starters/references, projects and editable C source parity')
