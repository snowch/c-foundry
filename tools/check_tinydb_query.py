#!/usr/bin/env python3
"""Verify the second checkpoint against its actual first-checkpoint module."""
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
original_table = (source / 'table.c').read_bytes()
original_query = (source / 'query.c').read_bytes()
reference = (source / '.reference/query.c').read_text()
with tempfile.TemporaryDirectory(prefix='c-foundry-tinydb-query-') as temp:
    work = Path(temp)
    project = work / 'native/projects/tinydb'
    shutil.copytree(source, project)
    (work / 'tools').mkdir()
    shutil.copy2(root / 'tools/project.py', work / 'tools/project.py')
    shutil.copy2(root / 'tools/project_profile.py', work / 'tools/project_profile.py')
    shutil.copy2(root / 'Makefile', work / 'Makefile')
    table, query = project / 'table.c', project / 'query.c'

    def run(*options):
        return subprocess.run(['make', 'project', 'PROJECT=tinydb-query', 'CC=' + args.compiler, *options],
                              cwd=work, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                              timeout=30, check=False)

    first = run()
    assert first.returncode and 'db_parse("INSERT INTO people VALUES' in first.stdout and 'FAIL line ' in first.stdout, first.stdout
    separate = run('REFERENCE=1')
    assert separate.returncode == 0 and 'PASS TinyDB checkpoint 2' in separate.stdout, separate.stdout
    assert table.read_bytes() == original_table and query.read_bytes() == original_query

    query.write_text(reference)
    # A correct parser alone cannot pass without the learner's actual table.
    incomplete = run()
    assert incomplete.returncode and 'db_execute(&table, &q, &out) == DB_OK' in incomplete.stdout, incomplete.stdout
    table.write_bytes((source / '.reference/table.c').read_bytes())
    edit = '/* Isolated verification edit; not learner data. */\n' + reference
    query.write_text(edit)
    edited = run()
    assert edited.returncode == 0 and 'PASS TinyDB checkpoint 2' in edited.stdout, edited.stdout
    assert query.read_text() == edit

    for old, new, expected in [
        ("if (*cursor.p != '\\0') return DB_INVALID;", "(void)cursor;", 'db_parse(invalid[i], &q) == DB_INVALID'),
        ('if (parsed.id <= 0 || !punctuation', 'if (!punctuation', 'db_parse(invalid[i], &q) == DB_INVALID'),
        ('if (parsed.score > 100) return DB_INVALID;', 'if (parsed.score > 101) return DB_INVALID;', 'db_parse(invalid[i], &q) == DB_INVALID'),
        ('return db_find(table, query->id, out);', 'return DB_NOT_FOUND;', 'db_execute(&table, &q, &out) == DB_OK'),
    ]:
        # Keep the wrong executor compilable with -Werror.
        if old.startswith('return db_find'):
            new = '{ (void)out; ' + new + ' }'
        assert reference.count(old) == 1, old
        query.write_text(reference.replace(old, new))
        failed = run()
        assert failed.returncode and 'FAIL line ' in failed.stdout and expected in failed.stdout, (old, failed.stdout)
    assert (source / 'table.c').read_bytes() == original_table
    assert (source / 'query.c').read_bytes() == original_query
print('PASS TinyDB checkpoint 2 runner: intentional starter failure, separate reference, actual student table dependency, isolated edit and four contract mutations')
