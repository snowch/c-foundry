#!/usr/bin/env python3
"""Literal independent output oracle for the actual authored programs."""
import argparse
import pathlib
import shlex
import subprocess
import sys
import tempfile

parser=argparse.ArgumentParser()
parser.add_argument('--compiler', default='cc')
parser.add_argument('--guest', action='store_true')
args=parser.parse_args()
cc=shlex.split(args.compiler)
root=pathlib.Path(__file__).resolve().parent.parent
examples=root/'native/examples'
prefix='n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4 5\nn=7: 0 2 4 5\nn=8: 0 2 4 5 7\nn=9: 0 2 4 5 7 8'
edited='n=0:\nn=1: 0\nn=2: 0\nn=3: 0 2\nn=4: 0 2\nn=5: 0 2 4\nn=6: 0 2 4\nn=7: 0 2 4\nn=8: 0 2 4 7\nn=9: 0 2 4 7'
cases={
 'simd-layout-1':('30:90 10:20 50:90\nrow stride equals sizeof row: 1','{10,20}','{10,80}','30:90 10:80 50:90\nrow stride equals sizeof row: 1'),
 'simd-layout-2':('block 0: 30 10 50 20\nblock 4: 40 60 70 80\ntail 8: 90\ntail 0:','width = 4','width = 2','block 0: 30 10\nblock 2: 50 20\nblock 4: 40 60\nblock 6: 70 80\ntail 8: 90\ntail 0:'),
 'simd-selection-1':('mask 0=0x5: 0 2\nmask 4=0xb: 4 5 7\ntail: 8\ntail:','limit = 80','limit = 81','mask 0=0x5: 0 2\nmask 4=0x9: 4 7\ntail:\ntail:'),
 'simd-selection-2':('ids: 30 50 40 60 80 90 count=6 sum=525\nids: count=0 sum=0\ninvalid rejected=1','limit = 80','limit = 81','ids: 30 50 40 80 count=4 sum=365\nids: count=0 sum=0\ninvalid rejected=1'),
 **{f'simd-dispatch-{i}':(prefix,'limit = 80','limit = 81',edited) for i in range(1,4)}
}
def change(s,old,new):
    assert s.count(old)==1,old
    return s.replace(old,new)
def run(s,level,d,*flags):
    path=d/'example.c'; exe=d/'example'
    path.write_text(s)
    subprocess.run(cc+['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror',level,*flags,str(path),'-o',str(exe)],check=True)
    return subprocess.check_output([str(exe)],text=True,timeout=10).strip()
# Probe a separate program, not REPORT_PATH in the learner program. This is
# evidence of the selected compiler target/runtime feature, not proof of entry.
capability_probe = r"""
#include <stdio.h>
int main(void) {
#if defined(__x86_64__) && (defined(__GNUC__) || defined(__clang__))
    puts("SSE2 x86-64 baseline");
    puts(__builtin_cpu_supports("avx2") ? "AVX2 runtime supported" : "portable scalar");
#else
    puts("portable scalar");
    puts("portable scalar");
#endif
#if defined(__aarch64__) && defined(__ARM_NEON)
    puts("NEON target");
#elif defined(__wasm_simd128__)
    puts("Wasm SIMD target");
#else
    puts("portable scalar");
#endif
    return 0;
}
"""
def diagnostic(capability,width):
    expected_entries=sum(n//width for n in range(10)) if capability!='portable scalar' else 0
    return f'capability={capability} packed-auto={expected_entries} packed-forced=0'

# Signed independent oracle: literal positions for the two inclusive predicates.
# For each prefix use exactly the selected prefix of these known positions.
signed_positions={-1:[1,2,3,5,6,8],0:[2,3,5,8]}
signed_expected='\n'.join(
    'limit='+str(limit)+' n='+str(n)+':'+''.join(' '+str(i) for i in positions if i<n)
    for limit,positions in signed_positions.items() for n in range(10)
)

def signed_prefix_harness(source):
    # Retain every actual selection function; replace only the demonstration caller.
    assert source.count('int main(void) {')==1
    return source.split('int main(void) {',1)[0]+r"""
#include <stdlib.h>
#include <inttypes.h>
int main(void) {
    const int32_t fixture[] = {INT32_MIN,-1,0,INT32_MAX,-2,1,-1,INT32_MIN,0};
    const int32_t limits[] = {-1,0};
    for (size_t t=0; t<2; ++t) {
        for (size_t n=0; n<=9; ++n) {
            /* Exact-size heap objects; zero uses NULL and must read/write nothing. */
            int32_t *input = n ? malloc(n*sizeof *input) : NULL;
            size_t *a = n ? malloc(n*sizeof *a) : NULL;
            size_t *b = n ? malloc(n*sizeof *b) : NULL;
            if (n && (!input || !a || !b)) { free(input); free(a); free(b); return 2; }
            if (n) memcpy(input,fixture,n*sizeof *input);
            size_t na=select_rows(input,n,limits[t],a,true);
            size_t nb=select_rows(input,n,limits[t],b,false);
            if (na>n || nb>n || na!=nb) { free(input); free(a); free(b); return 3; }
            for (size_t k=0;k<na;++k)
                if (a[k]!=b[k]) { free(input); free(a); free(b); return 4; }
            printf("limit=%" PRId32 " n=%zu:",limits[t],n);
            for (size_t k=0;k<nb;++k) printf(" %zu",b[k]);
            puts("");
            free(input); free(a); free(b);
        }
    }
    return 0;
}
"""

with tempfile.TemporaryDirectory(prefix='foundry-simd-apps-') as tmp:
    d=pathlib.Path(tmp)
    print(subprocess.check_output(cc+['--version'],text=True).splitlines()[0])
    target=subprocess.check_output(cc+['-dumpmachine'],text=True).strip()
    print('Target:',target)
    sse,avx,other=run(capability_probe,'-O2',d).splitlines()
    capabilities={1:sse,2:other,3:avx}
    for name,(original,a,b,expected) in cases.items():
        s=(examples/(name+'.c')).read_text()
        for level in (['-O2'] if args.guest else ['-O0','-O2','-O3']):
            assert run(s,level,d)==original,name
            assert run(change(s,a,b),level,d)==expected,name
        if name=='simd-layout-2':
            assert run(change(s,'width = 4','width = 0'),'-O2',d)=='width must be positive\nwidth must be positive'
        if name.startswith('simd-dispatch'):
            number=int(name[-1]);width=8 if number==3 else 4
            cap=capabilities[number]
            auto_diagnostic=diagnostic(cap,width)
            forced_diagnostic=diagnostic('portable scalar',width)
            # Both unchanged and literal edit have the same number of complete blocks.
            for source,oracle in [(s,original),(change(s,a,b),expected)]:
                observed=run(source,'-O2',d,'-DREPORT_PATH')
                output,report=observed.rsplit('\n',1)
                assert output==oracle and report==auto_diagnostic,(name,report,auto_diagnostic)
                print(name,report)
                assert run(source,'-O2',d,'-DREPORT_PATH','-DFORCE_PORTABLE')==oracle+'\n'+forced_diagnostic
            for limit in [0,101]:
                expected_all='\n'.join('n='+str(n)+':'+''.join(' '+str(i) for i in range(n)) for n in range(10))
                expected_none='\n'.join('n='+str(n)+':' for n in range(10))
                assert run(change(s,'limit = 80','limit = '+str(limit)),'-O2',d)==(expected_all if limit==0 else expected_none)
            # Real actual function with exact-size objects; ASan/UBSan on native,
            # guest runs ordinary exact objects without claiming sanitizer coverage.
            harness=signed_prefix_harness(s)
            assert run(harness,'-O2',d)==signed_expected,name
            assert run(harness,'-O2',d,'-DFORCE_PORTABLE')==signed_expected,name
            if not args.guest:
                sanitizer=['-g','-fsanitize=address,undefined','-fno-omit-frame-pointer','-fno-sanitize-recover=all']
                if sys.platform.startswith('linux'):
                    sanitizer+=['-fno-pie','-no-pie']
                for flags in [[],['-DFORCE_PORTABLE']]:
                    assert run(harness,'-O1',d,*sanitizer,*flags)==signed_expected,name
                print(name,'PASS signed exact-size prefix ASan/UBSan automatic and forced')
            else:
                print(name,'PASS signed exact-size prefix automatic and forced (guest; no sanitizer)')
            # Unsigned substitution in scalar predicate changes result even when both
            # variants use the portable path. No out-of-bounds or undefined behavior.
            unsigned=change(change(s,'p[k] >= limit','(uint32_t)p[k] >= (uint32_t)limit'),
                            'p[i] >= limit','(uint32_t)p[i] >= (uint32_t)limit')
            assert run(signed_prefix_harness(unsigned),'-O2',d,'-DFORCE_PORTABLE')!=signed_expected,name
            print(name,'PASS signedness negative control')
            if cap!='portable scalar':
                if number==3:
                    disabled=change(s,'bool use_avx2 = !force_scalar && avx2_available();',
                                      'bool use_avx2 = !force_scalar && avx2_available() && n > 9;')
                else:
                    disabled=change(s,'force_scalar ? scalar_mask(p+i,limit)',
                                      '(force_scalar || n <= 9) ? scalar_mask(p+i,limit)')
                output,report=run(disabled,'-O2',d,'-DREPORT_PATH').rsplit('\n',1)
                assert output==original and report!=auto_diagnostic,(name,report)
                assert report==f'capability={cap} packed-auto=0 packed-forced=0'
                print(name,'PASS disabled packed-dispatch negative control')
            else:
                print(name,'packed-dispatch negative control not applicable: no supported packed path')
        print('PASS SIMD applications original and literal edit: '+name)
    layout=run((examples/'simd-layout-1.c').read_text(),'-O2',d,'-DREPORT_LAYOUT')
    print('Actual layout:',layout.splitlines()[0])
    assert layout.endswith(cases['simd-layout-1'][0])
    selection=(examples/'simd-selection-1.c').read_text()
    assert run(change(selection,'printf(" %zu", i+k)','printf(" %zu", k)'),'-O2',d)!=cases['simd-selection-1'][0]
    assert run(change(selection,'if (scores[i] >= limit) printf(" %zu", i);','if (scores[i] > limit) printf(" %zu", i);'),'-O2',d)!=cases['simd-selection-1'][0]
    assert run(change(selection,'if (scores[i+k] >= limit)','if (scores[i+k] > limit)'),'-O2',d)!=cases['simd-selection-1'][0]
    gather=(examples/'simd-selection-2.c').read_text()
    assert run(change(gather,'{30,10,50,20,40,60,70,80,90}','{50,10,30,20,40,60,70,80,90}'),'-O2',d)!=cases['simd-selection-2'][0]
    print('PASS SIMD applications forced fallback, all/none/empty/odd and wrong base/equality/tail/order controls')
