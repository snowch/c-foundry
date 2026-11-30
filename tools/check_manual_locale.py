#!/usr/bin/env python3
"""Observe locale-dependent formatting and verify the C locale contract."""
import argparse
import os
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'native/demos/manual-locale.c'
EXPECTED = {
    '12.5': 'radix=.\nreading=12.50\ncount=13\n',
    '0.25': 'radix=.\nreading=0.25\ncount=12\n',
    '1000.5': 'radix=.\nreading=1000.50\ncount=15\n',
}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--compiler', default='gcc')
    cc = shlex.split(p.parse_args().compiler)
    source = SOURCE.read_text()
    assert source.count('const double value = 12.5;') == 1
    assert source.count('const char *requested = "C";') == 1
    with tempfile.TemporaryDirectory(prefix='foundry-manual-locale-') as tmp:
        work = Path(tmp)
        program = work / 'program'
        main_c = work / 'main.c'

        def execute(code, env):
            main_c.write_text(code)
            subprocess.run(cc + ['-std=c17', '-Wall', '-Wextra', '-Wpedantic',
                                 '-Werror', str(main_c), '-o', str(program)],
                           check=True, timeout=30)
            return subprocess.check_output([str(program)], env=env, timeout=30)

        env = dict(os.environ, LC_ALL='C')
        for value, expected in EXPECTED.items():
            edited = source.replace('const double value = 12.5;', f'const double value = {value};')
            result = execute(edited, env)
            assert result == expected.encode(), result
            print(f'C locale value={value}: ' + expected.strip().replace('\n', ' | '))

        environment = source.replace('const char *requested = "C";', 'const char *requested = "";')
        assert execute(environment, env) == EXPECTED['12.5'].encode()
        print('explicit environment LC_ALL=C matches the known C contract')

        # This named locale is optional. Do not assert installation or decimal
        # punctuation for an unknown runtime; read its actual formatting.
        alternate = source.replace('const char *requested = "C";',
                                   'const char *requested = "de_DE.UTF-8";')
        result = execute(alternate, env)
        if result == b'requested locale unavailable\n':
            print('de_DE.UTF-8: requested locale unavailable')
        else:
            radix, reading, count = result.strip().split(b'\n')
            assert radix.startswith(b'radix=') and len(radix) > len(b'radix=')
            assert reading.startswith(b'reading=') and count.startswith(b'count=')
            assert int(count[len(b'count='):]) == len(reading)
            print('de_DE.UTF-8: observed ' + repr(result))
    print('PASS C locale formatting, bounded result count and observed optional locale availability')


if __name__ == '__main__':
    main()
