#!/usr/bin/env python3
"""Check the documented C17 sizing contract and POSIX feature exposure."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'native/demos/manual-standards.c'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler', default='gcc')
    cc = shlex.split(parser.parse_args().compiler)
    flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror']
    source = SOURCE.read_text()
    with tempfile.TemporaryDirectory(prefix='foundry-manual-standards-') as tmp:
        work = Path(tmp)
        main_c, obj, program = (work / name for name in ('main.c', 'main.o', 'program'))

        def invoke(command):
            return subprocess.run(command, capture_output=True, text=True, timeout=30)

        def compile_and_run(code, defines, expected, label, optional=False):
            main_c.write_text(code)
            compiled = invoke(cc + flags + defines + ['-c', str(main_c), '-o', str(obj)])
            if optional and compiled.returncode != 0:
                assert 'dprintf' in compiled.stderr, compiled.stderr
                print(label + ': compile rejected')
                print(compiled.stderr.strip())
                return
            assert compiled.returncode == 0, compiled.stderr
            linked = invoke(cc + [str(obj), '-o', str(program)])
            assert linked.returncode == 0, linked.stderr
            result = invoke([str(program)])
            assert (result.returncode, result.stdout, result.stderr) == (0, expected, ''), result
            print(label + ': compile/link/run passed; ' + expected.strip().replace('\n', ' | '))

        compile_and_run(source, ['-DUSE_POSIX'], 'id=42\nneeded=5\n',
                        'without requested feature macro', optional=True)
        for value, length in [(42, 5), (7, 4), (105, 6)]:
            code = source.replace('int id = 42;', f'int id = {value};')
            compile_and_run(code, [], f'needed={length}\n', f'C17 id={value}')
            compile_and_run(code, ['-DUSE_POSIX', '-D_POSIX_C_SOURCE=200809L'],
                            f'id={value}\nneeded={length}\n', f'POSIX id={value}')
    print('PASS documented C17 sizing and POSIX feature exposure')


if __name__ == '__main__':
    main()
