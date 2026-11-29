#!/usr/bin/env python3
"""Check the actual typed replay and POSIX checkpoint fixture on native Linux."""
import argparse
import os
from pathlib import Path
import shlex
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
                                  "-Wl,--wrap=fsync,--wrap=rename,--wrap=ftruncate",
                                  "-o", str(checkpoint)], check=True)
    expected = b"SNP1" + (3).to_bytes(8, "little") + (10).to_bytes(4, "little")
    # The three values are expected published snapshot, WAL bytes, temp presence.
    cases = [("wal-initial-sync", False, b"old-log", False),
             ("temp-sync", False, b"old-log", True),
             ("rename", False, b"old-log", True),
             ("directory-sync", True, b"old-log", False),
             ("truncate", True, b"old-log", False),
             ("wal-final-sync", True, b"", False),
             ("success", True, b"", False)]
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
        assert temp_path.exists() == temp, stage
        if temp:
            assert temp_path.read_bytes() == expected, stage
        print(f"PASS {stage}: checkpoint={int(published)} WAL-bytes={len(wal)} temp={int(temp)}")
print("PASS controlled syscall-return boundaries; not a power-loss test")
