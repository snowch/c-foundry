#!/usr/bin/env python3
"""Compile complete authored examples with strict warnings, then verify their output."""
import argparse
import json
import shlex
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parent.parent
course = json.loads((root / 'native/course.json').read_text())
parser = argparse.ArgumentParser()
parser.add_argument('--part', type=int, choices=range(1, len(course['parts']) + 1))
parser.add_argument('--sanitize', action='store_true')
parser.add_argument('--compiler', default='gcc')
args = parser.parse_args()
chapters = course['chapters']
ids = {c['id'] for c in chapters if args.part is None or c['part'] == args.part - 1}
tests = json.loads((root / 'native/examples/tests.json').read_text())
build = root / '.build/examples' / Path(shlex.split(args.compiler)[0]).name
build.mkdir(parents=True, exist_ok=True)
for name, cases in tests.items():
    if name.rsplit('-', 1)[0] not in ids:
        continue
    if name.startswith('building-libraries-'):
        command = [sys.executable, str(root/'tools/library_lab.py'), '--example',
                   name.rsplit('-', 1)[1], '--compiler', args.compiler]
        if len(cases) != 1 or cases[0]['input'] != '':
            raise RuntimeError('Library example manifest must contain exactly one empty-input case.')
        command += ['--manifest-expected', cases[0]['expected']]
        if args.sanitize: command.append('--sanitize')
        subprocess.run(command, check=True)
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
        if name == 'persistence-5':
            expected = bytes.fromhex('54 44 42 31 01 28 02 00') + bytes.fromhex('01 00 00 00 41 64 61') + bytes(29) + bytes.fromhex('5a 00 00 00 02 00 00 00 47 72 61 63 65') + bytes(27) + bytes.fromhex('50 00 00 00')
            assert (Path(work) / 'people.tdb').read_bytes() == expected
            verified = subprocess.run([sys.executable,str(root/'tools/check_release_fixture.py'),str(Path(work)/'people.tdb')],capture_output=True,text=True,check=True)
            assert 'PASS original TDB1 fixture: 88 bytes' in verified.stdout

            run = subprocess.run([str(binary), 'import', 'people.tdb'], cwd=work,
                                 capture_output=True, text=True, timeout=5, check=True)
            assert run.stdout == '1 | Ada | 90\n2 | Grace | 80\n', run.stdout
            (Path(work) / 'damaged.tdb').write_bytes(expected[:-1])
            run = subprocess.run([str(binary), 'import', 'damaged.tdb'], cwd=work,
                                 capture_output=True, text=True, timeout=5)
            assert run.returncode == 1 and run.stdout == 'short row\n'
            assert (Path(work) / 'people.tdb').read_bytes() == expected
        if name == 'persistence-6':
            for number, fixture_name, modules, expected in [
                (6, 'contract.c', ('codec.c', 'storage.c'), 'storage contract passed; 88 truncations\n'),
                (3, 'pager-contract.c', ('pager.c',), 'pager contract passed\n')
            ]:
                example = root / 'native/examples' / f'persistence-{number}'
                fixture = root / 'native/chapters/persistence' / fixture_name
                contract = Path(work) / 'contract'
                subprocess.run(shlex.split(args.compiler) + ['-std=c17', '-Wall', '-Wextra',
                               '-Wpedantic', '-Werror', '-g', '-O1', '-I', str(example),
                               str(fixture)] + [str(example / f) for f in modules] +
                               ['-o', str(contract)] + flags, check=True)
                run = subprocess.run([str(contract)], capture_output=True, text=True,
                                     timeout=5, check=True, cwd=work)
                assert run.stdout == expected, run.stdout
                print('PASS ' + ('storage contract; 88 truncations' if number == 6 else 'pager contract'))
        if name == 'pages-5':
            source = (root / 'native/examples/pages-5.c').read_text()
            fixture = (root / 'native/chapters/pages/cache-contract.c').read_text()
            harness = Path(work) / 'cache.c'
            harness.write_text(source[:source.index('int main(void)')] + fixture)
            contract = Path(work) / 'contract'
            subprocess.run(shlex.split(args.compiler) + ['-std=c17', '-Wall', '-Wextra',
                           '-Wpedantic', '-Werror', '-g', '-O1', str(harness),
                           '-o', str(contract)] + flags, check=True)
            run = subprocess.run([str(contract)], capture_output=True, text=True,
                                 timeout=5, check=True, cwd=work)
            assert run.stdout == 'cache contract passed; sequences=4096\n', run.stdout
            print('PASS cache contract; sequences=4096')
        if name == 'pages-6':
            example = root / 'native/examples/pages-6'
            fixture = root / 'native/chapters/pages/contract.c'
            contract = Path(work) / 'contract'
            subprocess.run(shlex.split(args.compiler) + ['-std=c17', '-Wall', '-Wextra',
                           '-Wpedantic', '-Werror', '-g', '-O1', '-I', str(example),
                           str(fixture), str(example / 'page.c'), '-o', str(contract)] +
                           flags, check=True)
            run = subprocess.run([str(contract)], capture_output=True, text=True,
                                 timeout=5, check=True, cwd=work)
            assert run.stdout == 'page contract passed; operations=4096\n', run.stdout
            print('PASS page contract; operations=4096')
        if name == 'bplus-trees-6':
            example = root / 'native/examples/bplus-trees-6'
            fixture = root / 'native/chapters/bplus-trees/contract.c'
            contract = Path(work) / 'contract'
            subprocess.run(shlex.split(args.compiler) + ['-std=c17', '-Wall', '-Wextra',
                           '-Wpedantic', '-Werror', '-g', '-O1', '-I', str(example),
                           str(fixture)] + [str(example / f) for f in
                           ('insert.c','erase.c','lookup.c','inspect.c')] +
                           ['-o', str(contract)] + flags, check=True)
            run = subprocess.run([str(contract)], capture_output=True, text=True,
                                 timeout=5, check=True, cwd=work)
            assert run.stdout == 'B+ tree contract passed; operations=10240\n', run.stdout
            print('PASS B+ tree contract; operations=10240')
        if name in ('planning-5','planning-6'):
            module='access' if name=='planning-5' else 'join'
            cases=21504 if name=='planning-5' else 4096
            example=root/'native/examples'/name
            fixture=root/'native/chapters/planning'/(module+'-contract.c')
            contract=Path(work)/'contract'
            subprocess.run(shlex.split(args.compiler)+['-std=c17','-Wall','-Wextra',
                           '-Wpedantic','-Werror','-g','-O1','-I',str(example),str(fixture),
                           str(example/(module+'.c')),'-o',str(contract)]+flags,check=True)
            run=subprocess.run([str(contract)],capture_output=True,text=True,timeout=5,check=True,cwd=work)
            assert run.stdout==f'{module} contract passed; cases={cases}\n',run.stdout
            print(f'PASS {module} contract; cases={cases}')
        if name in ('recovery-3','recovery-4','recovery-6'):
            module,modules,expected={
                'recovery-3':('tx',('tx.c',),'transaction contract passed'),
                'recovery-4':('sync',('wal.c','sync.c'),'sync contract passed; failures=3 readback=1'),
                'recovery-6':('wal',('wal.c',),'WAL contract passed; prefixes=73')
            }[name]
            example=root/'native/examples'/name
            fixture=root/'native/chapters/recovery'/(module+'-contract.c')
            contract=Path(work)/'contract'
            subprocess.run(shlex.split(args.compiler)+['-std=c17','-Wall','-Wextra',
                           '-Wpedantic','-Werror','-g','-O1','-I',str(example),str(fixture)]+
                           [str(example/file) for file in modules]+['-o',str(contract)]+flags,check=True)
            run=subprocess.run([str(contract)],capture_output=True,text=True,timeout=5,check=True,cwd=work)
            assert run.stdout==expected+'\n',run.stdout
            print('PASS '+expected.replace(' passed','',1))
        if name=='ship-5':
            example=root/'native/examples/ship-5'
            fixture=root/'native/chapters/ship/resource-contract.c'
            contract=Path(work)/'contract'
            subprocess.run(shlex.split(args.compiler)+['-std=c17','-Wall','-Wextra',
                           '-Wpedantic','-Werror','-g','-O1','-I',str(example),
                           str(fixture),'-o',str(contract)]+flags,check=True)
            run=subprocess.run([str(contract)],capture_output=True,text=True,timeout=5,check=True,cwd=work)
            assert run.stdout=='resource contract passed; failure stages=5\n',run.stdout
            print('PASS resource contract; failure stages=5')
    print('PASS native example', name)
