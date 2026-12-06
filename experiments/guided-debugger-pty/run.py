#!/usr/bin/env python3
"""Read-only exact-source GDB feasibility; no remote source mutation, deployment or release claim."""
from pathlib import Path
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

REPO = "snowch/c-foundry"
ORIGIN = "https://github.com/snowch/c-foundry.git"
TRIGGER = "refs/heads/experiment/216-guided-debugger-pty-feasibility"
BASE = "4af7a6e0a6328408c1a9769479de5af68cc09005"
BASE_TREE = "bf84837fca6bd25ee304293d00cb05dcb426c4fe"
EVIDENCE = "13cb4469e865ca0f714b6d384d491c00589e4560"
EVIDENCE_TREE = "9f51e9bcc02e9a1b2918b309e491d2adc95df2df"
PRIOR_LAUNCHER = "f3ef3426ac7eab73471bbd443f37eadba1fb2811"
PRIOR_LAUNCHER_TREE = "ca850b184ec3fdac9eea90065f65ffcdaa57bdb2"
PRIOR_LAUNCHER_PARENT = "cda543055b36840c1630209bb026e9f912623132"
TARGET = "3bb12fcb2552eb6549b65edf5022168fdddb6423"
TARGET_TREE = "9f0e496c57ed71444b1f267cc7ef337af8df947e"

def need(ok, message):
    if not ok:
        raise RuntimeError(message)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def blob_hash(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()

def git(*args, data=None):
    # This experiment has no credential handling or remote write operation.
    result = subprocess.run(["git", *map(str, args)], input=data, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
    need(result.returncode == 0, "Read-only Git " + str(args[0]) + " failed; stop without alternate authentication.")
    return result.stdout

def text(*args):
    return git(*args).decode("utf-8", errors="strict").strip()

def identity(detail):
    commit = detail["sha"]
    need(text("cat-file", "-t", commit) == "commit", "missing pinned commit " + commit)
    raw = git("cat-file", "commit", commit)
    actual = git("hash-object", "-t", "commit", "--stdin", data=raw).decode().strip()
    need(actual == commit, "commit object hash mismatch " + commit)
    need(text("rev-parse", commit + "^{tree}") == detail["tree"], "exact tree mismatch " + commit)
    if "parent" in detail:
        need(text("show", "-s", "--format=%P", commit) == detail["parent"], "exact parent mismatch " + commit)

def fetch_exact(commit):
    need(re.fullmatch(r"[0-9a-f]{40}", commit), "invalid pinned commit")
    print("Read-only fetch", commit, flush=True)
    git("fetch", "--no-tags", "origin", commit)
    need(text("rev-parse", "FETCH_HEAD") == commit, "fetch did not return the pinned commit")

def verified_blob(commit, part):
    path, expected = part["path"], part["blob"]
    need(text("rev-parse", commit + ":" + path) == expected, "immutable evidence path changed: " + path)
    need(text("cat-file", "-t", expected) == "blob", "evidence is not a blob: " + path)
    data = git("cat-file", "blob", expected)
    need(len(data) == part["size"] and sha(data) == part["sha256"] and blob_hash(data) == expected,
         "piece hash/size mismatch: " + path)
    return data

def reassemble(bundle, reader, destination):
    size = 0
    whole = hashlib.sha256()
    with destination.open("xb") as out:
        for part in bundle["parts"]:
            need(part["offset"] == size and Path(part["path"]).name == part["name"], "part name or order mismatch")
            data = reader(part)
            # Independent byte validation, including the unsplit correction.
            need(len(data) == part["size"] and sha(data) == part["sha256"] and blob_hash(data) == part["blob"], "piece changed")
            out.write(data)
            whole.update(data)
            size += len(data)
    need(size == bundle["size"] and whole.hexdigest() == bundle["sha256"], "whole bundle mismatch: " + bundle["name"])

def header(path, bundle):
    prerequisites, heads = [], []
    with path.open("rb") as handle:
        need(handle.readline(512) == b"# v2 git bundle\n", "unexpected bundle format")
        for _ in range(128):
            line = handle.readline(16384)
            need(line and line.endswith(b"\n"), "incomplete bundle header")
            if line == b"\n":
                break
            code, description = line.rstrip(b"\n").split(b" ", 1)
            if code.startswith(b"-"):
                prerequisites.append(code[1:].decode("ascii"))
            else:
                heads.append((code.decode("ascii"), description.decode("ascii")))
        else:
            raise RuntimeError("bundle header exceeds the limit")
    need(prerequisites == [bundle["prerequisite"]] and heads == [(bundle["head"], bundle["ref"])],
         "bundle header does not match locked prerequisite/head/ref")

def validate_lock(lock):
    need(lock["schema"] == 1 and lock["repository"] == REPO and lock["origin"] == ORIGIN and lock["trigger_ref"] == TRIGGER,
         "experiment scope mismatch")
    need(lock["base"]["sha"] == BASE and lock["base"]["tree"] == BASE_TREE, "base lock mismatch")
    need(lock["evidence"] == {"sha": EVIDENCE, "tree": EVIDENCE_TREE}, "evidence lock mismatch")
    need(lock["target"]["sha"] == TARGET and lock["target"]["tree"] == TARGET_TREE, "candidate lock mismatch")
    need(lock["priorLauncher"] == {"sha": PRIOR_LAUNCHER, "tree": PRIOR_LAUNCHER_TREE,
                                    "parent": PRIOR_LAUNCHER_PARENT}, "prior actual launcher identity mismatch")
    need(len(lock["bundles"]) == 8 and len(lock["chain"]) == 23, "missing or extra bundle/commit")
    previous = BASE
    for record in lock["chain"]:
        need(record["parent"] == previous, "chain is not the exact ordered sole-parent sequence")
        previous = record["sha"]
    need(previous == TARGET and lock["chain"][-1] == lock["target"], "candidate missing from ordered chain")
    need([bundle["source"] for bundle in lock["bundles"]] == ["evidence"] * 5 + ["priorLauncher"] * 2 + ["launcher"],
         "expected five historical, two prior immutable GDB launcher, and one diagnostic bundle")
    previous = BASE
    for bundle in lock["bundles"]:
        need(bundle["prerequisite"] == previous, "bundle prerequisite order mismatch")
        previous = bundle["head"]
    need(previous == TARGET, "bundle sequence does not reach the candidate")

def import_exact(lock, location, evidence_location):
    need(os.environ.get("GITHUB_REPOSITORY") == REPO and os.environ.get("GITHUB_REF") == TRIGGER,
         "not the exact branch-only experiment")
    need(text("rev-parse", "HEAD") == os.environ.get("GITHUB_SHA"), "launcher checkout does not match event SHA")
    need(text("remote", "get-url", "origin") in {ORIGIN, ORIGIN.removesuffix(".git")}, "unexpected source origin")
    need(text("status", "--porcelain") == "", "launcher checkout is not clean")
    validate_lock(lock)
    fetch_exact(BASE)
    identity(lock["base"])
    fetch_exact(EVIDENCE)
    identity(lock["evidence"])
    fetch_exact(PRIOR_LAUNCHER)
    identity(lock["priorLauncher"])
    for record in lock["manifests"]:
        verified_blob(EVIDENCE, record)
    launcher = text("rev-parse", "HEAD")
    location.mkdir(parents=True, exist_ok=False)
    for bundle in lock["bundles"]:
        destination = location / bundle["name"]
        source = bundle["source"]
        sources = {"evidence": EVIDENCE, "priorLauncher": PRIOR_LAUNCHER, "launcher": launcher}
        need(source in sources, "unknown locked bundle source")
        commit = sources[source]
        reassemble(bundle, lambda part: verified_blob(commit, part), destination)
        header(destination, bundle)
        need(text("cat-file", "-t", bundle["prerequisite"]) == "commit", "missing bundle prerequisite")
        git("bundle", "verify", destination)
        expected = bundle["head"] + " " + bundle["ref"]
        need(text("bundle", "list-heads", destination) == expected, "unlocked advertised ref")
        need(text("bundle", "unbundle", destination) == expected, "imported head mismatch")
        identity(next(record for record in lock["chain"] if record["sha"] == bundle["head"]))
    exact = text("rev-list", "--reverse", "--ancestry-path", BASE + ".." + TARGET).splitlines()
    need(exact == [record["sha"] for record in lock["chain"]], "exact ordered chain mismatch")
    for record in lock["chain"]:
        identity(record)
    identity(lock["target"])
    # Change the disposable local checkout only, not any repository ref.
    git("checkout", "--detach", TARGET)
    need(text("rev-parse", "HEAD") == TARGET and text("rev-parse", "HEAD^{tree}") == TARGET_TREE, "checkout identity mismatch")
    need(text("status", "--porcelain") == "", "candidate checkout is not clean")
    evidence_location.mkdir(parents=True, exist_ok=True)
    (evidence_location / "exact-import.json").write_text(json.dumps({
        "base": lock["base"], "evidence": lock["evidence"], "target": lock["target"],
        "chain": lock["chain"], "launcher": launcher, "priorLauncher": lock["priorLauncher"],
        "bundle_sha256": [bundle["sha256"] for bundle in lock["bundles"]]
    }, indent=2) + "\n")
    print("PASS eight immutable bundles, all locked pieces and twenty-three exact successor commit/tree/parent identities. Local detached checkout only.", flush=True)

def logged(evidence_location, name, *command):
    print("+", *command, flush=True)
    with (evidence_location / (name + ".log")).open("w") as log:
        process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
        for line in process.stdout:
            print(line, end="", flush=True)
            log.write(line)
            log.flush()
        need(process.wait() == 0, name + " failed; experiment is not qualified")

def qualify(evidence_location):
    need(os.environ.get("GITHUB_REPOSITORY") == REPO and os.environ.get("GITHUB_REF") == TRIGGER, "wrong experiment branch")
    need(text("rev-parse", "HEAD") == TARGET and text("rev-parse", "HEAD^{tree}") == TARGET_TREE, "wrong exact candidate")
    need(text("status", "--porcelain") == "", "candidate checkout changed")
    evidence_location.mkdir(parents=True, exist_ok=True)
    logged(evidence_location, "source-bundle", "python3", "tools/build_browser_linux.py", "--check")
    logged(evidence_location, "build-full-guest", "npm", "run", "build")
    need(text("diff", "--name-only") == "", "generated build changed tracked source")
    (evidence_location / "release.json").write_bytes(Path(".build/site/release.json").read_bytes())
    site = subprocess.check_output(["python3", ".github/scripts/pages_ci.py", "fingerprint"], text=True).strip()
    need(re.fullmatch(r"site=[0-9a-f]{64}", site), "invalid generated site receipt")
    (evidence_location / "site-before.txt").write_text(site + "\n")
    # Require the actual full browser guest protocol suite, not host tests or
    # a terminal marker; retain detailed framed output even on failure.
    report = Path("test-results/guided-debugger-guest.json")
    try:
        logged(evidence_location, "guest-static-gdb", "node", "tests/guided-debugger-guest.cjs")
        need(report.is_file(), "actual guest report missing")
        actual = json.loads(report.read_text())
        need(actual.get("qualified") is True and len(actual.get("receipts", {})) == 11,
             "actual guest named protocol evidence missing")
        pty = actual.get("ptyEvidence", {})
        need(pty.get("result") in ("already-ready", "mounted-after-observed-missing-devpts")
             and pty.get("post", {}).get("pty", {}).get("ok") is True
             and pty.get("post", {}).get("pty", {}).get("masterToSlave") is True
             and pty.get("post", {}).get("pty", {}).get("slaveToMaster") is True,
             "actual PTY preflight/correction evidence missing")
    finally:
        if report.is_file():
            shutil.copyfile(report, evidence_location / report.name)
        after = subprocess.check_output(["python3", ".github/scripts/pages_ci.py", "verify-site"], text=True,
                                        env={**os.environ, "EXPECTED_SITE": site.removeprefix("site=")}).strip()
        need(after == site, "site changed during guest experiment")
        (evidence_location / "site-after.txt").write_text(after + "\n")
        need(text("diff", "--name-only") == "", "tracked source changed during experiment")
    print("PASS exact actual full-site PTY and static GDB/MI guest feasibility; not an editor UI, deployment or canonical release gate.", flush=True)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("import", "qualify"))
    parser.add_argument("--lock", type=Path, required=True)
    parser.add_argument("--lock-sha256", required=True)
    parser.add_argument("--staging", type=Path, required=True)
    parser.add_argument("--evidence-dir", type=Path, required=True)
    args = parser.parse_args()
    raw = args.lock.read_bytes()
    need(sha(raw) == args.lock_sha256, "locked input bytes changed")
    lock = json.loads(raw)
    validate_lock(lock)
    if args.action == "import":
        import_exact(lock, args.staging.resolve(), args.evidence_dir.resolve())
    else:
        qualify(args.evidence_dir.resolve())

if __name__ == "__main__":
    main()
