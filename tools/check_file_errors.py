#!/usr/bin/env python3
"""Verify the Part 2 stream contract in an actual POSIX C environment."""
import argparse
import errno
import os
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'native/examples/files-bytes-1/main.c'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
args = parser.parse_args()
cc = shlex.split(args.compiler)
flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-O2']
raw = SOURCE.read_text()

def replace(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)

readonly = replace(raw, 'FILE *file = tmpfile();', 'FILE *file = fopen("/dev/null", "r");')
# Controlled perturbation, not a claim that a successful fclose really changes errno.
negative_seek = replace(raw, 'fseek(file, 0, SEEK_SET)', 'fseek(file, -1, SEEK_SET)')
perturbed = replace(negative_seek, '    if (saved != 0)',
                    '    errno = EIO;\n    if (saved != 0)')
eof = replace(raw, '    if (fclose(file) == EOF) { perror("fclose"); return 1; }',
              '    int no_more = fgets(line, sizeof line, file) == NULL;\n'
              '    printf("no_more=%d eof=%d error=%d\\n", no_more, feof(file) != 0, ferror(file) != 0);\n'
              '    if (fclose(file) == EOF) { perror("fclose"); return 1; }')
stale = replace(raw, '    if (fputs("Ada\\n", file) == EOF)', '    errno = EIO;\n    if (fputs("Ada\\n", file) == EOF)')
env = dict(os.environ, LC_ALL='C')
with tempfile.TemporaryDirectory(prefix='foundry-file-errors-') as work:
    folder = Path(work)

    def run(name, code):
        source = folder / (name + '.c')
        source.write_text(code)
        exe = folder / name
        subprocess.run(cc + flags + [str(source), '-o', str(exe)], check=True)
        return subprocess.run([str(exe)], text=True, capture_output=True, env=env, timeout=30)

    for name, code in [('original', raw), ('nonzero-errno-on-entry', stale)]:
        got = run(name, code)
        assert (got.returncode, got.stdout, got.stderr) == (0, 'Ada\n', ''), got
        print(f'{name}: exit=0 stdout=Ada stderr=empty')
    got = run('clean-eof', eof)
    assert (got.returncode, got.stdout, got.stderr) == (0, 'Ada\nno_more=1 eof=1 error=0\n', ''), got
    print('clean-eof: exit=0 no_more=1 eof=1 error=0')
    no_stream = replace(raw, 'FILE *file = tmpfile();',
                        'FILE *file = fopen("/dev/null/no-file", "r");')
    got = run('open-failure', no_stream)
    assert (got.returncode, got.stdout, got.stderr) == (1, '', 'open stream: ' + os.strerror(errno.ENOTDIR) + '\n'), got
    print('open-failure: exit=1 stdout=empty primary=ENOTDIR')
    # The prepared guest has returned failure without errno, unlike host glibc.
    # Both diagnostic paths must report failure, never infer success from errno.
    expected_write = 'fputs: ' + os.strerror(errno.EBADF) + '\n'
    absent_write = 'fputs failed (no error number supplied)\n'
    got = run('read-only-stream', readonly)
    assert got.returncode == 1 and got.stdout == '' and got.stderr in (expected_write, absent_write), got
    print('read-only-stream: exit=1 stdout=empty primary=' + ('EBADF' if got.stderr == expected_write else 'absent'))
    primary = 'fseek: ' + os.strerror(errno.EINVAL) + '\n'
    got = run('negative-seek', negative_seek)
    assert (got.returncode, got.stdout, got.stderr) == (1, '', primary), got
    print('negative-seek: exit=1 stdout=empty primary=EINVAL')
    got = run('cleanup-errno-perturbed', perturbed)
    assert (got.returncode, got.stdout, got.stderr) == (1, '', primary), got
    print('cleanup-errno-perturbed: exit=1 primary=EINVAL')
    # Prove that reading errno after cleanup rather than saved cannot satisfy the oracle.
    mutant = replace(perturbed, 'strerror(saved)', 'strerror(errno)')
    got = run('incorrect-diagnostic-control', mutant)
    assert got.returncode == 1 and got.stdout == '' and got.stderr != primary, got
    print('incorrect diagnostic control rejected')
print('PASS POSIX original, nonzero errno, clean EOF, read-only failure, negative seek and saved error through cleanup')
