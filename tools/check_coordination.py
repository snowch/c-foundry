#!/usr/bin/env python3
"""Test the actual Chapter 36 queue with controlled condition-wait entry."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--sanitize', action='store_true')
args = parser.parse_args()
compiler = shlex.split(args.compiler)
queue = root / 'native/examples/coordination-2'
driver = root / 'native/coordination-checks/waits.c'
flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-O1', '-g', '-pthread']
if args.sanitize:
    flags += ['-fsanitize=address,undefined', '-fno-omit-frame-pointer']
with tempfile.TemporaryDirectory(prefix='c-foundry-coordination-') as work:
    build = Path(work)
    for capacity in (4, 3, 1):
        header = (queue / 'queue.h').read_text()
        assert header.count('WORK_CAP = 4') == 1
        (build / 'queue.h').write_text(header.replace('WORK_CAP = 4', f'WORK_CAP = {capacity}'))
        source = build / 'queue.c'
        source.write_text((queue / 'queue.c').read_text())
        subprocess.run(compiler + flags + ['-Dpthread_cond_wait=observed_wait',
                       '-c', str(source), '-o', str(build/'queue.o')], check=True)
        binary = build / 'waits'
        subprocess.run(compiler + flags + ['-I', str(build), str(driver), str(build/'queue.o'),
                       '-o', str(binary)], check=True)
        result = subprocess.run([str(binary)], text=True, capture_output=True, timeout=15, check=True)
        expected = ('PASS empty consumer wait: close\n'
                    'PASS empty consumer wait: predicate satisfied\n'
                    'PASS full producer wait: close\n'
                    'PASS full producer wait: predicate satisfied\n')
        assert result.stdout == expected, (capacity, result.stdout)
        print(f'Capacity {capacity}:\n{result.stdout}', end='')
