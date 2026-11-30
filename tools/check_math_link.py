#!/usr/bin/env python3
"""Observe declaration, compilation and math-library linking on the actual C toolchain."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'native/demos/math-link.c'

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler', default='gcc')
    args = parser.parse_args()
    cc = shlex.split(args.compiler)
    flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror',
             '-O0', '-fno-builtin-sqrt']
    source = SOURCE.read_text()
    assert source.count('double x = 81.0;') == 1
    assert source.count('#include <math.h>\n') == 1
    with tempfile.TemporaryDirectory(prefix='foundry-math-link-') as tmp:
        work = Path(tmp)
        main = work / 'main.c'
        obj = work / 'main.o'
        program = work / 'program'

        def invoke(command):
            return subprocess.run(command, capture_output=True, text=True, timeout=30)

        def compile_source(code):
            main.write_text(code)
            result = invoke(cc + flags + ['-c', str(main), '-o', str(obj)])
            assert result.returncode == 0, result.stderr
            assert obj.is_file()

        def run(expected):
            result = invoke([str(program)])
            assert (result.returncode, result.stdout, result.stderr) == (0, expected, ''), result

        main.write_text(source.replace('#include <math.h>\n', ''))
        missing_header = invoke(cc + flags + ['-c', str(main), '-o', str(obj)])
        assert missing_header.returncode != 0, missing_header
        assert 'sqrt' in missing_header.stderr, missing_header.stderr
        print('missing math.h: compile failed (sqrt declaration)')
        print(missing_header.stderr.strip())

        compile_source(source)
        print('with math.h: compile succeeded')
        no_math = invoke(cc + [str(obj), '-o', str(program)])
        if no_math.returncode != 0:
            assert 'sqrt' in no_math.stderr, no_math.stderr
            print('without -lm: link failed (sqrt unresolved)')
            print(no_math.stderr.strip())
        else:
            run('root=9.0\n')
            print('without -lm: link succeeded (toolchain resolves sqrt by default)')

        for first, expected in [('81.0', 'root=9.0\n'),
                                ('49.0', 'root=7.0\n'),
                                ('0.0', 'root=0.0\n')]:
            compile_source(source.replace('double x = 81.0;', f'double x = {first};'))
            linked = invoke(cc + [str(obj), '-lm', '-o', str(program)])
            assert linked.returncode == 0, linked.stderr
            run(expected)
            print(f'with -lm x={first}: {expected.strip()}')
    print('PASS header diagnostic, actual link outcome, documented library and edited results')

if __name__ == '__main__':
    main()
