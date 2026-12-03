#!/usr/bin/env python3
"""Reproduce the compiler lesson's one caller edit without changing learner files."""
import argparse
import pathlib
import shlex
import shutil
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
args = parser.parse_args()
cc = shlex.split(args.compiler)
root = pathlib.Path(__file__).resolve().parent.parent
starter = root / 'native/examples/simd-compiler-1.c'
source = starter.read_bytes()
old, new = b'b[i] = 2;', b'b[i] = 5;'
if source.count(old) != 1:
    raise SystemExit('Expected exactly one starter caller initialization; no files changed.')
version = subprocess.check_output(cc + ['--version'], text=True).splitlines()[0]
target = subprocess.check_output(cc + ['-dumpmachine'], text=True).strip()
flags = ['-Rpass=loop-vectorize', '-Rpass-missed=loop-vectorize'] if 'clang' in version.lower() else ['-fopt-info-vec-all']
print('Compiler:', version)
print('Target:', target)
with tempfile.TemporaryDirectory(prefix='foundry-simd-edit-') as folder:
    d = pathlib.Path(folder)
    original, edited = d / 'original.c', d / 'edited.c'
    shutil.copyfile(starter, original)
    edited.write_bytes(source.replace(old, new))
    for label, path in [('original', original), ('edited', edited)]:
        binary, assembly = d / label, d / (label + '.s')
        print('Source copy:', path)
        print('Caller initialization:', next(line.strip() for line in path.read_text().splitlines() if 'b[i] =' in line))
        cmd = cc + ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-O3', str(path), '-o', str(binary)]
        print('Compile:', shlex.join(cmd))
        subprocess.run(cmd, check=True)
        print(label + ' result:', subprocess.check_output([str(binary)], text=True, timeout=5).strip())
        cmd = cc + ['-std=c17', '-O3', *flags, '-S', str(path), '-o', str(assembly)]
        print('Listing command:', shlex.join(cmd))
        proc = subprocess.run(cmd, check=True, text=True, capture_output=True)
        print('Diagnostics:', proc.stderr.strip() or '(no loop diagnostics)')
        print('BEGIN ' + label + ' assembly')
        print(assembly.read_text(), end='')
        print('END ' + label + ' assembly')
    if starter.read_bytes() != source or original.read_bytes() != source or edited.read_bytes() != source.replace(old, new):
        raise SystemExit('Source copies did not remain as expected.')
print('Starter unchanged; temporary copies removed.')
