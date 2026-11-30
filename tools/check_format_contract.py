#!/usr/bin/env python3
"""Check the Chapter 5 documented width, precision, and capacity experiment."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'native/examples/arrays-strings-4.c'

def replace(source, old, new):
    assert source.count(old) == 1, old
    return source.replace(old, new)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler', default='gcc')
    args = parser.parse_args()
    cc = shlex.split(args.compiler)
    source = SOURCE.read_text()
    edit = replace(source,
                   'int written = snprintf(copy, sizeof copy, "%s", "Ada");',
                   'char format[] = "%5.3s";\n    int written = snprintf(copy, sizeof copy, format, "Ada Lovelace");')
    edit = replace(edit, '    if (written < 0',
                   '    printf("written=%d capacity=%zu\\n", written, sizeof copy);\n    if (written < 0')
    narrow = replace(edit, '%5.3s', '%2.3s')
    exact = replace(edit, '%5.3s', '%8.3s')
    long_conversion = replace(source, 'printf("number=%d\\n", (int)parsed);',
                              'printf("number=%ld\\n", parsed);')
    with tempfile.TemporaryDirectory(prefix='foundry-format-') as tmp:
        directory = Path(tmp)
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

        run('original', source, 'same=1 copy=Ada\nnumber=42\n')
        run('width5-precision3', edit, 'written=5 capacity=8\nsame=0 copy=  Ada\nnumber=42\n')
        run('width2-precision3', narrow, 'written=3 capacity=8\nsame=1 copy=Ada\nnumber=42\n')
        run('width8-precision3', exact, 'written=8 capacity=8\ncopy did not fit\n')
        run('long-conversion', long_conversion, 'same=1 copy=Ada\nnumber=42\n')
        # snprintf terminates the truncated output with positive capacity.
        # The altered guard is therefore defined but fails the contract oracle.
        wrong = replace(exact, '(size_t)written >= sizeof copy', '(size_t)written > sizeof copy')
        run('off-by-one-mutation', wrong, 'written=8 capacity=8\ncopy did not fit\n', match=False)
    print('PASS documented format width, precision, length modifier and truncation contract')

if __name__ == '__main__':
    main()
