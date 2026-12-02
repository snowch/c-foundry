#!/usr/bin/env python3
"""Check the seven student modules and reject wrong recovery policies."""

import argparse
import shutil
import subprocess
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser()
parser.add_argument("--compiler", default="gcc")
args = parser.parse_args()
modules = tuple(f"{name}.c" for name in (
    "table", "query", "persistence", "pager", "index", "planner", "recovery"
))
project = root / "native/projects/tinydb"
starters = {name: (project / name).read_bytes() for name in modules}
references = {name: (project / ".reference" / name).read_text() for name in modules}
marker = "PASS TinyDB checkpoint 7"

with tempfile.TemporaryDirectory(prefix="c-foundry-replay-") as temporary:
    work = Path(temporary)
    isolated = work / "native/projects/tinydb"
    shutil.copytree(project, isolated)
    (work / "tools").mkdir()
    shutil.copy2(root / "tools/project.py", work / "tools/project.py")
    shutil.copy2(root / "tools/project_profile.py", work / "tools/project_profile.py")
    shutil.copy2(root / "Makefile", work / "Makefile")

    def run(*options, target="tinydb-recovery"):
        return subprocess.run(
            ["make", "project", "PROJECT=" + target, "CC=" + args.compiler, *options],
            cwd=work, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            timeout=60, check=False,
        )

    def rejected(result, expected):
        assert result.returncode != 0, result.stdout
        assert "FAIL line " in result.stdout and expected in result.stdout, result.stdout

    rejected(run(), 'db_insert(table, 99, "Prior", 11) == DB_OK')
    reference = run("REFERENCE=1")
    assert reference.returncode == 0 and marker in reference.stdout, reference.stdout
    assert all((isolated / name).read_bytes() == starters[name] for name in modules)

    edits = {name: "/* Isolated learner edit */\n" + references[name] for name in modules}
    for name, code in edits.items():
        (isolated / name).write_text(code)

    required_failures = {
        "table.c": 'db_insert(table, 99, "Prior", 11) == DB_OK',
        "query.c": 'db_parse("SELECT * FROM people WHERE id = 42;", &query) == DB_OK',
        "persistence.c": "db_recover(&table, base_path, log_bytes, n, &result) == expected",
        "pager.c": "db_pack_pages(&table, &old_pages) == PAGER_OK",
        "index.c": "db_index_build(&old_pages, &old_index) == DB_OK",
        "planner.c": "db_plan_create(&old_index, 1, 50, DB_PLAN_INDEX, &old_plan) == DB_OK",
        "recovery.c": "db_recover(&table, path, bytes, n, &result) == expected",
    }
    for name, expected in required_failures.items():
        path = isolated / name
        path.write_bytes(starters[name])
        rejected(run(), expected)
        path.write_text(edits[name])

    learner = run()
    assert learner.returncode == 0 and marker in learner.stdout, learner.stdout
    for target in ("tinydb", "tinydb-query", "tinydb-persistence", "tinydb-pager",
                   "tinydb-index", "tinydb-planner"):
        earlier = run(target=target)
        assert earlier.returncode == 0, earlier.stdout

    recovery = edits["recovery.c"]
    cases = (
        ("publish an open transaction",
         "*destination = committed;",
         "*destination = active ? staged : committed;",
         'r->id == id && !strcmp(r->name, name) && r->score == score'),
        ("report a truncated record as complete",
         "status = DB_RECOVERY_SHORT_TAIL;",
         "status = DB_RECOVERY_OK;",
         "db_recover(&table, base_path, log_bytes, n, &result) == expected"),
        ("accept an unknown opcode after a committed transaction",
         "if (decoded != RECORD_OK) return DB_RECOVERY_LOG_FORMAT;",
         "if (decoded != RECORD_OK) break;",
         "db_recover(&table, path, bytes, n, &result) == expected"),
        ("report a missing file as malformed base contents",
         "case FILE_IO: return DB_RECOVERY_BASE_IO;",
         "case FILE_IO: return DB_RECOVERY_BASE_FORMAT;",
         "db_recover(&table, path, bytes, n, &result) == expected"),
        ("accept a decreasing nonzero transaction ID",
         "record.transaction <= last_committed",
         "record.transaction == last_committed",
         "db_recover(&table, base_path, decreasing, sizeof decreasing, &result) == DB_RECOVERY_LOG_FORMAT"),
        ("reject the inclusive 4096-byte limit",
         "length > DB_RECOVERY_LOG_MAX",
         "length >= DB_RECOVERY_LOG_MAX",
         "db_recover(&table, base_path, log_limit, 4096, &result) == DB_RECOVERY_OK"),
    )
    for label, original, alternate, expected in cases:
        assert recovery.count(original) == 1, label
        (isolated / "recovery.c").write_text(recovery.replace(original, alternate, 1))
        rejected(run(), expected)
        print("PASS recovery negative control:", label)
    (isolated / "recovery.c").write_text(recovery)
    assert all((isolated / name).read_text() == edits[name] for name in modules)
    assert all((project / name).read_bytes() == starters[name] for name in modules)

print("PASS seven learner-owned modules, all prior contract callers and wrong recovery policies")
