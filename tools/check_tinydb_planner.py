#!/usr/bin/env python3
"""Exercise the cumulative planner with isolated student and reference files."""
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
modules = ('table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c')
original = {name: (source / name).read_bytes() for name in modules}
reference = {name: (source / '.reference' / name).read_text() for name in modules}
marker = 'PASS TinyDB checkpoint 6'

with tempfile.TemporaryDirectory(prefix='c-foundry-tinydb-planner-') as temporary:
    work = Path(temporary)
    project = work / 'native/projects/tinydb'
    shutil.copytree(source, project)
    (work / 'tools').mkdir()
    shutil.copy2(root / 'tools/project.py', work / 'tools/project.py')
    shutil.copy2(root / 'tools/project_profile.py', work / 'tools/project_profile.py')
    shutil.copy2(root / 'Makefile', work / 'Makefile')

    def run(*options, target='tinydb-planner'):
        return subprocess.run(
            ['make', 'project', 'PROJECT=' + target, 'CC=' + args.compiler, *options],
            cwd=work, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            timeout=60, check=False)

    def fails_at(result, expected):
        assert result.returncode and 'FAIL line ' in result.stdout and expected in result.stdout, result.stdout

    fails_at(run(), 'db_save(&input, "planner-fixture.tdb") == FILE_OK')
    separate = run('REFERENCE=1')
    assert separate.returncode == 0 and marker in separate.stdout, separate.stdout
    assert all((project / name).read_bytes() == original[name] for name in modules)

    for name in modules:
        (project / name).write_text('/* Isolated student edit */\n' + reference[name])
    (project / 'planner.c').write_bytes(original['planner.c'])
    fails_at(run(), 'db_plan_create(&index, 1, 1, DB_PLAN_AUTO, &plan) == DB_OK')
    (project / 'planner.c').write_text('/* Isolated student edit */\n' + reference['planner.c'])
    dependencies = (
        ('table.c', 'db_execute(&input, &query, NULL) == DB_OK'),
        ('query.c', 'db_parse(sql, &query) == DB_OK'),
        ('persistence.c', 'db_save(&input, "planner-fixture.tdb") == FILE_OK'),
        ('pager.c', 'db_pack_pages(loaded, pager) == PAGER_OK'),
        ('index.c', 'db_index_build(&snapshot, index) == DB_OK'),
    )
    for name, expected in dependencies:
        path = project / name
        edited = path.read_bytes()
        path.write_bytes(original[name])
        fails_at(run(), expected)
        path.write_bytes(edited)
    for target in ('tinydb', 'tinydb-query', 'tinydb-persistence', 'tinydb-pager', 'tinydb-index', 'tinydb-planner'):
        passed = run(target=target)
        assert passed.returncode == 0, passed.stdout
    assert all((project / name).read_text().startswith('/* Isolated student edit */') for name in modules)

    planner = reference['planner.c']
    # Both alternatives preserve the reference outputs and reported counters.
    # Only the independent observer distinguishes the real route.
    branch_start = planner.index('        if (plan->lo == plan->hi) {')
    branch_end = planner.index('\n    }\n    work.rows_returned', branch_start)
    index_arm = planner[branch_start:branch_end]
    disguised_scan = """        for (size_t i = 0; i < decoded.count; ++i) {
            const DbRow row = decoded.rows[i];
            if (row.id >= plan->lo && row.id <= plan->hi)
                append_ordered(&rows, row);
        }"""
    range_only = """        DbStatus status = db_index_range(index, plan->lo, plan->hi, &rows);
        if (status != DB_OK) return status;"""
    observed_point = 'observed.find_calls == (method == DB_PLAN_INDEX && lo == hi ? 1u : 0u)'
    wrong_results = (
        ('choose index on a tie', 'plan.index_estimate < plan.scan_estimate',
         'plan.index_estimate <= plan.scan_estimate',
         'plan.method == DB_PLAN_SCAN && plan.scan_estimate == 9 && plan.index_estimate == 9'),
        ('exclude upper endpoint', 'row.id <= plan->hi', 'row.id < plan->hi',
         'count < rows.count'),
        ('skip matching row', 'row.id >= plan->lo && row.id <= plan->hi',
         'row.id >= plan->lo && row.id <= plan->hi && row.id != 30', 'count < rows.count'),
        ('ignore changed bytes', 'memcmp(a->pages[i].bytes, b->pages[i].bytes, DB_PAGE_BYTES) != 0)\n            return 0;',
         'memcmp(a->pages[i].bytes, b->pages[i].bytes, DB_PAGE_BYTES) != 0)\n            return 1;',
         'db_plan_execute(&plan, &changed, &rows, &counts) == DB_INVALID'),
        ('scan disguised as index', index_arm, disguised_scan, observed_point),
        ('range used for point', index_arm, range_only, observed_point),
    )
    for label, old, new, expected in wrong_results:
        assert planner.count(old) == 1, old
        (project / 'planner.c').write_text(planner.replace(old, new))
        fails_at(run(), expected)
        print(f'PASS wrong-result check: {label}')
    assert all((source / name).read_bytes() == original[name] for name in modules)

print(f'{marker} runner: starter, references, five earlier modules, student edits and {len(wrong_results)} wrong-result checks')
