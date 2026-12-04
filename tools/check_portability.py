#!/usr/bin/env python3
"""One native C17 suite for GCC/Clang/MSVC; fixture bytes are an independent oracle."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser()
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--sanitize', action='store_true')
parser.add_argument('--artifacts', type=Path)
parser.add_argument('--incoming', type=Path)
args = parser.parse_args()
compiler = shlex.split(args.compiler)
msvc = Path(compiler[0]).stem.lower() in ['cl', 'clang-cl']
if msvc and args.sanitize:
    parser.error('This sanitizer mode targets GCC/Clang; MSVC runs the shared behavioral and byte fixtures.')
build = ROOT / '.build/portability' / ('msvc' if msvc else Path(compiler[0]).name) / ('sanitize' if args.sanitize else 'plain')
build.mkdir(parents=True, exist_ok=True)

probe_report = {}

def compile_sources(label, sources, defines=(), probe=False, includes=(), extra_flags=()):
    folder = build / label
    folder.mkdir(parents=True, exist_ok=True)
    binary = folder / ('program.exe' if os.name == 'nt' else 'program')
    sources = [str(Path(source).resolve()) for source in sources]
    if msvc:
        flags = ['/nologo', '/TC', '/std:c17', '/W4', '/WX', '/utf-8', '/D_CRT_SECURE_NO_WARNINGS', '/O1', '/Fe:' + str(binary), '/Fo' + str(folder) + os.sep]
        flags += ['/D' + item for item in defines]
    else:
        flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-O1', '-g', '-o', str(binary)]
        flags += ['-D' + item for item in defines]
        if args.sanitize:
            flags += ['-fsanitize=address,undefined', '-fno-omit-frame-pointer']
    flags += list(extra_flags)
    flags += [("/I" if msvc else "-I") + str(Path(include).resolve()) for include in includes]
    result = subprocess.run(compiler + flags + sources, cwd=folder, capture_output=True, text=True, timeout=120, check=False)
    if probe:
        probe_report[label] = {'accepted': result.returncode == 0, 'diagnostics': (result.stdout + result.stderr)[-6000:]}
        return binary if result.returncode == 0 else None
    assert result.returncode == 0, (label, result.stdout, result.stderr)
    return binary

def run(binary, arguments=(), cwd=None, code=0):
    result = subprocess.run([str(binary), *map(str, arguments)], cwd=cwd, capture_output=True, text=True, timeout=20, check=False)
    assert result.returncode == code, (arguments, result.returncode, result.stdout, result.stderr)
    return result.stdout

manifest = json.loads((ROOT / 'native/examples/tests.json').read_text())
for number in range(1, 10):
    name = f'portable-c-{number}'
    case = manifest[name][0]
    binary = compile_sources(name, [ROOT / 'native/examples' / source for source in case['sources']])
    with tempfile.TemporaryDirectory(prefix='c foundry text ') as work:
        assert run(binary, cwd=work).strip() == case['expected'].strip(), name

def check_lesson_helper(number, label, driver):
    source = (ROOT / f'native/examples/portable-c-{number}/main.c').read_text()
    path = build / (label + '.c')
    path.write_text(source.split('int main(void)', 1)[0] + driver)
    assert run(compile_sources(label, [path])).strip() == 'PASS ' + label
    print('PASS ' + label)

check_lesson_helper(2, 'lesson-byte-codec', r'''
int main(void) {
    const uint32_t values[] = {UINT32_C(0), UINT32_C(1), UINT32_C(0x01020304), UINT32_C(0x11223344), UINT32_MAX};
    const unsigned char encoded[][4] = {{0,0,0,0},{1,0,0,0},{4,3,2,1},{68,51,34,17},{255,255,255,255}};
    for (size_t i=0; i<sizeof values/sizeof values[0]; ++i) {
        unsigned char bytes[4] = {0};
        put32(bytes, values[i]);
        if (memcmp(bytes, encoded[i], sizeof bytes) || get32(encoded[i]) != values[i]) return 1;
    }
    puts("PASS lesson-byte-codec"); return 0;
}
''')
check_lesson_helper(5, 'lesson-line-endings', r'''
int main(void) {
    const char *inputs[] = {"","Ada","Ada\n","Ada\r\n","Ada\r","\r\n","\n","Ada \n","Ada\n\n"};
    const char *expected[] = {"","Ada","Ada","Ada","Ada\r","","","Ada ","Ada\n"};
    for (size_t i=0;i<sizeof inputs/sizeof inputs[0];++i) {
        char text[32]; size_t n=strlen(inputs[i]);
        memcpy(text, inputs[i], n+1);
        if (strip_line_ending(text,n)!=strlen(expected[i]) || strcmp(text,expected[i])) return 1;
    }
    puts("PASS lesson-line-endings"); return 0;
}
''')
check_lesson_helper(6, 'lesson-path-capacity', r'''
int main(void) {
    char exact[16], short_path[15];
    memset(short_path, 'X', sizeof short_path);
    if (!format_path(exact,sizeof exact,"data","people.tdb") || strcmp(exact,"data/people.tdb")) return 1;
    if (format_path(short_path,sizeof short_path,"data","people.tdb")) return 1;
    for (size_t i=0;i<sizeof short_path;++i) if (short_path[i]!='X') return 1;
    if (format_path(NULL,0,"data","people.tdb")) return 1;
    puts("PASS lesson-path-capacity"); return 0;
}
''')
check_lesson_helper(8, 'lesson-decimal-span', r'''
int main(void) {
    const char *bad[] = {"","-1","+1"," 1","1 ","1x","4294967296","99999999999999999999999999999999","000000000000000000000000000000000"};
    for (size_t i=0;i<sizeof bad/sizeof bad[0];++i) {
        uint32_t out=7;
        if (parse_id(bad[i],strlen(bad[i]),&out) || out!=7) return 1;
    }
    const char *good[] = {"0","42","0000000001","4294967295","00000000000000000000000000000000"};
    const uint32_t expected[] = {0,42,1,UINT32_MAX,0};
    for (size_t i=0;i<sizeof good/sizeof good[0];++i) {
        uint32_t out=7;
        if (!parse_id(good[i],strlen(good[i]),&out) || out!=expected[i]) return 1;
    }
    const char span[]={'1','2','3'};
    uint32_t out=7;
    if (!parse_id(span,sizeof span,&out) || out!=123) return 1;
    const char embedded[]={'1',0,'3'};
    if (parse_id(embedded,sizeof embedded,&out) || out!=123) return 1;
    puts("PASS lesson-decimal-span"); return 0;
}
''')

probe = build / 'monotonic-probe.c'
probe.write_text('#define _POSIX_C_SOURCE 200809L\n#include <time.h>\nint main(void){struct timespec now;return clock_gettime(CLOCK_MONOTONIC,&now);}\n')
monotonic = compile_sources('monotonic-probe', [probe], probe=True)
configured = int(monotonic is not None)
if monotonic is not None:
    run(monotonic)
    probe_report['monotonic-probe']['executed'] = True
    print('PASS monotonic probe: compile/link succeeded; execution succeeded')
else:
    probe_report['monotonic-probe']['executed'] = False
    print('Monotonic probe unavailable: compile/link failed; execution not attempted')
    print(probe_report['monotonic-probe']['diagnostics'])
binary = compile_sources('configured-capability', [ROOT / 'native/examples/portable-c-3/main.c'], [f'CF_HAVE_MONOTONIC={configured}'])
assert run(binary).strip() == f'monotonic_configured={configured}'

folder = ROOT / 'native/portability'
core = [folder / 'codec.c', folder / 'files.c']
audit = compile_sources('audit-db', [folder / 'main.c', *core])
unit = compile_sources('codec-api', [folder / 'tests.c', *core])
assert run(unit).startswith('PASS codec rejection')

def fixture(rows):
    return bytes([84, 68, 66, 49, 1, 40, len(rows), 0]) + b''.join(
        ident.to_bytes(4, 'little') + name.ljust(32, b'\0') + score.to_bytes(4, 'little') for ident, name, score in rows)

ordinary = fixture([(1, b'Ada', 90), (2, b'Grace', 80)])
control = fixture([(0x010a0d1a, 'Chloé'.encode('utf-8'), 0x020d0a1a), (0xffffffff, b'Z', 0xffffffff)])
assert ordinary == (ROOT / 'dist/assets/tinydb-sample.tdb').read_bytes()
with tempfile.TemporaryDirectory(prefix='c foundry database ') as work:
    work = Path(work)
    assert run(audit, ['emit', 'people.tdb'], work) == 'rows=2 bytes=88\n'
    assert (work / 'people.tdb').read_bytes() == ordinary
    # Exclusive create must preserve an existing file, including an input/output alias.
    run(audit, ['emit', 'people.tdb'], work, code=3)
    assert (work / 'people.tdb').read_bytes() == ordinary
    run(audit, ['copy', 'people.tdb', 'people.tdb'], work, code=3)
    assert (work / 'people.tdb').read_bytes() == ordinary
    (work / 'control.tdb').write_bytes(control)
    run(audit, ['copy', 'control.tdb', 'control-copy.tdb'], work)
    assert (work / 'control-copy.tdb').read_bytes() == control
    for n in range(len(ordinary)):
        (work / 'bad.tdb').write_bytes(ordinary[:n])
        run(audit, ['copy', 'bad.tdb', 'forbidden.tdb'], work, code=2)
        assert not (work / 'forbidden.tdb').exists()
    mutations = [ordinary + b'x']
    for at, value in [(0, 0), (4, 2), (5, 39), (6, 9), (7, 1), (8, 0), (12, 0xff), (15, 1), (16, 1)]:
        altered = bytearray(ordinary); altered[at] = value; mutations.append(bytes(altered))
    duplicate = bytearray(ordinary); duplicate[48:52] = duplicate[8:12]; mutations.append(bytes(duplicate))
    for altered in mutations:
        (work / 'bad.tdb').write_bytes(altered)
        run(audit, ['copy', 'bad.tdb', 'forbidden.tdb'], work, code=2)
        assert (work / 'bad.tdb').read_bytes() == altered
        assert not (work / 'forbidden.tdb').exists()
    for filename in ['CON.txt', 'COM1.tdb', '../escape.tdb', 'trailing.', 'has space.tdb']:
        run(audit, ['emit', filename], work, code=3)
    if args.incoming:
        incoming = sorted(args.incoming.resolve().rglob('*.tdb'))
        assert len(incoming) >= 8, 'Expected two database artifacts from each of four producers.'
        for i, path in enumerate(incoming):
            contents = path.read_bytes()
            assert contents in [ordinary, control], ('Unexpected producer bytes', path)
            (work / 'incoming.tdb').write_bytes(contents)
            output = f'copy-{i}.tdb'
            run(audit, ['copy', 'incoming.tdb', output], work)
            assert (work / output).read_bytes() == contents, path
        print('PASS cross-host exchange:', len(incoming), 'producer files verified and copied')
    if args.artifacts:
        destination = args.artifacts.resolve()
        destination.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(work / 'people.tdb', destination / 'ordinary.tdb')
        shutil.copyfile(work / 'control-copy.tdb', destination / 'control.tdb')
        (destination / 'report.json').write_text(json.dumps({'platform': sys.platform, 'compiler': args.compiler, 'monotonic_compile_link': bool(configured), 'probes': probe_report, 'ordinary_sha256': hashlib.sha256(ordinary).hexdigest(), 'control_sha256': hashlib.sha256(control).hexdigest()}, indent=2) + '\n')
tinydb = ROOT / 'native/projects/tinydb'
recovery_sources = [ROOT / 'native/chapters/portable-c/recovery-contract.c',
                    tinydb / '.reference/table.c', tinydb / '.reference/persistence.c']
recovery = compile_sources('tinydb-recovery-transfer', recovery_sources, includes=[tinydb])
with tempfile.TemporaryDirectory(prefix='c foundry recovery ') as work:
    assert run(recovery, cwd=work).splitlines() == [
        'missing=FILE_IO preserved=1',
        'truncated=FILE_FORMAT preserved=1',
        'corrected=FILE_OK id=42 name=Lin score=87',
    ]
print('PASS TinyDB recovery transfer: missing, truncated and corrected input')

replay_sources = [tinydb / '.reference' / (name + '.c') for name in (
    'table', 'query', 'persistence', 'pager', 'index', 'planner', 'recovery'
)]
replay = compile_sources('tinydb-seven-module-replay', replay_sources + [
    tinydb / 'recovery-tests.c'
], includes=[tinydb])
with tempfile.TemporaryDirectory(prefix='c foundry replay ') as work:
    assert 'PASS TinyDB checkpoint 7' in run(replay, cwd=work)
print('PASS TinyDB seven-module replay on the portability target')


print('PASS nine portable C examples, capability branches, codec API, exact bytes, malformed/truncated input, UTF-8, filename policy and existing-file preservation:', sys.platform, args.compiler)

app = compile_sources('tinydb-eight-module-app', replay_sources + [
    tinydb / '.reference' / 'app.c', tinydb / 'app-tests.c'
], includes=[tinydb])
with tempfile.TemporaryDirectory(prefix='c foundry assembled app ') as work:
    assert 'PASS TinyDB checkpoint 8' in run(app, cwd=work)
print('PASS TinyDB eight-module assembled journey on the portability target')
column_sources = replay_sources + [tinydb / '.reference' / 'app.c',
    tinydb / '.reference' / 'column.c', tinydb / 'column-tests.c']
for variant, defines in [('automatic', ('DB_COLUMN_REQUIRE_REFERENCE_PATH',)),
                         ('forced-portable', ('DB_COLUMN_REQUIRE_REFERENCE_PATH', 'DB_COLUMN_FORCE_PORTABLE'))]:
    column = compile_sources('tinydb-nine-module-column-'+variant, column_sources,
                             defines=defines, includes=[tinydb])
    with tempfile.TemporaryDirectory(prefix='c foundry column ') as work:
        assert 'PASS TinyDB checkpoint 9' in run(column, cwd=work)
print('PASS TinyDB nine-module copied column journey, auto and forced portable')

analytics_sources = replay_sources + [tinydb / '.reference' / 'app.c',
    tinydb / 'analytics-column-observer.c', tinydb / '.reference' / 'analytics.c',
    tinydb / 'analytics-tests.c']
for variant, defines in [('automatic', ('DB_COLUMN_REQUIRE_REFERENCE_PATH',)),
                         ('forced-portable', ('DB_COLUMN_REQUIRE_REFERENCE_PATH', 'DB_COLUMN_FORCE_PORTABLE'))]:
    analytics = compile_sources('tinydb-ten-module-analytics-'+variant, analytics_sources,
                               defines=defines, includes=[tinydb / '.reference', tinydb])
    with tempfile.TemporaryDirectory(prefix='c foundry analytics ') as work:
        assert 'PASS TinyDB checkpoint 10' in run(analytics, cwd=work)
print('PASS TinyDB ten-module composed analytics, auto and forced portable')

operators_sources = replay_sources + [tinydb / 'operators-app-observer.c',
    tinydb / '.reference' / 'column.c', tinydb / 'operators-analytics-adapter.c',
    tinydb / '.reference' / 'operators.c', tinydb / 'operators-tests.c']
for variant, defines in [('automatic', ()), ('forced-portable', ('DB_COLUMN_FORCE_PORTABLE',))]:
    operators = compile_sources('tinydb-eleven-module-operators-'+variant, operators_sources,
                                defines=defines, includes=[tinydb / '.reference', tinydb])
    with tempfile.TemporaryDirectory(prefix='c foundry operators ') as work:
        assert 'PASS TinyDB checkpoint 11' in run(operators, cwd=work)
print('PASS TinyDB eleven-module typed operators, auto and forced portable')

# The portable transaction core is required on all existing C17 targets.
transaction_sources = replay_sources + [tinydb / '.reference' / (name + '.c') for name in (
    'app', 'column', 'analytics', 'operators', 'transaction'
)]
transaction = compile_sources('tinydb-twelve-module-transaction', transaction_sources + [
    tinydb / 'transaction-tests.c'], includes=[tinydb])
with tempfile.TemporaryDirectory(prefix='c foundry transaction ') as work:
    assert 'PASS TinyDB checkpoint 12' in run(transaction, cwd=work)
print('PASS TinyDB twelve-module portable transaction and snapshots')
# Actual pthread service on supported native POSIX targets, not a fake
# portable emulation. Non-POSIX retains the full portable core above.
if not msvc and sys.platform in ('linux','darwin'):
    coordinator = compile_sources('tinydb-thirteen-module-coordinator', transaction_sources + [
        tinydb / 'coordinator-test-adapter.c', tinydb / 'coordinator-tests.c'],
        includes=[tinydb / '.reference', tinydb], extra_flags=['-pthread'])
    assert 'PASS TinyDB checkpoint 13' in run(coordinator)
    print('PASS TinyDB thirteen-module POSIX coordinator and joined analytics')
else:
    print('POSIX coordinator unavailable on this portability target; portable transaction/analytics tested')

# Portable retained history and actual journal/recovery on every existing C17 target.
versions_sources = transaction_sources + [tinydb / '.reference' / 'versions.c']
versions = compile_sources('tinydb-retained-versions', versions_sources + [
    tinydb / 'versions-tests.c'], includes=[tinydb])
with tempfile.TemporaryDirectory(prefix='c foundry versions ') as work:
    assert 'PASS TinyDB checkpoint 14' in run(versions, cwd=work)
journal_sources = [tinydb / 'journal-persistence-observer.c' if path.name == 'persistence.c' else path
                   for path in versions_sources] + [tinydb / '.reference' / 'journal.c', tinydb / 'journal-tests.c']
journal = compile_sources('tinydb-verified-journal',journal_sources,includes=[tinydb / '.reference',tinydb])
with tempfile.TemporaryDirectory(prefix='c foundry journal ') as work:
    assert 'PASS TinyDB checkpoint 15' in run(journal,cwd=work)
print('PASS TinyDB portable retained history and verified journal')
if not msvc and sys.platform in ('linux','darwin'):
    journal_owner = compile_sources('tinydb-same-journal-owner',versions_sources + [
        tinydb / '.reference' / 'coordinator.c',tinydb / '.reference' / 'journal.c',tinydb / 'journal-owner-tests.c'],
        includes=[tinydb],defines=['DB_COORDINATOR_JOURNAL'],extra_flags=['-pthread'])
    with tempfile.TemporaryDirectory(prefix='c foundry owner ') as work:
        assert 'PASS same F3 worker/lock journal mode' in run(journal_owner,cwd=work)
    print('PASS TinyDB actual same POSIX owner journal mode')
else:
    print('POSIX journal owner unavailable on this target; portable journal contract tested')

codec = compile_sources('tinydb-service-portable-codec',[tinydb/'.reference/service.c',tinydb/'service-tests.c'],includes=[tinydb])
assert 'PASS TinyDB portable service frame' in run(codec)
print('PASS TinyDB portable bounded wire codec')
if not msvc and sys.platform in ('linux','darwin'):
    service = compile_sources('tinydb-sixteen-module-service',versions_sources + [tinydb/'.reference/journal.c',tinydb/'.reference/coordinator.c',
        tinydb/'service-test-adapter.c',tinydb/'service-tests.c'],includes=[tinydb/'.reference',tinydb],
        defines=['DB_COORDINATOR_JOURNAL','DB_SERVICE_POSIX'],extra_flags=['-pthread'])
    with tempfile.TemporaryDirectory(prefix='c foundry local service ') as work:
        assert 'PASS TinyDB checkpoint 16' in run(service,cwd=work)
    print('PASS TinyDB actual POSIX socketpair/IPv4 loopback service and journal restart')
else:
    print('POSIX local service unavailable on this target; portable bounded codec tested')
