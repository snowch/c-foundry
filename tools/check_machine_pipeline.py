#!/usr/bin/env python3
"""Compile the real bounded C sums; inspect actual assembly, not timing."""
import argparse
import hashlib
import json
from pathlib import Path
import shlex
import subprocess
import tempfile

root = Path(__file__).resolve().parent.parent
source = root / 'native/architecture'
build = root / '.build/machine-pipeline'
build.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--record', action='store_true')
args = parser.parse_args()
cc = shlex.split(args.compiler)
strict = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror']
version = subprocess.check_output(cc + ['--version'], text=True).splitlines()[0]
target = subprocess.check_output(cc + ['-dumpmachine'], text=True).strip()
levels = {}
for level in ['-O0', '-O2']:
    asm = build / ('pipeline' + level + '.s')
    obj = build / ('pipeline' + level + '.o')
    subprocess.run(cc + strict + [level, '-S', 'pipeline.c', '-o', str(asm)], cwd=source, check=True)
    subprocess.run(cc + strict + [level, '-c', 'pipeline.c', '-o', str(obj)], cwd=source, check=True)
    outputs = {}
    for first in [1, 20, 0, 4294967295]:
        exe = build / ('pipeline' + level + '-' + str(first))
        subprocess.run(cc + strict + [level, '-DFIRST=' + str(first) + 'u', 'pipeline-driver.c', str(obj), '-o', str(exe)], cwd=source, check=True)
        observed = subprocess.check_output([str(exe)], text=True)
        expected = [('empty',0),('one',first),('even',(first + 9) % 2**32),('odd',(first + 14) % 2**32),('wrap',4)]
        assert observed == ''.join(f'{name}: one={value} two={value}\n' for name,value in expected), observed
        outputs[str(first)] = observed
        print(version, target, level, 'FIRST='+str(first), observed, sep='\n')
    # Reproduce the literal source edit learners make, using an isolated copy.
    # The fixture below independently checks each input index with a one-hot
    # value across lengths 1..5; no skipped/duplicated position can pass.
    with tempfile.TemporaryDirectory(prefix='foundry-pipeline-') as scratch:
        scratch = Path(scratch)
        edited = scratch / 'driver.c'
        raw = (source / 'pipeline-driver.c').read_text()
        assert raw.count('#define FIRST UINT32_C(1)') == 1
        edited.write_text(raw.replace('#define FIRST UINT32_C(1)', '#define FIRST UINT32_C(20)'))
        exe = scratch / 'edited'
        subprocess.run(cc + strict + [level, '-I', str(source), str(edited), str(obj), '-o', str(exe)], check=True)
        assert subprocess.check_output([str(exe)], text=True) == outputs['20']
        fixture = scratch / 'one-hot.c'
        fixture.write_text('''#include "pipeline.h"
int main(void) {
    for (size_t n = 1; n <= 5; ++n) {
        for (size_t i = 0; i < n; ++i) {
            uint32_t data[5] = {0};
            data[i] = UINT32_C(123456789);
            if (sum_one(data, n) != data[i] || sum_two(data, n) != data[i]) return 1;
        }
    }
    return 0;
}
''')
        exe = scratch / 'one-hot'
        subprocess.run(cc + strict + [level, '-I', str(source), str(fixture), str(obj), '-o', str(exe)], check=True)
        subprocess.run([str(exe)], check=True)
        print('PASS literal FIRST edit and 15 independent one-hot fixtures', version, target, level)
    levels[level] = {'assembly': asm.read_text(), 'outputs': outputs}
    print(asm.read_text())
print('PASS actual equivalent one/two accumulator C reductions, empty/one/even/odd/wrap inputs and edited/default/boundary values at both optimization levels')
if args.record:
    assert target == 'x86_64-linux-gnu' and 'gcc' in version.lower()
    paths = ['pipeline.h', 'pipeline.c', 'pipeline-driver.c']
    sources = [{'path': 'native/architecture/' + p, 'text': (source / p).read_text(), 'sha256': hashlib.sha256((source / p).read_bytes()).hexdigest()} for p in paths]
    data = {'target': target, 'version': version, 'abi': 'System V AMD64', 'flags': ' '.join(strict), 'sources': sources, 'levels': levels}
    (root / 'dist/pipeline-evidence.js').write_text('window.PIPELINE_EVIDENCE = ' + json.dumps(data, indent=2) + ';\n')
