#!/usr/bin/env python3
"""Build the named chapter project and execute its tests outside the repository tree."""
import argparse
import os
import shlex
from pathlib import Path
from project_profile import execute_project

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser()
parser.add_argument('project', choices=['record-store', 'binary-record', 'tinydb', 'tinydb-query', 'tinydb-persistence', 'tinydb-pager', 'tinydb-index', 'tinydb-planner', 'tinydb-recovery', 'tinydb-app', 'tinydb-column', 'tinydb-analytics', 'tinydb-operators', 'tinydb-transaction', 'tinydb-coordinator', 'tinydb-versions', 'tinydb-journal', 'tinydb-journal-owner', 'tinydb-service'])
parser.add_argument('--compiler', default='gcc')
parser.add_argument('--reference', action='store_true')
parser.add_argument('--sanitize', action='store_true')
args = parser.parse_args()
if args.project in ('tinydb-coordinator','tinydb-journal-owner','tinydb-service') and os.name != 'posix':
    parser.error('Selected coordinator target requires POSIX pthreads; use tinydb-transaction or tinydb-journal for the portable path.')
folder = root / 'native/projects' / ('tinydb' if args.project in ('tinydb-query', 'tinydb-persistence', 'tinydb-pager', 'tinydb-index', 'tinydb-planner', 'tinydb-recovery', 'tinydb-app', 'tinydb-column', 'tinydb-analytics', 'tinydb-operators', 'tinydb-transaction', 'tinydb-coordinator', 'tinydb-versions', 'tinydb-journal', 'tinydb-journal-owner','tinydb-service') else args.project)
modules = {'record-store': ['store.c'], 'binary-record': ['record.c'], 'tinydb': ['table.c'],
           'tinydb-query': ['table.c', 'query.c'],
           'tinydb-persistence': ['table.c', 'query.c', 'persistence.c'],
           'tinydb-pager': ['table.c', 'query.c', 'persistence.c', 'pager.c'],
           'tinydb-index': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c'],
           'tinydb-planner': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c'],
           'tinydb-recovery': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c', 'recovery.c'], 'tinydb-app': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c', 'recovery.c', 'app.c'], 'tinydb-column': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c', 'recovery.c', 'app.c', 'column.c'], 'tinydb-analytics': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c', 'recovery.c', 'app.c', 'column.c', 'analytics.c'], 'tinydb-operators': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c', 'recovery.c', 'app.c', 'column.c', 'analytics.c', 'operators.c'], 'tinydb-transaction': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c', 'recovery.c', 'app.c', 'column.c', 'analytics.c', 'operators.c', 'transaction.c'], 'tinydb-coordinator': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c', 'recovery.c', 'app.c', 'column.c', 'analytics.c', 'operators.c', 'transaction.c', 'coordinator.c'], 'tinydb-versions': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c', 'recovery.c', 'app.c', 'column.c', 'analytics.c', 'operators.c', 'transaction.c', 'versions.c'], 'tinydb-journal': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c', 'recovery.c', 'app.c', 'column.c', 'analytics.c', 'operators.c', 'transaction.c', 'versions.c', 'journal.c'], 'tinydb-journal-owner': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c', 'recovery.c', 'app.c', 'column.c', 'analytics.c', 'operators.c', 'transaction.c', 'coordinator.c', 'versions.c', 'journal.c'], 'tinydb-service': ['table.c', 'query.c', 'persistence.c', 'pager.c', 'index.c', 'planner.c', 'recovery.c', 'app.c', 'column.c', 'analytics.c', 'operators.c', 'transaction.c', 'coordinator.c', 'versions.c', 'journal.c', 'service.c']}[args.project]
source_folder = folder / '.reference' if args.reference else folder
sources = [str(folder / "planner-index-observer.c" if args.project == "tinydb-planner" and module == "index.c" else folder / "analytics-column-observer.c" if args.project == "tinydb-analytics" and module == "column.c" else folder / "operators-app-observer.c" if args.project == "tinydb-operators" and module == "app.c" else folder / "operators-analytics-adapter.c" if args.project == "tinydb-operators" and module == "analytics.c" else folder / "coordinator-test-adapter.c" if args.project == "tinydb-coordinator" and module == "coordinator.c" else folder / "journal-persistence-observer.c" if args.project == "tinydb-journal" and module == "persistence.c" else folder / "service-test-adapter.c" if args.project == "tinydb-service" and module == "service.c" else source_folder / module) for module in modules]
test_names = {'tinydb-query': 'query-tests.c', 'tinydb-persistence': 'persistence-tests.c',
              'tinydb-pager': 'pager-tests.c', 'tinydb-index': 'index-tests.c', 'tinydb-planner': 'planner-tests.c',
              'tinydb-recovery': 'recovery-tests.c', 'tinydb-app': 'app-tests.c', 'tinydb-column': 'column-tests.c', 'tinydb-analytics': 'analytics-tests.c', 'tinydb-operators': 'operators-tests.c', 'tinydb-transaction': 'transaction-tests.c', 'tinydb-coordinator': 'coordinator-tests.c', 'tinydb-versions':'versions-tests.c', 'tinydb-journal':'journal-tests.c', 'tinydb-journal-owner':'journal-owner-tests.c', 'tinydb-service':'service-tests.c'}
test_source = folder / test_names.get(args.project, 'tests.c')
build = root / '.build/projects' / args.project / ('reference' if args.reference else 'student')
build.mkdir(parents=True, exist_ok=True)
binary = build / ('sanitized' if args.sanitize else 'tests')
flags = ['-std=c17', '-Wall', '-Wextra', '-Wpedantic', '-Werror', '-g', '-O1'] + (['-DDB_COLUMN_REQUIRE_REFERENCE_PATH'] if args.project in ('tinydb-column', 'tinydb-analytics') and args.reference else [])
if args.project in ('tinydb-coordinator','tinydb-journal-owner','tinydb-service'):
    flags += ['-pthread']
if args.project in ('tinydb-journal-owner','tinydb-service'):
    flags += ['-DDB_COORDINATOR_JOURNAL']
if args.project == 'tinydb-service':
    flags += ['-DDB_SERVICE_POSIX']
if args.sanitize:
    flags += ['-fsanitize=address,undefined', '-fno-omit-frame-pointer']
compiler = shlex.split(args.compiler)
compile_flags = flags + (['-I', str(source_folder)] if args.project in ('tinydb-planner', 'tinydb-analytics', 'tinydb-operators', 'tinydb-coordinator','tinydb-journal','tinydb-service') else []) + ['-I', str(folder)]
inputs = sources + [str(test_source)]
result = execute_project(compiler + compile_flags + inputs + ['-o', str(binary)], binary,
                         project=args.project, reference=args.reference, compiler=compiler,
                         inputs=[str(Path(source).relative_to(root)) for source in inputs],
                         source_paths=inputs, flags=compile_flags, sanitize=args.sanitize,
                         root=root, project_folder=folder)
if result.returncode:
    raise SystemExit('Project checks failed. Complete the TODOs or compare the documented reference.')
