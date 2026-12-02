#!/usr/bin/env python3
"""Copy Browser Linux uploads without reading or writing the terminal."""

import json
import os
import re
import shutil
import stat
import tempfile
import time
from pathlib import Path

EXCHANGE = Path("/exchange")
DESTINATIONS = Path("/root")
REQUEST = re.compile(r"foundry-upload-([0-9a-f]{32})\.request")
ALLOWED_NAME = re.compile(r"[A-Za-z0-9_. ()-]{1,255}")
MAX_BYTES = 32 * 1024 * 1024


def copy_upload(payload, name):
    if not ALLOWED_NAME.fullmatch(name) or name in (".", ".."):
        raise ValueError("Invalid destination name")
    destination = DESTINATIONS / name
    try:
        existing = destination.lstat()
    except FileNotFoundError:
        existing = None
    if existing and not stat.S_ISREG(existing.st_mode):
        raise ValueError("Destination must be a regular file")
    info = payload.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_size > MAX_BYTES:
        raise ValueError("Payload must be a regular file within the transfer limit")
    with tempfile.TemporaryDirectory(prefix=".foundry-upload.", dir=DESTINATIONS) as scratch:
        staged = Path(scratch) / "payload"
        shutil.copyfile(payload, staged)
        if existing:
            staged.chmod(stat.S_IMODE(existing.st_mode) & 0o777)
        staged.replace(destination)


def handle(request, transfer):
    prefix = f"foundry-upload-{transfer}"
    claimed = EXCHANGE / (prefix + ".claimed")
    payload = EXCHANGE / (prefix + ".data")
    result = EXCHANGE / (prefix + ".result")
    temporary_result = EXCHANGE / (prefix + ".result-tmp")
    request.replace(claimed)
    status = "failed"
    try:
        with claimed.open(encoding="utf-8") as source:
            name = source.read(256)
        copy_upload(payload, name)
        status = "ok"
    except (OSError, ValueError):
        pass
    finally:
        temporary_result.write_text(json.dumps({"id": transfer, "status": status}), encoding="utf-8")
        temporary_result.replace(result)
        claimed.unlink(missing_ok=True)
        payload.unlink(missing_ok=True)


def main():
    while True:
        try:
            for path in EXCHANGE.glob("foundry-upload-*.request"):
                match = REQUEST.fullmatch(path.name)
                if match:
                    handle(path, match[1])
        except OSError as error:
            print(f"Browser Linux upload exchange: {error}", flush=True)
        time.sleep(0.2)


if __name__ == "__main__":
    main()
