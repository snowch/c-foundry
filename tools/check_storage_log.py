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


# Independent per-ID expectations, including equal-length truncation.
# snprintf receives only the portion after the separate "log " prefix.
LOGGED = {
    4: (0, 0, 0, 0),
    25: (0, 0, 0, 0),
    26: (1, 0, 1, 0),
    32: (1, 0, 1, 0),
    33: (1, 1, 1, 1),
    64: (1, 1, 1, 1),
}


def verify(text, score, logged):
    lines = text.splitlines()
    logs = [s for s in lines if s.startswith('log ')]
    assert len(logged) == 4
    assert sorted(logs) == sorted(record for record, flag in zip(EXPECTED_LOG, logged) if flag), text
    for first, second in [(0, 1), (2, 3)]:
        if logged[first] and logged[second]:
            assert logs.index(EXPECTED_LOG[first]) < logs.index(EXPECTED_LOG[second]), text
    replies = [f'reply={i} result={status} logged={flag}'
               for (i, status), flag in zip([(1, 'OK'), (2, 'DUPLICATE'),
                                              (3, 'OK'), (4, 'DUPLICATE')], logged)]
    assert [s for s in lines if s.startswith('reply=')] == replies, text
    rows = ['row=1 name=Ada score=90', f'row=2 name=Grace score={score}']
    assert sorted(s for s in lines if s.startswith('row=')) == rows, text
    assert lines[-1] == f'rows=2 records={sum(logged)}', text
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

        assert [len(record.removeprefix('log ')) for record in EXPECTED_LOG] == [25, 32, 25, 32]

        def fixture(capacity, score, code=source):
            assert code.count('size_t capacity = 64;') == 1
            edited = code.replace('size_t capacity = 64;', f'size_t capacity = {capacity};')
            return edited.replace('{2, "Grace", 80}', f'{{2, "Grace", {score}}}')

        for capacity, score in [(64, 80), (64, 88), (4, 80), (4, 88),
                                (25, 80), (26, 80), (32, 80), (33, 80), (26, 88)]:
            logged = LOGGED[capacity]
            verify(run(fixture(capacity, score)), score, logged)
            print(f'capacity={capacity} Grace={score}: rows=2 records={sum(logged)}; '
                  f'replies=OK,DUPLICATE,OK,DUPLICATE; logged=' + ''.join(map(str, logged)))
        # Defined wrong-result controls on mixed and equal-length cases.
        # No synchronization or ownership changes; snprintf still terminates.
        for name, before, after, capacity in [
            ('bad execution acknowledgement', '(Reply){true, result, logged}', '(Reply){true, OK, logged}', 26),
            ('bad logging acknowledgement', '(Reply){true, result, logged}', '(Reply){true, result, !logged}', 26),
            ('uniform logging acknowledgement', '(Reply){true, result, logged}', '(Reply){true, result, logged || s->capacity == 26}', 26),
            ('equal-length boundary at 25', '(size_t)n < s->capacity', '(size_t)n <= s->capacity', 25),
            ('equal-length boundary at 32', '(size_t)n < s->capacity', '(size_t)n <= s->capacity', 32),
        ]:
            assert source.count(before) == 1
            try:
                verify(run(fixture(capacity, 80, source.replace(before, after))), 80, LOGGED[capacity])
            except AssertionError:
                print('detected ' + name)
            else:
                raise AssertionError('missed ' + name)
    print('PASS copied admission, actual table results, owner-only log and independent acknowledgements')


if __name__ == '__main__':
    main()
