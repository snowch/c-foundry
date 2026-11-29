#!/usr/bin/env python3
"""Compile and check the valid C allocation example, independent of the page model."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'native/architecture/virtual.c'

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler', default='gcc')
    args = parser.parse_args()
    cc = shlex.split(args.compiler)
    source = SOURCE.read_text()
    assert source.count('#define FIRST 1') == 1
    with tempfile.TemporaryDirectory(prefix='foundry-virtual-') as tmp:
        directory = Path(tmp)
        for level in ('-O0', '-O2'):
            for first, expected in ((1, 'local=10 allocated=11\n'),
                                    (20, 'local=29 allocated=30\n'),
                                    (0, 'local=9 allocated=10\n'),
                                    (-2, 'local=7 allocated=8\n')):
                file = directory / 'main.c'
                file.write_text(source.replace('#define FIRST 1', f'#define FIRST {first}'))
                executable = directory / 'program'
                subprocess.run(cc + ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror',
                                      level, str(file), '-o', str(executable)], check=True)
                result = subprocess.run([str(executable)], capture_output=True, text=True, timeout=30)
                assert (result.returncode, result.stdout, result.stderr) == (0, expected, ''), result
                print(f'{level} FIRST={first}: {result.stdout.strip()}')
    print('PASS automatic and allocated array contents; translation model remains illustrative')

if __name__ == '__main__':
    main()
