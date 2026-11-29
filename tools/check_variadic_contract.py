#!/usr/bin/env python3
"""Check the Chapter 4 variadic contract with real C17 compilation."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'native/examples/functions-5.c'

def replace(source, old, new):
    assert source.count(old) == 1, old
    return source.replace(old, new)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler', default='gcc')
    args = parser.parse_args()
    cc = shlex.split(args.compiler)
    flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-O2']
    source = SOURCE.read_text()
    edited = replace(replace(source, 'small = 3', 'small = 8'), 'medium = 7', 'medium = 4')
    transfer = replace(edited, 'bounded_total(2, small, medium)', 'bounded_total(4, small, 0, medium, 9)')
    lower_bound = replace(source, 'bounded_total(5, 1, 2, 3, 4, 5)', 'bounded_total(-1)')
    low_value = replace(source, 'bounded_total(2, 3, 101)', 'bounded_total(2, 3, -1)')
    def expected(total):
        return f'checks passed\ntotal={total}\nzero=0\nlimit=400\nrejected=-1\nbad value=-1\n'
    with tempfile.TemporaryDirectory(prefix='foundry-variadic-') as temp:
        directory = Path(temp)
        def run(name, code, output, expect_match=True):
            file = directory / (name + '.c')
            executable = directory / name
            file.write_text(code)
            subprocess.run(cc + flags + [str(file), '-o', str(executable)], check=True)
            result = subprocess.run([str(executable)], capture_output=True, text=True, timeout=30)
            assert result.returncode == 0 and result.stderr == '', result
            assert (result.stdout == output) == expect_match, result
            print(f'{name}: exit=0 ' + result.stdout.strip().replace('\n', ' | '))

        for name, code, total in (
            ('original', source, 10), ('edited', edited, 12), ('transfer', transfer, 21),
            ('negative-count', lower_bound, 10), ('negative-value', low_value, 10),
        ):
            run(name, code, expected(total))
        # These mutations execute only defined calls. The independent expected
        # output catches a wrong accumulation and an overly permissive range.
        run('sum-mutation', replace(source, 'total += va_arg(values, int)', 'total = va_arg(values, int)'),
            expected(10), expect_match=False)
        run('range-mutation', replace(source, 'value > 100', 'value > 101'),
            expected(10), expect_match=False)
    print('PASS Chapter 4 variadic contract, boundaries and safe negative controls')

if __name__ == '__main__':
    main()
