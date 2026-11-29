#!/usr/bin/env python3
"""Inspect actual C source, compiler artifacts, object references and link outcomes."""
import argparse
import hashlib
import json
from pathlib import Path
import shlex
import subprocess

root = Path(__file__).resolve().parent.parent
source = root / 'native/architecture'
build = root / '.build/machine-build'
build.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--record', action='store_true')
args = parser.parse_args()
compiler = shlex.split(args.compiler)
strict = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-O0']
target = subprocess.check_output(compiler + ['-dumpmachine'], text=True).strip()
version = subprocess.check_output(compiler + ['--version'], text=True).splitlines()[0]

def run(command, expect=True):
    result = subprocess.run(command, cwd=source, text=True, capture_output=True)
    if expect and result.returncode:
        raise RuntimeError(f'{command}: {result.stderr}')
    return result

def compile_with(*flags):
    return run(compiler + strict + list(flags))

def artifact(name):
    return str(build / name)

def select_line(text, token):
    lines = [line.strip() for line in text.splitlines() if token in line]
    assert lines, (token, text)
    return '\n'.join(lines)

print('Compiler:', version, 'Target:', target)
if 'clang' in version.lower():
    print('Clang: -Wno-gnu-line-marker only for compiler-generated .i; strict source preprocessing and all other warnings retained.')
cases = {}
for label, base in [('starter', 4), ('edited', 9)]:
    define = [] if label == 'starter' else ['-DBASE=9']
    main = f'{label}-main'
    rows = f'{label}-rows'
    # Both actual translation units undergo preprocessing, compilation and assembly.
    for name, code, flags in [(main, 'build-main.c', define), (rows, 'build-rows.c', [])]:
        compile_with(*flags, '-E', code, '-o', artifact(name + '.i'))
        # Clang 19 diagnoses its own generated GNU line markers under
        # -Wpedantic -Werror. Keep the source preprocessing strict; suppress
        # only that marker diagnostic while consuming the generated .i.
        marker_flags = ['-Wno-gnu-line-marker'] if 'clang' in version.lower() else []
        compile_with(*marker_flags, '-S', artifact(name + '.i'), '-o', artifact(name + '.s'))
        run(compiler + ['-c', artifact(name + '.s'), '-o', artifact(name + '.o')])
    preprocessed = Path(artifact(main + '.i')).read_text()
    assert f'printf("%d\\n", {base} + row_count());' in preprocessed
    declaration = select_line(preprocessed, 'int row_count(void);')
    call = select_line(preprocessed, 'printf("%d')
    rows_preprocessed = Path(artifact(rows + '.i')).read_text()
    assert 'int row_count(void);' in rows_preprocessed and 'return 3;' in rows_preprocessed
    asm = Path(artifact(main + '.s')).read_text()
    rows_asm = Path(artifact(rows + '.s')).read_text()
    main_symbols = run(['nm', '-u', artifact(main + '.o')]).stdout
    rows_symbols = run(['nm', '--defined-only', artifact(rows + '.o')]).stdout
    undefined = select_line(main_symbols, 'row_count')
    defined = select_line(rows_symbols, 'row_count')
    assert undefined.split() == ['U', 'row_count']
    assert defined.split()[-2:] == ['T', 'row_count']
    relocation = select_line(run(['readelf', '-r', artifact(main + '.o')]).stdout, 'row_count')
    # Link the two actual relocatable objects and observe the executable output.
    run(compiler + [artifact(main + '.o'), artifact(rows + '.o'), '-o', artifact(label)])
    actual = run([artifact(label)]).stdout
    assert actual == f'{base + 3}\n'
    resolved = select_line(run(['nm', '--defined-only', artifact(label)]).stdout, 'row_count')
    elf_type = select_line(run(['readelf', '-h', artifact(label)]).stdout, 'Type:')
    program_headers = run(['readelf', '-l', artifact(label)]).stdout
    interpreter = next((line.strip() for line in program_headers.splitlines() if 'Requesting program interpreter' in line), '(no interpreter entry)')
    assert resolved.split()[-2:] == ['T', 'row_count']
    # A missing provider is a link error, not a runnable C program.
    missing = build / f'{label}-missing'
    if missing.exists():
        missing.unlink()
    bad = run(compiler + [artifact(main + '.o'), '-o', str(missing)], expect=False)
    assert bad.returncode != 0 and 'row_count' in bad.stderr and not missing.exists()
    diagnostic = select_line(bad.stderr, 'row_count')
    if 'undefined reference' in diagnostic:
        diagnostic = diagnostic[diagnostic.index('undefined reference'):]
    cases[label] = {'base': base, 'preprocessed': declaration + '\n' + call,
                    'rowsPreprocessed': rows_preprocessed.strip(),
                    'mainAssembly': asm, 'rowsAssembly': rows_asm,
                    'undefined': undefined, 'defined': defined,
                    'relocation': relocation, 'resolved': resolved,
                    'output': actual, 'missingDiagnostic': diagnostic, 'elfType': elf_type,
                    'interpreter': interpreter}
    print(label, 'preprocessed:', declaration, call)
    print(undefined, '|', defined, '| relocation:', relocation)
    print('linked:', resolved, '| stdout:', actual.strip(), '| omitted provider: nonzero link exit, no executable')
    print(elf_type, interpreter)
    print('Actual full artifacts:', build.relative_to(root), main, rows)
print('PASS both actual C outputs and missing-provider link errors')
if args.record:
    if target != 'x86_64-linux-gnu' or 'gcc' not in version.lower():
        parser.error('Record this evidence with the specified x86-64 Linux GCC toolchain.')
    paths = ['build-main.c', 'build-rows.c', 'build.h']
    sources = [{'path': f'native/architecture/{p}', 'text': (source / p).read_text(),
                'sha256': hashlib.sha256((source / p).read_bytes()).hexdigest()} for p in paths]
    # The displayed artifact extracts are recorded verbatim; path-dependent
    # diagnostic prefixes remain available in the actual compiler invocation.
    data = {'target': target, 'version': version, 'flags': ' '.join(strict),
            'sources': sources, 'cases': cases}
    (root / 'dist/build-evidence.js').write_text('window.BUILD_EVIDENCE = ' + json.dumps(data, ensure_ascii=False, indent=2) + ';\n')
