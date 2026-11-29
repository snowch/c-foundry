#!/usr/bin/env python3
"""Run the C machine pilot and inspect actual assembly for the selected toolchain."""
import argparse
import json
from pathlib import Path
import shlex
import subprocess
import hashlib
import re

root = Path(__file__).resolve().parent.parent
source = root/'native/architecture'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--record', action='store_true',
                    help='Maintainer: regenerate the recorded x86-64 GCC listing evidence.')
args = parser.parse_args()
compiler = shlex.split(args.compiler)
strict = ['-std=c17','-Wall','-Wextra','-Wpedantic','-Werror']
build = root/'.build/machine-pilot'
build.mkdir(parents=True,exist_ok=True)

def run(arguments):
    subprocess.run(compiler+arguments,cwd=source,check=True)

def query(flag):
    return subprocess.check_output(compiler+[flag],cwd=source,text=True).strip()

target = query('-dumpmachine')
version = query('--version').splitlines()[0]
print('Compiler:',version)
print('Target:',target)
binary = build/'driver'
run(strict+['-O2','pointer.c','branch.c','stride.c','width.c','driver.c','-o',str(binary)])
observed = subprocess.check_output([str(binary)],text=True)
macros=subprocess.check_output(compiler+['-dM','-E','-x','c','-'],input='',cwd=source,text=True)
int_bytes=int(re.search(r'^#define __SIZEOF_INT__ (\d+)$',macros,re.M)[1])
char_bits=int(re.search(r'^#define __CHAR_BIT__ (\d+)$',macros,re.M)[1])
expected = ('pointer: cell=11 return=11\n'
            'pointer transfer: cell=-1 return=-1\n'
            'branch: x=3 return=7\n'
            'branch: x=4 return=11\n'
            'branch transfer: x=0 return=11\n'
            f'stride: int_bytes={int_bytes} index=0 value=11\n'
            f'stride: int_bytes={int_bytes} index=2 value=33\n'
            f'stride transfer: int_bytes={int_bytes} index=3 value=44\n'
            f'width: char_bits={char_bits} int_bits={char_bits*int_bytes}\n'
            'width: byte=00 signed=0 unsigned=0\n'
            'width: byte=7f signed=127 unsigned=127\n'
            'width: byte=80 signed=-128 unsigned=128\n'
            'width: byte=ff signed=-1 unsigned=255\n'
            'width: complete byte cases=256\n')
assert observed==expected,(observed,expected)
print(observed,end='')

for name in ('pointer','branch','stride','width'):
    for level in ('-O0','-O2'):
        output = build/f'{name}.{level[1:]}.s'
        run(strict+[level,'-S',name+'.c','-o',str(output)])
        print('Assembly:',output.relative_to(root))
    run(strict+['-O2','-c',name+'.c','-o',str(build/(name+'.o'))])
print('Object files and linked executable:',build.relative_to(root))
print('PASS native C results; inspect the files for this compiler/target, not a fixed instruction count.')

if args.record:
    if target!='x86_64-linux-gnu' or 'gcc' not in version.lower() or int_bytes!=4 or char_bits!=8:
        parser.error('Record the pilot evidence only on the stated x86-64 Linux GCC target.')
    recorded={}
    configurations={'pointer':['-O2'],'branch':['-O1','-fno-if-conversion','-fno-if-conversion2'],'stride':['-O2'],'width':['-O2']}
    required={
        'pointer':['movl (%rdi), %eax','addl $1, %eax','movl %eax, (%rdi)','ret'],
        'branch':['cmpl $3, %edi','je .L3','movl $11, %eax','ret','.L3:','movl $7, %eax','ret'],
        'stride':['movl (%rdi,%rsi,4), %eax','ret'],
        'width':['widen_signed:','movsbl %dil, %eax','ret','widen_unsigned:','movzbl %dil, %eax','ret']
    }
    for name,flags in configurations.items():
        output=build/f'{name}.recorded.s'
        command=strict+flags+['-S',name+'.c','-o',str(output)]
        run(command)
        asm=output.read_text()
        instructions=[]
        for line in asm.splitlines():
            clean=' '.join(line.strip().split())
            if clean.startswith(('movl ','addl ','cmpl ','je ','movsbl ','movzbl ')) or clean in ('ret','.L3:','widen_signed:','widen_unsigned:'):
                instructions.append(clean)
        assert instructions==required[name],(name,instructions)
        code=(source/(name+'.c')).read_text()
        recorded[name]={'sourcePath':f'native/architecture/{name}.c','source':code,
                        'sha256':hashlib.sha256(code.encode()).hexdigest(),
                        'command':' '.join([*compiler,*strict,*flags,'-S',name+'.c','-o',f'{name}.recorded.s']),
                        'assembly':asm,'instructions':instructions}
    evidence={'target':target,'version':version,'abi':'System V AMD64 C ABI',
              'driverPath':'native/architecture/driver.c','driver':(source/'driver.c').read_text(),
              'output':observed,'listings':recorded}
    (root/'dist/machine-evidence.js').write_text('window.MACHINE_EVIDENCE = '+json.dumps(evidence,ensure_ascii=False,indent=2)+';\n')
    print('Recorded exact source/listing evidence in dist/machine-evidence.js')
