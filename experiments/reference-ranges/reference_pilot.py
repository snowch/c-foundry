#!/usr/bin/env python3
"""Optional exact reference-range experiment. Never a required gate."""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import secrets
import stat
import subprocess
import sys
import tarfile
import time

GROUPS = ("core-parts5-6", "advanced-query-transaction", "advanced-coordination-versions", "advanced-journal-service")
RAW_FILES = ("tinydb-reference-framed-guest.json", "tinydb-project-profile-reference.json",
             "tinydb-project-profile-reference.json.raw.jsonl", "tinydb-project-profile-reference.json.origin.json",
             "reference-commands.jsonl", "c-tinydb-reference-journey.json",
             "guest-input-libraries.json", "reference-runner.log")
SHA256 = re.compile(r"[0-9a-f]{64}\Z")
LOCK = Path(__file__).resolve().with_name("lock.json")
ADAPTER = Path(__file__).resolve().with_name("adapter.cjs")

def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def read_json(path):
    return json.loads(Path(path).read_text())


def write_json(path, data):
    with Path(path).open("x") as stream:
        json.dump(data, stream, indent=2, sort_keys=True)
        stream.write("\n")


def git(repo, *args):
    return subprocess.check_output(["git", "-C", str(repo), *args])


def check_source(repo, commit, tree):
    """Do not trust only HEAD or index flags; hash every tracked byte and mode."""
    require(git(repo, "rev-parse", "HEAD").decode().strip() == commit, "Wrong checkout commit")
    require(git(repo, "rev-parse", "HEAD^{tree}").decode().strip() == tree, "Wrong checkout tree")
    records = git(repo, "ls-tree", "-rz", "--full-tree", "HEAD").split(b"\0")[:-1]
    index = git(repo, "ls-files", "--stage", "-z").split(b"\0")[:-1]
    expected = []
    checked = set()
    for record in records:
        info, raw = record.split(b"\t", 1)
        mode, typ, oid = info.split()
        require(typ == b"blob" and mode in (b"100644", b"100755"), "Unsupported tracked file mode")
        expected.append(mode + b" " + oid + b" 0\t" + raw)
        relative = os.fsdecode(raw)
        path = repo / relative
        require(path.is_file() and not path.is_symlink(), "Missing/linked tracked file: " + relative)
        for parent in path.parents:
            if parent == repo or parent in checked:
                break
            require(not parent.is_symlink(), "Linked tracked parent: " + str(parent))
            checked.add(parent)
        st = path.stat()
        require(bool(st.st_mode & stat.S_IXUSR) == (mode == b"100755"), "Tracked mode mismatch: " + relative)
        blob = hashlib.sha1(("blob %d\0" % st.st_size).encode())  # Git object identity, not artifact checksum.
        with path.open("rb") as stream:
            while chunk := stream.read(1024 * 1024):
                blob.update(chunk)
        require(blob.hexdigest().encode() == oid, "Tracked bytes differ: " + relative)
    require(sorted(expected) == sorted(index), "Index differs from exact tree")
    require(not git(repo, "ls-files", "--others", "--exclude-standard", "-z"), "Unexpected untracked source")
    # dist is copied wholesale by build.mjs; an ignored file there could
    # otherwise produce a valid release for bytes not represented by HEAD.
    require(not git(repo, "ls-files", "--others", "--ignored", "--exclude-standard", "-z", "--", "dist"),
            "Unexpected ignored source under dist")


def fingerprint(ci, site, commit):
    require(site.is_dir() and not site.is_symlink(), "Missing/linked site root")
    return ci["site_identity"](site, commit)


def pack_site(site, archive):
    """One deterministic regular-file-only transfer; no guest state or other caches."""
    require(not archive.exists(), "Artifact path exists")
    with tarfile.open(archive, mode="x", format=tarfile.PAX_FORMAT) as tar:
        for path in sorted(site.rglob("*")):
            require(not path.is_symlink(), "Linked site member")
            if path.is_dir():
                continue
            require(path.is_file(), "Nonregular site member")
            name = path.relative_to(site).as_posix()
            info = tarfile.TarInfo(name)
            info.size = path.stat().st_size
            info.mode, info.uid, info.gid, info.mtime = 0o644, 0, 0, 0
            with path.open("rb") as stream:
                tar.addfile(info, stream)


def unpack_site(archive, site):
    require(not site.exists() and not site.is_symlink(), "Use a fresh lane checkout without .build/site")
    require(not site.parent.is_symlink(), "Linked build directory")
    site.mkdir(parents=True)
    seen = set()
    with tarfile.open(archive, mode="r:") as tar:
        for item in tar:
            name = item.name
            pure = PurePosixPath(name)
            require(item.isfile() and not pure.is_absolute() and pure.as_posix() == name and
                    ".." not in pure.parts and bool(pure.parts) and name not in seen,
                    "Invalid or duplicate artifact member")
            seen.add(name)
            dst = site.joinpath(*pure.parts)
            dst.parent.mkdir(parents=True, exist_ok=True)
            with tar.extractfile(item) as stream, dst.open("xb") as output:
                while chunk := stream.read(1024 * 1024):
                    output.write(chunk)


def load_lock(path, expected):
    require(bool(SHA256.fullmatch(expected)) and sha(path) == expected, "Wrong exact range lock")
    value = read_json(path)
    require(value["schema"] == 1 and tuple(value["groups"]) == GROUPS, "Wrong exact range groups")
    require(value["full"] == {"invocations": 34, "translation_units": 332, "headers": 816},
            "Wrong full reference profile plan")
    require(sum(len(g["stages"]) for g in value["groups"].values()) == 34 and
            sum(g["translation_units"] for g in value["groups"].values()) == 332,
            "Incomplete reference group union")
    return value


def execution(run_id, attempt):
    require(bool(re.fullmatch(r"[1-9][0-9]*", run_id)) and type(attempt) is int and attempt >= 1,
            "Invalid workflow execution")
    return {"run_id": run_id, "attempt": attempt}


def context(repo, lock_path, expected_lock, run_id, attempt):
    lock = load_lock(lock_path, expected_lock)
    check_source(repo, lock["source_commit"], lock["source_tree"])
    for name, digest in lock["sources"].items():
        require(sha(repo / name) == digest, "Wrong exact source lock: " + name)
    ci = {"__name__": "exact_reference_ci"}
    helper = repo / ".github/scripts/pages_ci.py"
    exec(compile(helper.read_bytes(), str(helper), "exec"), ci)
    identity = {"commit": lock["source_commit"], "tree": lock["source_tree"],
                "lock": expected_lock, **execution(run_id, attempt)}
    return identity, lock, ci


def environment(repo):
    env = os.environ.copy()
    for name in ("NODE_OPTIONS", "NODE_PATH", "SITE_ROOT", "FOUNDRY_RESTORED_OBJECT_DIR", "FOUNDRY_PROJECT_PROFILE_FILE"):
        env.pop(name, None)
    env["PATH"] = str(repo / "node_modules/.bin") + os.pathsep + env.get("PATH", "")
    return env


def build(repo, lock_path, expected_lock, run_id, attempt, archive, receipt):
    identity, _, ci = context(repo, lock_path, expected_lock, run_id, attempt)
    site = repo / ".build/site"
    require(not site.exists() and not site.is_symlink() and not site.parent.is_symlink(), "Fresh build required")
    require(not archive.exists() and not receipt.exists(), "Build outputs exist")
    start = time.monotonic()
    subprocess.run(["npm", "run", "build"], cwd=repo, check=True, env=environment(repo))
    print("Exact full build seconds:", round(time.monotonic()-start, 3), flush=True)
    first = fingerprint(ci, site, identity["commit"])
    pack_site(site, archive)
    require(fingerprint(ci, site, identity["commit"]) == first, "Site changed while packed")
    require(context(repo, lock_path, expected_lock, run_id, attempt)[0] == identity, "Source changed during build")
    write_json(receipt, {**identity, "site": first, "artifact_sha256": sha(archive), "nonce": secrets.token_hex(32)})
    print("Site tar bytes:", archive.stat().st_size, flush=True)
    print("build_receipt_sha256=" + sha(receipt), flush=True)


def trusted_build(receipt, expected_receipt, identity):
    require(bool(SHA256.fullmatch(expected_receipt)) and sha(receipt) == expected_receipt,
            "Build receipt differs from trusted same-attempt producer output")
    value = read_json(receipt)
    require(isinstance(value, dict) and set(value) == {*identity, "site", "artifact_sha256", "nonce"} and
            type(value["attempt"]) is int and all(value[k] == v for k, v in identity.items()),
            "Build belongs to another checkout/run/attempt")
    require(all(isinstance(value[k], str) and SHA256.fullmatch(value[k])
                for k in ("site", "artifact_sha256", "nonce")), "Invalid exact site fingerprint")
    return value


def restore(repo, ci, identity, build_data, archive):
    require(sha(archive) == build_data["artifact_sha256"], "Artifact hash mismatch")
    start = time.monotonic()
    site = repo / ".build/site"
    unpack_site(archive, site)
    require(fingerprint(ci, site, identity["commit"]) == build_data["site"], "Restored site mismatch")
    print("Site restore/verify seconds:", round(time.monotonic()-start, 3), flush=True)


def adapter(repo, lock_path, expected_lock, *args):
    subprocess.run(["node", str(ADAPTER), args[0], str(lock_path), expected_lock, *args[1:]],
                   cwd=repo, check=True, env=environment(repo))


def actual_runner(repo, lock_path, expected_lock, group, logfile):
    command = ["node", str(ADAPTER), "run", str(lock_path), expected_lock, group]
    # Persist actual original runner stdout/stderr, independently of later oracle
    # replay. Failed jobs keep partial raw logs but cannot emit a success receipt.
    with logfile.open("xb") as output:
        with subprocess.Popen(command, cwd=repo, env=environment(repo),
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT) as child:
            for line in child.stdout:
                output.write(line)
                output.flush()
                sys.stdout.buffer.write(line)
                sys.stdout.buffer.flush()
            code = child.wait()
    if code:
        raise subprocess.CalledProcessError(code, command)


def raw_hashes(directory):
    result = {}
    for name in RAW_FILES:
        path = directory / name
        require(path.is_file() and not path.is_symlink(), "Missing or linked raw reference evidence: " + name)
        result[name] = sha(path)
    return result


def run_range(repo, lock_path, expected_lock, run_id, attempt, group, archive, receipt, expected_receipt):
    require(group in GROUPS, "Unknown reference range")
    identity, _, ci = context(repo, lock_path, expected_lock, run_id, attempt)
    build_data = trusted_build(receipt, expected_receipt, identity)
    directory = repo / "test-results"
    directory.mkdir(exist_ok=True)
    output = directory / "reference-range-receipt.json"
    require(not output.exists() and all(not (directory / name).exists() for name in RAW_FILES),
            "Fresh actual range evidence required")
    restore(repo, ci, identity, build_data, archive)
    start = time.monotonic()
    actual_runner(repo, lock_path, expected_lock, group, directory / "reference-runner.log")
    print("Actual real reference range seconds:", round(time.monotonic()-start, 3), flush=True)
    adapter(repo, lock_path, expected_lock, "lane", group, str(directory))
    require(context(repo, lock_path, expected_lock, run_id, attempt)[0] == identity, "Source changed during range")
    require(fingerprint(ci, repo / ".build/site", identity["commit"]) == build_data["site"],
            "Site changed during range")
    write_json(output, {**build_data, "build_receipt": expected_receipt, "group": group, "files": raw_hashes(directory)})


def verify_receipts(root, build_data, expected_receipt, run_id, attempt):
    require(root.is_dir() and not root.is_symlink(), "Missing raw range artifacts")
    dirs = {g: root / f"reference-range-{g}-{run_id}-{attempt}" for g in GROUPS}
    require(set(p.name for p in root.iterdir()) == {p.name for p in dirs.values()},
            "Missing or unexpected reference range artifact")
    for group, directory in dirs.items():
        require(directory.is_dir() and not directory.is_symlink(), "Wrong range artifact directory")
        file = directory / "reference-range-receipt.json"
        require(file.is_file() and not file.is_symlink(), "Missing range success receipt")
        evidence = read_json(file)
        require(evidence == {**build_data, "build_receipt": expected_receipt, "group": group,
                             "files": raw_hashes(directory)}, "Wrong range receipt/source/site/raw identity: " + group)
    return dirs


def union(repo, lock_path, expected_lock, run_id, attempt, root, receipt, expected_receipt, builder_result, matrix_result):
    require(builder_result == "success" and matrix_result == "success", "Actual reference pilot dependencies did not all succeed")
    identity, _, _ = context(repo, lock_path, expected_lock, run_id, attempt)
    build_data = trusted_build(receipt, expected_receipt, identity)
    dirs = verify_receipts(root, build_data, expected_receipt, run_id, attempt)
    adapter(repo, lock_path, expected_lock, "union", json.dumps({g: str(p.resolve()) for g, p in dirs.items()}))
    require(context(repo, lock_path, expected_lock, run_id, attempt)[0] == identity, "Source changed during union")
    print("PASS optional exact actual reference range union; not required acceptance")


def timing_summary(raw, run, attempt):
    expected = {"Reference range / build", "Reference range / union"} | {"Reference range / " + g for g in GROUPS}
    require(raw["total_count"] == len(expected) and {j["name"] for j in raw["jobs"]} == expected and
            len(raw["jobs"]) == len(expected), "Wrong exact pilot jobs")
    def instant(s):
        return datetime.datetime.fromisoformat(s.replace("Z", "+00:00")) if s else None
    def seconds(a, b):
        if not a or not b:
            return None
        value = (instant(b)-instant(a)).total_seconds()
        require(value >= 0, "Invalid/mixed attempt timing")
        return value
    data = {}
    for j in raw["jobs"]:
        require(j["run_id"] == int(run) and j["run_attempt"] == attempt, "Wrong attempt metadata")
        skipped = j["conclusion"] == "skipped"
        steps = {}
        for s in j["steps"]:
            require(s["name"] not in steps, "Duplicate step metadata")
            steps[s["name"]] = {"conclusion": s["conclusion"], "seconds": None if s["conclusion"] == "skipped"
                                 else seconds(s["started_at"], s["completed_at"])}
        data[j["name"]] = {"job": j["id"], "result": j["conclusion"], "queue": None if skipped else seconds(j["created_at"], j["started_at"]),
                            "runner": None if skipped else seconds(j["started_at"], j["completed_at"]), "steps": steps}
    finished = [j["completed_at"] for j in raw["jobs"] if j["completed_at"]]
    started = min(j["created_at"] for j in raw["jobs"])
    return {"run": run, "attempt": attempt, "observed_wall_seconds": seconds(started, max(finished)) if finished else None,
            "final_wall_seconds": seconds(started, max(finished)) if len(finished) == len(expected) else None,
            "completed_runner_seconds": sum(v["runner"] or 0 for v in data.values()), "jobs": data}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("build", "run", "union", "timings"))
    parser.add_argument("--repo", type=Path)
    parser.add_argument("--lock", type=Path, default=LOCK)
    parser.add_argument("--lock-sha256")
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--receipt", type=Path)
    parser.add_argument("--expected-receipt")
    parser.add_argument("--group", choices=GROUPS)
    parser.add_argument("--lane-root", type=Path)
    parser.add_argument("--jobs", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    run, attempt = os.environ["GITHUB_RUN_ID"], int(os.environ["GITHUB_RUN_ATTEMPT"])
    if args.action == "timings":
        write_json(args.output, timing_summary(read_json(args.jobs), run, attempt))
        return
    repo, lock = args.repo.resolve(), args.lock.resolve()
    common = (repo, lock, args.lock_sha256, run, attempt)
    if args.action == "build":
        build(*common, args.archive.resolve(), args.receipt.resolve())
    elif args.action == "run":
        run_range(*common, args.group, args.archive.resolve(), args.receipt.resolve(), args.expected_receipt)
    else:
        union(*common, args.lane_root.resolve(), args.receipt.resolve(), args.expected_receipt,
              os.environ["BUILDER_RESULT"], os.environ["MATRIX_RESULT"])


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, OSError, subprocess.CalledProcessError, tarfile.TarError) as exc:
        print("Reference pilot failed:", exc, file=sys.stderr)
        sys.exit(1)
