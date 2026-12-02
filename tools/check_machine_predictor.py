#!/usr/bin/env python3
"""Check real predicate scan output; record actual compiler listings on request."""
import argparse
import hashlib
import json
from pathlib import Path
import shlex
import shutil
import subprocess
import tempfile

root = Path(__file__).resolve().parent.parent
source = root / 'native/architecture'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--record', action='store_true')
args = parser.parse_args()
cc = shlex.split(args.compiler)
strict = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror']
version = subprocess.check_output(cc + ['--version'], text=True).splitlines()[0]
target = subprocess.check_output(cc + ['-dumpmachine'], text=True).strip()
files = ['predictor.c', 'predictor-driver.c']
expected = {'50': 'threshold=50 outcomes=TTTNTTTN count=6\n',
            '80': 'threshold=80 outcomes=NNNNTTNN count=2\n'}
levels = {}
with tempfile.TemporaryDirectory(prefix='c-foundry-predictor-') as temporary:
    work = Path(temporary)
    for file in files:
        shutil.copy2(source / file, work / file)
    driver = (work / files[1]).read_text()
    predicate = (work / files[0]).read_text()
    assert driver.count('#define THRESHOLD 50') == 1
    assert predicate.count('score >= threshold') == 1
    for level in ('-O0', '-O2'):
        (work / files[1]).write_text(driver)
        for file in files:
            subprocess.run(cc + strict + [level, '-S', file, '-o', file + '.s'],
                           cwd=work, check=True)
        listings = {file: (work / (file + '.s')).read_text() for file in files}
        outputs = {}
        for threshold in ('50', '80'):
            (work / files[1]).write_text(driver.replace('#define THRESHOLD 50',
                                                        '#define THRESHOLD ' + threshold))
            subprocess.run(cc + strict + [level, *files, '-o', 'scan'], cwd=work, check=True)
            observed = subprocess.check_output([str(work / 'scan')], text=True)
            assert observed == expected[threshold], (observed, expected[threshold])
            outputs[threshold] = observed
        levels[level] = {'listings': listings, 'outputs': outputs}
        print(version, target, level, sep='\n')
        for file, listing in listings.items():
            print(file, listing, sep='\n')
        print(outputs['50'] + outputs['80'], end='')
    (work / files[0]).write_text(predicate.replace('score >= threshold', 'score > threshold'))
    subprocess.run(cc + strict + ['-O2', *files, '-o', 'wrong'], cwd=work, check=True)
    wrong = subprocess.check_output([str(work / 'wrong')], text=True)
    assert wrong == 'threshold=80 outcomes=NNNNTNNN count=1\n' and wrong != expected['80'], wrong
    print('PASS strict greater-than wrong-boundary control')
print('PASS actual predicate outputs at -O0 and -O2, including literal threshold edit')
if args.record:
    assert target == 'x86_64-linux-gnu' and 'gcc' in version.lower()
    evidence = {'target': target, 'version': version, 'abi': 'System V AMD64',
                'flags': ' '.join(strict), 'sources': [
                    {'path': 'native/architecture/' + file,
                     'text': (source / file).read_text(),
                     'sha256': hashlib.sha256((source / file).read_bytes()).hexdigest()}
                    for file in files], 'levels': levels}
    (root / 'dist/predictor-evidence.js').write_text(
        'window.PREDICTOR_EVIDENCE = ' + json.dumps(evidence, indent=2) + ';\n')
