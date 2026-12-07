#!/usr/bin/env python3
"""Verify a small optional GPU source archive and unpack into a NEW directory."""
import argparse
import gzip
import hashlib
import io
import json
import pathlib
import tarfile
import os

ROOT = "c-foundry-optional-tinydb-gpu"
ARCHIVE_NAME = "optional-tinydb-gpu-source.tar.gz"
HELPER_NAME = "optional-tinydb-gpu-unpack.py"
MAX_COMPRESSED = 2 * 1024 * 1024
MAX_EXPANDED = 4 * 1024 * 1024
MAX_MANIFEST = 256 * 1024


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read_bounded(path, limit):
    with path.open("rb") as file:
        data = file.read(limit + 1)
    require(len(data) <= limit, f"File exceeds bound: {path}")
    return data


def sha(data):
    return hashlib.sha256(data).hexdigest()


def relative(path):
    require(isinstance(path, str) and 0 < len(path) <= 240, "Invalid member path")
    p = pathlib.PurePosixPath(path)
    require(not p.is_absolute() and p.as_posix() == path, "Unsafe member path")
    require(all(part not in (".", "..") and part and all(c.isascii() and
                (c.isalnum() or c in "._-") for c in part) for part in p.parts), "Unsafe member path")
    require(path.startswith(("native/projects/tinydb/", "tools/", "docs/gpu/", "historical-workflows/"))
            or path in {"OPTIONAL-GPU-README.md", "apply_project.py", "prepare_qualification.py",
                        "source-provenance.json"}, "Unexpected export namespace")
    return p


def real_directory(path):
    path = pathlib.Path(os.path.abspath(path))
    # Do not follow symlinks in a destination ancestor. This is a trusted
    # local workflow; concurrent hostile filesystem changes are out of scope.
    for component in [*reversed(path.parents), path]:
        require(not component.is_symlink() and component.is_dir(), f"Not a real directory: {component}")
    return path


def verify(archive, manifest):
    meta = json.loads(read_bounded(manifest, MAX_MANIFEST))
    require(meta.get("schema") == 1 and meta.get("kind") == "optional-tinydb-gpu-source"
            and meta.get("root") == ROOT and meta.get("historical_files") == 54
            and meta.get("required_cp16_inputs") == 50, "Unexpected export manifest")
    data = read_bounded(archive, MAX_COMPRESSED)
    am, hm = meta["archive"], meta["unpack_helper"]
    require(am["filename"] == ARCHIVE_NAME and (len(data), sha(data)) == (am["bytes"], am["sha256"]),
            "Archive bytes/SHA256 do not match manifest")
    helper = pathlib.Path(__file__).read_bytes()
    require(hm["filename"] == HELPER_NAME and (len(helper), sha(helper)) == (hm["bytes"], hm["sha256"]),
            "Unpack helper bytes do not match manifest")
    expected = {}
    for item in meta["files"]:
        path = item["path"]
        relative(path)
        require(path not in expected and item["mode"] in (0o644, 0o755)
                and type(item["bytes"]) is int and 0 <= item["bytes"] <= MAX_EXPANDED,
                "Duplicate or invalid member contract")
        expected[path] = item
    require(len(expected) == 58 and sum(x["bytes"] for x in expected.values()) <= MAX_EXPANDED,
            "Unexpected member count or expanded size")
    require(sum(x["kind"] == "historical-exact-source" for x in expected.values()) == 54,
            "Unexpected historical scope")
    # No tarfile.extract/extractall. Bound decompression, validate every actual
    # member and bytes first, then write only the checked data into a new root.
    with gzip.GzipFile(fileobj=io.BytesIO(data)) as stream:
        raw = stream.read(MAX_EXPANDED + 1)
    require(len(raw) <= MAX_EXPANDED, "Expanded archive exceeds bound")
    payload = {}
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:") as stream:
        for member in stream:
            require(member.name.startswith(ROOT + "/"), "Unexpected archive root")
            path = member.name[len(ROOT) + 1:]
            relative(path)
            require(member.isfile() and path in expected and path not in payload, "Nonregular/duplicate/unexpected member")
            item = expected[path]
            require(member.size == item["bytes"] and member.mode == item["mode"] and
                    member.uid == member.gid == 0 and member.mtime == 0, "Member metadata mismatch")
            contents = stream.extractfile(member).read()
            require((len(contents), sha(contents)) == (item["bytes"], item["sha256"]),
                    "Member bytes/SHA256 mismatch")
            payload[path] = (contents, item["mode"])
    require(set(payload) == set(expected), "Missing member")
    # Parent/child file collision is invalid even if a malicious manifest lists both.
    for path in payload:
        p = relative(path)
        require(not any(parent.as_posix() in payload for parent in p.parents), "File/parent collision")
    return payload, am["sha256"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=pathlib.Path)
    parser.add_argument("manifest", type=pathlib.Path)
    parser.add_argument("destination", type=pathlib.Path)
    args = parser.parse_args()
    # Validate the complete archive before any destination writes.
    dest = pathlib.Path(os.path.abspath(args.destination))
    real_directory(dest.parent)
    require(not dest.exists() and not dest.is_symlink(), "Destination already exists; choose a fresh scratch directory")
    payload, checksum = verify(args.archive, args.manifest)
    dest.mkdir(mode=0o700, exist_ok=False)
    try:
        for path, (data, mode) in sorted(payload.items()):
            target = dest / relative(path)
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("xb") as file:
                file.write(data)
            target.chmod(mode)
    except OSError as error:
        raise SystemExit(f"New scratch extraction incomplete; no existing files were replaced: {error}")
    print(f"PASS verified optional GPU archive {checksum}; wrote {len(payload)} files to NEW {dest}")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError, EOFError, tarfile.TarError) as error:
        raise SystemExit(f"Optional GPU source unpack refused: {error}")
