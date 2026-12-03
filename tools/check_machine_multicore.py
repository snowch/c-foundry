#!/usr/bin/env python3
"""Compile actual joined POSIX examples and literal edits; no physical timing claims."""
import argparse
import hashlib
import json
from pathlib import Path
import shlex
import shutil
import subprocess
import tempfile

root = Path(__file__).resolve().parent.parent
examples = root / 'native/examples'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--anchor-only', action='store_true')
parser.add_argument('--record', action='store_true')
args = parser.parse_args()
cc = shlex.split(args.compiler)
flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-pthread', '-O2']
version = subprocess.check_output(cc + ['--version'], text=True).splitlines()[0]
target = subprocess.check_output(cc + ['-dumpmachine'], text=True).strip()
thread_original = 'job=0 input=1 result=2\njob=1 input=2 result=4\njob=2 input=3 result=6\njob=3 input=4 result=8\njoined=4 sum=20\n'
thread_edit = 'job=0 input=2 result=4\njob=1 input=3 result=6\njob=2 input=4 result=8\njob=3 input=5 result=10\njoined=4 sum=28\n'
queue = 'ids=1,2,3,4,5,6,7,8\ncapacity={} received=8 fifo=1 sum=36\nclosed_offer_rejected=1 drained=1 empty_preserved=1\n'
rmw = 'relaxed_total={0} seq_cst_total={0} expected={0}\nseparate_total=1 separate_loaded=0,0\nrmw_total=2 rmw_previous=0,1\n'
cases = {
    'threads-1': ('main.c', [('(Job){i + 1, 0}', '(Job){i + 2, 0}')], thread_original, thread_edit),
    'threads-2': ('main.c', [('Job job = {21, 0}', 'Job job = {12, 0}')], 'input=21 result=42\n', 'input=12 result=24\n'),
    'threads-3': ('main.c', [('int increment = 1;', 'int increment = 2;')], 'separate=1 whole=2 expected=2\n', 'separate=2 whole=4 expected=4\n'),
    'coordination-1': ('main.c', [('payload = 21', 'payload = 12')], 'wait_entered=1 result=42\n', 'wait_entered=1 result=24\n'),
    'coordination-2': ('queue.h', [('WORK_CAP = 4', 'WORK_CAP = 3')], queue.format(4), queue.format(3)),
    'coordination-3': ('main.c', [('WORKERS = 2', 'WORKERS = 3')], 'completed=2\n', 'completed=3\n'),
    'atomics-1': ('main.c', [('unsigned each = 1000', 'unsigned each = 250')], rmw.format(4000), rmw.format(1000)),
    'atomics-2': ('main.c', [('atomic_init(&state, 0)', 'atomic_init(&state, 2)'), ('atomic_exchange(&state, 7)', 'atomic_exchange(&state, 9)')], 'previous=0 current=7\nsc_trials=40 both_zero=0\n', 'previous=2 current=9\nsc_trials=40 both_zero=0\n'),
    'atomics-3': ('main.c', [('payload.value = 42', 'payload.value = 17')], 'published=42 twice=84\n', 'published=17 twice=34\n'),
    'atomics-4': ('main.c', [('i < 3;', 'i < 5;')], 'local_volatile=3 atomic_total=4000\n', 'local_volatile=5 atomic_total=4000\n'),
}
anchors = ['threads-1', 'coordination-2', 'atomics-2']
record = {}
with tempfile.TemporaryDirectory(prefix='foundry-multicore-') as temp:
    tmp = Path(temp)
    for name, (filename, edits, original, edited) in cases.items():
        if args.anchor_only and name not in anchors:
            continue
        work = tmp / name
        shutil.copytree(examples / name, work)
        def run():
            files = sorted(p.name for p in work.glob('*.c'))
            subprocess.run(cc + flags + files + ['-o', 'example'], cwd=work, check=True, timeout=30)
            return subprocess.check_output([str(work / 'example')], cwd=work, text=True, timeout=30)
        assert run() == original, name + ' original'
        path = work / filename
        text = path.read_text()
        for before, after in edits:
            assert text.count(before) == 1, (name, before)
            text = text.replace(before, after)
        path.write_text(text)
        assert run() == edited, name + ' literal edit'
        if name in anchors:
            sources = []
            for p in sorted((examples / name).glob('*')):
                if p.suffix in ('.c', '.h'):
                    sources.append({'path': str(p.relative_to(root)), 'text': p.read_text(), 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()})
            record[name] = {'sources': sources, 'original': original, 'edited': edited}
        print('PASS multicore original and literal edit: ' + name)
    # A safe wrong-result control, not a deliberately racy workload.
    work = tmp / 'threads-1'
    work.joinpath('main.c').write_text((examples / 'threads-1/main.c').read_text().replace('job->input * 2', 'job->input * 3'))
    subprocess.run(cc + flags + ['main.c', '-o', 'mutant'], cwd=work, check=True, timeout=30)
    assert subprocess.check_output([str(work / 'mutant')], cwd=work, text=True, timeout=30) != thread_original
    print('PASS multicore independent wrong-result control')
    if args.record:
        assert not args.anchor_only and target == 'x86_64-linux-gnu' and 'gcc' in version.lower()
        listing = tmp / 'atomics-2.s'
        subprocess.run(cc + flags + ['-S', str(examples / 'atomics-2/main.c'), '-o', str(listing)], check=True)
        data = {'version': version, 'target': target, 'flags': ' '.join(flags), 'cases': record, 'atomicListing': listing.read_text()}
        (root / 'dist/multicore-evidence.js').write_text('window.MULTICORE_EVIDENCE = ' + json.dumps(data, indent=2) + ';\n')
print(version, target, 'PASS multicore POSIX evidence; no topology or timing claim', sep='\n')
