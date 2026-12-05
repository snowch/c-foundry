#!/usr/bin/env python3
"""Independent C correctness before optional native elapsed measurements."""
import argparse
import hashlib
import pathlib
import platform
import re
import shlex
import statistics
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXAMPLES = ROOT / 'native/examples'
HARNESS = ROOT / 'native/performance-checks'
FLAGS = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror']
CASES = {
    'perf-method-1': ('row=78 visits=12\ncolumn=78 visits=12', '11,12', '11,20',
                      'row=86 visits=12\ncolumn=86 visits=12'),
    'perf-method-2': ('illustrative valid=1 median=5 range=6\nwrong result accepted=0 retained=5,6\nwrong trial count accepted=0',
                      '{15,5,8}', '{15,5,11}',
                      'illustrative valid=1 median=5 range=9\nwrong result accepted=0 retained=5,9\nwrong trial count accepted=0'),
    'perf-method-3': ('extent=1 size=12\noverflow=0 retained=12\nempty=1 size=0\nelapsed=1 ticks=5\nreversed=0 retained=5\nfailed=0 retained=5\nzero=1 ticks=0',
                      'true, 10, 15', 'true, 10, 18',
                      'extent=1 size=12\noverflow=0 retained=12\nempty=1 size=0\nelapsed=1 ticks=8\nreversed=0 retained=8\nfailed=0 retained=8\nzero=1 ticks=0'),
    'perf-compiler-1': ('ordinary=15 pairs=15\nempty=0 singleton=1','{1,2,3,4,5}', '{7,2,3,4,5}',
                        'ordinary=21 pairs=21\nempty=0 singleton=7'),
    'perf-compiler-2': ('seed=0 visits=33153 sum=1590546','seed = 0','seed = 1',
                        'seed=1 visits=33153 sum=1590622'),
    'perf-locality-1': ('row: 1 2 3 4 5 6 7 8 9 10 11 12\ncolumn: 1 5 9 2 6 10 3 7 11 4 8 12\ntile: 1 2 3 5 6 7 4 8 9 10 11 12',
                        'tc = 3','tc = 2',
                        'row: 1 2 3 4 5 6 7 8 9 10 11 12\ncolumn: 1 5 9 2 6 10 3 7 11 4 8 12\ntile: 1 2 5 6 3 4 7 8 9 10 11 12'),
    'perf-locality-2': ('odd edges=1 visits=12\none=1 visits=12\nlarge=1 visits=12\nempty=1 visits=0\ninvalid=0 retained=0',
                        'check(3,4,2,3,&n)','check(3,3,2,3,&n)',
                        'odd edges=1 visits=9\none=1 visits=12\nlarge=1 visits=12\nempty=1 visits=0\ninvalid=0 retained=0'),
}

def require(p, message):
    if not p:
        raise AssertionError(message)

def expected_sum(n, seed):
    q, r = divmod(n, 97)
    return q * 4656 + sum((seed + i) % 97 for i in range(r))

def command(args, **kw):
    return subprocess.run([str(a) for a in args], timeout=60, check=True, **kw)

def output(args):
    return command(args, capture_output=True, text=True).stdout.rstrip('\n')

def verify_report(text, rows, cols, seed, reps, measured, banks=None):
    lines = text.splitlines()
    require(len(lines) == 1 + (banks is not None) + 3 * reps, 'missing or extra samples')
    if measured:
        require(re.fullmatch(r'clock=CLOCK_MONOTONIC resolution_ns=[0-9]+', lines[0]), 'invalid clock')
    else:
        require(lines[0] == 'clock=none count-only', 'unexpected measurement')
    samples = {order: [] for order in ('row','column','tile')}
    index = 1
    if banks is not None:
        require(lines[index]==f'allocation_bytes={rows*cols*4*banks} bank_count={banks} rows={rows} cols={cols} seed={seed} repetitions={reps}','wrong sweep allocation metadata')
        index+=1
    for trial in range(reps):
        positions = ('row','column','tile')
        orders = positions[trial%3:] + positions[:trial%3]
        for order in orders:
            bank=trial%banks if banks is not None else 0
            checksum=expected_sum(rows*cols,(seed+bank)%97)
            prefix = f'trial={trial} order={order} visits={rows*cols} checksum={checksum}'
            if banks is not None:prefix+=f' bank={bank}'
            line = lines[index]
            index += 1
            if measured:
                match = re.fullmatch(re.escape(prefix) + r' elapsed_ns=([0-9]+)', line)
                require(match, 'wrong result, order, or duration: '+line)
                samples[order].append(int(match[1]))
            else:
                require(line == prefix, 'wrong result or order: '+line)
    if measured:
        print(lines[0])
        for order, values in samples.items():
            med = sorted(values)[len(values)//2] if len(values)%2 else statistics.median(values)
            print(f'{order}: samples_ns={values} median_ns={med} range_ns={max(values)-min(values)}')
            if min(values)==0:
                print('Zero interval: a positive duration was not resolved; no rate inferred.')
    return samples

def build_driver(cc, level, work, kernel, measured=False):
    obj, binary = work/'scan.o', work/'scan'
    command(cc+FLAGS+[level,'-c',kernel,'-I',HARNESS,'-o',obj])
    command(cc+FLAGS+[level]+(['-DPERF_POSIX_CLOCK'] if measured else [])+
            [HARNESS/'driver.c',obj,'-I',HARNESS,'-o',binary])
    return binary

# Literal partial-tile fixture, independent from the C loop implementation.
SMALL_ORDERS = (
    [0,1,2,3,4,5,6,7,8,9,10,11],
    [0,4,8,1,5,9,2,6,10,3,7,11],
    [0,1,2,4,5,6,3,7,8,9,10,11],
)
TRACE_FIXTURES = ((3,4,2,3),(17,33,16,32),(0,4,2,3))

def expected_coordinates(rows, cols, tr, tc):
    if (rows,cols,tr,tc)==TRACE_FIXTURES[0]:
        return SMALL_ORDERS
    # Rank every coordinate by independent lexicographic order keys, not
    # by reimplementing the kernel's nested block-boundary loops.
    indices=range(rows*cols)
    def tile_key(i):
        r,c=divmod(i,cols)
        return r//tr,c//tc,r,c
    return (list(indices), sorted(indices,key=lambda i: (i%cols,i//cols)),
            sorted(indices,key=tile_key))

def verify_trace(text):
    lines=text.splitlines()
    require(len(lines)==2*3*len(TRACE_FIXTURES),'missing or extra trace records')
    for fixture_index,(rows,cols,tr,tc) in enumerate(TRACE_FIXTURES):
        for order,expected in enumerate(expected_coordinates(rows,cols,tr,tc)):
            line=lines[2*(3*fixture_index+order)]
            prefix=f'trace {rows}x{cols} tile={tr}x{tc} order={order}:'
            require(line.startswith(prefix),'wrong trace identity')
            actual=[int(v) for v in line[len(prefix):].split()]
            require(lines[2*(3*fixture_index+order)+1]==f'sum={7*rows*cols} visits={rows*cols}',
                    'trace aggregate mismatch')
            require(sorted(actual)==list(range(rows*cols)),'trace not exact once-only coverage')
            require(actual==expected,'wrong logical coordinate order')

def build_trace(cc,level,work,kernel):
    obj,binary=work/'trace.o',work/'trace'
    command(cc+FLAGS+[level,'-DPERF_TRACE','-c',kernel,'-I',HARNESS,'-o',obj])
    command(cc+FLAGS+[level,HARNESS/'trace_driver.c',obj,'-I',HARNESS,'-o',binary])
    return binary

def build_contract(cc,level,work,kernel,traced=False):
    obj,binary=work/'contract.o',work/'contract'
    command(cc+FLAGS+[level]+(['-DPERF_TRACE'] if traced else [])+
            ['-c',kernel,'-I',HARNESS,'-o',obj])
    command(cc+FLAGS+[level,'-DPERF_CONTRACT_REPORT']+
            (['-DPERF_CONTRACT_TRACE'] if traced else [])+
            [HARNESS/'contract_driver.c',obj,'-I',HARNESS,'-o',binary])
    return binary

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler',default='gcc')
    parser.add_argument('--guest',action='store_true',help='Count-only O2 checks in Browser Linux; no timing evidence.')
    parser.add_argument('--measure',action='store_true',help='Optional actual native POSIX host, not physical timing from Browser Linux.')
    parser.add_argument('--rows',type=int,default=257)
    parser.add_argument('--cols',type=int,default=129)
    parser.add_argument('--seed',type=int,default=0)
    parser.add_argument('--repetitions',type=int,default=5)
    parser.add_argument('--evidence-dir',type=pathlib.Path,help='New directory for actual compiler listings; existing paths are not overwritten.')
    args=parser.parse_args()
    require(not(args.guest and args.measure),'Guest elapsed measurements are not offered')
    levels=('-O2',) if args.guest else ('-O0','-O2','-O3')
    cc=shlex.split(args.compiler)
    require(cc,'compiler command required')
    print('compiler:',output(cc+['--version']).splitlines()[0])
    print('compiler target:',output(cc+['-dumpmachine']))
    print('host:',platform.system(),platform.release(),platform.machine())
    print('flags:',shlex.join(FLAGS),'optimization levels:', ' '.join(levels), 'separate TUs, no LTO')
    if args.evidence_dir:
        args.evidence_dir.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory(prefix='foundry-perf-') as name:
        work=pathlib.Path(name)
        for lesson,(original,old,new,edited) in CASES.items():
            source=(EXAMPLES/(lesson+'.c')).read_text()
            require(source.count(old)==1,lesson+' unique edit')
            p,b=work/'example.c',work/'example'
            for level in levels:
                for label,code,expected in (('original',source,original),('edited',source.replace(old,new),edited)):
                    p.write_text(code)
                    command(cc+FLAGS+[level,p,'-o',b])
                    require(output([b])==expected,lesson+' '+level+' '+label)
                    if lesson=='perf-compiler-1':
                        listing=work/'listing.s'
                        command(cc+FLAGS+[level,'-S',p,'-o',listing])
                        data=listing.read_bytes()
                        require(data and b'ordinary' in data and b'pairs' in data,'listing symbols missing')
                        print(lesson,level,label,'actual listing SHA256='+hashlib.sha256(data).hexdigest())
                        if args.evidence_dir:
                            (args.evidence_dir/f'{lesson}-{level[1:]}-{label}.s').write_bytes(data)
            print('PASS independent original/edit '+('O2 guest count-only' if args.guest else 'O0/O2/O3')+':',lesson)
        require(expected_sum(33153,0)==1590546 and expected_sum(33153,1)==1590622,'closed form')
        for level in levels:
            b=build_driver(cc,level,work,HARNESS/'scan.c')
            verify_trace(output([build_trace(cc,level,work,HARNESS/'scan.c')]))
            contract=output([build_contract(cc,level,work,HARNESS/'scan.c')])
            require(re.fullmatch(r'size_t bits=[0-9]+ sum-bound=(runtime|implicit)',contract),'contract target')
            require(output([build_contract(cc,level,work,HARNESS/'scan.c',True)])==contract,'traced contract')
            for rows,cols,seed,reps in ((3,4,5,3),(257,129,0,3),(257,129,1,2),(0,4,0,1),(1,1,7,1),(5,7,96,2)):
                verify_report(output([b,rows,cols,seed,reps]),rows,cols,seed,reps,False)
            for invalid in ((-1,4,0,1),(2048,2048,0,1),(3,4,97,1),(3,4,0,0)):
                result=subprocess.run([str(b),*map(str,invalid)],capture_output=True,text=True,timeout=10)
                require(result.returncode==2 and not result.stdout,'invalid extent accepted')
        # All mutants are real changes of the shared kernel source.
        source=(HARNESS/'scan.c').read_text()
        bad=work/'bad.c'
        print('PASS scan contract: invalid inputs preserve output and reject before logical visits;',contract)
        if contract.endswith('runtime'):
            # Callback exits before a load if the removed guard visits any index.
            anchor='if (n > UINT64_MAX / UINT32_MAX) return false;'
            require(source.count(anchor)==1,'sum bound mutation anchor')
            bad.write_text(source.replace(anchor,'/* removed sum bound */'))
            b=build_contract(cc,'-O2',work,bad,True)
            result=subprocess.run([str(b)],capture_output=True,text=True,timeout=10)
            require(result.returncode==9,'sum bound omission not rejected before visiting')
            print('PASS sum-bound negative control: omitted guard reaches forbidden logical visit')
        else:
            print('sum-bound negative control not applicable: all representable counts fit')
        mutation=source.replace('j < cols; ++j) VISIT','j + 1 < cols; ++j) VISIT',1)
        require(mutation!=source,'omission mutation anchor')
        bad.write_text(mutation)
        b=build_driver(cc,'-O2',work,bad)
        result=subprocess.run([str(b),'3','4','5','2'],capture_output=True,text=True,timeout=10)
        require(result.returncode==1 and 'mismatch' in result.stderr,'omission not rejected')
        mutants=(
            ('row-for-column', 'else if (order == COLUMN_ORDER) {\n        for (size_t j = 0; j < cols; ++j)\n            for (size_t i = 0; i < rows; ++i)',
             'else if (order == COLUMN_ORDER) {\n        for (size_t i = 0; i < rows; ++i)\n            for (size_t j = 0; j < cols; ++j)'),
            ('wrong tile order','for (size_t i = rb; i < re; ++i)\n                    for (size_t j = cb; j < ce; ++j)',
             'for (size_t j = cb; j < ce; ++j)\n                    for (size_t i = rb; i < re; ++i)'),
            ('duplicate/omission','for (size_t j = 0; j < cols; ++j) VISIT(i*cols+j);',
             'for (size_t j = 0; j < cols; ++j) VISIT(i*cols+j==97?0:i*cols+j);'),
        )
        for label,old,new in mutants:
            require(source.count(old)==1,label+' mutation anchor')
            bad.write_text(source.replace(old,new))
            # The old aggregate-only oracle accepts every mutant on 17x33.
            # Indices 0 and 97 contain the same value under the actual driver.
            b=build_driver(cc,'-O2',work,bad)
            verify_report(output([b,17,33,5,3]),17,33,5,3,False)
            # Constant values give identical sum and count even with a duplicate.
            # The C trace driver succeeds on aggregate checks before Python rejects.
            trace=output([build_trace(cc,'-O2',work,bad)])
            try:
                verify_trace(trace)
            except AssertionError as error:
                require(str(error) in ('wrong logical coordinate order','trace not exact once-only coverage'),
                        label+' failed for a reason other than coordinates')
                print('PASS coordinate negative control:',label,'aggregate accepted, coordinates rejected')
            else:
                raise AssertionError(label+' accepted')
        print('PASS shared kernel untimed logical coordinates and exact once-only coverage')
        # Evidence parser must reject a faster wrong sample or partial record.
        sample='clock=CLOCK_MONOTONIC resolution_ns=1\ntrial=0 order=row visits=5 checksum=14 elapsed_ns=1'
        for bad_report in (sample, sample+'\ntrial=0 order=column visits=5 checksum=10 elapsed_ns=2\ntrial=0 order=tile visits=5 checksum=10 elapsed_ns=3'):
            try:
                verify_report(bad_report,1,5,0,1,True)
            except AssertionError:
                pass
            else:
                raise AssertionError('invalid sample accepted')
        print('PASS separate-TU independent counts and checksums, rotating order, invalid input and omission/partial/wrong sample controls')
        if args.measure:
            if platform.system() not in ('Linux','Darwin','FreeBSD'):
                raise SystemExit('Native POSIX clock adapter unsupported on this host; no timing result.')
            require(0<=args.rows<=2048 and 0<=args.cols<=2048 and args.rows*args.cols<=1000000 and 0<=args.seed<=96 and 1<=args.repetitions<=21,'invalid requested measurement')
            b=build_driver(cc,'-O2',work,HARNESS/'scan.c',True)
            print('Optional elapsed experiment (not a hardware counter): rows=',args.rows,'cols=',args.cols,'seed=',args.seed,'repetitions=',args.repetitions)
            print('clock adapter flags: -O2 -DPERF_POSIX_CLOCK; warmups excluded')
            verify_report(output([b,args.rows,args.cols,args.seed,args.repetitions]),args.rows,args.cols,args.seed,args.repetitions,True)
if __name__=='__main__':
    main()
