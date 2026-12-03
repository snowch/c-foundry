#!/usr/bin/env python3
"""Literal independent output oracle for the actual authored programs."""
import argparse
import pathlib
import shlex
import subprocess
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
with tempfile.TemporaryDirectory(prefix='foundry-simd-apps-') as tmp:
    d=pathlib.Path(tmp)
    print(subprocess.check_output(cc+['--version'],text=True).splitlines()[0])
    target=subprocess.check_output(cc+['-dumpmachine'],text=True).strip()
    print('Target:',target)
    for name,(original,a,b,expected) in cases.items():
        s=(examples/(name+'.c')).read_text()
        for level in (['-O2'] if args.guest else ['-O0','-O2','-O3']):
            assert run(s,level,d)==original,name
            assert run(change(s,a,b),level,d)==expected,name
        if name.startswith('simd-dispatch'):
            for source,oracle in [(s,original),(change(s,a,b),expected)]:
                observed=run(source,'-O2',d,'-DREPORT_PATH')
                output,path=observed.rsplit('\n',1)
                assert output==oracle and path.startswith('path=')
                print(name,path)
                assert run(source,'-O2',d,'-DREPORT_PATH','-DFORCE_PORTABLE')==oracle+'\npath=portable scalar'
            for limit in [0,101]:
                # Independent prefix oracle for all/none; not derived from the implementation.
                expected_all='\n'.join('n='+str(n)+':'+''.join(' '+str(i) for i in range(n)) for n in range(10))
                expected_none='\n'.join('n='+str(n)+':' for n in range(10))
                assert run(change(s,'limit = 80','limit = '+str(limit)),'-O2',d)==(expected_all if limit==0 else expected_none)
        print('PASS SIMD applications original and literal edit: '+name)
    layout=run((examples/'simd-layout-1.c').read_text(),'-O2',d,'-DREPORT_LAYOUT')
    print('Actual layout:',layout.splitlines()[0])
    assert layout.endswith(cases['simd-layout-1'][0])
    selection=(examples/'simd-selection-1.c').read_text()
    assert run(change(selection,'printf(" %zu", i+k)','printf(" %zu", k)'),'-O2',d)!=cases['simd-selection-1'][0]
    assert run(change(selection,'if (scores[i] >= limit) printf(" %zu", i);','if (scores[i] > limit) printf(" %zu", i);'),'-O2',d)!=cases['simd-selection-1'][0]
    assert run(change(selection,'if (scores[i+k] >= limit)','if (scores[i+k] > limit)'),'-O2',d)!=cases['simd-selection-1'][0]
    # Stable-order negative control, changing only valid initialized IDs.
    gather=(examples/'simd-selection-2.c').read_text()
    assert run(change(gather,'{30,10,50,20,40,60,70,80,90}','{50,10,30,20,40,60,70,80,90}'),'-O2',d)!=cases['simd-selection-2'][0]
    print('PASS SIMD applications forced fallback, all/none/empty/odd and wrong base/equality/tail/order controls')
