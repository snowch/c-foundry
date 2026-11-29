#!/usr/bin/env python3
"""Verify bounded C loop results and inspect real compiler listings."""
import argparse
import hashlib
import json
from pathlib import Path
import shlex
import subprocess

root = Path(__file__).resolve().parent.parent
source = root / 'native/architecture'
build = root / '.build/machine-loop'
build.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--record', action='store_true')
args = parser.parse_args()
cc = shlex.split(args.compiler)
strict = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror']
version = subprocess.check_output(cc + ['--version'], text=True).splitlines()[0]
target = subprocess.check_output(cc + ['-dumpmachine'], text=True).strip()
expected = 'sum_indices(0) = 0\nsum_indices(1) = 0\nsum_indices(3) = 3\nsum_indices(4) = 6\n'
levels = {}
for level in ['-O0', '-O1', '-O2']:
    asm = build / ('loop' + level + '.s')
    obj = build / ('loop' + level + '.o')
    exe = build / ('loop' + level)
    subprocess.run(cc + strict + [level, '-S', 'loop.c', '-o', str(asm)], cwd=source, check=True)
    subprocess.run(cc + strict + [level, '-c', 'loop.c', '-o', str(obj)], cwd=source, check=True)
    subprocess.run(cc + strict + [level, 'loop-driver.c', str(obj), '-o', str(exe)], cwd=source, check=True)
    observed = subprocess.check_output([str(exe)], text=True)
    assert observed == expected, (observed, expected)
    levels[level] = {'assembly': asm.read_text(), 'output': observed}
    print(version, target, level, observed, sep='\n')
    print(asm.read_text())
print('PASS actual bounded loop outputs at all three optimization levels')
if args.record:
    assert target == 'x86_64-linux-gnu' and 'gcc' in version.lower()
    instructions = ['testl %edi, %edi', 'jle .L4', 'movl $0, %eax', 'movl $0, %edx', '.L3:',
                    'addl %eax, %edx', 'addl $1, %eax', 'cmpl %eax, %edi', 'jne .L3', '.L1:',
                    'movl %edx, %eax', 'ret', '.L4:', 'movl $0, %edx', 'jmp .L1']
    actual = [' '.join(line.split()) for line in levels['-O1']['assembly'].splitlines()
              if (line.startswith('\t') and not line.lstrip().startswith('.')) or line in ['.L3:', '.L1:', '.L4:']]
    assert actual == instructions, actual
    paths = ['loop.c', 'loop-driver.c']
    sources = [{'path': 'native/architecture/' + p, 'text': (source / p).read_text(),
                'sha256': hashlib.sha256((source / p).read_bytes()).hexdigest()} for p in paths]
    data = {'target': target, 'version': version, 'abi': 'System V AMD64', 'flags': ' '.join(strict),
            'sources': sources, 'levels': levels, 'instructions': instructions, 'output': expected}
    (root / 'dist/loop-evidence.js').write_text('window.LOOP_EVIDENCE = ' + json.dumps(data, indent=2) + ';\n')
