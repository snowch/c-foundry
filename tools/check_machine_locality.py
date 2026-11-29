#!/usr/bin/env python3
"""Compile the actual two C traversals at two levels and check equivalent sums."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shlex
import subprocess

root = Path(__file__).resolve().parent.parent
source = root / 'native/architecture'
build = root / '.build/machine-locality'
build.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--record', action='store_true')
args = parser.parse_args()
cc = shlex.split(args.compiler)
strict = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror']
version = subprocess.check_output(cc + ['--version'], text=True).splitlines()[0]
target = subprocess.check_output(cc + ['-dumpmachine'], text=True).strip()
levels = {}
probe = None
for level in ['-O0', '-O2']:
    asm = build / ('locality' + level + '.s')
    obj = build / ('locality' + level + '.o')
    subprocess.run(cc + strict + [level, '-S', 'locality.c', '-o', str(asm)], cwd=source, check=True)
    subprocess.run(cc + strict + [level, '-c', 'locality.c', '-o', str(obj)], cwd=source, check=True)
    outputs = {}
    # The edited case changes one actual initialized cell; both loops must
    # still visit all twelve elements. Zero and the allowed maximum are boundaries.
    for first in [1, 20, 0, 1000]:
        exe = build / ('locality' + level + '-' + str(first))
        subprocess.run(cc + strict + [level, '-DFIRST=' + str(first), 'locality-driver.c', str(obj), '-o', str(exe)],
                       cwd=source, check=True)
        observed = subprocess.check_output([str(exe)], text=True)
        lines = observed.splitlines()
        assert len(lines) == 2
        size, row, array = map(int, re.fullmatch(r'int bytes=(\d+) row bytes=(\d+) array bytes=(\d+)', lines[0]).groups())
        assert row == 4 * size and array == 3 * row
        assert probe is None or probe == [size, row, array]
        probe = [size, row, array]
        assert lines[1] == f'first={first} rows={first + 77} columns={first + 77}', observed
        outputs[str(first)] = observed
        print(version, target, level, observed, sep='\n')
    levels[level] = {'assembly': asm.read_text(), 'outputs': outputs}
    print(asm.read_text())
print('PASS actual row/column traversals: equivalent default, edited and boundary results at both optimization levels')
if args.record:
    assert target == 'x86_64-linux-gnu' and 'gcc' in version.lower() and probe == [4, 16, 48]
    paths = ['locality.h', 'locality.c', 'locality-driver.c']
    sources = [{'path': 'native/architecture/' + p, 'text': (source / p).read_text(),
                'sha256': hashlib.sha256((source / p).read_bytes()).hexdigest()} for p in paths]
    data = {'target': target, 'version': version, 'abi': 'System V AMD64', 'flags': ' '.join(strict),
            'sources': sources, 'sizes': probe, 'levels': levels}
    (root / 'dist/locality-evidence.js').write_text('window.LOCALITY_EVIDENCE = ' + json.dumps(data, indent=2) + ';\n')
