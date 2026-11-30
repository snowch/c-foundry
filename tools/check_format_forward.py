#!/usr/bin/env python3
"""Check the Chapter 6 bounded variadic forwarding example on a C compiler."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'native/demos/format-forward.c'

def replace(source, old, new):
    assert source.count(old) == 1, old
    return source.replace(old, new)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler', default='gcc')
    args = parser.parse_args()
    cc = shlex.split(args.compiler)
    source = SOURCE.read_text()
    with tempfile.TemporaryDirectory(prefix='foundry-forward-') as temp:
        directory = Path(temp)
        def run(name, code, expected, match=True):
            file = directory / (name + '.c')
            executable = directory / name
            file.write_text(code)
            subprocess.run(cc + ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror',
                                 '-O2', str(file), '-o', str(executable)], check=True)
            result = subprocess.run([str(executable)], capture_output=True, text=True, timeout=30)
            assert result.returncode == 0 and result.stderr == '', result
            assert (result.stdout == expected) == match, result
            print(f'{name}: {result.stdout.strip().replace(chr(10), " | ")}')

        run('original', source, 'count=5 capacity=8\nlabel=Ada=7\n')
        run('boundary-fit', replace(source, 'name[] = "Ada"', 'name[] = "Grace"'),
            'count=7 capacity=8\nlabel=Grace=7\n')
        exact = replace(source, 'name[] = "Ada"', 'name[] = "Ada123"')
        run('boundary-rejected', exact, 'count=8 capacity=8\nlabel did not fit\n')
        run('edited-pair', replace(source, 'name, 7', 'name, 123'),
            'count=7 capacity=8\nlabel=Ada=123\n')
        # A truncated string with this positive capacity is still terminated.
        # The equality mutation is defined, but violates the helper's contract.
        wrong = replace(exact, '(size_t)count >= sizeof label', '(size_t)count > sizeof label')
        run('off-by-one-mutation', wrong, 'count=8 capacity=8\nlabel did not fit\n', match=False)
    print('PASS matched variadic forwarding, separate buffers and exact-capacity contract')

if __name__ == '__main__':
    main()
