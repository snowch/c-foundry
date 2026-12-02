#!/usr/bin/env python3
"""Exercise the cumulative index with isolated student and reference files."""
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
modules = ('table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c')
original = {name: (source / name).read_bytes() for name in modules}
reference = {name: (source / '.reference' / name).read_text() for name in modules}
marker = 'PASS TinyDB checkpoint 5'

with tempfile.TemporaryDirectory(prefix='c-foundry-tinydb-index-') as temporary:
    work = Path(temporary)
    project = work / 'native/projects/tinydb'
    shutil.copytree(source, project)
    (work / 'tools').mkdir()
    shutil.copy2(root / 'tools/project.py', work / 'tools/project.py')
    shutil.copy2(root / 'tools/project_profile.py', work / 'tools/project_profile.py')
    shutil.copy2(root / 'Makefile', work / 'Makefile')

    def run(*options, target='tinydb-index'):
        return subprocess.run(
            ['make', 'project', 'PROJECT=' + target, 'CC=' + args.compiler, *options],
            cwd=work, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            timeout=60, check=False)

    def fails_at(result, expected):
        assert result.returncode and 'FAIL line ' in result.stdout and expected in result.stdout, result.stdout

    fails_at(run(), 'db_index_build(&snapshot, &index) == DB_OK')
    separate = run('REFERENCE=1')
    assert separate.returncode == 0 and marker in separate.stdout, separate.stdout
    assert all((project / name).read_bytes() == original[name] for name in modules)

    for name in modules:
        (project / name).write_text('/* Isolated student edit */\n' + reference[name])
    dependencies = (
        ('table.c', 'db_execute(&input, &query, NULL) == DB_OK'),
        ('query.c', 'db_parse(sql, &query) == DB_OK'),
        ('persistence.c', 'db_save(&input, "index-fixture.tdb") == FILE_OK'),
        ('pager.c', 'db_index_build(&snapshot, &index) == DB_OK'),
    )
    for name, expected in dependencies:
        path = project / name
        edited = path.read_bytes()
        path.write_bytes(original[name])
        fails_at(run(), expected)
        path.write_bytes(edited)
    for target in ('tinydb', 'tinydb-query', 'tinydb-persistence', 'tinydb-pager', 'tinydb-index'):
        passed = run(target=target)
        assert passed.returncode == 0, passed.stdout
    assert all((project / name).read_text().startswith('/* Isolated student edit */') for name in modules)

    index = reference['index.c']
    wrong_results = [
        ('route separator equality left', 'key >= index->root[child + 1].minimum',
         'key > index->root[child + 1].minimum', 'result == (expected ? DB_OK : DB_NOT_FOUND)'),
        ('erase slot identity', '{page, slot}', '{page, 0}', 'result == (expected ? DB_OK : DB_NOT_FOUND)'),
        ('stop at first leaf', 'leaf_id = leaf->next;',
         'leaf_id = DB_INDEX_LEAF_LIMIT;', 'count < actual.count'),
        ('exclude upper endpoint', 'entry.key > hi', 'entry.key >= hi', 'count < actual.count'),
        ('publish before validating', '    DbTable decoded;',
         '    *out = (DbIndex){0};\n    DbTable decoded;', 'index.count == 3 && index.root[2].minimum == 45'),
        ('accept nonpositive range lower bound', '!index || !out || lo <= 0 || hi < lo',
         '!index || !out || hi < lo', 'db_index_range(&index, 0, 50, &result_set) == DB_INVALID'),
    ]
    if 'PASS full-width multi-leaf routing' in separate.stdout:
        wrong_results.append(
            ('narrow routing keys to 16 bits', 'key >= index->root[child + 1].minimum',
             '((unsigned long)key & 0xffffUL) >= '
             '((unsigned long)index->root[child + 1].minimum & 0xffffUL)',
             'db_index_find(&index, 65537, &wide_row) == DB_OK'))
    for label, old, new, expected in wrong_results:
        assert index.count(old) == 1, old
        (project / 'index.c').write_text(index.replace(old, new))
        fails_at(run(), expected)
        print(f'PASS wrong-result check: {label}')
    assert all((source / name).read_bytes() == original[name] for name in modules)

print(f'{marker} runner: starter, references, four earlier modules, student edits and {len(wrong_results)} wrong-result checks')
