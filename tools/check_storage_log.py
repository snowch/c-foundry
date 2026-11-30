#!/usr/bin/env python3
"""Check actual copied-slot queue, real table insertion and owner-only logging."""
import argparse
from pathlib import Path
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'native/demos/storage-log.c'
QUEUE = ROOT / 'native/examples/concurrent-storage-3'
TABLE = ROOT / 'native/examples/execution-6'
EXPECTED_LOG = [
    'log request=1 row=1 status=OK', 'log request=2 row=1 status=DUPLICATE',
    'log request=3 row=2 status=OK', 'log request=4 row=2 status=DUPLICATE'
]


def verify(text, score, logged):
    lines = text.splitlines()
    logs = [s for s in lines if s.startswith('log ')]
    assert sorted(logs) == sorted(EXPECTED_LOG if logged else []), text
    if logged:
        assert logs.index(EXPECTED_LOG[0]) < logs.index(EXPECTED_LOG[1]), text
        assert logs.index(EXPECTED_LOG[2]) < logs.index(EXPECTED_LOG[3]), text
    replies = [f'reply={i} result={status} logged={int(logged)}'
               for i, status in [(1, 'OK'), (2, 'DUPLICATE'), (3, 'OK'), (4, 'DUPLICATE')]]
    assert [s for s in lines if s.startswith('reply=')] == replies, text
    rows = ['row=1 name=Ada score=90', f'row=2 name=Grace score={score}']
    assert sorted(s for s in lines if s.startswith('row=')) == rows, text
    assert lines[-1] == f'rows=2 records={4 if logged else 0}', text
    assert len(lines) == len(logs) + len(replies) + 3, text


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--compiler', default='gcc')
    cc = shlex.split(p.parse_args().compiler)
    source = SOURCE.read_text()
    assert source.count('size_t capacity = 64;') == 1
    assert source.count('{2, "Grace", 80}') == 1
    with tempfile.TemporaryDirectory(prefix='foundry-storage-log-') as tmp:
        work = Path(tmp)
        main_c, program = work / 'main.c', work / 'program'
        flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-pthread',
                 '-I' + str(QUEUE), '-I' + str(TABLE)]

        def run(code):
            main_c.write_text(code)
            subprocess.run(cc + flags + [str(main_c), str(QUEUE / 'queue.c'),
                                         str(TABLE / 'table.c'), '-o', str(program)],
                           check=True, timeout=30)
            return subprocess.check_output([str(program)], timeout=30, text=True)

        for capacity, score in [(64, 80), (64, 88), (4, 80), (4, 88)]:
            edited = source.replace('size_t capacity = 64;', f'size_t capacity = {capacity};')
            edited = edited.replace('{2, "Grace", 80}', f'{{2, "Grace", {score}}}')
            verify(run(edited), score, capacity == 64)
            print(f'capacity={capacity} Grace={score}: rows=2 records={4 if capacity == 64 else 0}; replies=OK,DUPLICATE,OK,DUPLICATE')
        # Defined wrong-result controls; no locks or ownership are removed.
        for name, before, after in [
            ('bad execution acknowledgement', '(Reply){true, result, logged}', '(Reply){true, OK, logged}'),
            ('bad logging acknowledgement', '(Reply){true, result, logged}', '(Reply){true, result, !logged}')
        ]:
            assert source.count(before) == 1
            try:
                verify(run(source.replace(before, after)), 80, True)
            except AssertionError:
                print('detected ' + name)
            else:
                raise AssertionError('missed ' + name)
    print('PASS copied admission, actual table results, owner-only log and independent acknowledgements')


if __name__ == '__main__':
    main()
