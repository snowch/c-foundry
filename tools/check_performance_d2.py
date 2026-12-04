#!/usr/bin/env python3
"""Independent portable D2 checks; explicitly opt-in native POSIX/counter evidence."""
import argparse
import pathlib
import platform
import re
import shlex
import shutil
import subprocess
import tempfile
import statistics
ROOT=pathlib.Path(__file__).resolve().parent.parent
EXAMPLES=ROOT/'native/examples'
THREADS=ROOT/'native/performance-d2/thread_driver.c'
FLAGS=['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror']
CASES={
'perf-counters-1':('illustrative IPC=1 value=2.00\nevents per unit=1 value=15.00\nzero denominator=0 retained=15.00','ratio(120,60','ratio(150,60','illustrative IPC=1 value=2.50\nevents per unit=1 value=15.00\nzero denominator=0 retained=15.00'),
'perf-counters-2':('synthetic leaves scan=3 parse=2 plan=1\nroot inclusive=6\ninvalid=0 retained=6','SCAN,PARSE,SCAN,PLAN,SCAN,PARSE','SCAN,PARSE,SCAN,SCAN,SCAN,PARSE','synthetic leaves scan=4 parse=2 plan=0\nroot inclusive=6\ninvalid=0 retained=6'),
'perf-scaling-1':('modeled p=1 speedup=4/4\nmodeled p=2 speedup=8/5\nmodeled p=4 speedup=16/7\nmodeled p=8 speedup=32/11\ninvalid=0 retained=32/11','{1,2,4,8}','{1,2,4,16}','modeled p=1 speedup=4/4\nmodeled p=2 speedup=8/5\nmodeled p=4 speedup=16/7\nmodeled p=16 speedup=64/19\ninvalid=0 retained=64/19'),
'perf-scaling-2':('worker=0 range=0..6 visits=6 sum=21\nworker=1 range=6..12 visits=6 sum=57\nworker=2 range=12..18 visits=6 sum=93\nworker=3 range=18..23 visits=5 sum=105\ntotal visits=23 sum=276\nzero workers rejected=1','run(23,4)','run(23,3)','worker=0 range=0..8 visits=8 sum=36\nworker=1 range=8..16 visits=8 sum=100\nworker=2 range=16..23 visits=7 sum=140\ntotal visits=23 sum=276\nzero workers rejected=1'),
'perf-intensity-1':('synthetic low=1 intensity=0.25 bound=1.00\nsynthetic high=1 intensity=2.00 bound=8.00\nzero bytes=0 retained=2.00/8.00','roof(16,64','roof(32,64','synthetic low=1 intensity=0.50 bound=2.00\nsynthetic high=1 intensity=2.00 bound=8.00\nzero bytes=0 retained=2.00/8.00'),
'perf-intensity-2':('low sum=24 ops=8 model bytes=32\nhigh sum=80 ops=16 model bytes=32','{1,2,3,4}','{1,2,3,5}','low sum=26 ops=8 model bytes=32\nhigh sum=86 ops=16 model bytes=32'),
}
def need(ok,msg):
    if not ok:raise AssertionError(msg)
def run(args,**kw):
    return subprocess.run([str(a) for a in args],check=True,timeout=90,**kw)
def output(args):
    return run(args,text=True,capture_output=True).stdout.rstrip('\n')
RANGES={(23,4):[(0,6),(6,12),(12,18),(18,23)],(3,8):[(0,1),(1,2),(2,3),(3,3),(3,3),(3,3),(3,3),(3,3)],(0,4):[(0,0)]*4,(100000,4):[(0,25000),(25000,50000),(50000,75000),(75000,100000)]}
def verify_threads(text,measured=False):
    lines=text.splitlines();idx=0;samples={'local':[],'locked':[]}
    fixtures=[(mode,n,p) for mode in ('local','locked') for n,p in [(23,4),(3,8),(0,4)]]
    if measured:fixtures=[(mode,100000,4) for i in range(3) for mode in (('local','locked') if i%2==0 else ('locked','local'))]
    for mode,n,p in fixtures:
        for i,(b,e) in enumerate(RANGES[n,p]):
            want=f'{mode} n={n} p={p} worker={i} range={b}..{e} visits={e-b} sum={(e*(e+1)-b*(b+1))//2}'
            need(idx<len(lines) and lines[idx]==want,'wrong worker result');idx+=1
        want=f'{mode} n={n} p={p} total visits={n} sum={n*(n+1)//2}'
        need(idx<len(lines),'missing total')
        if measured:
            found=re.fullmatch(re.escape(want)+r' elapsed_ns=([0-9]+)',lines[idx])
            need(found,'wrong measured total');samples[mode].append(int(found[1]))
        else:need(lines[idx]==want,'wrong total')
        idx+=1
    if not measured:
        need(lines[idx:]==['partial created=2 joined=2','invalid workers rejected; partial result not published'],'partial or invalid result published')
    else:
        need(idx==len(lines),'extra measured records')
        for mode,v in samples.items():print(f'{mode}: whole lifecycle samples_ns={v} median_ns={statistics.median(v)} range_ns={max(v)-min(v)}')
def compile_thread(cc,level,source,binary,measure=False):
    run(cc+FLAGS+[level,'-pthread']+(['-DPERF_THREADS_CLOCK'] if measure else [])+[source,'-o',binary])
def counter_evidence(stderr):
    # perf CSV: count, unit, event, elapsed enabled/running time, percent running.
    # Unknown formats, missing events, unavailable or duplicate records fail closed.
    found={}
    for line in stderr.splitlines():
        parts=line.split(',')
        if len(parts)<5 or parts[2] not in ('instructions','cycles'):continue
        event=parts[2]
        if event in found or not parts[0].isdigit():return None
        try:running=float(parts[4]);interval=int(parts[3])
        except ValueError:return None
        if not (0<running<=100 and interval>0):return None
        found[event]=(int(parts[0]),running)
    if set(found)!= {'instructions','cycles'} or not found['cycles'][0]:return None
    return found

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler',default='gcc');parser.add_argument('--guest',action='store_true')
    parser.add_argument('--threads',action='store_true');parser.add_argument('--measure-threads',action='store_true')
    parser.add_argument('--counters',action='store_true');args=parser.parse_args()
    need(not(args.guest and (args.measure_threads or args.counters)),'native measurements unavailable in guest')
    cc=shlex.split(args.compiler);levels=('-O2',) if args.guest else ('-O0','-O2','-O3')
    print('compiler:',output(cc+['--version']).splitlines()[0]);print('target:',output(cc+['-dumpmachine']))
    print('host:',platform.system(),platform.release(),platform.machine(),'flags:',shlex.join(FLAGS),'levels:',*levels)
    with tempfile.TemporaryDirectory(prefix='foundry-perf-d2-') as d:
        work=pathlib.Path(d);source=work/'example.c';binary=work/'example'
        for lesson,(original,old,new,edited) in CASES.items():
            authored=(EXAMPLES/(lesson+'.c')).read_text()
            need(authored.count(old)==1,lesson+' unique edit')
            for level in levels:
                for code,want in ((authored,original),(authored.replace(old,new),edited)):
                    source.write_text(code);run(cc+FLAGS+[level,source,'-o',binary])
                    need(output([binary])==want,lesson+' wrong output')
            print('PASS D2 independent original/edit:',lesson)
        # A model that picks max rather than min must fail on the low fixture.
        authored=(EXAMPLES/'perf-intensity-1.c').read_text()
        source.write_text(authored.replace('memory<8?memory:8','memory>8?memory:8'))
        run(cc+FLAGS+['-O2',source,'-o',binary])
        need(output([binary])!=CASES['perf-intensity-1'][0],'reversed roof bound survived')
        print('PASS D2 reversed min/max negative control')
        if args.threads or args.guest or args.measure_threads:
            if platform.system() not in ('Linux','Darwin','FreeBSD'):raise SystemExit('POSIX thread adapter unsupported; no result')
            print('thread flags: -pthread; no clock adapter in count-only build')
            for level in levels:
                compile_thread(cc,level,THREADS,binary);verify_threads(output([binary]))
            authored=THREADS.read_text()
            for label,old,new in (
                ('wrong partition','b+q+(i<r)','b+q+(i<r)-(i==0&&n>0)'),
                ('duplicate worker','Worker w=workers[i];','Worker w=workers[i==1?0:i];'),
                ('duplicate contribution','total+=workers[i].sum;visits+=workers[i].visits;',
                 'total+=workers[!locked&&i==1?0:i].sum;visits+=workers[!locked&&i==1?0:i].visits;')):
                need(authored.count(old)==1,label+' anchor');source.write_text(authored.replace(old,new))
                compile_thread(cc,'-O2',source,binary)
                try:verify_threads(output([binary]))
                except AssertionError as error:
                    need(str(error)==('wrong total' if label=='duplicate contribution' else 'wrong worker result'),label+' failure reason')
                    print('PASS D2 thread negative control:',label)
                else:raise AssertionError(label+' survived')
            print('PASS D2 actual POSIX locked/local ranges, empty/tails, partial join and independent worker results')
            if args.measure_threads:
                compile_thread(cc,'-O2',THREADS,binary,True)
                print('Optional native POSIX CLOCK_MONOTONIC whole thread lifecycle: -O2 -pthread -DPERF_THREADS_CLOCK; no physical speed claim')
                verify_threads(output([binary]),True)
        need(counter_evidence('120,,instructions,1000,100.0\n60,,cycles,1000,100.0')=={'instructions':(120,100.0),'cycles':(60,100.0)},'counter fixture')
        for bad in ('<not counted>,,instructions,0,0','120,,instructions,1000,100.0','120,,instructions,1000,100.0\n0,,cycles,1000,100.0'):
            need(counter_evidence(bad) is None,'unavailable counter accepted')
        print('PASS D2 counter availability parser negative controls')
        if args.counters:
            if platform.system()!='Linux' or not shutil.which('perf'):
                print('Counter capability unavailable: Linux perf absent');return
            try:print('perf version:',output(['perf','--version']))
            except (OSError,subprocess.SubprocessError) as error:
                print('Counter capability unavailable:',error);return
            # Verified existing portable C workload; perf observes only this child.
            run(cc+FLAGS+['-O2',EXAMPLES/'perf-intensity-2.c','-o',binary])
            need(output([binary])==CASES['perf-intensity-2'][0],'counter workload incorrect')
            try:result=subprocess.run(['perf','stat','-x',',','-e','instructions,cycles','--',str(binary)],capture_output=True,text=True,timeout=30)
            except (OSError,subprocess.SubprocessError) as error:
                print('Counter observation unavailable:',error);return
            print('Actual perf stderr (event availability / running fraction / errors):')
            print(result.stderr.rstrip())
            evidence=counter_evidence(result.stderr)
            if result.returncode==0 and result.stdout.rstrip('\n')==CASES['perf-intensity-2'][0] and evidence:
                print('Actual process-wide counter records, count and percent running:',evidence)
                print('Counts may be scaled when multiplexed; no isolated kernel or hardware guarantee')
            else:print('Counter observation unavailable or incomplete; do not infer IPC')
if __name__=='__main__':main()
