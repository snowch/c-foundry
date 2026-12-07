#!/usr/bin/env python3
"""Independent extracted-source and containment checks for the optional GPU export (no simulator)."""
import gzip
import hashlib
import io
import json
import os
import pathlib
import re
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
OPTIONAL = ROOT / "optional" / "tinydb-gpu"
ASSETS = ROOT / "dist" / "assets"
ARCHIVE = "optional-tinydb-gpu-source.tar.gz"
MANIFEST = "optional-tinydb-gpu-source-manifest.json"
HELPER = "optional-tinydb-gpu-unpack.py"
CORE = ASSETS / "c-foundry-browser.tar.gz"
PYTHON = sys.executable
PREFIX = "native/projects/tinydb/"


def sha(b):
    return hashlib.sha256(b).hexdigest()


def gitblob(b):
    return hashlib.sha1(b"blob " + str(len(b)).encode() + b"\0" + b).hexdigest()


def run(*args, expect=None):
    result = subprocess.run([str(x) for x in args], cwd=ROOT, text=True, capture_output=True, timeout=120)
    output = result.stdout + result.stderr
    if expect is None:
        assert result.returncode == 0, (args, output)
    else:
        assert result.returncode != 0 and re.search(expect, output, re.M), (args, result.returncode, output)
    print(output.strip().splitlines()[-1], flush=True)
    return output


def complete_fs_inventory(root):
    """Independent walker which propagates listing errors, including empty directories."""
    files, directories = {}, set()
    def fail(error):
        raise error
    for folder, names, children in os.walk(root, topdown=True, onerror=fail, followlinks=False):
        for name in names:
            p = pathlib.Path(folder) / name
            assert stat.S_ISDIR(p.lstat().st_mode), p
            directories.add(p.relative_to(root).as_posix())
        for name in children:
            p = pathlib.Path(folder) / name
            info = p.lstat()
            assert stat.S_ISREG(info.st_mode), p
            files[p.relative_to(root).as_posix()] = (p.read_bytes(), stat.S_IMODE(info.st_mode) & 0o777)
    return files, directories


def map_files(root):
    return complete_fs_inventory(root)[0]


def expected_inventory_record(files, dirs):
    body = {"directories": sorted(dirs),
            "files": [{"path": p, "bytes": len(data), "sha256": sha(data), "mode": mode}
                      for p, (data, mode) in sorted(files.items())]}
    encoded = json.dumps(body, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("utf-8")
    return {**body, "inventory_sha256": sha(encoded)}


def write_file(root, name, data, mode=0o644):
    target = root / name
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open("xb") as file:
        file.write(data)
    target.chmod(mode)


def edit(path, before, after):
    text = path.read_text()
    assert text.count(before) == 1, (path, before)
    path.write_text(text.replace(before, after))


def main(tmp):
    # Two separately written deterministic builds; every byte equals the delivered artefacts.
    a, b = tmp / "build-a", tmp / "build-b"
    for dest in (a, b):
        run(PYTHON, OPTIONAL / "build_export.py", "--output", dest)
    for name in (ARCHIVE, MANIFEST, HELPER):
        assert (a / name).read_bytes() == (b / name).read_bytes() == (ASSETS / name).read_bytes(), name
    run(PYTHON, OPTIONAL / "build_export.py", "--check")
    meta = json.loads((a / MANIFEST).read_bytes())
    assert meta["historical_files"] == 54 and len(meta["files"]) == 58
    assert meta["archive"]["sha256"] == sha((a / ARCHIVE).read_bytes())
    prov = json.loads((OPTIONAL / "source-provenance.json").read_bytes())
    historical = {x["export_path"]: x for x in prov["historical_files"]}
    assert len(historical) == 54 and len(prov["required_cp16_inputs"]) == 50
    assert len([x for x in historical if x.startswith(PREFIX)]) == 32
    assert all(not x.startswith(".github/") for x in historical)
    assert sum(x.startswith("historical-workflows/") for x in historical) == 2
    for path, item in historical.items():
        data = (OPTIONAL / "source" / path).read_bytes()
        assert (len(data), sha(data), gitblob(data)) == (item["bytes"], item["sha256"], item["git_blob"])
        if item["original_path"].startswith(".github/workflows/"):
            assert path == "historical-workflows/" + pathlib.PurePosixPath(item["original_path"]).name
        else:
            assert path == item["original_path"]
    assert not any(x.endswith("/table.c") or x.endswith("/app.c") for x in historical)
    print("PASS independent 54 historical identities, inactive workflow paths, no prior solved core module in export")

    # Execute the actual downloaded helper bytes, not the generator or test's own extraction.
    unpack = [PYTHON, a / HELPER, a / ARCHIVE, a / MANIFEST]
    pkg = tmp / "pkg"
    run(*unpack, pkg)
    actual = map_files(pkg)
    expected = {x["path"]: x for x in meta["files"]}
    assert set(actual) == set(expected)
    for path, (data, mode) in actual.items():
        x = expected[path]
        assert (len(data), sha(data), mode) == (x["bytes"], x["sha256"], x["mode"])
    assert set(historical).issubset(actual)
    assert actual["source-provenance.json"][0] == (OPTIONAL / "source-provenance.json").read_bytes()
    for path, item in historical.items():
        assert gitblob(actual[path][0]) == item["git_blob"]
    run(*unpack, pkg, expect="Destination already exists")
    assert map_files(pkg) == actual

    # Corrupt archive and a manifest-matching malformed archive both refuse before destination creation.
    badarchive = tmp / "corrupt.tar.gz"
    badarchive.write_bytes((a / ARCHIVE).read_bytes() + b"x")
    dest = tmp / "bad-corrupt"
    run(PYTHON, a / HELPER, badarchive, a / MANIFEST, dest, expect="Archive bytes/SHA256")
    assert not dest.exists()
    for kind in ("path", "symlink", "duplicate", "mode", "missing"):
        with tarfile.open(a / ARCHIVE, "r:gz") as stream:
            good = [(m, stream.extractfile(m).read()) for m in stream]
        out = io.BytesIO()
        with gzip.GzipFile(filename="", fileobj=out, mode="wb", mtime=0) as compressed:
            with tarfile.open(fileobj=compressed, mode="w") as tar:
                for i, (member, payload) in enumerate(good):
                    if i == 0:
                        if kind == "missing":
                            continue
                        if kind == "path":
                            member.name = meta["root"] + "/../outside.txt"
                        elif kind == "symlink":
                            member.type = tarfile.SYMTYPE
                            member.linkname = "outside.txt"
                            member.size = 0
                            payload = b""
                        elif kind == "mode":
                            member.mode = 0o777
                    tar.addfile(member, io.BytesIO(payload))
                    if i == 0 and kind == "duplicate":
                        tar.addfile(member, io.BytesIO(payload))
        bad = tmp / (kind + ".tar.gz")
        bad.write_bytes(out.getvalue())
        forged = json.loads((a / MANIFEST).read_bytes())
        forged["archive"].update(bytes=len(out.getvalue()), sha256=sha(out.getvalue()))
        fm = tmp / (kind + ".json")
        fm.write_text(json.dumps(forged))
        target = tmp / ("bad-" + kind)
        run(PYTHON, a / HELPER, bad, fm, target, expect="Unsafe member path|Nonregular/duplicate/unexpected member|Member metadata mismatch|Missing member")
        assert not target.exists() and not (tmp / "outside.txt").exists()
    # Manifest/tool identity and symlink parent are checked before any writes.
    wrong_helper = json.loads((a / MANIFEST).read_bytes())
    wrong_helper["unpack_helper"]["sha256"] = "0" * 64
    wrong_helper_manifest = tmp / "wrong-helper.json"
    wrong_helper_manifest.write_text(json.dumps(wrong_helper))
    run(PYTHON,a / HELPER,a / ARCHIVE,wrong_helper_manifest,tmp / "wrong-helper",expect="Unpack helper bytes")
    assert not (tmp / "wrong-helper").exists()
    parent = tmp / "parent-symlink"
    parent.symlink_to(pkg,target_is_directory=True)
    run(*unpack,parent / "new",expect="Not a real directory")
    assert not (pkg / "new").exists()
    parent.unlink()
    print("PASS unpack rejects collisions, corrupt digest, missing/malformed path, symlink, duplicate, mode and helper identity before writing")

    # Actual exact core preparation, and an independent native reference run in the extracted root.
    qual = tmp / "qualification"
    run(PYTHON, pkg / "prepare_qualification.py", "--core-archive", CORE, "--destination", qual)
    qproject = qual / PREFIX
    receipt = json.loads((qual / "qualification-preparation.json").read_bytes())
    assert receipt["core_archive"]["sha256"] == sha(CORE.read_bytes())
    assert len(receipt["files"]) == 154  # 98 core + 54 historical + 2 exact integration/provenance
    for row in receipt["files"]:
        assert sha((qual / row["path"]).read_bytes()) == row["sha256"]
    # Independent extraction of known exact canonical project inputs, no archive.extractall.
    core = {}
    with tarfile.open(CORE, "r:gz") as stream:
        for member in stream:
            prefix = "c-foundry/" + PREFIX
            if member.name.startswith(prefix):
                assert member.isfile()
                path = member.name[len(prefix):]
                core[path] = (stream.extractfile(member).read(), member.mode & 0o777)
    assert len(core) == 98
    for path, value in core.items():
        assert map_files(qproject)[path] == value
    for path, item in historical.items():
        target = qual / path
        assert (len(target.read_bytes()), sha(target.read_bytes()), stat.S_IMODE(target.stat().st_mode)) == (
            item["bytes"], item["sha256"], item["mode"])
    wrongcore = tmp / "wrong-core.tar.gz"
    wrongcore.write_bytes(CORE.read_bytes() + b"x")
    refusal = tmp / "wrong-qualification"
    run(PYTHON, pkg / "prepare_qualification.py", "--core-archive", wrongcore, "--destination", refusal,
        expect="not the exact known compatible release")
    assert not refusal.exists()
    helpers = ["run-gpu-cpu.sh", "gpu-group-run.sh", "gpu-join-run-cpu.sh"]
    positive = ["PASS TinyDB optional GPU milestone: CPU + explicit unavailable",
                "PASS TinyDB grouped GPU: CPU + explicit unavailable",
                "PASS TinyDB GPU join exact pairs, independent oracle, real F2 oracle; dispatches=0"]
    for helper, marker in zip(helpers, positive):
        result = run("sh", qproject / helper, "reference")
        assert marker in result and "host-only" in result
        assert ("native CPU coordinator snapshots" if helper == helpers[-1] else "owner snapshots") in result
    print("PASS exact extracted actual native reference filter/group/join + explicit unavailable, independent faults/owner checks")

    # A disposable synthetic solved predecessor fixture, NOT any actual user's
    # full prior CP16 archive. Selected prior learner modules are solved using
    # their prior reference; the optional GPU starters stay untouched.
    prior = tmp / "restored-reference-based-cp16-fixture"
    prior.mkdir()
    for path, (data, mode) in core.items():
        write_file(prior, path, data, mode)
    for item in prov["required_cp16_inputs"]:
        if item["policy"] == "learner-source-may-differ":
            name = item["path"]
            (prior / name).write_bytes((prior / ".reference" / name).read_bytes())
    with (prior / "table.c").open("a") as f:
        f.write("\n/* independent preserved learner edit */\n")
    write_file(prior, "learner-note.txt", b"My retained unrelated work.\n", 0o600)
    notes = prior / "learner-notes"
    private = notes / "private"
    private.mkdir(parents=True)
    private.chmod(0o700)
    nested_note = private / "nested-learner-note.txt"
    nested_bytes = b"Private nested learner note must never disappear.\n"
    write_file(private, nested_note.name, nested_bytes, 0o600)
    (notes / "empty").mkdir()
    (notes / "empty" / "nested-empty").mkdir()
    app = [PYTHON, pkg / "apply_project.py", "--from-project", prior, "--to-scratch"]

    # Reproduce the actual ordinary non-root inaccessible-subtree bug. No
    # permission change is performed by the helper; the test alone restores
    # its disposable synthetic fixture so its original note can be checked.
    if os.geteuid() == 0:
        print("SKIP actual ordinary access-denied subprocess control: running as root, no unprivileged test runner configured; not a PASS")
    else:
        denied = tmp / "inaccessible-directory-copy"
        denied_receipt = tmp / "inaccessible-directory-receipt.json"
        original_mode = stat.S_IMODE(private.stat().st_mode)
        private.chmod(0)
        try:
            try:
                with os.scandir(private) as listing:
                    list(listing)
            except PermissionError:
                pass
            else:
                raise AssertionError("Non-root fixture unexpectedly permits directory enumeration")
            run(*app, denied, "--receipt", denied_receipt,
                expect="Cannot completely enumerate/read project directory learner-notes/private")
            assert not denied.exists() and not denied_receipt.exists()
            assert stat.S_IMODE(private.stat().st_mode) == 0
        finally:
            private.chmod(original_mode)
        assert nested_note.read_bytes() == nested_bytes and stat.S_IMODE(nested_note.stat().st_mode) == 0o600
        print(f"PASS actual non-root UID {os.geteuid()} mode000 nested-directory refusal before scratch/receipt creation; original note and permissions preserved by helper")
        # An unreadable regular file is also refused, not skipped.
        unreadable = tmp / "inaccessible-file-copy"
        unreadable_receipt = tmp / "inaccessible-file-receipt.json"
        file_mode = stat.S_IMODE(nested_note.stat().st_mode)
        nested_note.chmod(0)
        try:
            try:
                nested_note.read_bytes()
            except PermissionError:
                pass
            else:
                raise AssertionError("Non-root fixture unexpectedly permits file read")
            run(*app, unreadable, "--receipt", unreadable_receipt,
                expect="Cannot completely enumerate/read project directory learner-notes/private")
            assert not unreadable.exists() and not unreadable_receipt.exists()
            assert stat.S_IMODE(nested_note.stat().st_mode) == 0
        finally:
            nested_note.chmod(file_mode)
        assert nested_note.read_bytes() == nested_bytes
        print("PASS actual non-root mode000 regular-file read refusal before scratch/receipt creation")

    original, original_dirs = complete_fs_inventory(prior)
    learner = tmp / "learner-scratch"
    receipt_path = tmp / "learner-copy-receipt.json"
    run(*app, learner, "--receipt", receipt_path)
    assert complete_fs_inventory(prior) == (original, original_dirs)
    added = {p[len(PREFIX):]: actual[p] for p in historical if p.startswith(PREFIX)}
    assert len(added) == 32 and complete_fs_inventory(learner) == ({**original, **added}, original_dirs)
    receipt = json.loads(receipt_path.read_bytes())
    assert stat.S_IMODE(receipt_path.stat().st_mode) == 0o600
    assert receipt["schema"] == 1 and receipt["complete_prewrite_source_snapshots_equal"] is True
    assert receipt["scratch_inventory_matches_prior_plus_optional"] is True
    assert receipt["source_provenance_sha256"] == sha(actual["source-provenance.json"][0])
    assert receipt["prior"] == expected_inventory_record(original, original_dirs)
    assert receipt["added"] == expected_inventory_record(added, set())
    assert receipt["scratch"] == expected_inventory_record({**original, **added}, original_dirs)
    assert (learner / "learner-notes/private/nested-learner-note.txt").read_bytes() == nested_bytes
    assert (learner / "learner-notes/empty/nested-empty").is_dir()
    print("PASS complete independent source/scratch file+directory inventory and receipt SHA parity, includes nested note and empty directories")
    # Receipt path must never overwrite or write into either source or scratch.
    receipt_sentinel = tmp / "existing-receipt.json"
    receipt_sentinel.write_text("keep my previous receipt")
    invalid_copy = tmp / "receipt-collision-copy"
    run(*app, invalid_copy, "--receipt", receipt_sentinel, expect="Receipt destination already exists")
    assert receipt_sentinel.read_text() == "keep my previous receipt" and not invalid_copy.exists()
    for bad_receipt in (prior / " receipt.json", invalid_copy / "receipt.json", invalid_copy):
        run(*app, invalid_copy, "--receipt", bad_receipt, expect="Receipt must be outside original and scratch project")
        assert not invalid_copy.exists() and not bad_receipt.exists()
    # A FIFO is a nonregular input, refused before any read/output.
    fifo = prior / "learner-notes" / "not-a-regular-file"
    os.mkfifo(fifo)
    run(*app, tmp / "fifo-copy", expect="Not a regular file or directory")
    assert not (tmp / "fifo-copy").exists()
    fifo.unlink()
    special = prior / "learner-notes" / "special-mode"
    write_file(prior, "learner-notes/special-mode", b"synthetic special mode\n", 0o600)
    special.chmod(0o4600)
    try:
        assert stat.S_IMODE(special.stat().st_mode) == 0o4600
        run(*app, tmp / "special-mode-copy", expect="Special regular-file permission bits unsupported")
        assert not (tmp / "special-mode-copy").exists() and stat.S_IMODE(special.stat().st_mode) == 0o4600
    finally:
        special.chmod(0o600)
        special.unlink()
    many = prior / "learner-notes" / "synthetic-quota"
    many.mkdir()
    try:
        for i in range(4001):
            (many / str(i)).touch()
        run(*app, tmp / "too-many-copy", expect="Project exceeds entry limit")
        assert not (tmp / "too-many-copy").exists()
    finally:
        shutil.rmtree(many)
    too_large = prior / "learner-notes" / "synthetic-bounded-bytes"
    with too_large.open("xb") as f:
        f.truncate(64 * 1024 * 1024)  # sparse synthetic file; existing prior bytes make total exceed the cap
    try:
        run(*app, tmp / "too-large-copy", expect="File exceeds bound|Project exceeds byte limit")
        assert not (tmp / "too-large-copy").exists()
    finally:
        too_large.unlink()
    print("PASS actual entry and byte quota refusals and unsupported special-mode control")
    # Mutation control: inject an intentionally incomplete writer in a
    # disposable subprocess; complete post-write re-enumeration must reject
    # both a silently missing nested file and a missing empty directory.
    script = """import pathlib, sys
sys.path.insert(0, sys.argv.pop(1))
sys.dont_write_bytecode=True
import apply_project as h
kind=sys.argv.pop(1)
real=h.write_tree
def incomplete(destination, files, dirs):
    files=dict(files); dirs=set(dirs)
    if kind=='file':
        del files['learner-notes/private/nested-learner-note.txt']
    else:
        dirs.remove('learner-notes/empty/nested-empty')
    return real(destination, files, dirs)
h.write_tree=incomplete
try:
    h.main()
except (ValueError,OSError) as error:
    raise SystemExit(str(error))
"""
    for kind in ("file", "directory"):
        mutant = tmp / ("mutated-output-" + kind)
        mutant_receipt = tmp / ("mutated-receipt-" + kind + ".json")
        run(PYTHON, "-c", script, pkg, kind, "--from-project", prior, "--to-scratch", mutant,
            "--receipt", mutant_receipt, expect="Scratch inventory mismatch")
        assert not mutant_receipt.exists() and complete_fs_inventory(prior) == (original, original_dirs)
    print("PASS controlled missing-file and empty-directory output mutations rejected by complete postcondition; no false receipt")
    # Existing destination, destination inside original, existing GPU file,
    # incompatible public header and symlink all refuse without altering inputs.
    run(*app, learner, expect="Scratch destination already exists")
    run(*app, prior / "nested", expect="Scratch must be outside original project")
    assert not (prior / "nested").exists()
    collision = prior / "gpu.c"
    collision.write_text("my existing GPU edit\n")
    badcopy = tmp / "collision-copy"
    run(*app, badcopy, expect="Optional path already exists")
    assert collision.read_text() == "my existing GPU edit\n" and not badcopy.exists()
    collision.unlink()
    header = prior / "gpu-note.h"
    header.symlink_to(prior / "table.h")
    run(*app, tmp / "symlink-copy", expect="Symlink in project")
    header.unlink()
    old = (prior / "table.h").read_bytes()
    (prior / "table.h").write_bytes(old + b"\n/* incompatible header */\n")
    run(*app, tmp / "incompatible-copy", expect="Provided predecessor contract differs")
    (prior / "table.h").write_bytes(old)
    assert complete_fs_inventory(prior) == (original, original_dirs)
    assert complete_fs_inventory(learner) == ({**original, **added}, original_dirs)
    print("PASS isolated scratch copy preserves every prior/edited/extra byte, mode and directory; collision/symlink/header/special type refusals")

    # Actual unmodified GPU starter semantic failures, actual learner host TODOs
    # edited independently (never copy optional GPU references), then semantic
    # negatives after a successful build. CUDA edits are preserved, not executed here.
    reject = [r"^FAIL TinyDB optional GPU milestone:\d+: compare\(&result.analytics, &want\)$",
              r"^GROUP FAIL:\d+: got->count == want->count$",
              r"^JOIN FAIL:\d+: got->count == want->count && got->left_count == want->left_count && got->right_count == want->right_count$"]
    edits = [
       ("gpu.c", "if (0) {", "if (lo <= score && score <= hi) {",
        "gpu-cuda.cu", "if (false) {", "if (!(score < lo || score > hi)) {"),
       ("gpu-group.c", "return DB_GPU_GROUP_LOW;",
        "return score <= 49u ? DB_GPU_GROUP_LOW : (score <= 79u ? DB_GPU_GROUP_MIDDLE : DB_GPU_GROUP_HIGH);",
        "gpu-group-cuda.cu", "uint32_t key = 0u;", "uint32_t key = score <= 49u ? 0u : (score <= 79u ? 1u : 2u);"),
       ("gpu-join.c", "if (false) masks[i]", "if (right->scores[j] == left->scores[i]) masks[i]",
        "gpu-join-cuda.cu", "if (false) mask", "if (right[j] == left[i]) mask"),
    ]
    for i, (helper, marker, pattern, e) in enumerate(zip(helpers, positive, reject, edits)):
        run("sh", learner / helper, "learner", expect=pattern)
        host, hb, ha, cuda, cb, ca = e
        edit(learner / host, hb, ha)
        edit(learner / cuda, cb, ca)
        assert (learner / host).read_bytes() != (learner / ".reference" / host).read_bytes()
        result = run("sh", learner / helper, "learner")
        assert marker in result
        good = (learner / host).read_bytes()
        if i == 0:
            edit(learner / host, ha, "if (lo < score && score <= hi) {")
            wrong_pattern = pattern
        elif i == 1:
            edit(learner / host, "group->sum += score;", "group->sum += score == 79u ? score - 1u : score;")
            wrong_pattern = r"^GROUP FAIL:\d+: got->sum == want->sum && got->min == want->min && got->max == want->max$"
        else:
            edit(learner / host, ha, "if (right->scores[j] == left->scores[i] && right->scores[j] != 0) masks[i]")
            wrong_pattern = pattern
        run("sh", learner / helper, "learner", expect=wrong_pattern)
        (learner / host).write_bytes(good)
        assert (learner / cuda).read_bytes() != added[cuda][0]
    assert complete_fs_inventory(prior) == (original, original_dirs)
    final_files, final_dirs = complete_fs_inventory(learner)
    assert final_dirs == original_dirs
    for path, value in original.items():
        assert final_files[path] == value
    print("PASS actual extracted learner host TODO edits, three compiled starter/semantic negative controls, actual CPU reference+learner results; CUDA source editable but no CUDA launch")
    print("PASS independently checked optional export, native-only readiness and containment; current simulator qualification remains unrun")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="optional-gpu-export-") as temp:
        main(pathlib.Path(temp))
