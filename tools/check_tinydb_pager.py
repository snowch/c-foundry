#!/usr/bin/env python3
"""Check the cumulative learner pager in an isolated project copy."""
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
modules = ['table.c', 'query.c', 'persistence.c', 'pager.c']
original = {name: (source / name).read_bytes() for name in modules}
reference = (source / '.reference/pager.c').read_text()

with tempfile.TemporaryDirectory(prefix='c-foundry-tinydb-pager-') as tmp:
    work = Path(tmp)
    project = work / 'native/projects/tinydb'
    shutil.copytree(source, project)
    (work / 'tools').mkdir()
    shutil.copy2(root / 'tools/project.py', work / 'tools/project.py')
    shutil.copy2(root / 'tools/project_profile.py', work / 'tools/project_profile.py')
    shutil.copy2(root / 'Makefile', work / 'Makefile')

    def run(*options, target='tinydb-pager'):
        result = subprocess.run(
            ['make', 'project', 'PROJECT=' + target, 'CC=' + args.compiler, *options],
            cwd=work, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            timeout=60, check=False)
        print(result.stdout, end='')
        return result

    first = run()
    assert first.returncode and 'db_pack_pages(&source, &pager) == PAGER_OK' in first.stdout
    separate = run('REFERENCE=1')
    assert separate.returncode == 0 and 'PASS TinyDB checkpoint 4' in separate.stdout
    assert all((project / name).read_bytes() == original[name] for name in modules)

    (project / 'pager.c').write_text(reference)
    incomplete = run()
    assert incomplete.returncode and 'db_insert(&destination, 99, "Keep", 20) == DB_OK' in incomplete.stdout
    (project / 'table.c').write_bytes((source / '.reference/table.c').read_bytes())
    incomplete = run()
    assert incomplete.returncode and 'db_parse(sql, &query) == DB_OK' in incomplete.stdout
    (project / 'query.c').write_bytes((source / '.reference/query.c').read_bytes())
    incomplete = run()
    assert incomplete.returncode and 'db_save(&source, "rows.tdb") == FILE_OK' in incomplete.stdout
    for name in modules:
        (project / name).write_text('/* Isolated verification edit */\n' +
                                    (source / '.reference' / name).read_text())
    for target in ('tinydb', 'tinydb-query', 'tinydb-persistence', 'tinydb-pager'):
        assert run(target=target).returncode == 0
    assert all((project / name).read_text().startswith('/* Isolated verification edit */') for name in modules)

    mutations = [
        ('wrong page base', 'locator.page * DB_PAGE_BYTES + payload', 'payload',
         'offset == expected_offset'),
        ('wrong slot offset', 'bytes[1 + 2 * locator.slot]', 'bytes[1]',
         'offset == expected_offset'),
        ('reject exact fit', 'directory > end - length', 'directory >= end - length',
         'db_page_add(&page, &loaded.rows[1], &slot) == PAGER_OK'),
        ('accept bounded noncanonical gap', ' || offset + length != end', '',
         'db_unpack_pages(invalid, destination) == PAGER_INVALID'),
        ('accept embedded NUL in encoded name',
         '        if (memchr(record + 6, 0, name_length)) return 0;\n', '',
         'db_unpack_pages(invalid, destination) == PAGER_INVALID'),
        ('ignore global total-row capacity',
         '        if (db_insert(table, (int)id, name, record[4]) != DB_OK)\n            return 0;',
         '        DbStatus status = db_insert(table, (int)id, name, record[4]);\n'
         '        if (status != DB_OK && status != DB_FULL) return 0;',
         'db_unpack_pages(invalid, destination) == PAGER_INVALID'),
        ('partial destination on failure', '!decode_page(&pager->pages[page], &temporary))\n            return PAGER_INVALID;',
         '!decode_page(&pager->pages[page], &temporary)) {\n            *out = temporary;\n            return PAGER_INVALID;\n        }',
         'a->count == b->count'),
    ]
    if 'PASS independent full-width page ID' in separate.stdout:
        mutations.append(('zero upper ID bytes',
                          '(unsigned char)(id >> 24), (unsigned char)(id >> 16),',
                          '0, 0,', 'memcmp(pager.pages[0].bytes, wide_page, sizeof wide_page) == 0'))
    for label, old, new, expected in mutations:
        assert reference.count(old) == 1, old
        (project / 'pager.c').write_text(reference.replace(old, new))
        failed = run()
        assert failed.returncode and 'FAIL line ' in failed.stdout and expected in failed.stdout, (label, failed.stdout)
        print(f'PASS controlled wrong-result check: {label}')
    assert all((source / name).read_bytes() == original[name] for name in modules)

print(f'PASS TinyDB checkpoint 4 runner: starter, reference, three prior modules, isolated edits and {len(mutations)} wrong-result checks')
