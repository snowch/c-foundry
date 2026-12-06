#!/usr/bin/env python3
"""Reject unbounded experiment artifacts rather than silently truncate evidence."""
from pathlib import Path
import sys

root = Path("test-results/tinydb-gpu-sim")
summary = root / "artifact-budget.txt"
root.mkdir(parents=True, exist_ok=True)
paths = [p for p in root.rglob("*") if p.is_file() and p != summary
         and p.suffix in {".txt", ".log", ".sha256", ".cu", ".id"}]
size = sum(p.stat().st_size for p in paths)
limit = 128 * 1024**2
message = f"{len(paths)} evidence files, {size} bytes (limit {limit})"
summary.write_text(message + "\n")
print(message, file=sys.stderr)
if size > limit:
    raise SystemExit("Artifact budget exceeded; retain summary only")
print("ok=true")
