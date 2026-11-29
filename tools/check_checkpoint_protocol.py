#!/usr/bin/env python3
"""Check the actual typed replay and POSIX checkpoint fixture on native Linux."""
import argparse
import os
from pathlib import Path
import shlex
import shutil
import sys
import subprocess
import tempfile

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--compiler", default="gcc")
args = parser.parse_args()
cc = shlex.split(args.compiler)
flags = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-O2"]
with tempfile.TemporaryDirectory(prefix="c-foundry-checkpoint-checks-") as folder:
    top = Path(folder)
    replay = top / "replay"
    checkpoint = top / "checkpoint"
    subprocess.run(cc + flags + [str(root/"native/checkpoint-checks/replay.c"),
                                  "-o", str(replay)], check=True)
    subprocess.run([str(replay)], check=True)
    subprocess.run(cc + flags + [str(root/"native/examples/maintenance-2/main.c"),
                                  str(root/"native/checkpoint-checks/failures.c"),
                                  "-Wl,--wrap=fwrite,--wrap=fflush,--wrap=fsync,--wrap=rename,--wrap=ftruncate",
                                  "-o", str(checkpoint)], check=True)
    page = top/"page"
    subprocess.run(cc + flags + [str(root/"native/checkpoint-checks/page_bounds.c"),
                                  str(root/"native/examples/maintenance-3/page.c"),
                                  "-o",str(page)],check=True)
    subprocess.run([str(page)],check=True)
    expected = b"SNP1" + (3).to_bytes(8, "little") + (10).to_bytes(4, "little")
    # Visible current file bytes, not durability predictions. Injected fflush
    # failures return an error before actual fflush; subsequent real fclose can
    # still flush the buffered bytes, as checked here.
    cases = [("wal-write", False, b"", None),
             ("wal-flush", False, b"old-log", None),
             ("wal-initial-sync", False, b"old-log", None),
             ("temp-write", False, b"old-log", b""),
             ("temp-flush", False, b"old-log", expected),
             ("temp-sync", False, b"old-log", expected),
             ("rename", False, b"old-log", expected),
             ("directory-sync", True, b"old-log", None),
             ("truncate", True, b"old-log", None),
             ("wal-final-sync", True, b"", None),
             ("success", True, b"", None)]
    for stage, published, wal, temp in cases:
        work = top / stage
        work.mkdir()
        environment = dict(os.environ, CHECKPOINT_TEST_FAILURE=stage)
        result = subprocess.run([str(checkpoint)], cwd=work, env=environment,
                                capture_output=True, text=True)
        assert result.returncode == (0 if stage == "success" else 1), (stage, result)
        snapshot = work / "checkpoint.db"
        assert snapshot.exists() == published, stage
        if published:
            assert snapshot.read_bytes() == expected, stage
        assert (work/"wal.log").read_bytes() == wal, stage
        temp_path = work/"checkpoint.tmp"
        assert temp_path.exists() == (temp is not None), stage
        if temp is not None:
            assert temp_path.read_bytes() == temp, stage
        print(f"PASS {stage}: checkpoint={int(published)} WAL-bytes={len(wal)} temp-bytes={len(temp) if temp is not None else 'absent'}")
    # Exercise the actual course launcher in a fresh temporary repository copy.
    # No fixture directory from the learner's real workspace is opened or removed.
    mirror = top / "course"
    for name in ("tools/lab.py", "native/course.json", "native/examples/tests.json",
                 "native/examples/maintenance-2/main.c"):
        destination = mirror / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(root / name, destination)
    command = [sys.executable, str(mirror/"tools/lab.py"), "--example",
               "maintenance-2", "--compiler", args.compiler, "--keep-files"]
    def retained(run_only=False):
        result = subprocess.run(command + (['--run-only'] if run_only else []), check=True, capture_output=True, text=True)
        paths = [Path(line.split(": ", 1)[1]) for line in result.stdout.splitlines()
                 if line.startswith("Retained program files: ")]
        assert len(paths) == 1, result.stdout
        return paths[0]
    first = retained()
    assert first == mirror/".build/files/maintenance-2"
    (first/"unrelated.txt").write_bytes(b"keep")
    second = retained()
    assert second != first and second.parent == first.parent
    for work in (first, second):
        assert (work/"checkpoint.db").read_bytes() == expected
        assert (work/"wal.log").read_bytes() == b""
    assert (first/"unrelated.txt").read_bytes() == b"keep"
    assert not (second/"unrelated.txt").exists()
    source = mirror/"native/examples/maintenance-2/main.c"
    original = source.read_text()
    edited = original.replace("uint32_t value=10", "uint32_t value=17")
    assert edited != original
    source.write_text(edited)
    third = retained(run_only=True)
    source.write_text(edited.replace("bool retain_log=false", "bool retain_log=true"))
    fourth = retained(run_only=True)
    assert len({first, second, third, fourth}) == 4
    for work in (third, fourth):
        assert (work/"checkpoint.db").read_bytes() == b"SNP1"+(3).to_bytes(8,"little")+(17).to_bytes(4,"little")
    assert (third/"wal.log").read_bytes() == b""
    assert (fourth/"wal.log").read_bytes() == b"old-log"
    assert (first/"checkpoint.db").read_bytes() == expected
    assert (first/"wal.log").read_bytes() == b""
    assert (first/"unrelated.txt").read_bytes() == b"keep"
    print("PASS actual repeated retained launcher: original/edited/retained-log paths and preserved first fixture")
print("PASS controlled syscall-return boundaries; not a power-loss test")
