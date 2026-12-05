#!/usr/bin/env python3
"""Correctness-first learner benchmark; optional native CPU and lifecycle wall time."""
import argparse
import hashlib
import statistics
import re
import shutil
from pathlib import Path
import platform
import os
import shlex
import subprocess
import tempfile

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler',default='gcc')
parser.add_argument('--reference',action='store_true')
parser.add_argument('--guest',action='store_true',help='Count-only Browser Linux; no native clock evidence.')
parser.add_argument('--parallel',action='store_true',help='Optional actual checkpoint 13 POSIX serial/parallel snapshot comparison.')
parser.add_argument('--measure',action='store_true',help='Opt in to native process CPU time; not physical evidence from Browser Linux.')
args=parser.parse_args()
if args.guest and args.measure:
    parser.error('native timing is not offered in guest')
root=Path(__file__).resolve().parent.parent
project=root/'native/projects/tinydb'
modules=('table','query','persistence','pager','index','planner','recovery','app','column','analytics','operators')
if args.parallel:
    if platform.system() not in ('Linux','Darwin','FreeBSD'):
        raise SystemExit('POSIX parallel adapter unsupported; no result.')
    modules+=('transaction','coordinator')
source=project/'.reference' if args.reference else project
compiler=shlex.split(args.compiler)
flags=['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror','-O2','-I',str(project)]
print('Host:',platform.system(),platform.release(),platform.machine(),'visible_cpus='+str(os.cpu_count()),'reference='+str(args.reference),flush=True)
subprocess.run(compiler+['-dumpmachine'],check=True)
subprocess.run(compiler+['--version'],check=True)
if args.guest:flags+=['-DPERF_GUEST']
if args.parallel:
    flags+=['-pthread','-DPERF_PARALLEL_POSIX']
if args.reference:
    flags+=['-DDB_COLUMN_REQUIRE_REFERENCE_PATH']
if shutil.which('lscpu'):
    try:
        info=subprocess.run(['lscpu'],capture_output=True,text=True,timeout=10)
        if info.returncode==0:
            visible='\n'.join(l for l in info.stdout.splitlines() if 'Hypervisor' in l or 'Virtualization type' in l)
            print(visible or 'Host virtualization information not reported',flush=True)
        else:print('Host topology/virtualization report unavailable',flush=True)
    except (OSError,subprocess.SubprocessError):
        print('Host topology/virtualization report unavailable',flush=True)
else:print('Host topology/virtualization report unavailable',flush=True)
print('Flags:',' '.join(flags),flush=True)
for path in [source/(n+'.c') for n in modules]+[project/(n+'.h') for n in modules]+[project/'operators-bench.c']:
    print(path.relative_to(project),'source SHA256:',hashlib.sha256(path.read_bytes()).hexdigest(),flush=True)
def check_payload(line,expected):
    # Parse tokens, not substring matching: missing, duplicate and wrong
    # reported fields cannot become accepted evidence.
    for name,value in expected.items():
        found=re.findall(r'(?:^| )'+re.escape(name)+r'=([0-9]+)(?= |$)',line)
        assert found==[str(value)],f'wrong payload field: {name}'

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
    rows=result.stdout.splitlines();corpus=None;observed={};series={};join_series={};join_fixture=None
    sizes=re.fullmatch(r'clock=(none count-only|process CPU time) sizeof_DbApp=(\d+) sizeof_DbColumnSnapshot=(\d+) sizeof_CorpusItem=(\d+) sizeof_int=(\d+) sizeof_int32_t=(\d+)',rows[0])
    assert sizes and sizes[1]==('process CPU time' if args.measure else 'none count-only')
    app_bytes,snapshot_bytes,item_bytes,id_bytes,score_bytes=map(int,sizes.groups()[1:])
    assert item_bytes>=app_bytes+snapshot_bytes and id_bytes>0 and score_bytes>0
    payload_control=False
    header=re.fullmatch(r'DB_CAPACITY=16 sizeof_DbRow=(\d+) clock_ticks_per_second=(\d+)',rows[1])
    assert header and int(header[1])>0 and int(header[2])>0
    row_bytes=int(header[1])
    methods=['fresh_auto','fresh_portable','owned_auto','owned_portable']
    for line in rows:
        fixture=re.match(r'rows_per_side=(4|8|16) skew=([01]) repeats='+('8' if args.guest else '1000')+' ',line)
        if fixture:join_fixture=(int(fixture[1]),int(fixture[2]))
        if args.measure and line.startswith('trial=') and 'visit=' not in line:
            for method,seconds in re.findall(r'(\w+)_cpu_s=([0-9.]+)',line):
                join_series.setdefault((join_fixture,method),[]).append(float(seconds))
        if line.startswith('corpus='):
            corpus=int(line.split()[0].split('=')[1])
            assert corpus in (1,16,256) and corpus not in observed
            observed[corpus]=[]
            check_payload(line,{'allocated_bytes':corpus*item_bytes,
                'logical_score_bytes':corpus*9*score_bytes,'row_object_bytes':corpus*9*row_bytes,
                'copied_id_score_payload_bytes':corpus*9*(id_bytes+score_bytes),'queries_per_method':256})
        match=re.match(r'trial=(\d+) visit=(forward|reverse) method=(\w+) scalar=(\d+) sse2=(\d+) ',line)
        if match:
            trial,visit,method,scalar,sse2=match.groups()
            trial,scalar,sse2=map(int,(trial,scalar,sse2))
            expected_fresh=0 if method.startswith('owned') else 256*9*(id_bytes+score_bytes)
            expected_payload={'score_payload_bytes':256*9*score_bytes,'fresh_copy_payload_bytes':expected_fresh}
            check_payload(line,expected_payload)
            if expected_fresh and not payload_control:
                bad=line.replace(f'fresh_copy_payload_bytes={expected_fresh}','fresh_copy_payload_bytes=0')
                assert bad!=line
                try:check_payload(bad,expected_payload)
                except AssertionError as error:
                    assert str(error)=='wrong payload field: fresh_copy_payload_bytes'
                    payload_control=True
                else:raise AssertionError('wrong fresh payload report accepted')
            assert scalar+sse2==256 and (not method.endswith('portable') or sse2==0)
            assert visit==('reverse' if trial%2 else 'forward')
            observed[corpus].append((trial,method))
            if args.measure:
                elapsed=re.search(r'verified_action_cpu_s=([0-9.]+)',line)
                assert elapsed
                series.setdefault((corpus,method),[]).append(float(elapsed[1]))
    assert payload_control,'missing fresh payload negative control'
    print('PASS wrong reported fresh-copy payload rejected by independent parser')
    assert set(observed)=={1,16,256}
    for samples in observed.values():
        assert samples==[(t,methods[(t+p)%4]) for t in range(4) for p in range(4)]
    if args.measure:
        assert set(join_series)=={((n,skew),method) for n in (4,8,16) for skew in (0,1)
                                 for method in ('id_action','score_action','two_selections','nested_action','merge_action','hash_action')}
        for (fixture,method),samples in join_series.items():
            assert len(samples)==3
            print(f'join rows/skew={fixture} {method}: CPU seconds samples={samples} median={statistics.median(samples):.6f} range={max(samples)-min(samples):.6f}')
    for (corpus,method),samples in series.items():
        print(f'corpus={corpus} {method}: CPU seconds samples={samples} median={statistics.median(samples):.6f} range={max(samples)-min(samples):.6f}')
    if args.parallel:
        actual=[line for line in rows if line.startswith('parallel_fixture_rows=')]
        expected=[]
        repeats=4 if args.guest else 64
        parallel_series={}
        for count,selected,total,lo,hi in ((9,5,425,80,90),(3,2,170,80,90)):
            for trial in range(4):
                for position in range(2):
                    parallel=(trial+position)%2!=0
                    label='parallel' if parallel else 'serial'
                    expected.append((count,label,f'parallel_fixture_rows={count} trial={trial} method={label} generation=7 repeats={repeats} two_jobs={repeats if count==9 and parallel else 0} count={selected} sum={total} min={lo} max={hi}'))
        assert len(actual)==len(expected)
        for line,(count,label,prefix) in zip(actual,expected):
            if args.measure:
                matched=re.fullmatch(re.escape(prefix)+r' elapsed_ns=([0-9]+)',line)
                assert matched
                parallel_series.setdefault((count,label),[]).append(int(matched[1]))
            else:assert line==prefix
        for (count,label),samples in parallel_series.items():
            print(f'parallel snapshot rows={count} {label}: lifecycle+oracle wall_ns={samples} median={statistics.median(samples)} range={max(samples)-min(samples)}')
        print('PASS exact CP13 generation, range result, actual two-job/fallback path, balanced rotations; includes thread creation/join and observer cost.')
    print('PASS independent corpus rotation and path accounting; direct result check cost included in every action.')
