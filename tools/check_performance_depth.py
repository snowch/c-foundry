#!/usr/bin/env python3
"""Separate optional linked-code, working-set and sample-tree evidence."""
import argparse
import collections
import hashlib
import pathlib
import platform
import re
import shlex
import shutil
import subprocess
import tempfile

from check_performance import HARNESS, FLAGS, output, command, require, verify_report

STACKS = (
    ('root','plan','scan'), ('root','plan','scan'),
    ('root','execute','scan'), ('root','execute','scan'), ('root','execute','scan'),
    ('root','execute','emit'), ('root',),
)
EXPECTED_TREE = {
    ('root',): (7,1),
    ('root','plan'): (2,0), ('root','plan','scan'): (2,2),
    ('root','execute'): (4,0), ('root','execute','scan'): (3,3),
    ('root','execute','emit'): (1,1),
}

def tree(stacks):
    inclusive, own = collections.Counter(), collections.Counter()
    for stack in stacks:
        require(stack and all(stack), 'empty stack or frame')
        own[stack] += 1
        for depth in range(1,len(stack)+1):
            inclusive[stack[:depth]] += 1
    return {path:(count,own[path]) for path,count in inclusive.items()}

def render(stacks):
    """Text equivalent of a flame graph: width fraction, full parent path."""
    counts=tree(stacks)
    print('Path | inclusive samples | self samples | width / total samples')
    for path,(count,self_count) in sorted(counts.items()):
        print(f'{" > ".join(path)} | {count} | {self_count} | {count}/{len(stacks)}')
    print('Horizontal order is not chronology; widths represent samples, not calls.')

def modeled_future(n,distance):
    require(n>=0 and distance>0,'invalid look-ahead model')
    return [i+distance for i in range(n) if distance<n-i]

def parse_perf_stacks(raw):
    # Conservative default Linux perf script format: sample header then
    # indented address / symbol / DSO rows, leaf first. Unknown layouts
    # cannot silently become a partial profile.
    stacks=[]
    for group in re.split(r'\n\s*\n',raw.strip()):
        if not group.strip():continue
        lines=group.splitlines()
        if len(lines)<2 or lines[0].startswith((' ','\t')) or not lines[0].rstrip().endswith(':'):
            return None
        frames=[]
        for line in lines[1:]:
            frame=re.fullmatch(r'\s+[0-9a-fA-F]+\s+(.+?)\s+\((.+)\)\s*',line)
            if not frame:return None
            frames.append(frame[1]+' ('+frame[2]+')')
        stacks.append(tuple(reversed(frames)))
    return stacks

def rate(useful_bytes, ns):
    require(useful_bytes>=0 and ns>=0,'invalid rate inputs')
    return useful_bytes*1e9/ns if ns>0 else None

def run_lto(cc,work,evidence):
    # Probe compile AND link on the selected toolchain before claiming capability.
    probe=work/'probe.c';probe.write_text('int main(void){return 0;}\n')
    try:
        command(cc+FLAGS+['-O2','-flto',probe,'-o',work/'probe'],capture_output=True)
    except subprocess.CalledProcessError as error:
        print('SKIP LTO compile/link probe:',error.stderr.decode(errors='replace').strip())
        return
    require(output([work/'probe'])=='','LTO probe execution failed')
    kernel=HARNESS/'lto_kernel.c'
    driver=HARNESS/'lto_driver.c'
    for label,extra in [('plain',[]),('lto',['-flto'])]:
        flags=cc+FLAGS+['-O2']+extra
        for fixture,source,expected in (
            ('original',driver.read_text(),'after=17 stored=17 sum=10'),
            ('edited',driver.read_text().replace('1,2,3,4','1,2,3,9'),'after=17 stored=17 sum=15'),
            ('wrong',driver.read_text().replace('1,2,3,4','1,2,3,9'),'after=17 stored=17 sum=10'),
        ):
            caller=work/'caller.c';caller.write_text(source)
            binary=work/'linked'
            commands=[flags+['-c',kernel,'-o',work/'kernel.o'],
                      flags+['-c',caller,'-o',work/'caller.o'],
                      flags+[work/'kernel.o',work/'caller.o','-o',binary]]
            for args in commands:
                print('$',shlex.join(map(str,args)))
                command(args)
            actual=output([binary])
            require((actual==expected)==(fixture!='wrong'),'linked result oracle')
            print(label,fixture,actual,'PASS' if fixture!='wrong' else 'rejected wrong expectation')
            if fixture!='original':continue
            print('kernel SHA256:',hashlib.sha256(kernel.read_bytes()).hexdigest(),
                  'driver SHA256:',hashlib.sha256(source.encode()).hexdigest())
            for tool,args,suffix in [('nm',[], 'symbols.txt'),('objdump',['-d'],'disassembly.txt')]:
                if not shutil.which(tool):
                    print('SKIP linked inspection:',tool,'absent');continue
                try:
                    listing=output([tool,*args,binary])
                except subprocess.CalledProcessError:
                    print('SKIP linked inspection:',tool,'unsupported');continue
                if evidence:
                    (evidence/f'{label}-{suffix}').write_text(listing+'\n')
                print(tool,'linked output SHA256',hashlib.sha256((listing+'\n').encode()).hexdigest())
                if tool=='nm':
                    print('Observed function symbols:',[line for line in listing.splitlines() if 'add_read' in line or 'sum4' in line])
                else:
                    for block in listing.split('\n\n'):
                        if '<main>:' in block:print(block)
    print('Inspect linked main and symbols, not source or pre-link listing alone. No speedup inferred.')

def build_scan(cc,work,measure):
    obj,binary=work/'scan.o',work/'sweep'
    command(cc+FLAGS+['-O2','-c',HARNESS/'scan.c','-o',obj])
    command(cc+FLAGS+['-O2','-DPERF_SWEEP']+(['-DPERF_POSIX_CLOCK'] if measure else [])+
            [HARNESS/'driver.c',obj,'-o',binary])
    return binary

def sweep(cc,work,measure,reps,max_mib):
    binary=build_scan(cc,work,measure)
    for side in (32,128,512,1024,2048,4096):
        n=side*side
        if n*4>max_mib*1024*1024:break
        print(f'working extent={side}x{side} allocation_bytes={n*4} useful_bytes_per_scan={n*4} seed=5 warmups=3')
        report=output([binary,side,side,5,reps])
        samples=verify_report(report,side,side,5,reps,measure)
        if measure:
            for order,values in samples.items():
                print(order,'useful requested B/s:',
                      [round(rate(n*4,t),2) if t else 'unavailable' for t in values])
    for file in ('scan.c','driver.c'):
        print(file,'source SHA256:',hashlib.sha256((HARNESS/file).read_bytes()).hexdigest())
    print('Sweep flags: -O2 -DPERF_SWEEP' + (' -DPERF_POSIX_CLOCK' if measure else '') + '; separate TUs, no LTO')
    print('Allocation footprint is not confirmed cache residency; useful requested bytes are not physical traffic.')

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler',default='gcc')
    parser.add_argument('--lto',action='store_true')
    parser.add_argument('--guest',action='store_true',help='Count-only Browser Linux; no elapsed or profiling evidence.')
    parser.add_argument('--sweep',action='store_true')
    parser.add_argument('--measure',action='store_true')
    parser.add_argument('--profile',action='store_true')
    parser.add_argument('--repetitions',type=int,default=3)
    parser.add_argument('--max-mib',type=int,choices=(1,4,16,64),default=4)
    parser.add_argument('--evidence-dir',type=pathlib.Path)
    args=parser.parse_args()
    require(1<=args.repetitions<=21,'invalid repetitions')
    require(not args.guest or not(args.measure or args.profile),'native observations unavailable in guest')
    require(not args.measure or args.sweep,'--measure needs --sweep')
    cc=shlex.split(args.compiler)
    print('compiler:',output(cc+['--version']).splitlines()[0],
          'target:',output(cc+['-dumpmachine']))
    print('host:',platform.system(),platform.release(),platform.machine(),
          'flags:',shlex.join(FLAGS),'-O2')
    if shutil.which('lscpu'):
        print('\n'.join(l for l in output(['lscpu']).splitlines() if 'Hypervisor' in l or 'Virtualization type' in l))
    if args.evidence_dir:args.evidence_dir.mkdir(parents=True,exist_ok=False)
    require(tree(STACKS)==EXPECTED_TREE,'independent 7-sample fixture')
    require(tree(STACKS[:-1])!=EXPECTED_TREE,'missing sample accepted')
    require(tree(tuple((s[0],s[-1]) for s in STACKS))!=EXPECTED_TREE,'merged parents accepted')
    edited=tree(STACKS+(('root','execute','emit'),))
    require(edited=={**EXPECTED_TREE,('root',):(8,1),('root','execute'):(5,0),
                      ('root','execute','emit'):(2,2)},'edited stack fixture')
    require(modeled_future(16,4)==list(range(4,16)) and modeled_future(4,4)==[] and
            modeled_future(0,4)==[],'bounded prefetch model')
    require(rate(64,8)==8e9 and rate(64,0) is None,'positive denominator')
    raw='work 42 0.01: cpu-clock:\n  ab leaf (app)\n  cd root (app)\n\n'
    require(parse_perf_stacks(raw)==[('root (app)','leaf (app)')],'stack orientation')
    require(parse_perf_stacks(raw+'lost records') is None,'partial profile accepted')
    print('PASS edited eight-stack, bounded look-ahead, positive denominator and strict raw-stack parser fixtures')
    print('Synthetic sample fixture (not profiler data):')
    render(STACKS)
    with tempfile.TemporaryDirectory(prefix='foundry-perf-depth-') as d:
        work=pathlib.Path(d)
        if args.lto:run_lto(cc,work,args.evidence_dir)
        if args.sweep:sweep(cc,work,args.measure,args.repetitions,args.max_mib)
        if args.profile:
            if platform.system()!='Linux' or not shutil.which('perf'):
                print('SKIP actual profiling: Linux perf absent')
            else:
                # Actual bounded process only. No system-wide profiling.
                binary=build_scan(cc,work,False)
                workload=[binary,1024,1024,5,21]
                verify_report(output(workload),1024,1024,5,21,False)
                data=work/'perf.data'
                print('perf:',output(['perf','--version']))
                record=['perf','record','-e','cpu-clock','-F','99','-g','-o',data,'--',*workload]
                print('$',shlex.join(map(str,record)))
                result=subprocess.run(list(map(str,record)),capture_output=True,text=True,timeout=90)
                if result.returncode:
                    print('SKIP actual profiling: collection unavailable',result.stderr)
                else:
                    verify_report(result.stdout,1024,1024,5,21,False)
                    print('Actual collection diagnostic:',result.stderr)
                    try:
                        script=output(['perf','script','--show-lost-events','-i',data])
                    except subprocess.CalledProcessError as error:
                        print('SKIP profile decoding:',error)
                        return
                    if args.evidence_dir:(args.evidence_dir/'perf-script.txt').write_text(script+'\n')
                    print('Actual stack records (raw, no inferred timing; check unknown and lost frames):')
                    print(script or 'No samples resolved; no profile inferred.')
                    stacks=parse_perf_stacks(script)
                    if not stacks or 'lost' in result.stderr.lower():
                        print('SKIP actual aggregation: empty/unknown layout or potentially lost records; inspect raw diagnostics.')
                    else:
                        print('Unknown frame occurrences:',sum('[unknown]' in frame for stack in stacks for frame in stack))
                        render(stacks)
if __name__=='__main__':main()
