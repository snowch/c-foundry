#!/usr/bin/env python3
"""Check all three actual learner modules in an isolated project copy."""
import argparse
import shutil
import subprocess
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser()
parser.add_argument('--compiler', default='gcc')
args = parser.parse_args()
source = root / 'native/projects/tinydb'
modules = ['table.c', 'query.c', 'persistence.c']
original = {name: (source / name).read_bytes() for name in modules}
reference = (source / '.reference/persistence.c').read_text()

with tempfile.TemporaryDirectory(prefix='c-foundry-tinydb-persistence-') as tmp:
    work = Path(tmp)
    project = work / 'native/projects/tinydb'
    shutil.copytree(source, project)
    (work / 'tools').mkdir()
    shutil.copy2(root / 'tools/project.py', work / 'tools/project.py')
    shutil.copy2(root / 'tools/project_profile.py', work / 'tools/project_profile.py')
    shutil.copy2(root / 'Makefile', work / 'Makefile')

    def run(*options, target='tinydb-persistence'):
        result = subprocess.run(
            ['make', 'project', 'PROJECT=' + target, 'CC=' + args.compiler, *options],
            cwd=work, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            timeout=60, check=False)
        print(result.stdout, end='')
        return result

    first = run()
    assert first.returncode and 'db_save(&source, "saved.tdb") == FILE_OK' in first.stdout
    separate = run('REFERENCE=1')
    assert separate.returncode == 0 and 'PASS TinyDB checkpoint 3' in separate.stdout
    assert all((project / name).read_bytes() == original[name] for name in modules)

    (project / 'persistence.c').write_text(reference)
    incomplete = run()
    assert incomplete.returncode and 'FAIL line ' in incomplete.stdout
    (project / 'table.c').write_bytes((source / '.reference/table.c').read_bytes())
    incomplete = run()
    assert incomplete.returncode and 'db_parse(' in incomplete.stdout

    for name in modules:
        (project / name).write_text('/* Isolated verification edit */\n' +
                                    (source / '.reference' / name).read_text())
    assert run(target='tinydb').returncode == 0
    assert run(target='tinydb-query').returncode == 0
    assert run().returncode == 0
    for name in modules:
        assert (project / name).read_text().startswith('/* Isolated verification edit */')

    mutations = [
        ('little-endian ID', '(unsigned char)(id >> 24), (unsigned char)(id >> 16),\n'
         '            (unsigned char)(id >> 8), (unsigned char)id,',
         '(unsigned char)id, (unsigned char)(id >> 8),\n'
         '            (unsigned char)(id >> 16), (unsigned char)(id >> 24),',
         'memcmp(actual, bytes, length) == 0'),
        ('wrong field width', 'write_bytes(file, fields, sizeof fields)',
         'write_bytes(file, fields, sizeof fields - 1)',
         'fread(actual, 1, sizeof actual, file) == length'),
        ('commit on failure', 'if (status == FILE_OK) *table = temporary;',
         '*table = temporary;', 'a->count == b->count'),
        ('ignore trailing byte', 'if (fgetc(file) != EOF) return FILE_FORMAT;',
         '(void)fgetc(file);', 'db_load(destination, "fixture.tdb") == FILE_FORMAT'),
        ('omit save duplicate check',
         '        for (size_t j = 0; j < i; ++j)\n'
         '            if (table->rows[j].id == row->id) return 0;\n', '',
         'db_save(&invalid, "saved.tdb") == FILE_INVALID'),
        ('omit upper score check', 'row->score < 0 || row->score > 100 ||',
         'row->score < 0 ||', 'db_save(&invalid, "saved.tdb") == FILE_INVALID'),
    ]
    # A narrower int may not be able to represent a nonzero upper half.
    # The independent fixture reports when this test is applicable.
    if 'PASS independent full-width ID fixture' in separate.stdout:
        mutations.append(('zero upper ID bytes',
                          '(unsigned char)(id >> 24), (unsigned char)(id >> 16),',
                          '0, 0,', 'memcmp(actual, bytes, length) == 0'))
    for label, old, new, expected in mutations:
        assert reference.count(old) == 1, old
        (project / 'persistence.c').write_text(reference.replace(old, new))
        failed = run()
        assert failed.returncode and 'FAIL line ' in failed.stdout and expected in failed.stdout, (label, failed.stdout)
        print(f'PASS controlled wrong-result check: {label}')
    assert all((source / name).read_bytes() == original[name] for name in modules)

print(f'PASS TinyDB checkpoint 3 runner: starter, separate reference, both prior modules, isolated edits, and {len(mutations)} wrong-result variants')
