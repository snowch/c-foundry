#!/usr/bin/env python3
"""Build/check a deterministic OPTIONAL source-only package; never the core guest archive."""
import argparse
import gzip
import hashlib
import io
import json
import pathlib
import stat
import tarfile

HERE = pathlib.Path(__file__).resolve().parent
OUTPUT = HERE.parent.parent / "dist" / "assets"
ARCHIVE = "optional-tinydb-gpu-source.tar.gz"
MANIFEST = "optional-tinydb-gpu-source-manifest.json"
UNPACK = "optional-tinydb-gpu-unpack.py"
ROOT = "c-foundry-optional-tinydb-gpu"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def blob(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode("ascii") + b"\0" + data).hexdigest()


def valid_relative(path):
    posix = pathlib.PurePosixPath(path)
    return (
        isinstance(path, str)
        and 0 < len(path) <= 240
        and not posix.is_absolute()
        and posix.as_posix() == path
        and all(part not in (".", "..") and part and
                all(c.isascii() and (c.isalnum() or c in "._-") for c in part)
                for part in posix.parts)
    )


def make_files():
    provenance_bytes = (HERE / "source-provenance.json").read_bytes()
    provenance = json.loads(provenance_bytes)
    historical = provenance["historical_files"]
    assert provenance["schema"] == 1 and len(historical) == 54
    assert len(provenance["required_cp16_inputs"]) == 50
    expected = {}
    for item in historical:
        path = item["export_path"]
        original = item["original_path"]
        assert valid_relative(path) and valid_relative(original)
        assert path not in expected
        # GitHub workflow recipes are evidence only, never active workflow files.
        if original.startswith(".github/workflows/"):
            assert path == "historical-workflows/" + pathlib.PurePosixPath(original).name
        else:
            assert path == original
            assert path.startswith(("native/projects/tinydb/", "tools/", "docs/gpu/"))
        assert item["mode"] in (0o644, 0o755)
        expected[path] = item
    supplied = set()
    for file in (HERE / "source").rglob("*"):
        assert not file.is_symlink(), f"symlink in optional source: {file}"
        if file.is_file():
            supplied.add(file.relative_to(HERE / "source").as_posix())
        else:
            assert file.is_dir(), f"nonregular optional source: {file}"
    assert supplied == set(expected), "extra/missing canonical optional source"
    result = {}
    for path, item in expected.items():
        file = HERE / "source" / path
        data = file.read_bytes()
        assert (len(data), digest(data), blob(data)) == (item["bytes"], item["sha256"], item["git_blob"]), path
        # Git tracks the executable bit, not checkout umask/group permissions.
        assert bool(file.stat().st_mode & stat.S_IXUSR) == bool(item["mode"] & stat.S_IXUSR), path
        result[path] = (data, item["mode"], "historical-exact-source")
    for output, source in {
        "OPTIONAL-GPU-README.md": "OPTIONAL-GPU-README.md",
        "apply_project.py": "apply_project.py",
        "prepare_qualification.py": "prepare_qualification.py",
        "source-provenance.json": "source-provenance.json",
    }.items():
        assert output not in result
        path = HERE / source
        assert path.is_file() and not path.is_symlink()
        result[output] = (path.read_bytes(), 0o644, "export-integration")
    return result


def build():
    files = make_files()
    stream = io.BytesIO()
    members = []
    with gzip.GzipFile(filename="", fileobj=stream, mode="wb", mtime=0, compresslevel=9) as gz:
        with tarfile.open(fileobj=gz, mode="w", format=tarfile.PAX_FORMAT) as archive:
            for path, (data, mode, kind) in sorted(files.items()):
                item = tarfile.TarInfo(ROOT + "/" + path)
                item.size, item.mode, item.mtime = len(data), mode, 0
                item.uid = item.gid = 0
                archive.addfile(item, io.BytesIO(data))
                members.append({"path": path, "mode": mode, "bytes": len(data),
                                "sha256": digest(data), "kind": kind})
    archive = stream.getvalue()
    unpack = (HERE / "unpack_export.py").read_bytes()
    manifest = {"schema": 1, "kind": "optional-tinydb-gpu-source", "root": ROOT,
                "archive": {"filename": ARCHIVE, "bytes": len(archive), "sha256": digest(archive)},
                "unpack_helper": {"filename": UNPACK, "bytes": len(unpack), "sha256": digest(unpack)},
                "historical_files": 54, "required_cp16_inputs": 50, "files": members}
    return {ARCHIVE: archive, MANIFEST: (json.dumps(manifest, indent=2) + "\n").encode(), UNPACK: unpack}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=pathlib.Path, default=OUTPUT)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    files = build()
    if args.check:
        for name, data in files.items():
            assert (args.output / name).read_bytes() == data, f"Optional GPU export stale: {name}"
    else:
        args.output.mkdir(parents=True, exist_ok=True)
        for name, data in files.items():
            (args.output / name).write_bytes(data)
    manifest = json.loads(files[MANIFEST])
    print(f"PASS optional GPU source export: {manifest['historical_files']} exact historical files, "
          f"{len(manifest['files'])} archive members, {manifest['archive']['bytes']} bytes, "
          f"SHA256 {manifest['archive']['sha256']}")


if __name__ == "__main__":
    main()
