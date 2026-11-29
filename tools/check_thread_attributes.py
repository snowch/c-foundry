#!/usr/bin/env python3
"""Independently check complete records, not their scheduler order."""
import argparse
from pathlib import Path
import re
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'native/demos/thread-attributes.c'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
args = parser.parse_args()
cc = shlex.split(args.compiler)
flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-O2', '-pthread']
raw = SOURCE.read_text()

def replace(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)

def verify_record_region(source):
    """Structural check of this small, straight-line worker, independent of scheduling."""
    worker = source.split('static void *worker(void *arg) {', 1)[1].split('\nint main(void)', 1)[0]
    worker = re.sub(r'//[^\n]*', '', worker)
    lock = 'CHECK(pthread_mutex_lock(job->gate));'
    unlock = 'CHECK(pthread_mutex_unlock(job->gate));'
    assert worker.count('pthread_mutex_lock(') == worker.count('pthread_mutex_unlock(') == 1
    assert worker.count(lock) == worker.count(unlock) == 1, 'the same gate must cover the record'
    start = worker.index(lock) + len(lock)
    end = worker.index(unlock)
    assert start < end
    expected = """int written = fputs("log ", job->log) != EOF &&
                  fputs(job->message, job->log) != EOF &&
                  fputc('\\n', job->log) != EOF;"""
    normalize = lambda text: re.sub(r'\s+', ' ', text).strip()
    assert normalize(worker[start:end]) == normalize(expected), 'all three record writes must be inside the gate'
    assert worker.count('fputs(') == 2 and worker.count('fputc(') == 1


verify_record_region(raw)
# Change only the source under inspection. The narrowed region is never compiled or executed.
narrowed = replace(raw, 'int written = fputs("log ", job->log) != EOF &&',
                   'int written = fputs("log ", job->log) != EOF;\n'
                   '    CHECK(pthread_mutex_unlock(job->gate));\n'
                   '    written = written &&')
narrowed = replace(narrowed, '    CHECK(pthread_mutex_unlock(job->gate));\n    job->status',
                   '    job->status')
try:
    verify_record_region(narrowed)
except AssertionError:
    print('narrowed-gate negative control rejected')
else:
    raise AssertionError('the structural check accepted a narrowed gate')
print('PASS deterministic whole-record gate scope')


with tempfile.TemporaryDirectory(prefix='foundry-thread-attributes-') as scratch:
    folder = Path(scratch)
    for name, code, expected, accepted, status in (
        ('original', raw, ['log id=1 value=42', 'log id=2 value=90'], 2, 0),
        ('edited', replace(raw, '.value = 42', '.value = 17'),
         ['log id=1 value=17', 'log id=2 value=90'], 2, 0),
        ('too-small', replace(raw, 'size_t capacity = 32;', 'size_t capacity = 8;'),
         [], 0, 1),
        ('exact-fit', replace(raw, 'size_t capacity = 32;', 'size_t capacity = 14;'),
         ['log id=1 value=42', 'log id=2 value=90'], 2, 0),
        ('one-short', replace(raw, 'size_t capacity = 32;', 'size_t capacity = 13;'),
         [], 0, 1),
    ):
        source = folder / (name + '.c')
        source.write_text(code)
        exe = folder / name
        subprocess.run(cc + flags + [str(source), '-o', str(exe)], check=True)
        # Independent record identities and counts, no assumption about lock order.
        for attempt in range(3):
            result = subprocess.run([str(exe)], text=True, capture_output=True, timeout=30)
            lines = result.stdout.splitlines()
            assert result.returncode == status and result.stderr == '', result
            assert lines[-1:] == [f'accepted={accepted} records={len(expected)}'], result
            assert sorted(lines[:-1]) == sorted(expected), result
        print(f'{name}: accepted={accepted} records={len(expected)} exit={status}')
print('PASS owned formatting buffers, complete synchronized records and truncation rejection')
