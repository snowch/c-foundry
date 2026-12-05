#!/usr/bin/env python3
"""Check the extended SIMD lessons; inspect actual target listings, never run cross code."""
import argparse
import hashlib
import itertools
import pathlib
import platform
import shlex
import shutil
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
EX = ROOT / 'native/examples'
ARCH = ROOT / 'native/architecture'
STRICT = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror']
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='cc')
parser.add_argument('--cross-compiler', help='Optional Clang command with AArch64 and Wasm backends')
parser.add_argument('--sanitize', action='store_true', help='Native ASan/UBSan, if available')
parser.add_argument('--record', type=pathlib.Path, help='Write complete cross evidence transcript to this path')
args = parser.parse_args()
cc = shlex.split(args.compiler)
cross = shlex.split(args.cross_compiler) if args.cross_compiler else None
san = ['-fsanitize=address,undefined', '-fno-omit-frame-pointer'] if args.sanitize else []

def invocation(cmd, **kwargs):
    return subprocess.run([str(x) for x in cmd], cwd=ROOT, text=True, capture_output=True,
                          timeout=60, **kwargs)

def checked(cmd):
    result = invocation(cmd)
    if result.returncode:
        raise RuntimeError(shlex.join([str(x) for x in cmd]) + '\n' + result.stderr)
    return result.stdout

def source(name):
    return (EX / (name + '.c')).read_text()

def replace(text, before, after):
    assert text.count(before) == 1, before
    return text.replace(before, after)

def driver(text, main):
    return text.split('int main(void) {',1)[0] + main

def prefix(indices, maximum):
    return '\n'.join(f'n={n}:' + ''.join(f' {i}' for i in indices if i < n)
                     for n in range(maximum+1))

def counts(indices):
    return '\n'.join(f'n={n} count={sum(i<n for i in indices)}' for n in range(10))

MASK = '8 live: 4\n5 live: 2\n0 live: 0\ninvalid width preserves count: 0'
SHUFFLE = 'shuffle: 33 11 44 22\nscatter: 44 11 22 33\nafter rejected maps: 44 11 22 33\nempty succeeds'
WIDE = prefix([1,2,5,6,8,10,11,13,15,16],17)
COUNT = counts([1,2,5,6,8])
CASES = [
    ('simd-compiler-3','stored=17 returned=17','value = 10','value = 30','stored=37 returned=37'),
    ('simd-selection-3',MASK,'0xa5','0xff','8 live: 8\n5 live: 5\n0 live: 0\ninvalid width preserves count: 0'),
    ('simd-selection-4',SHUFFLE,'{2,0,3,1}','{1,3,0,2}',
     'shuffle: 22 44 11 33\nscatter: 11 44 33 22\nafter rejected maps: 11 44 33 22\nempty succeeds'),
    ('simd-dispatch-4',WIDE,'limit = 0','limit = 1',prefix([2,5,8,10,13,16],17)),
    ('simd-dispatch-5',COUNT,'fixture[] = {-1,','fixture[] = {0,',counts([0,1,2,5,6,8]))
]
# Separate capability probe: this does not infer actual function entry.
PROBE = '''
#include <stdio.h>
int main(void) {
#if defined(__x86_64__) && (defined(__GNUC__) || defined(__clang__))
    puts(__builtin_cpu_supports("avx512f") ? "yes" : "no");
#else
    puts("no");
#endif
    return 0;
}
'''
with tempfile.TemporaryDirectory(prefix='foundry-compiler-simd-depth-') as work:
    work = pathlib.Path(work)
    def run(text, level='-O2', *flags, failure_ok=False):
        p, exe = work/'sample.c', work/'sample'
        p.write_text(text.rstrip()+'\n')
        checked(cc + STRICT + [level, *san, *flags, p, '-o', exe])
        result = invocation([exe])
        if failure_ok:
            return result
        assert result.returncode == 0, (result.stdout,result.stderr)
        return result.stdout.strip()

    print(checked(cc+['--version']).splitlines()[0])
    target = checked(cc+['-dumpmachine']).strip()
    print('Native process:', platform.system(), platform.machine(), target)
    visibility = 'Virtualization not reported'
    if shutil.which('lscpu'):
        visibility = '\n'.join(line for line in checked(['lscpu']).splitlines()
                               if 'Hypervisor vendor:' in line or 'Virtualization type:' in line) or visibility
    print(visibility)
    have_wide = run(PROBE) == 'yes'
    print('Independent AVX512F runtime capability:', have_wide)
    for name, original, before, after, edited in CASES:
        text = source(name)
        for level in ['-O0','-O2']:
            assert run(text,level) == original, name
            assert run(replace(text,before,after),level) == edited, name
        print('PASS independent original and edit:', name)
    wide = source('simd-dispatch-4')
    for limit, positions in [(0,[1,2,5,6,8,10,11,13,15,16]),
                             (1,[2,5,8,10,13,16]),(-2147483648,list(range(17))),
                             (2147483647,[5])]:
        text = replace(wide,'limit = 0',f'limit = ({limit})')
        expect = prefix(positions,17)
        assert run(text,'-O2','-DREPORT_PATH') == expect + (
            '\ncapability=AVX512F runtime supported packed-auto=18 packed-forced=0' if have_wide else
            '\ncapability=portable scalar packed-auto=0 packed-forced=0')
        assert run(text,'-O2','-DREPORT_PATH','-DFORCE_PORTABLE') == expect + (
            '\ncapability=portable scalar packed-auto=0 packed-forced=0')
    # Raw mask oracle, independent of the output loop's own live-bound check.
    raw_harness = r'''
int main(void) {
    for (size_t n=1; n<=16; ++n) {
        int32_t *p = malloc(n*sizeof *p);
        if (!p) return 1;
        for (size_t i=0;i<n;++i) p[i] = 0;
        size_t positions[16];
        if (select_rows(p,n,0,positions,true) != n) return 2;
        unsigned mask=scalar_mask(p,n,0);
#ifdef CAN_BUILD_AVX512F
        if (available()) mask=wide_mask(p,n,0);
#endif
        printf("%zu: %u\n",n,mask);
        free(p);
    }
    return 0;
}
'''
    raw = driver(wide, raw_harness)
    expected_raw = '\n'.join(f'{n}: {(1<<n)-1}' for n in range(1,17))
    assert run(raw) == expected_raw
    assert run(raw,'-O2','-DFORCE_PORTABLE') == expected_raw
    if have_wide:
        mutant = replace(raw,'_mm512_mask_cmpge_epi32_mask(live,v,_mm512_set1_epi32(limit))',
                         '_mm512_cmpge_epi32_mask(v,_mm512_set1_epi32(limit))')
        assert run(mutant) != expected_raw, 'omitted comparison mask undetected'
        disabled = replace(wide,'if (use_wide) mask = wide_mask(p+i,live,limit);',
                           'if (use_wide && n > 17) mask = wide_mask(p+i,live,limit);')
        assert run(disabled,'-O2','-DREPORT_PATH') != WIDE+'\ncapability=AVX512F runtime supported packed-auto=18 packed-forced=0'
    else:
        print('SKIP AVX512F specialized execution and specialized mutants: unavailable')
    # Use actual authored functions, separate literal oracle, test high inactive bits.
    mask = source('simd-selection-3')
    mask_harness = r'''
int main(void) {
    for (unsigned b=0; b<256; ++b)
        for (unsigned w=0; w<=8; ++w) {
            unsigned out=999;
            if (!count_live((uint32_t)b | UINT32_C(0xffffff00),w,&out)) return 1;
            printf("%u ",out);
        }
    unsigned out=42;
    if (count_live(0xff,9,&out)) return 2;
    printf("invalid=%u\n",out);
    return 0;
}
'''
    mask_test = driver(mask, mask_harness)
    expected_mask = ' '.join(str((b & ((1<<w)-1)).bit_count()) for b in range(256) for w in range(9)) + ' invalid=42'
    assert run(mask_test) == expected_mask
    assert run(replace(mask_test,'i < live','i < 8')) != expected_mask

    # Enumerate permutations on exact-size arrays; invalid calls preserve sentinel.
    shuffle = source('simd-selection-4')
    calls, expected = [], []
    for n in range(1,5):
        for m in itertools.permutations(range(n)):
            values = list(range(11,11+11*n,11))
            inverse = [values[m.index(i)] for i in range(n)]
            def initializer(a): return '{'+','.join(map(str,a))+'}'
            calls += [
                '{',
                f'const int in[] = {initializer(values)};',
                f'const size_t map[] = {initializer(m)};',
                f'int out[{n}];',
                f'if (!permute(in,{n},map,{n},out,false)) return 1;',
                f'print_values("s",out,{n});',
                f'if (!permute(in,{n},map,{n},out,true)) return 1;',
                f'print_values("d",out,{n});',
                '}'
            ]
            expected += ['s: '+' '.join(str(values[i]) for i in m),
                         'd: '+' '.join(map(str,inverse))]
    calls += [
        'if (!permute(NULL,0,NULL,0,NULL,true)) return 1;',
        'if (permute(NULL,5,NULL,5,NULL,true)) return 5;',
        'const int in[]={11,22,33};',
        'const size_t duplicate[]={2,1,1}, outside[]={2,1,3};',
        'int out[]={-1,-2,-3};',
        'if (permute(in,3,duplicate,3,out,true)) return 2;',
        'print_values("rejected",out,3);',
        'if (permute(in,3,outside,3,out,true)) return 3;',
        'print_values("rejected",out,3);',
        'if (permute(in,3,outside,2,out,false)) return 4;',
        'print_values("rejected",out,3);',
        'return 0;'
    ]
    expected += ['rejected: -1 -2 -3']*3
    shuffle_test = driver(shuffle,'int main(void) {\n'+'\n'.join(calls)+'\n}')
    oracle = '\n'.join(expected)
    assert run(shuffle_test) == oracle
    for before, after in [('staged[i] = in[k]','staged[i] = in[i]'),
                          ('staged[k] = in[i]','staged[i] = in[i]')]:
        assert run(replace(shuffle_test,before,after)) != oracle
    # Duplicate mutant initializes private slots, so even the negative control has no UB.
    mutant = replace(replace(shuffle_test,'int staged[MAX_LANES];','int staged[MAX_LANES] = {0};'),
                     'k >= n || seen[k]','k >= n')
    # Preserve the duplicate test's seen reads to avoid a warning without bypassing bounds.
    mutant = replace(mutant,'seen[k] = true;','if (!seen[k]) seen[k] = true;')
    assert run(mutant,failure_ok=True).returncode == 2
    print('PASS exhaustive live mask, raw wide mask, permutation, exact bounds and mutation controls')

    # Reproduce native separate calls using the unchanged architecture sources.
    for level in ['-O0','-O2']:
        executable = work/'call'
        checked(cc + STRICT + [level,*san,ARCH/'call-caller.c',ARCH/'call-callee.c',
                                ARCH/'call-driver.c','-o',executable])
        assert checked([executable]) == ('plus_one(3) = 4; double_next(3) = 8\n'
                                        'plus_one(7) = 8; double_next(7) = 16\n'
                                        'plus_one(-2) = -1; double_next(-2) = -2\n')
    print('PASS native separate architecture caller/callee at -O0 and -O2')

    # Native SVE runtime only on matching OS and compiler target, with a baseline gate.
    if platform.system() == 'Linux' and platform.machine() == 'aarch64' and target.startswith('aarch64'):
        src = EX/'simd-dispatch-5.c'
        kernel, main, exe = work/'sve.o', work/'driver.o', work/'sve'
        command = cc+STRICT+['-O2',*san]
        probe = invocation(command+['-march=armv8-a+sve','-DLISTING_ONLY','-c',src,'-o',kernel])
        gate = invocation(command+['-DDRIVER_ONLY','-DSVE_RUNTIME','-c',src,'-o',main])
        if probe.returncode or gate.returncode:
            print('SKIP native SVE compilation/gate unavailable:',probe.stderr,gate.stderr)
        else:
            checked(cc + san + [kernel,main,'-o',exe])
            result = invocation([exe])
            if result.returncode == 77:
                print(result.stdout.strip())
            else:
                assert result.returncode == 0, result.stderr
                path, body = result.stdout.strip().split('\n',1)
                assert path.startswith('SVE active vector bytes=')
                assert body == COUNT
                print(path+'; PASS actual native SVE exact prefixes')
    else:
        print('SKIP native SVE runtime: requires compatible AArch64 Linux host and compiler')

    # Compile-only evidence: exact paths, flags, hashes, complete assembler output.
    if cross:
        transcript = ['Compiler output, not a runtime trace or physical measurement.',
                      'Host process: '+platform.platform(), visibility,
                      'Native compiler: '+checked(cc+['--version']).splitlines()[0],
                      'Native target: '+target,
                      'Native default-target correctness flags: '+shlex.join(STRICT+['-O0 or -O2']),
                      'Native independent AVX512F runtime capability: '+str(have_wide),
                      'Actual REPORT_PATH: '+run(wide,'-O2','-DREPORT_PATH').splitlines()[-1],
                      'sha256 '+hashlib.sha256((EX/'simd-dispatch-4.c').read_bytes()).hexdigest()+' native/examples/simd-dispatch-4.c',
                      'Cross compiler:']
        try:
            version = checked(cross+['--version']).strip()
        except (OSError, RuntimeError) as exc:
            print('SKIP cross compiler unavailable:',exc)
        else:
            transcript.append(version)
            specs=[]
            for triple in ['x86_64-linux-gnu','aarch64-linux-gnu']:
                for level in ['-O0','-O2']:
                    for file,extra in [('native/examples/simd-compiler-3.c',['-DLISTING_ONLY']),
                                       ('native/architecture/call-caller.c',[]),
                                       ('native/architecture/call-callee.c',[])]:
                        specs.append((triple, level, file,extra))
            specs += [('aarch64-linux-gnu','-O2','native/examples/simd-dispatch-5.c',
                       ['-march=armv8-a+sve','-DLISTING_ONLY']),
                      ('wasm32-unknown-unknown','-O2','native/examples/simd-dispatch-5.c',
                       ['-msimd128','-DLISTING_ONLY'])]
            for triple,level,file,extra in specs:
                listing = work/'listing.s'
                flags = ['-target',triple,'-ffreestanding',*STRICT,level,*extra,'-S',file]
                result = invocation(cross+flags+['-o',listing])
                if result.returncode:
                    note=f'SKIP compile-only {triple} {level} {file}: {result.stderr}'
                    transcript.append(note); print(note); continue
                asm = listing.read_text()
                transcript += ['\n$ clang '+shlex.join(flags+['-o','listing.s']),
                               'sha256 '+hashlib.sha256((ROOT/file).read_bytes()).hexdigest()+' '+file]
                if file.startswith('native/architecture/'):
                    transcript.append('sha256 '+hashlib.sha256((ARCH/'call.h').read_bytes()).hexdigest()+' native/architecture/call.h')
                transcript += [asm]
                print('PASS compile-only',triple,level,file)
                if '-march=armv8-a+sve' in extra:
                    assert all(x in asm for x in ('whilelo','ld1w','cntp')),asm
                if '-msimd128' in extra:
                    assert all(x in asm for x in ('v128.load','i32x4.bitmask')),asm
            if args.record:
                args.record.write_text('\n'.join(transcript)+'\n')
            else:
                print('\n'.join(transcript))
    else:
        print('SKIP cross listings: pass --cross-compiler clang when available')
print('PASS compiler/SIMD depth native correctness')
