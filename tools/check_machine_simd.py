#!/usr/bin/env python3
"""Validate stable uint32_t selection on the actual supported compiler target."""
import argparse
import hashlib
import json
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
NATIVE = ROOT / 'native/architecture'
FILES = ('simd.h', 'simd.c', 'simd-driver.c')
ORACLE = {
    90: ['', '0 2', '0 2', '0 2 4 5', '0 1 2 3 4 5', '', '1 2 4', '0 2 5 6', '0 2 5 6 8'],
    100: ['', '', '', '4', '0 1 2 3 4 5', '', '1 2 4', '6', '6']
}
NAMES = ['empty', 'short', 'full', 'tail', 'all', 'none', 'high', 'two-full', 'multi-tail']


def expected(threshold):
    assert len(NAMES) == len(ORACLE[threshold])
    return ''.join(name + ' scalar:' + (' ' + indices if indices else '') +
                   ' | lanes:' + (' ' + indices if indices else '') + '\n'
                   for name, indices in zip(NAMES, ORACLE[threshold]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler', default='gcc')
    parser.add_argument('--record', action='store_true')
    args = parser.parse_args()
    cc = shlex.split(args.compiler)
    target = subprocess.check_output(cc + ['-dumpmachine'], text=True).strip()
    version = subprocess.check_output(cc + ['--version'], text=True).splitlines()[0]
    flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-O2']
    texts = {name: (NATIVE / name).read_text() for name in FILES}
    with tempfile.TemporaryDirectory(prefix='foundry-simd-') as tmp:
        work = Path(tmp)
        def run(source, driver, extra=()):
            (work / 'simd.h').write_text(texts['simd.h'])
            (work / 'simd.c').write_text(source)
            (work / 'simd-driver.c').write_text(driver)
            subprocess.run(cc + flags + list(extra) + ['simd.c', 'simd-driver.c', '-o', 'program'], cwd=work, check=True)
            return subprocess.check_output([str(work / 'program')], cwd=work, text=True)

        original = texts['simd.c']
        driver = texts['simd-driver.c']
        observed = {}
        for threshold in ORACLE:
            edited = driver.replace('const uint32_t threshold = 90;', f'const uint32_t threshold = {threshold};')
            result = run(original, edited)
            backend, rows = result.split('\n', 1)
            assert rows == expected(threshold), (target, threshold, result)
            assert backend in ('backend=x86-64 SSE2', 'backend=portable scalar'), backend
            if target.startswith('x86_64'):
                assert backend == 'backend=x86-64 SSE2', backend
            assert run(original, edited, ['-DFORCE_SCALAR']) == 'backend=portable scalar\n' + expected(threshold)
            observed[str(threshold)] = result
            print(f'{target} threshold={threshold}: {backend}; tail=' + ORACLE[threshold][3] + '; multi-tail=' + ORACLE[threshold][8])
        subprocess.run(cc + flags + ['-S', 'simd.c', '-o', 'simd.s'], cwd=work, check=True)
        assembly = (work / 'simd.s').read_text()
        if target.startswith('x86_64'):
            assert 'pcmpgtd' in assembly and 'movmskps' in assembly, assembly
            for label, before, after in [
                ('tail', 'for (; i < n; ++i)', 'for (; i < n && n - i >= 4; ++i)'),
                ('unsigned', '_mm_set1_epi32(INT32_MIN)', '_mm_setzero_si128()'),
                ('lane order', 'i + lane;', 'i + (3u - lane);'),
                ('batch base', 'i + lane;', 'lane;')
            ]:
                assert original.count(before) == 1
                result = run(original.replace(before, after), driver)
                assert result.split('\n', 1)[1] != expected(90), label
                print('detected incorrect ' + label + ' result')
        if args.record:
            assert target.startswith('x86_64'), 'Record the actual x86-64 listing on a supported host'
            evidence = {'version': version, 'target': target, 'flags': ' '.join(flags),
                        'command': 'gcc ' + ' '.join(flags) + ' -S simd.c -o simd.s',
                        'sources': [{'path': 'native/architecture/' + n, 'text': texts[n],
                                     'sha256': hashlib.sha256(texts[n].encode()).hexdigest()} for n in FILES],
                        'assembly': assembly, 'outputs': observed}
            (ROOT / 'dist/simd-evidence.js').write_text('window.SIMD_EVIDENCE = ' + json.dumps(evidence, indent=2) + ';\n')
    print('PASS scalar and selected backend: empty, short, full, tail, all, none, equal, high-bit, second batch and edited results')


if __name__ == '__main__':
    main()
