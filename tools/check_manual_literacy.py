#!/usr/bin/env python3
"""Run the Chapter 1 format-versus-literal transfer on a native compiler."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'native/examples/first-program-3.c'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
args = parser.parse_args()
cc = shlex.split(args.compiler)
flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-O2']
raw = SOURCE.read_text()

def replace(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)

literal = replace(raw, 'printf("Progress: 100%%\\n");', 'puts("Progress: 100%%");')
edited = replace(literal, '100%%', '75%')
with tempfile.TemporaryDirectory(prefix='foundry-manual-literacy-') as directory:
    directory = Path(directory)
    for name, code, expected in (
        ('original', raw, 'Count: 3\nProgress: 100%\n'),
        ('literal', literal, 'Count: 3\nProgress: 100%%\n'),
        ('edited', edited, 'Count: 3\nProgress: 75%\n'),
    ):
        source = directory / (name + '.c')
        source.write_text(code)
        executable = directory / name
        subprocess.run(cc + flags + [str(source), '-o', str(executable)], check=True)
        run = subprocess.run([str(executable)], capture_output=True, text=True, timeout=30)
        assert (run.returncode, run.stdout, run.stderr) == (0, expected, ''), run
        print(f'{name}: exit=0 {expected.strip().replace(chr(10), " | ")}')
print('PASS documented printf format and puts literal transfer')
