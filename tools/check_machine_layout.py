#!/usr/bin/env python3
"""Verify actual C17 member layout, valid field loads and compiler listings."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shlex
import subprocess

root = Path(__file__).resolve().parent.parent
source = root / 'native/architecture'
build = root / '.build/machine-layout'
build.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--record', action='store_true')
args = parser.parse_args()
cc = shlex.split(args.compiler)
strict = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror']
version = subprocess.check_output(cc + ['--version'], text=True).splitlines()[0]
target = subprocess.check_output(cc + ['-dumpmachine'], text=True).strip()
expected_rows = 'row 0: tag=7 value=11 active=1\nrow 1: tag=8 value=22 active=0\nrow 2: tag=9 value=33 active=1\n'
levels = {}
layout = None
for level in ['-O0', '-O2']:
    asm = build / ('layout' + level + '.s')
    obj = build / ('layout' + level + '.o')
    exe = build / ('layout' + level)
    subprocess.run(cc + strict + [level, '-S', 'layout.c', '-o', str(asm)], cwd=source, check=True)
    subprocess.run(cc + strict + [level, '-c', 'layout.c', '-o', str(obj)], cwd=source, check=True)
    subprocess.run(cc + strict + [level, 'layout-driver.c', str(obj), '-o', str(exe)], cwd=source, check=True)
    observed = subprocess.check_output([str(exe)], text=True)
    lines = observed.splitlines(keepends=True)
    assert ''.join(lines[2:]) == expected_rows, observed
    size, align, int_align, array_size = map(int, re.fullmatch(
        r'row size=(\d+) alignment=(\d+) int_alignment=(\d+) array_size=(\d+)\n', lines[0]).groups())
    tag, tag_size, value, value_size, active, active_size = map(int, re.fullmatch(
        r'tag offset=(\d+) size=(\d+); value offset=(\d+) size=(\d+); active offset=(\d+) size=(\d+)\n', lines[1]).groups())
    # Compare the actual C layout constraints; do not assume all targets have
    # the recorded x86-64 layout or inspect any uninitialized padding bytes.
    assert tag == 0 and tag_size == active_size == 1
    assert value >= tag + tag_size and active >= value + value_size and size >= active + active_size
    assert value % int_align == 0 and size % align == 0 and array_size == 3 * size
    probe = dict(size=size, alignment=align, intAlignment=int_align, arraySize=array_size,
                 tagOffset=tag, tagSize=tag_size, valueOffset=value, valueSize=value_size,
                 activeOffset=active, activeSize=active_size)
    assert layout is None or layout == probe
    layout = probe
    levels[level] = {'assembly': asm.read_text(), 'output': observed}
    print(version, target, level, observed, asm.read_text(), sep='\n')
print('PASS actual member layout and all six field loads at both optimization levels')
if args.record:
    assert target == 'x86_64-linux-gnu' and 'gcc' in version.lower()
    assert layout == dict(size=12, alignment=4, intAlignment=4, arraySize=36,
                          tagOffset=0, tagSize=1, valueOffset=4, valueSize=4, activeOffset=8, activeSize=1)
    instructions = ['row_value:', 'leaq (%rsi,%rsi,2), %rax', 'movl 4(%rdi,%rax,4), %eax', 'ret',
                    'row_active:', 'leaq (%rsi,%rsi,2), %rax', 'movzbl 8(%rdi,%rax,4), %eax', 'ret']
    actual = [' '.join(line.split()) for line in levels['-O2']['assembly'].splitlines()
              if (line.startswith('\t') and not line.lstrip().startswith('.')) or line in ['row_value:', 'row_active:']]
    assert actual == instructions, actual
    paths = ['layout.h', 'layout.c', 'layout-driver.c']
    sources = [{'path': 'native/architecture/' + p, 'text': (source / p).read_text(),
                'sha256': hashlib.sha256((source / p).read_bytes()).hexdigest()} for p in paths]
    data = {'target': target, 'version': version, 'abi': 'System V AMD64', 'flags': ' '.join(strict),
            'sources': sources, 'layout': layout, 'levels': levels, 'instructions': instructions}
    (root / 'dist/layout-evidence.js').write_text('window.LAYOUT_EVIDENCE = ' + json.dumps(data, indent=2) + ';\n')
