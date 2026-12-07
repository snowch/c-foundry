#!/usr/bin/env python3
"""Copy a complete CP16 project into a NEW scratch directory and add verified GPU files."""
import argparse
import hashlib
import json
import pathlib
import stat
import os

HERE = pathlib.Path(__file__).resolve().parent
PREFIX = "native/projects/tinydb/"
MAX_PROJECT_BYTES = 64 * 1024 * 1024
MAX_PROJECT_ENTRIES = 4000


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def blob(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode("ascii") + b"\0" + data).hexdigest()


def relative(path, strict=True):
    require(isinstance(path, str) and 0 < len(path) <= 300, "Invalid relative path")
    p = pathlib.PurePosixPath(path)
    require(not p.is_absolute() and p.as_posix() == path and
            all(part not in (".", "..") and part and "\\" not in part and
                not any(ord(c) < 32 or ord(c) == 127 for c in part) for part in p.parts),
            "Unsafe relative path")
    if strict:
        require(all(all(c.isascii() and (c.isalnum() or c in "._-") for c in part)
                    for part in p.parts), "Unexpected source name")
    return p


def real_directory(path):
    path = pathlib.Path(os.path.abspath(path))
    for component in [*reversed(path.parents), path]:
        require(not component.is_symlink() and component.is_dir(), f"Not a real directory: {component}")
    return path


def regular_bytes(path, limit):
    require(not path.is_symlink() and path.is_file() and stat.S_ISREG(path.lstat().st_mode),
            f"Not a regular file: {path}")
    with path.open("rb") as file:
        b = file.read(limit + 1)
    require(len(b) <= limit, f"File exceeds bound: {path}")
    return b


def load_provenance(package=HERE):
    package = real_directory(package)
    raw = regular_bytes(package / "source-provenance.json", 256 * 1024)
    obj = json.loads(raw)
    require(obj.get("schema") == 1 and len(obj.get("historical_files", [])) == 54 and
            len(obj.get("required_cp16_inputs", [])) == 50 and len(obj.get("required_cp16_markers", [])) == 7,
            "Unexpected optional source provenance")
    return obj, raw


def historical_payload(package, provenance):
    """Verify all 54 exact historical source files before staging any project files."""
    result = {}
    for item in provenance["historical_files"]:
        name, old = item["export_path"], item["original_path"]
        p = relative(name)
        relative(old)
        require(name not in result and item["mode"] in (0o644, 0o755), "Duplicate/invalid historical entry")
        if old.startswith(".github/workflows/"):
            require(name == "historical-workflows/" + pathlib.PurePosixPath(old).name,
                    "Active workflow not permitted in source package")
        else:
            require(name == old and name.startswith((PREFIX, "tools/", "docs/gpu/")),
                    "Unexpected historical namespace")
        target = package / p
        real_directory(target.parent)
        data = regular_bytes(target, 2 * 1024 * 1024)
        require((len(data), sha(data), blob(data)) == (item["bytes"], item["sha256"], item["git_blob"]),
                f"Historical source mismatch: {name}")
        result[name] = (data, item["mode"])
    return result


def gpu_project_files(historical):
    files = {}
    for name, entry in historical.items():
        if name.startswith(PREFIX):
            rel = name[len(PREFIX):]
            p = relative(rel)
            require((len(p.parts) == 1 and (p.name.startswith("gpu") or p.name == "run-gpu-cpu.sh")) or
                    (len(p.parts) == 2 and p.parts[0] == ".reference" and p.name.startswith("gpu")),
                    f"Unexpected optional project file: {rel}")
            files[rel] = entry
    require(len(files) == 32, "Unexpected optional GPU project count")
    return files


def snapshot(project, max_bytes=MAX_PROJECT_BYTES, max_entries=MAX_PROJECT_ENTRIES):
    """Capture every regular file and directory; fail closed on any access error.

    pathlib.rglob may omit inaccessible subtrees on some Python versions.
    Explicit scandir iteration and no-follow metadata checks are required for
    complete learner preservation; never attempt to alter source permissions.
    """
    project = real_directory(project)
    files, dirs = {}, set()
    total = 0
    pending = [project]
    while pending:
        folder = pending.pop()
        try:
            # The folder itself and every listed entry must be accessible.
            # Recheck a queued directory without following a symlink.
            require(stat.S_ISDIR(folder.lstat().st_mode),
                    f"Not a real project directory: {folder.relative_to(project).as_posix()}")
            # Do not use glob/walk defaults which may suppress listing errors.
            with os.scandir(folder) as listing:
                for entry in listing:
                    item = pathlib.Path(entry.path)
                    rel = item.relative_to(project).as_posix()
                    p = relative(rel, strict=False)
                    require(".git" not in p.parts,
                            "Choose the TinyDB project directory, not a repository containing .git")
                    info = entry.stat(follow_symlinks=False)
                    require(not stat.S_ISLNK(info.st_mode), f"Symlink in project: {rel}")
                    require(len(files) + len(dirs) < max_entries, "Project exceeds entry limit")
                    require(rel not in files and rel not in dirs, f"Duplicate project entry: {rel}")
                    if stat.S_ISDIR(info.st_mode):
                        dirs.add(rel)
                        pending.append(item)
                    elif stat.S_ISREG(info.st_mode):
                        require(not (stat.S_IMODE(info.st_mode) & ~0o777),
                                f"Special regular-file permission bits unsupported: {rel}")
                        data = regular_bytes(item, max_bytes - total)
                        total += len(data)
                        require(total <= max_bytes, "Project exceeds byte limit")
                        final_info = item.lstat()
                        require(stat.S_ISREG(final_info.st_mode) and
                                (final_info.st_dev, final_info.st_ino, final_info.st_size,
                                 final_info.st_mtime_ns, final_info.st_mode) ==
                                (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_mode),
                                f"Project file changed during capture: {rel}")
                        files[rel] = (data, stat.S_IMODE(info.st_mode) & 0o777)
                    else:
                        raise ValueError(f"Not a regular file or directory: {rel}")
        except OSError as error:
            rel = folder.relative_to(project).as_posix()
            raise ValueError(f"Cannot completely enumerate/read project directory {rel}: {error}") from error
    return files, dirs


def inventory(files, dirs):
    """Deterministic complete relative name inventory and regular-file byte/mode receipts."""
    body = {"directories": sorted(dirs),
            "files": [{"path": name, "bytes": len(data), "sha256": sha(data), "mode": mode}
                      for name, (data, mode) in sorted(files.items())]}
    canonical = json.dumps(body, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("utf-8")
    return {**body, "inventory_sha256": sha(canonical)}


def check_core(files, provenance, require_pristine_starters=False):
    """Check actual prior public/reference contracts; do NOT require edited learner C to equal starter."""
    changed = []
    seen = set()
    for item in provenance["required_cp16_inputs"]:
        name = item["path"]
        p = relative(name)
        require(name not in seen and name in files, f"Required predecessor input missing/duplicate: {name}")
        seen.add(name)
        policy = item["policy"]
        exact = p.suffix == ".h" or p.parts[0] == ".reference"
        require(policy == ("exact-provided-contract" if exact else "learner-source-may-differ"),
                f"Unexpected predecessor policy: {name}")
        data = files[name][0]
        matches = (len(data), sha(data), blob(data)) == (item["starter_bytes"], item["starter_sha256"],
                                                       item["starter_git_blob"])
        if exact or require_pristine_starters:
            require(matches, f"Provided predecessor contract differs: {name}. Keep your project; use a compatible scratch copy.")
        elif not matches:
            changed.append(name)
    for marker in provenance["required_cp16_markers"]:
        relative(marker)
        require(marker in files, f"Missing CP16 predecessor marker: {marker}")
    return changed


def no_collisions(files, dirs, additions):
    for name in additions:
        p = relative(name)
        require(name not in files and name not in dirs and not any(parent.as_posix() in files for parent in p.parents),
                f"Optional path already exists or collides: {name}; retain this project, use a fresh prior copy")
        require(not any(path.startswith(name + "/") for path in files) and
                not any(path.startswith(name + "/") for path in dirs), f"Optional path collides with existing subtree: {name}")


def write_tree(destination, files, dirs=()):
    dest = pathlib.Path(os.path.abspath(destination))
    real_directory(dest.parent)
    require(not dest.exists() and not dest.is_symlink(), "Scratch destination already exists")
    # Validate the complete namespace before any write.
    for path in files:
        p = relative(path, strict=False)
        require(not any(parent.as_posix() in files for parent in p.parents), "File/parent collision")
    dirs = set(dirs)
    require(not dirs.intersection(files), "Directory/file collision")
    for rel in dirs:
        relative(rel, strict=False)
    dest.mkdir(mode=0o700, exist_ok=False)
    try:
        for rel in sorted(dirs):
            (dest / relative(rel, strict=False)).mkdir(parents=True, mode=0o700, exist_ok=True)
        for rel, (data, mode) in sorted(files.items()):
            target = dest / relative(rel, strict=False)
            target.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
            with target.open("xb") as output:
                output.write(data)
            target.chmod(mode)
    except OSError as error:
        raise SystemExit(f"New scratch copy incomplete; original project untouched: {error}")
    return dest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from-project", required=True, type=pathlib.Path)
    parser.add_argument("--to-scratch", required=True, type=pathlib.Path)
    parser.add_argument("--receipt", type=pathlib.Path,
                        help="optional NEW external JSON file for the full prior/scratch inventory")
    args = parser.parse_args()
    source = real_directory(args.from_project)
    dest = pathlib.Path(os.path.abspath(args.to_scratch))
    require(dest != source and not dest.is_relative_to(source), "Scratch must be outside original project")
    real_directory(dest.parent)
    require(not dest.exists() and not dest.is_symlink(), "Scratch destination already exists")
    receipt_path = None
    if args.receipt is not None:
        receipt_path = pathlib.Path(os.path.abspath(args.receipt))
        require(receipt_path != dest and not receipt_path.is_relative_to(dest) and
                not receipt_path.is_relative_to(source), "Receipt must be outside original and scratch project")
        real_directory(receipt_path.parent)
        require(os.access(receipt_path.parent, os.W_OK | os.X_OK),
                "Receipt parent directory is not writable")
        require(not receipt_path.exists() and not receipt_path.is_symlink(), "Receipt destination already exists")
    provenance, raw_provenance = load_provenance()
    historical = historical_payload(HERE, provenance)
    optional = gpu_project_files(historical)
    prior, dirs = snapshot(source)
    changed = check_core(prior, provenance)
    no_collisions(prior, dirs, optional)
    # Two complete source captures before writing any scratch files or receipt.
    # Any enumeration/read/stat failure refuses the entire copy.
    require(snapshot(source) == (prior, dirs), "Project changed during capture; stop concurrent edits and retry")
    intended = {**prior, **optional}
    intended_dirs = set(dirs)
    for name in intended:
        intended_dirs.update(p.as_posix() for p in relative(name, strict=False).parents if p.parts)
    result = write_tree(dest, intended, intended_dirs)
    # Re-enumerate the complete scratch output, not just known file paths.
    # The output limit is the exact expected total; prior-project quotas are
    # unchanged and the 32 verified added files are accounted for separately.
    actual, actual_dirs = snapshot(result, max_bytes=sum(len(data) for data, _ in intended.values()),
                                   max_entries=len(intended) + len(intended_dirs))
    require((actual, actual_dirs) == (intended, intended_dirs),
            "Scratch inventory mismatch; original project untouched, discard incomplete scratch copy")
    before = inventory(prior, dirs)
    after = inventory(actual, actual_dirs)
    receipt = {"schema": 1, "scope": "complete source-copy inventory, not checkpoint or CUDA acceptance",
               "source_provenance_sha256": sha(raw_provenance),
               "complete_prewrite_source_snapshots_equal": True,
               "scratch_inventory_matches_prior_plus_optional": True,
               "prior": before, "added": inventory(optional, set()), "scratch": after}
    if receipt_path is not None:
        fd = os.open(receipt_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "wb") as output:
            output.write((json.dumps(receipt, indent=2, ensure_ascii=True) + "\n").encode("utf-8"))
        print(f"Complete source-copy inventory receipt: {receipt_path}")
    print(f"PASS copied {len(prior)} untouched prior files, preserved {len(dirs)} prior directory names "
          f"and added {len(optional)} verified GPU files to NEW {result}")
    print(f"Prior complete inventory SHA256: {before['inventory_sha256']}")
    print(f"Scratch complete inventory SHA256: {after['inventory_sha256']}")
    print(f"Prior learner .c files differing from starters: {len(changed)} (preserved; no reference substitution)")
    for name in changed:
        print(f"  {name}")
    print("This verifies source identity and containment, not completion of checkpoints or GPU execution.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError) as error:
        raise SystemExit(f"Optional GPU project copy refused: {error}")
