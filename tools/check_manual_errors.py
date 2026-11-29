#!/usr/bin/env python3
"""Run the real POSIX success/EBADF example and an isolated literal edit."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

root = Path(__file__).resolve().parent.parent
source = root / 'native/demos/manual-errors.c'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
args = parser.parse_args()
cc = shlex.split(args.compiler)
flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-O2']
raw = source.read_text()
old = 'dprintf(STDOUT_FILENO, "Hi!\\n")'
assert raw.count(old) == 1
with tempfile.TemporaryDirectory(prefix='foundry-manual-errors-') as scratch:
    scratch = Path(scratch)
    edited = scratch / 'edited.c'
    edited.write_text(raw.replace(old, 'dprintf(STDOUT_FILENO, "C%%\\n")'))
    for src, message, count in [(source, 'Hi!', 4), (edited, 'C%', 3)]:
        exe = scratch / 'manual-errors'
        subprocess.run(cc + flags + [str(src), '-o', str(exe)], check=True)
        result = subprocess.run([str(exe)], text=True, capture_output=True)
        assert result.returncode == 0, result
        assert result.stdout == f'{message}\nsuccess={count}\nfailure=EBADF\n', result.stdout
        assert result.stderr.startswith('dprintf failed: ') and result.stderr.strip() != 'dprintf failed:', result.stderr
        print(result.stdout, end='')
        print(result.stderr, end='')
print('PASS real POSIX dprintf result-first success, saved EBADF and isolated edited output; no huge output generated')
