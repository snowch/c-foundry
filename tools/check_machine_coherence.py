#!/usr/bin/env python3
"""Compile isolated original and edited C and inspect actual target listing."""
import argparse
from pathlib import Path
import subprocess
import tempfile

p = argparse.ArgumentParser()
p.add_argument('--compiler', required=True)
cc = p.parse_args().compiler
flags = ['-std=c17', '-O2', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-pthread']
source = Path('native/architecture/coherence.c')
driver = Path('native/architecture/coherence-driver.c')
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    listing = root / 'coherence.s'
    subprocess.run([cc, *flags, '-S', str(source), '-o', str(listing)], check=True)
    print(subprocess.check_output([cc, '-dumpmachine'], text=True).strip())
    print(listing.read_text())
    for text, expected in [(driver.read_text(), 'totals=3,3 before=0 after=42\n'),
                           (driver.read_text().replace('3u}', '5u}').replace('42u)', '17u)'), 'totals=5,5 before=0 after=17\n')]:
        edited = root / 'driver.c'
        edited.write_text(text)
        binary = root / 'test'
        subprocess.run([cc, *flags, str(source), str(edited), '-o', str(binary)], check=True)
        actual = subprocess.check_output([str(binary)], text=True)
        assert actual == expected, (actual, expected)
        print(actual, end='')
    lesson_cases = [
        (1, [], 'relaxed_total=4000 seq_cst_total=4000 expected=4000\nseparate_total=1 separate_loaded=0,0\nrmw_total=2 rmw_previous=0,1\n'),
        (1, [('each = 1000', 'each = 250')], 'relaxed_total=1000 seq_cst_total=1000 expected=1000\nseparate_total=1 separate_loaded=0,0\nrmw_total=2 rmw_previous=0,1\n'),
        (2, [], 'previous=0 current=7\nsc_trials=40 both_zero=0\n'),
        (2, [('atomic_init(&state, 0)', 'atomic_init(&state, 2)'), ('atomic_exchange(&state, 7)', 'atomic_exchange(&state, 9)')], 'previous=2 current=9\nsc_trials=40 both_zero=0\n'),
        (2, [('trials = 40', 'trials = 10')], 'previous=0 current=7\nsc_trials=10 both_zero=0\n'),
        (3, [], 'published=42 twice=84\n'),
        (3, [('payload.value = 42', 'payload.value = 17')], 'published=17 twice=34\n'),
        (3, [('while (!atomic_load_explicit(&ready, memory_order_acquire))\n        sched_yield();\n    int value = payload.value, twice = payload.twice;\n    CHECK(pthread_join(writer, NULL));', 'CHECK(pthread_join(writer, NULL));\n    int value = payload.value, twice = payload.twice;')], 'published=42 twice=84\n'),
        (4, [], 'local_volatile=3 atomic_total=4000\n'),
        (4, [('i < 3;', 'i < 5;')], 'local_volatile=5 atomic_total=4000\n'),
    ]
    for lesson, edits, expected in lesson_cases:
        text = Path(f'native/examples/atomics-{lesson}/main.c').read_text()
        for old, new in edits:
            assert text.count(old) == 1, old
            text = text.replace(old, new)
        edited.write_text(text)
        subprocess.run([cc, *flags, str(edited), '-o', str(binary)], check=True)
        actual = subprocess.check_output([str(binary)], text=True, timeout=30)
        assert actual == expected, (lesson, edits, actual, expected)
        print(f'PASS original/edited atomics-{lesson}: {actual.strip()}')
print('PASS actual atomic RMW and publication compiler evidence; original/edited joined counts')
