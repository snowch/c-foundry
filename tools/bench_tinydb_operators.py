#!/usr/bin/env python3
"""Correctness-first learner benchmark; optional native CPU-time evidence."""
import argparse
import hashlib
import statistics
import re
from pathlib import Path
import platform
import os
import shlex
import subprocess
import tempfile

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler',default='gcc')
parser.add_argument('--reference',action='store_true')
parser.add_argument('--measure',action='store_true',help='Opt in to native process CPU time; not physical evidence from Browser Linux.')
args=parser.parse_args()
root=Path(__file__).resolve().parent.parent
project=root/'native/projects/tinydb'
modules=('table','query','persistence','pager','index','planner','recovery','app','column','analytics','operators')
source=project/'.reference' if args.reference else project
compiler=shlex.split(args.compiler)
flags=['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O2','-I',str(project)]
print('Host:',platform.system(),platform.release(),platform.machine(),'visible_cpus='+str(os.cpu_count()),'reference='+str(args.reference),flush=True)
subprocess.run(compiler+['-dumpmachine'],check=True)
subprocess.run(compiler+['--version'],check=True)
if args.reference:
    flags+=['-DDB_COLUMN_REQUIRE_REFERENCE_PATH']
print('Flags:',' '.join(flags),flush=True)
for n in modules:
    path=source/(n+'.c')
    print(n,'source SHA256:',hashlib.sha256(path.read_bytes()).hexdigest(),flush=True)
with tempfile.TemporaryDirectory(prefix='c-foundry-operators-bench-') as tmp:
    binary=Path(tmp)/'bench'
    subprocess.run(compiler+flags+[str(source/(n+'.c')) for n in modules]+
                   [str(project/'operators-bench.c'),'-o',str(binary)],check=True)
    result=subprocess.run([str(binary)]+(['--measure'] if args.measure else []),
                          cwd=tmp,check=False,timeout=120,capture_output=True,text=True)
    print(result.stdout,end='',flush=True)
    if result.returncode:
        raise SystemExit(result.stderr.strip() or f'Benchmark failed: status {result.returncode}')
    # Validate independently fixed corpus query count, balanced positions and
    # recorded paths. Sample aggregates are collected only in measure mode.
    rows=result.stdout.splitlines();corpus=None;observed={};series={}
    methods=['fresh_auto','fresh_portable','owned_auto','owned_portable']
    for line in rows:
        if line.startswith('corpus='):
            corpus=int(line.split()[0].split('=')[1])
            assert corpus in (1,16,256) and corpus not in observed
            observed[corpus]=[]
        match=re.match(r'trial=(\d+) visit=(forward|reverse) method=(\w+) scalar=(\d+) sse2=(\d+) ',line)
        if match:
            trial,visit,method,scalar,sse2=match.groups()
            trial,scalar,sse2=map(int,(trial,scalar,sse2))
            assert 'score_payload_bytes=9216 ' in line
            assert scalar+sse2==256 and (not method.endswith('portable') or sse2==0)
            assert visit==('reverse' if trial%2 else 'forward')
            observed[corpus].append((trial,method))
            if args.measure:
                elapsed=re.search(r'verified_action_cpu_s=([0-9.]+)',line)
                assert elapsed
                series.setdefault((corpus,method),[]).append(float(elapsed[1]))
    assert set(observed)=={1,16,256}
    for samples in observed.values():
        assert samples==[(t,methods[(t+p)%4]) for t in range(4) for p in range(4)]
    for (corpus,method),samples in series.items():
        print(f'corpus={corpus} {method}: CPU seconds samples={samples} median={statistics.median(samples):.6f} range={max(samples)-min(samples):.6f}')
    print('PASS independent corpus rotation and path accounting; direct result check cost included in every action.')
