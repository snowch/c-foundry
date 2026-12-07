#!/usr/bin/env python3
"""Optional, local-only verification pilot. Existing required CI is authoritative."""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import secrets
import shlex
import stat
import subprocess
import sys
import tarfile
import time

MANIFEST = Path(__file__).with_name("manifest.json")
LANES = ("foundations", "tinydb-content", "systems-performance", "shared-companion")
HEX64 = re.compile(r"[0-9a-f]{64}\Z")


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


def fixed_commands(script):
    # This intentionally accepts only the reviewed literal current package plan.
    result = [shlex.split(part) for part in script.split("&&")]
    require(all(c and all(re.fullmatch(r"[a-zA-Z0-9_./:-]+", a) for a in c) for c in result),
            "Unsupported shell syntax; review pilot mapping")
    return result


def load_plan(manifest, commit, package, ci):
    require(manifest["schema"] == 1 and commit in manifest["sites"], "Unreviewed commit")
    version = manifest["sites"][commit]
    scripts = package["scripts"]
    for name in ("test", "build", "test:browser", "test:hub", "test:linux"):
        require(name in scripts and not scripts.get("pre" + name) and
                not scripts.get("post" + name), "Missing script or lifecycle hook: " + name)
    require(fixed_commands(scripts["build"]) == [["node", "tools/build.mjs"]],
            "Unexpected build command")
    plan = ci["command_plan"](scripts)
    browser = fixed_commands(scripts["test:browser"])
    require(browser[0] == ["npm", "run", "build"] and
            plan["browser-checks"] == browser[1:] + [["npm", "run", "test:hub"]],
            "Browser plan differs from required CI")
    hub = fixed_commands(scripts["test:hub"])
    require(len(hub) == 4, "Hub suite changed; review atomic command")
    source = fixed_commands(scripts["test"])
    require(plan["static-checks"] == [["npm", "test"]], "Static plan changed")
    expected = {"source": source, "browser": plan["browser-checks"]}
    require(set(version["lanes"]) == set(LANES), "Missing/extra pilot lane")
    seen = []
    for kind, commands in expected.items():
        keys = [tuple(c) for c in commands]
        require(len(keys) == len(set(keys)), "Duplicate authoritative command")
        actual = []
        for name in LANES:
            lane = version["lanes"][name]
            require(set(lane) == set(expected), "Unexpected command category")
            cmds = [tuple(c) for c in lane[kind]]
            require(all(c in keys for c in cmds), "Extra/wrong command in " + name)
            require(cmds == [key for key in keys if key in cmds],
                    "Reordered/duplicate command in " + name)
            actual.extend(cmds)
        require(Counter(actual) == Counter(keys), "Missing or repeated " + kind + " command")
        seen.extend(actual)
    require(len(seen) == len(set(seen)), "Repeated source/browser command")
    require(not any(tuple(c) in seen for c in hub), "Duplicated atomic hub child command")
    return version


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


def context(repo, commit, manifest_path=MANIFEST):
    manifest = read_json(manifest_path)
    require(commit in manifest["sites"], "Unreviewed commit")
    version = manifest["sites"][commit]
    check_source(repo, commit, version["tree"])
    pkg = repo / "package.json"
    ci_file = repo / ".github/scripts/pages_ci.py"
    workflow = repo / ".github/workflows/pages.yml"
    require(sha(pkg) == version["package_sha256"], "Package manifest changed")
    require(sha(ci_file) == manifest["pages_ci_sha256"], "CI command/gate helper changed")
    require(sha(workflow) == manifest["workflow_sha256"], "Required workflow changed")
    # Execute the checked exact helper read from the intended source tree.
    ci = {"__name__": "pilot_pages_ci"}
    exec(compile(ci_file.read_bytes(), str(ci_file), "exec"), ci)
    load_plan(manifest, commit, read_json(pkg), ci)
    identity = {"commit": commit, "tree": version["tree"], "plan": sha(manifest_path)}
    return identity, version["lanes"], ci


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


def new_build(repo, commit, artifact, receipt):
    identity, _, ci = context(repo, commit)
    site = repo / ".build/site"
    require(not site.exists() and not site.is_symlink(), "Build requires a fresh checkout")
    require(not site.parent.is_symlink(), "Linked build directory")
    require(not artifact.exists() and not receipt.exists(), "Build outputs already exist")
    started = time.monotonic()
    status = "failure"
    try:
        subprocess.run(["npm", "run", "build"], cwd=repo, check=True, env=fresh_env(repo))
        status = "success"
    finally:
        print("Pilot build timing: " + json.dumps({"status": status, "elapsed_seconds": round(time.monotonic()-started, 3)}), flush=True)
    started = time.monotonic()
    first = fingerprint(ci, site, commit)
    print("Pilot initial site verification seconds: " + str(round(time.monotonic()-started, 3)), flush=True)
    started = time.monotonic()
    pack_site(site, artifact)
    print("Pilot artifact packing seconds: " + str(round(time.monotonic()-started, 3)), flush=True)
    started = time.monotonic()
    require(fingerprint(ci, site, commit) == first, "Site changed while packed")
    require(context(repo, commit)[0] == identity, "Source changed during build")
    receipt_data = {**identity, "site": first, "artifact": sha(artifact),
                    "execution": secrets.token_hex(32)}
    write_json(receipt, receipt_data)
    print("Pilot final source/site/artifact verification seconds: " + str(round(time.monotonic()-started, 3)), flush=True)
    print("Pilot site tar bytes: " + str(artifact.stat().st_size), flush=True)
    print("build_receipt_sha256=" + sha(receipt), flush=True)
    print("site=" + first, flush=True)


def trusted_build(receipt, expected_receipt, identity):
    require(bool(HEX64.fullmatch(expected_receipt)) and sha(receipt) == expected_receipt,
            "Build receipt differs from trusted same-run output")
    data = read_json(receipt)
    require(set(data) == {*identity, "site", "artifact", "execution"} and
            all(data[k] == v for k, v in identity.items()), "Build belongs to another source/plan")
    require(all(isinstance(data[k], str) and HEX64.fullmatch(data[k]) for k in ("site", "artifact", "execution")),
            "Invalid build fingerprint")
    return data


def fresh_env(repo):
    env = os.environ.copy()
    # The required workflow does not set these local override hooks. Do not
    # accidentally serve an unrelated site or fixture from a worker env.
    for key in ("SITE_ROOT", "PRACTICE_SITE", "CONCEPT_SITE_ROOT", "HUB_SITE", "NAV_SITE",
                "NODE_OPTIONS", "NODE_PATH"):
        env.pop(key, None)
    # Direct source commands use the same local binary search root as npm test.
    env["PATH"] = str(repo / "node_modules/.bin") + os.pathsep + env.get("PATH", "")
    return env


def measure(commands, repo):
    rows = []
    env = fresh_env(repo)
    for kind, cmd in commands:
        print("+ " + shlex.join(cmd), flush=True)
        started = time.monotonic()
        status = "failure"
        try:
            subprocess.run(cmd, cwd=repo, check=True, env=env)
            status = "success"
        finally:
            row = {"kind": kind, "command": cmd, "status": status,
                   "elapsed_seconds": round(time.monotonic() - started, 3)}
            print("Pilot command timing: " + json.dumps(row), flush=True)
        rows.append(row)
    return rows


def lane_commands(lane):
    return [(kind, cmd) for kind in ("source", "browser") for cmd in lane[kind]]


def restore_artifact(ci, site, commit, artifact, expected):
    require(sha(artifact) == expected["artifact"], "Artifact hash mismatch")
    unpack_site(artifact, site)
    require(fingerprint(ci, site, commit) == expected["site"], "Restored site mismatch")


def run_lane(repo, commit, name, artifact, receipt, expected_receipt, output):
    identity, lanes, ci = context(repo, commit)
    expected = trusted_build(receipt, expected_receipt, identity)
    require(not output.exists(), "Output already exists; retries need a new evidence path")
    site = repo / ".build/site"
    started = time.monotonic()
    restore_artifact(ci, site, commit, artifact, expected)
    print("Pilot artifact restore and verification seconds: " + str(round(time.monotonic()-started, 3)), flush=True)
    rows = measure(lane_commands(lanes[name]), repo)
    started = time.monotonic()
    require(context(repo, commit)[0] == identity, "Source changed during lane")
    require(fingerprint(ci, site, commit) == expected["site"], "Site changed during lane")
    print("Pilot final source/site verification seconds: " + str(round(time.monotonic()-started, 3)), flush=True)
    write_json(output, {**expected, "build_receipt": expected_receipt, "lane": name, "commands": rows})


def verify_receipts(lanes, identity, expected_receipt, receipts):
    require(len(receipts) == len(lanes), "Missing/extra lane receipt")
    seen = set()
    for data in receipts:
        require(set(data) == {*identity, "build_receipt", "lane", "commands"},
                "Invalid lane receipt fields")
        require(all(data[k] == v for k, v in identity.items()) and
                data["build_receipt"] == expected_receipt, "Lane receipt does not match build")
        name = data["lane"]
        require(name in lanes and name not in seen, "Unknown or duplicate lane")
        seen.add(name)
        rows = data["commands"]
        require(all(set(r) == {"kind", "command", "status", "elapsed_seconds"} and
                    r["status"] == "success" and type(r["elapsed_seconds"]) in (int, float) and
                    0 <= r["elapsed_seconds"] < float("inf") for r in rows),
                "Invalid or unsuccessful command")
        require([(r["kind"], r["command"]) for r in rows] == lane_commands(lanes[name]),
                "Lane result command coverage mismatch")
    require(seen == set(lanes), "Incomplete lane coverage")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest="action", required=True)
    for name in ("plan", "build", "run", "report"):
        p = actions.add_parser(name)
        p.add_argument("--repo", type=Path, required=True)
        p.add_argument("--commit", required=True)
        if name != "plan":
            p.add_argument("--receipt", type=Path, required=True)
        if name in ("build", "run"):
            p.add_argument("--artifact", type=Path, required=True)
        if name in ("run", "report"):
            p.add_argument("--expected-build-receipt", required=True)
        if name == "run":
            p.add_argument("--lane", choices=LANES, required=True)
            p.add_argument("--output", type=Path, required=True)
        if name == "report":
            p.add_argument("lane_receipts", nargs="+", type=Path)
    args = parser.parse_args()
    repo = args.repo.resolve()
    if args.action == "plan":
        identity, lanes, _ = context(repo, args.commit)
        print(json.dumps({"identity": identity, "lanes": lanes}, indent=2))
    elif args.action == "build":
        new_build(repo, args.commit, args.artifact, args.receipt)
    elif args.action == "run":
        run_lane(repo, args.commit, args.lane, args.artifact, args.receipt,
                 args.expected_build_receipt, args.output)
    else:
        identity, lanes, _ = context(repo, args.commit)
        expected = trusted_build(args.receipt, args.expected_build_receipt, identity)
        verify_receipts(lanes, expected, args.expected_build_receipt,
                        [read_json(p) for p in args.lane_receipts])
        print("PASS optional pilot coverage and matching same-run artifact identity; not required CI authorization")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, OSError, subprocess.CalledProcessError, tarfile.TarError) as exc:
        print("Pilot failed:", exc, file=sys.stderr)
        sys.exit(1)
