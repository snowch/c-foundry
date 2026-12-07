#!/usr/bin/env python3
"""Prepare a NEW isolated full qualification root from the exact canonical core source archive."""
import argparse
import io
import json
import pathlib
import tarfile
import os
import sys
sys.dont_write_bytecode = True

from apply_project import (PREFIX, HERE, blob, check_core, gpu_project_files, historical_payload,
                           load_provenance, no_collisions, real_directory, regular_bytes,
                           relative, require, sha, write_tree)


def core_members(archive, provenance):
    contract = provenance["canonical_core_source_archive"]
    payload = regular_bytes(archive, 4 * 1024 * 1024)
    require((len(payload), sha(payload), blob(payload)) ==
            (contract["bytes"], contract["sha256"], contract["git_blob"]),
            "Ordinary core source archive is not the exact known compatible release; use its exact source archive")
    prefix = contract["root"] + "/" + PREFIX
    files = {}
    # Exact archive SHA is already verified. Still admit only its canonical
    # TinyDB project regular files, never tarfile.extract or the whole course.
    with tarfile.open(fileobj=io.BytesIO(payload), mode="r:gz") as stream:
        for member in stream:
            if not member.name.startswith(prefix):
                continue
            name = member.name[len(prefix):]
            relative(name)
            require(member.isfile() and name not in files and member.size <= 2 * 1024 * 1024,
                    "Invalid core TinyDB member")
            data = stream.extractfile(member).read()
            require(len(data) == member.size, "Truncated core member")
            files[name] = (data, member.mode & 0o777)
    require(len(files) == contract["tinydb_project_members"], "Core project member count mismatch")
    check_core(files, provenance, require_pristine_starters=True)
    return files


def prepare(archive, destination):
    destination = pathlib.Path(os.path.abspath(destination))
    real_directory(destination.parent)
    require(not destination.exists() and not destination.is_symlink(), "Qualification destination already exists")
    provenance, raw = load_provenance()
    historical = historical_payload(HERE, provenance)
    core = core_members(archive, provenance)
    no_collisions(core, set(), gpu_project_files(historical))
    result = {PREFIX + name: value for name, value in core.items()}
    require(not set(result).intersection(historical), "Core/optional path collision")
    result.update(historical)
    result["source-provenance.json"] = (raw, 0o644)
    result["OPTIONAL-GPU-README.md"] = (regular_bytes(HERE / "OPTIONAL-GPU-README.md", 64 * 1024), 0o644)
    # Attest exact extracted runner/compiler inputs before any host image build.
    receipt = {"schema": 1, "scope": "prepared only; no simulator or physical accelerator execution",
               "prepared_course_predecessor": provenance["prepared_course_predecessor"],
               "core_archive": provenance["canonical_core_source_archive"],
               "source_provenance_sha256": sha(raw),
               "files": [{"path": name, "bytes": len(data), "sha256": sha(data),
                           "mode": mode} for name, (data, mode) in sorted(result.items())]}
    result["qualification-preparation.json"] = ((json.dumps(receipt, indent=2) + "\n").encode(), 0o644)
    dest = write_tree(destination, result)
    print(f"PASS prepared NEW qualification root {dest}: {len(core)} exact core project files, "
          f"{len(historical)} exact historical source files, 50 predecessor compiler inputs.")
    print("No launch performed. On a provisioned x86-64 Linux Docker host, inspect OPTIONAL-GPU-README.md "
          "and explicitly launch the pinned external functional simulator gates.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--core-archive", required=True, type=pathlib.Path)
    parser.add_argument("--destination", required=True, type=pathlib.Path)
    args = parser.parse_args()
    prepare(args.core_archive, args.destination)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError, EOFError, tarfile.TarError) as error:
        raise SystemExit(f"Optional GPU qualification preparation refused: {error}")
