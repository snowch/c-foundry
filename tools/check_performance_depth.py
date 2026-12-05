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
from html import escape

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

def flame_spans(stacks):
    """Half-open x spans in sample units, not a time axis."""
    counts=tree(stacks)
    children=collections.defaultdict(list)
    for path in counts:children[path[:-1]].append(path)
    spans={}
    def visit(parent,x):
        for path in sorted(children[parent]):
            width=counts[path][0]
            spans[path]=(x,width)
            visit(path,x)
            x+=width
    visit((),0)
    return spans

def write_flame_svg(stacks,destination,label):
    spans=flame_spans(stacks)
    total=len(stacks);maximum=max(map(len,spans))
    # 1000 display units; exact logical sample-unit geometry independently
    # checked before rendering. Textual tree is also printed by render().
    parts=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 {24*maximum}" role="img" aria-labelledby="title desc">',
           f'<title id="title">{escape(label)}</title>',
           '<desc id="desc">Stack depth bottom to top; width is sample fraction, horizontal order is not chronology. Full paths and counts appear in each frame title and the accompanying textual tree.</desc>']
    for path,(start,width) in spans.items():
        x=1000*start/total;w=1000*width/total;y=(maximum-len(path))*24
        color='#f1bc74' if len(path)%2 else '#f4d7a8'
        title=escape(' > '.join(path)+f': {width}/{total} inclusive samples')
        parts.append(f'<g><title>{title}</title><rect x="{x:.6f}" y="{y}" width="{w:.6f}" height="23" fill="{color}" stroke="#63422e"/>')
        # Never draw overlapping labels. The complete frame title and
        # printed text table retain small frame names without truncation.
        if w>=100 and len(path[-1])*7<w-6:
            parts.append(f'<text x="{x+3:.6f}" y="{y+17}" font-size="12" fill="#24180f">{escape(path[-1])}</text>')
        parts.append('</g>')
    parts.append('</svg>')
    destination.write_text('\n'.join(parts)+'\n')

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
            frame=re.fullmatch(r'\s+([0-9a-fA-F]+)\s+(.+?)\s+\((.+)\)\s*',line)
            if not frame:return None
            symbol=re.sub(r'\+0x[0-9a-fA-F]+(?:/0x[0-9a-fA-F]+)?$','',frame[2])
            if '[unknown]' in symbol:symbol+=' @'+frame[1]
            frames.append(symbol+' ('+frame[3]+')')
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
            ('wrong',driver.read_text(),'after=17 stored=17 sum=10'),
        ):
            caller=work/'caller.c';caller.write_text(source)
            binary=work/'linked'
            selected_kernel=kernel
            if fixture=='wrong':
                selected_kernel=work/'wrong_kernel.c'
                original=kernel.read_text();anchor='p[2]+p[3]'
                require(original.count(anchor)==1,'LTO mutation anchor')
                selected_kernel.write_text(original.replace(anchor,'p[2]+p[2]'))
            commands=[flags+['-c',selected_kernel,'-o',work/'kernel.o'],
                      flags+['-c',caller,'-o',work/'caller.o'],
                      flags+[work/'kernel.o',work/'caller.o','-o',binary]]
            for args in commands:
                print('$',shlex.join(map(str,args)))
                command(args)
            actual=output([binary])
            require(actual==('after=17 stored=17 sum=9' if fixture=='wrong' else expected),'linked result oracle')
            if fixture=='wrong':require(actual!=expected,'wrong work accepted')
            print(label,fixture,actual,'PASS' if fixture!='wrong' else 'rejected wrong result')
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

def build_scan(cc,work,measure,profile=False):
    obj,binary=work/'scan.o',work/'sweep'
    optional=['-g','-fno-omit-frame-pointer'] if profile else []
    command(cc+FLAGS+['-O2']+optional+['-c',HARNESS/'scan.c','-o',obj])
    command(cc+FLAGS+['-O2','-DPERF_SWEEP']+optional+(['-DPERF_POSIX_CLOCK'] if measure else [])+
            [HARNESS/'driver.c',obj,'-o',binary])
    return binary

def sweep(cc,work,measure,reps,max_mib):
    binary=build_scan(cc,work,measure)
    for side in (32,128,512,1024,2048,4096):
        n=side*side
        if n*4>max_mib*1024*1024:break
        for banks in (1,2):
            if n*4*banks>max_mib*1024*1024 or reps<banks:continue
            print(f'working extent={side}x{side} banks={banks} allocation_bytes={n*4*banks} useful_bytes_per_scan={n*4} seeds=5+bank warmups={3*banks}')
            report=output([binary,side,side,5,reps,banks])
            samples=verify_report(report,side,side,5,reps,measure,banks=banks)
            if banks==2:
                bad=report.replace(f'allocation_bytes={n*4*banks} ',f'allocation_bytes={n*4} ',1)
                require(bad!=report,'allocation mutation anchor')
                try:verify_report(bad,side,side,5,reps,measure,banks=banks)
                except AssertionError as error:require(str(error)=='wrong sweep allocation metadata','wrong metadata rejection')
                else:raise AssertionError('incorrect two-bank allocation accepted')
            # Retain bank identity and all checked sample rows.
            print(report)
            if measure:
                for order,values in samples.items():
                    print(order,'useful requested B/s:',
                          [round(rate(n*4,t),2) if t else 'unavailable' for t in values])
    for invalid in ((32,32,5,0,1),(32,32,5,3,0),(32,32,5,3,4),(4096,4096,5,3,2)):
        result=subprocess.run([str(binary),*map(str,invalid)],capture_output=True,text=True,timeout=10)
        require(result.returncode==2 and not result.stdout,'invalid sweep admission accepted')
    source=(HARNESS/'driver.c').read_text()
    anchor='const uint32_t *values=n?a+bank*n:NULL;'
    require(source.count(anchor)==2,'bank mutation anchor')
    mutant=work/'wrong_bank.c'
    before,after=source.rsplit(anchor,1)
    mutant.write_text(before+'const uint32_t *values=a;'+after)
    bad=work/'wrong_bank'
    command(cc+FLAGS+['-O2','-DPERF_SWEEP','-I',HARNESS,mutant,work/'scan.o','-o',bad])
    result=subprocess.run([str(bad),'32','32','5','2','2'],capture_output=True,text=True,timeout=10)
    require(result.returncode==1 and 'result mismatch' in result.stderr,'wrong-bank negative control not rejected')
    print('PASS wrong bank negative control; different seeded bank result rejected')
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
    parser.add_argument('--repetitions',type=int,default=6)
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
        try:
            print('\n'.join(l for l in output(['lscpu']).splitlines() if any(label in l for label in ('Hypervisor','Virtualization type','Model name','L1d cache','L2 cache','L3 cache','CPU(s):'))))
        except subprocess.SubprocessError:
            print('Host virtualization/topology report unavailable')
    else:print('Host topology/virtualization report unavailable')
    if args.evidence_dir:args.evidence_dir.mkdir(parents=True,exist_ok=False)
    require(tree(STACKS)==EXPECTED_TREE,'independent 7-sample fixture')
    require(flame_spans(STACKS)=={
        ('root',):(0,7),('root','execute'):(0,4),('root','execute','emit'):(0,1),
        ('root','execute','scan'):(1,3),('root','plan'):(4,2),('root','plan','scan'):(4,2)
    },'independent flame sample geometry')
    require(tree(STACKS[:-1])!=EXPECTED_TREE,'missing sample accepted')
    require(tree(tuple((s[0],s[-1]) for s in STACKS))!=EXPECTED_TREE,'merged parents accepted')
    edited=tree(STACKS+(('root','execute','emit'),))
    require(edited=={**EXPECTED_TREE,('root',):(8,1),('root','execute'):(5,0),
                      ('root','execute','emit'):(2,2)},'edited stack fixture')
    require(modeled_future(16,4)==list(range(4,16)) and modeled_future(4,4)==[] and
            modeled_future(0,4)==[],'bounded prefetch model')
    require(rate(64,8)==8e9 and rate(64,0) is None,'positive denominator')
    raw='work 42 0.01: cpu-clock:\n  ab leaf+0x4 (app)\n  cd root (app)\n\n'
    require(parse_perf_stacks(raw)==[('root (app)','leaf (app)')],'stack orientation')
    other=raw.replace('leaf+0x4','leaf+0x8')
    require(tree(parse_perf_stacks(raw+other))[('root (app)','leaf (app)')]==(2,2),'same function offsets split')
    unknown=raw.replace('leaf+0x4','[unknown]')
    require(parse_perf_stacks(unknown+'\n'+unknown.replace('ab [','ef ['))==
            [('root (app)','[unknown] @ab (app)'),('root (app)','[unknown] @ef (app)')],'unknown addresses merged')
    require(parse_perf_stacks(raw+'lost records') is None,'partial profile accepted')
    print('PASS edited eight-stack, bounded look-ahead, positive denominator and strict raw-stack parser fixtures')
    print('Synthetic sample fixture (not profiler data):')
    render(STACKS)
    if args.evidence_dir:
        write_flame_svg(STACKS,args.evidence_dir/'synthetic-flame.svg','Synthetic seven stack samples; no profiler measurement')
    with tempfile.TemporaryDirectory(prefix='foundry-perf-depth-') as d:
        work=pathlib.Path(d)
        if args.lto:run_lto(cc,work,args.evidence_dir)
        if args.sweep:sweep(cc,work,args.measure,args.repetitions,args.max_mib)
        if args.profile:
            if platform.system()!='Linux' or not shutil.which('perf'):
                print('SKIP actual profiling: Linux perf absent')
            else:
                # Actual bounded process only. No system-wide profiling.
                binary=build_scan(cc,work,False,profile=True)
                print('Profile adapter flags: -O2 -g -fno-omit-frame-pointer; frame-pointer call graph, optimized/inlined frames may differ.')
                workload=[binary,1024,1024,5,21]
                verify_report(output(workload),1024,1024,5,21,False,banks=1)
                data=work/'perf.data'
                try:print('perf:',output(['perf','--version']))
                except (OSError,subprocess.SubprocessError) as error:
                    print('SKIP profiler capability:',error);return
                record=['perf','record','-e','cpu-clock','-F','99','--call-graph','fp','-o',data,'--',*workload]
                print('$',shlex.join(map(str,record)))
                try:result=subprocess.run(list(map(str,record)),capture_output=True,text=True,timeout=90)
                except (OSError,subprocess.SubprocessError) as error:
                    print('SKIP actual profiling:',error);return
                if result.returncode:
                    print('SKIP actual profiling: collection unavailable',result.stderr)
                else:
                    verify_report(result.stdout,1024,1024,5,21,False,banks=1)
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
                        if args.evidence_dir:
                            write_flame_svg(stacks,args.evidence_dir/'actual-sampled-flame.svg','Observed process samples: cpu-clock event, requested 99 Hz')
if __name__=='__main__':main()
