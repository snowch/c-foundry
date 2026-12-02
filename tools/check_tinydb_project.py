#!/usr/bin/env python3
"""Exercise the unchanged starter, separate reference and an isolated edited project."""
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
original = (source / 'table.c').read_bytes()
reference = (source / '.reference/table.c').read_text()
with tempfile.TemporaryDirectory(prefix='c-foundry-tinydb-checkpoint-') as temp:
    work = Path(temp)
    project = work / 'native/projects/tinydb'
    shutil.copytree(source, project)
    (work / 'tools').mkdir()
    shutil.copy2(root / 'tools/project.py', work / 'tools/project.py')
    shutil.copy2(root / 'tools/project_profile.py', work / 'tools/project_profile.py')
    shutil.copy2(root / 'Makefile', work / 'Makefile')
    starter = project / 'table.c'

    def run(*options):
        return subprocess.run(
            ['make', 'project', 'PROJECT=tinydb', 'CC=' + args.compiler, *options],
            cwd=work, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            timeout=30, check=False)

    first = run()
    assert first.returncode and 'db_insert(&db, 4, input, 0) == DB_OK' in first.stdout, first.stdout
    separate = run('REFERENCE=1')
    assert separate.returncode == 0 and 'PASS TinyDB checkpoint 1' in separate.stdout, separate.stdout
    assert starter.read_bytes() == original, 'Reference modified learner starter'

    # A known-correct implementation in a scratch copy exercises the student path,
    # not an independent claim about a novice's solution.
    edit = '/* Isolated verification edit; not learner data. */\n' + reference
    starter.write_text(edit)
    edited = run()
    assert edited.returncode == 0 and 'PASS TinyDB checkpoint 1' in edited.stdout, edited.stdout
    assert starter.read_text() == edit, 'Student build changed edited source'

    for old, new in [
        ('score >= 0', 'score > 0'),
        ('return DB_DUPLICATE;', 'return DB_FULL;'),
        ('memcpy(row.name, name, strlen(name) + 1);', 'memcpy(row.name, "X", 2); (void)name;'),
        ('*out = table->rows[i];', '(void)i;'),
        ('table->rows[i] = table->rows[i + 1];', 'table->rows[i] = table->rows[table->count - 1];'),
        ('DbStatus db_update(DbTable *table, int id, const char *name, int score) {\n    if (!valid_fields(id, name, score))',
         'DbStatus db_update(DbTable *table, int id, const char *name, int score) {\n    if (!valid_fields(1, name, score))'),
        ('if (i == table->count) return DB_NOT_FOUND;\n    *out = table->rows[i];',
         'if (i == table->count) { if (table->count) *out = (DbRow){0}; return DB_NOT_FOUND; }\n    *out = table->rows[i];'),

    ]:
        assert reference.count(old) == 1, old
        starter.write_text(reference.replace(old, new))
        failed = run()
        assert failed.returncode and 'FAIL line ' in failed.stdout, (old, failed.stdout)
        if old.startswith('DbStatus db_update'):
            assert 'db_update(&db, 0, "valid", 13) == DB_INVALID' in failed.stdout, failed.stdout
        if old.startswith('if (i == table->count)'):
            assert 'row->id == id' in failed.stdout, failed.stdout
    assert (source / 'table.c').read_bytes() == original, 'Original starter changed'
print('PASS TinyDB project runner: intentional starter failure, separate reference, scratch edited student path, unchanged source and seven contract mutations')
