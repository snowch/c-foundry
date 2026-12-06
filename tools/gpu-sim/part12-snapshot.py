#!/usr/bin/env python3
"""Capture only selected, regular TinyDB compiler inputs in a private directory."""
from hashlib import sha256
from pathlib import Path
import sys

source, mode, dest = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
kind = sys.argv[4]
tests = f"gpu-{kind}-tests.c"
cuda = f"gpu-{kind}-cuda.cu"
modules = sys.argv[5:]
# Contract is passed from the same trusted case file mounted into the container.
import re
if kind not in {"group", "join"} or not modules or modules[-1] != f"gpu-{kind}" or any(not re.fullmatch(r"[a-z-]+", m) for m in modules):
    raise SystemExit("Invalid Part12 source contract")
if mode not in {"learner", "reference"}:
    raise SystemExit("Unknown source mode")
prefix = Path(".reference") if mode == "reference" else Path()
limit = 2 * 1024 * 1024  # more than the selected TinyDB source; reject huge input


def inputs():
    if mode == "reference" and (source / prefix).is_symlink():
        raise SystemExit("Reference directory is a symbolic link")
    headers = sorted(p.name for p in source.glob("*.h"))
    if not headers:
        raise SystemExit("No common headers found")
    return [Path(tests), *(Path(h) for h in headers),
            *(prefix / (name + ".c") for name in modules),
            prefix / cuda]


def capture(paths):
    data = {}
    used = 0
    for relative in paths:
        path = source / relative
        if path.is_symlink() or not path.is_file():
            raise SystemExit(f"Not a regular source file: {relative}")
        with path.open("rb") as stream:
            payload = stream.read(limit - used + 1)
        used += len(payload)
        if used > limit:
            raise SystemExit("Selected sources exceed 2 MiB")
        data[relative] = payload
    return data


files = inputs()
contents = capture(files)
# Detect ordinary concurrent edits during capture; the destination is private.
if inputs() != files or capture(files) != contents:
    raise SystemExit("Source changed while capturing; stop concurrent edits and retry")
for relative, payload in contents.items():
    item = dest / relative
    item.parent.mkdir(parents=True, exist_ok=True)
    item.write_bytes(payload)
    print(f"{sha256(payload).hexdigest()}  {relative}")
