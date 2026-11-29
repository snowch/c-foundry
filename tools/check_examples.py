#!/usr/bin/env python3
"""Compile complete authored examples with strict warnings, then verify their output."""
import argparse
import json
import shlex
import subprocess
import tempfile
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--part', type=int, choices=range(1, 10))
parser.add_argument('--sanitize', action='store_true')
parser.add_argument('--compiler', default='gcc')
args = parser.parse_args()
root = Path(__file__).resolve().parent.parent
chapters = json.loads((root / 'native/course.json').read_text())['chapters']
ids = {c['id'] for c in chapters if args.part is None or c['part'] == args.part - 1}
tests = json.loads((root / 'native/examples/tests.json').read_text())
build = root / '.build/examples' / Path(shlex.split(args.compiler)[0]).name
build.mkdir(parents=True, exist_ok=True)
for name, cases in tests.items():
    if name.rsplit('-', 1)[0] not in ids:
        continue
    sources = cases[0].get('sources', [name + '.c'])
    binary = build / name
    flags = cases[0].get('flags', [])
    if args.sanitize:
        flags += ['-fsanitize=address,undefined', '-fno-omit-frame-pointer']
    subprocess.run(shlex.split(args.compiler) + ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-g', '-O1'] + [str(root / 'native/examples' / s) for s in sources] + ['-o', str(binary)] + flags, check=True)
    with tempfile.TemporaryDirectory() as work:
        for case in cases:
            run = subprocess.run([str(binary)], input=case['input'], text=True, capture_output=True, timeout=5, check=True, cwd=work)
            assert run.stdout.strip() == case['expected'].strip(), (name, run.stdout, case['expected'])
        if name == 'database-foundations-4':
            prefix = b'insert-demo\n'
            row = b'1 | Ada | 90\n'
            boundary_cases = [
                ('exact-fit LF', prefix + b'x' * 63 + b'\nselect\n', b'inserted\nunknown command\n' + row),
                ('exact-fit CRLF', prefix + b'x' * 63 + b'\r\nselect\r\n', b'inserted\nunknown command\n' + row),
                ('overlong and recovery', prefix + b'x' * 64 + b'select\nselect\n', b'inserted\nline too long\n' + row),
                ('embedded CR', prefix + b'select\rjunk\nselect\n', b'inserted\ninvalid line\n' + row),
                ('embedded NUL', prefix + b'select\x00junk\nselect\n', b'inserted\ninvalid line\n' + row),
                ('EOF without LF', prefix + b'select', b'inserted\n' + row),
                ('empty selection', b'select\n', b''),
                ('exact-fit EOF', b'x' * 63, b'unknown command\n'),
                ('overlong EOF', b'x' * 64, b'line too long\n'),
            ]
            for label, input_bytes, expected in boundary_cases:
                run = subprocess.run([str(binary)], input=input_bytes, capture_output=True,
                                     timeout=5, check=True, cwd=work)
                assert run.stdout == expected, (name, label, run.stdout, expected)
        if name == 'parsing-5':
            example = root / 'native/examples/parsing-5'
            fixture = root / 'native/chapters/parsing/contract.c'
            contract = Path(work) / 'contract'
            subprocess.run(shlex.split(args.compiler) + ['-std=c17', '-Wall', '-Wextra',
                           '-Wpedantic', '-Werror', '-g', '-O1', '-I', str(example),
                           str(fixture)] + [str(example / f) for f in
                           ('lexer.c', 'parser.c', 'table.c')] + ['-o', str(contract)] +
                           flags, check=True)
            run = subprocess.run([str(contract)], capture_output=True, text=True,
                                 timeout=5, check=True, cwd=work)
            assert run.stdout == 'parser contract passed\n', run.stdout
        if name == 'execution-6':
            example = root / 'native/examples/execution-6'
            fixture = root / 'native/chapters/execution/contract.c'
            contract = Path(work) / 'contract'
            subprocess.run(shlex.split(args.compiler) + ['-std=c17', '-Wall', '-Wextra',
                           '-Wpedantic', '-Werror', '-g', '-O1', '-I', str(example),
                           str(fixture)] + [str(example / f) for f in
                           ('lexer.c', 'parser.c', 'table.c', 'executor.c')] +
                           ['-o', str(contract)] + flags, check=True)
            run = subprocess.run([str(contract)], capture_output=True, text=True,
                                 timeout=5, check=True, cwd=work)
            assert run.stdout == 'execution contract passed; order checks=720\n', run.stdout
            print('PASS execution contract; order checks=720')
    print('PASS native example', name)
