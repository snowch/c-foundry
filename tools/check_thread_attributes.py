#!/usr/bin/env python3
"""Independently check complete records, not their scheduler order."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'native/demos/thread-attributes.c'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
args = parser.parse_args()
cc = shlex.split(args.compiler)
flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-O2', '-pthread']
raw = SOURCE.read_text()

def replace(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)

with tempfile.TemporaryDirectory(prefix='foundry-thread-attributes-') as scratch:
    folder = Path(scratch)
    for name, code, expected, accepted, status in (
        ('original', raw, ['log id=1 value=42', 'log id=2 value=90'], 2, 0),
        ('edited', replace(raw, '.value = 42', '.value = 17'),
         ['log id=1 value=17', 'log id=2 value=90'], 2, 0),
        ('too-small', replace(raw, 'size_t capacity = 32;', 'size_t capacity = 8;'),
         [], 0, 1),
    ):
        source = folder / (name + '.c')
        source.write_text(code)
        exe = folder / name
        subprocess.run(cc + flags + [str(source), '-o', str(exe)], check=True)
        # Independent record identities and counts, no assumption about lock order.
        for attempt in range(3):
            result = subprocess.run([str(exe)], text=True, capture_output=True, timeout=30)
            lines = result.stdout.splitlines()
            assert result.returncode == status and result.stderr == '', result
            assert lines[-1:] == [f'accepted={accepted} records={len(expected)}'], result
            assert sorted(lines[:-1]) == sorted(expected), result
        print(f'{name}: accepted={accepted} records={len(expected)} exit={status}')
print('PASS owned formatting buffers, complete synchronized records and truncation rejection')
