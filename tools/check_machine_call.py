#!/usr/bin/env python3
"""Check actual call/return examples at two optimization levels."""
import argparse
import hashlib
import json
from pathlib import Path
import shlex
import subprocess

root = Path(__file__).resolve().parent.parent
source = root / 'native/architecture'
build = root / '.build/machine-call'
build.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--record', action='store_true')
args = parser.parse_args()
cc = shlex.split(args.compiler)
strict = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror']
version = subprocess.check_output(cc + ['--version'], text=True).splitlines()[0]
target = subprocess.check_output(cc + ['-dumpmachine'], text=True).strip()
expected = 'plus_one(3) = 4; double_next(3) = 8\nplus_one(7) = 8; double_next(7) = 16\nplus_one(-2) = -1; double_next(-2) = -2\n'
levels = {}
for level in ['-O0', '-O2']:
    listings = {}
    objects = []
    for name in ['call-caller', 'call-callee', 'call-driver']:
        asm = build / (name + level + '.s')
        obj = build / (name + level + '.o')
        subprocess.run(cc + strict + [level, '-S', name + '.c', '-o', str(asm)], cwd=source, check=True)
        subprocess.run(cc + strict + [level, '-c', name + '.c', '-o', str(obj)], cwd=source, check=True)
        listings[name] = asm.read_text()
        objects.append(str(obj))
    exe = build / ('call' + level)
    subprocess.run(cc + objects + ['-o', str(exe)], check=True)
    observed = subprocess.check_output([str(exe)], text=True)
    assert observed == expected, (observed, expected)
    # Inspect the real linked executable's definitions and call destination.
    linked = subprocess.check_output(['objdump', '-d', str(exe)], text=True)
    import re
    def function(name):
        match = re.search(r'^[0-9a-f]+ <' + name + r'>:\n(.*?)(?=\n\n|\Z)', linked, re.M | re.S)
        assert match, name
        return match[0]
    caller, callee = function('double_next'), function('plus_one')
    assert '<plus_one>' in caller and 'call' in caller, caller
    levels[level] = {'caller': listings['call-caller'], 'callee': listings['call-callee'],
                     'linkedCaller': caller, 'linkedCallee': callee, 'output': observed}
    print(version, target, level, observed, caller, callee, sep='\n')
print('PASS actual separate calls at both optimization levels')
if args.record:
    assert target == 'x86_64-linux-gnu' and 'gcc' in version.lower()
    instructions = ['subq $8, %rsp', 'call plus_one@PLT', 'leal 1(%rdi), %eax', 'ret',
                    'addq $8, %rsp', 'addl %eax, %eax', 'ret']
    def actual(text):
        return [' '.join(line.split()) for line in text.splitlines()
                if line.startswith('\t') and not line.lstrip().startswith('.')]
    assert actual(levels['-O2']['caller']) == [instructions[i] for i in [0, 1, 4, 5, 6]]
    assert actual(levels['-O2']['callee']) == instructions[2:4]
    paths = ['call.h', 'call-caller.c', 'call-callee.c', 'call-driver.c']
    sources = [{'path': 'native/architecture/' + p, 'text': (source / p).read_text(),
                'sha256': hashlib.sha256((source / p).read_bytes()).hexdigest()} for p in paths]
    data = {'target': target, 'version': version, 'abi': 'System V AMD64', 'flags': ' '.join(strict),
            'sources': sources, 'levels': levels, 'instructions': instructions, 'output': expected}
    (root / 'dist/call-evidence.js').write_text('window.CALL_EVIDENCE = ' + json.dumps(data, indent=2) + ';\n')
