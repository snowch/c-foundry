#!/usr/bin/env python3
"""Read-only exact-source QA; no remote mutation, deployment or release claim."""
from pathlib import Path
import argparse
import hashlib
import importlib.util
import json
import os
import re
import subprocess
import tempfile

REPO = "snowch/c-foundry"
ORIGIN = "https://github.com/snowch/c-foundry.git"
TRIGGER = "refs/heads/experiment/216-native-current-diagnostics"
BASE = "cda543055b36840c1630209bb026e9f912623132"
BASE_TREE = "4f363c7f7638aa261f6a720cbe11b42e52d1a96e"
EVIDENCE = {
    "p2": {"sha": "6dc85b4b963e9919c1ca9c96af4f13b9e81fcf69", "tree": "8dd9669e788093dba798be8fd63d6041aa5f47ce"},
    "downstream": {"sha": "4253727f9f132bbe1ac46c47032240b7ad334b97", "tree": "617b1ae0e20ea38d7e31608990525ef83d1659cc"},
    "native": {"sha": "ae31cfde90182fcdc67580ba861acb4a5b578df7", "tree": "aefbd2c64767adfdbf786aae6bb20f7bcb460cb3"},
    "diagnostic": {"sha": "a49161d7a55771e3c9fe27cbc29dc32a25c3c4af", "tree": "29635ffc9a40884e6f9962ddf8f147c7a177e396"},
}
TARGET = "b699ed46978451e6c87c44fb29e50ea258e7a06d"
TARGET_TREE = "d92b552e7a34d1e367565dc46d3e019e835084b7"
SOURCE_ONLY_ID = "c9fb131d2c44f9f05725b238e4a4d50fca02be2af2b5b021769c5ec34ac68f44"
SOURCE_ONLY_RECEIPT = "46a2f72524b2bacce995ee63f191df34b952a1742ddefe38bec00f9786b54997"
SOURCE_ONLY_SITE = "9166c4bf9f6e1503a0983db1b25dfe8f11272c64184eec4a5f4c5cf1699f875e"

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
    need(lock["evidence"] == EVIDENCE, "fixed evidence owner lock mismatch")
    need(lock["target"]["sha"] == TARGET and lock["target"]["tree"] == TARGET_TREE, "candidate lock mismatch")
    need(len(lock["bundles"]) == 4 and len(lock["chain"]) == 25 and len(lock["manifests"]) == 5, "missing or extra bundle/commit/manifest")
    need([b["evidence"] for b in lock["bundles"]] == ["p2","downstream","native","diagnostic"], "wrong bundle evidence provenance")
    need([m["evidence"] for m in lock["manifests"]] == ["p2","downstream","downstream","native","diagnostic"], "wrong manifest evidence provenance")
    need(lock["source_only"] == {"id": SOURCE_ONLY_ID, "receiptSha256": SOURCE_ONLY_RECEIPT, "files": 251, "bytes": 56527293, "commit": TARGET, "date": "2026-12-06", "siteFingerprint": SOURCE_ONLY_SITE}, "source-only receipt lock mismatch")
    need(len(lock["inputs"]) == 9, "missing immutable build/source inputs")
    previous = BASE
    for record in lock["chain"]:
        need(record["parent"] == previous, "chain is not the exact ordered sole-parent sequence")
        previous = record["sha"]
    need(previous == TARGET and lock["chain"][-1] == lock["target"], "candidate missing from ordered chain")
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
    for owner in ("p2","downstream","native","diagnostic"):
        detail=lock["evidence"][owner]
        fetch_exact(detail["sha"])
        identity(detail)
    for record in lock["manifests"]:
        verified_blob(lock["evidence"][record["evidence"]]["sha"], record)
    location.mkdir(parents=True, exist_ok=False)
    for bundle in lock["bundles"]:
        destination = location / bundle["name"]
        evidence_commit = lock["evidence"][bundle["evidence"]]["sha"]
        reassemble(bundle, lambda part: verified_blob(evidence_commit, part), destination)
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
        "chain": lock["chain"], "bundle_sha256": [bundle["sha256"] for bundle in lock["bundles"]]
    }, indent=2) + "\n")
    print("PASS four immutable bundles, all locked pieces and twenty-five exact successor commit/tree/parent identities. Local detached checkout only.", flush=True)

def logged(evidence_location, name, *command):
    print("+", *command, flush=True)
    with (evidence_location / (name + ".log")).open("w") as log:
        process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
        for line in process.stdout:
            print(line, end="", flush=True)
            log.write(line)
            log.flush()
        need(process.wait() == 0, name + " failed; experiment is not qualified")

def source_provenance(lock, evidence_location):
    """Verify exact source/build locks before constructing actual guest."""
    for record in lock["inputs"]:
        verified_blob(TARGET, record)
        data = Path(record["path"]).read_bytes()
        need(len(data) == record["size"] and sha(data) == record["sha256"] and blob_hash(data) == record["blob"],
             "checked out locked input/source changed: " + record["path"])
    (evidence_location / "locked-inputs.json").write_text(json.dumps(lock["inputs"], indent=2) + "\n")
    expected = lock["source_only"]
    with tempfile.TemporaryDirectory(prefix="native-rollout-source-only-") as temporary:
        site = Path(temporary) / "site"
        javascript = """
import {cp} from 'node:fs/promises';
import {buildOffline} from './tools/offline.mjs';
const [dest,commit,date]=process.argv.slice(1);
await cp('dist',dest,{recursive:true});
await buildOffline(dest,{commit,date});
"""
        subprocess.run(["node", "--input-type=module", "-e", javascript, str(site), TARGET, expected["date"]], check=True)
        receipt = (site / "release.json").read_bytes()
        release = json.loads(receipt)
        need(sha(receipt) == expected["receiptSha256"] and release["id"] == expected["id"] and
             release["commit"] == TARGET and release["date"] == expected["date"] and
             len(release["files"]) == expected["files"] and release["bytes"] == expected["bytes"],
             "source-only release did not reproduce exact reviewed receipt")
        # Existing actual site verifier checks all assets, root/release copies,
        # release identity, and worker bytes; source-only is not full guest.
        spec = importlib.util.spec_from_file_location("pages_ci", Path(".github/scripts/pages_ci.py"))
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        digest = module.site_identity(site, TARGET)
        need(digest == expected["siteFingerprint"], "source-only site identity differs from reviewed source-only fingerprint")
        (evidence_location / "source-only-release.json").write_bytes(receipt)
        (evidence_location / "source-only-site.txt").write_text("site=" + digest + "\n")
    print("PASS exact reviewed source-only receipt and all checked source assets (not a guest)", flush=True)

def qualify(lock, evidence_location):
    need(os.environ.get("GITHUB_REPOSITORY") == REPO and os.environ.get("GITHUB_REF") == TRIGGER, "wrong experiment branch")
    need(text("rev-parse", "HEAD") == TARGET and text("rev-parse", "HEAD^{tree}") == TARGET_TREE, "wrong exact candidate")
    need(text("status", "--porcelain") == "", "candidate checkout changed")
    evidence_location.mkdir(parents=True, exist_ok=True)
    logged(evidence_location, "source-bundle", "python3", "tools/build_browser_linux.py", "--check")
    source_provenance(lock, evidence_location)
    logged(evidence_location, "build-full-guest", "npm", "run", "build")
    need(text("diff", "--name-only") == "", "generated build changed tracked source")
    (evidence_location / "release.json").write_bytes(Path(".build/site/release.json").read_bytes())
    site = subprocess.check_output(["python3", ".github/scripts/pages_ci.py", "fingerprint"], text=True).strip()
    need(re.fullmatch(r"site=[0-9a-f]{64}", site), "invalid generated site receipt")
    (evidence_location / "site-before.txt").write_text(site + "\n")
    first_failure = None
    try:
        logged(evidence_location, "host-native", "python3", "tests/native-example-worker.py")
        logged(evidence_location, "controlled-exchange", "node", "tests/native-exchange.cjs")
        logged(evidence_location, "host-new-summary", "node", "tests/native-rollout-summary.cjs")
        logged(evidence_location, "source-browser-pilot", "node", "tests/native-lesson-browser.cjs")
        logged(evidence_location, "source-browser-rollout", "node", "tests/native-rollout-browser.cjs")
        # Same sequential fresh guest order as the actual previous failed
        # diagnostic-less run. New candidate collects first-ready and failure
        # receipts, never retries a learner program after a failure.
        logged(evidence_location, "guest-online-pilot-v3", "node", "tests/native-lesson-guest.cjs")
        logged(evidence_location, "guest-online-rollout-v3", "node", "tests/native-rollout-guest.cjs")
        logged(evidence_location, "guest-offline-pilot-v3", "node", "tests/native-lesson-guest.cjs", "--offline")
        logged(evidence_location, "guest-offline-rollout-v3", "node", "tests/native-rollout-guest.cjs", "--offline")
    except Exception as failure:
        first_failure = failure
        (evidence_location / "first-test-failure.txt").write_text(str(failure) + "\n")
    finally:
        # The exact current site identity is a distinct check even if a guest
        # assertion fails. Do not hide the first failure with a cleanup error.
        try:
            after = subprocess.check_output(["python3", ".github/scripts/pages_ci.py", "verify-site"], text=True,
                                            env={**os.environ, "EXPECTED_SITE": site.removeprefix("site=")}).strip()
            need(after == site, "site changed during guest experiment")
            (evidence_location / "site-after.txt").write_text(after + "\n")
            need(text("diff", "--name-only") == "", "tracked source changed during experiment")
        except Exception as integrity_failure:
            (evidence_location / "site-after-failure.txt").write_text(str(integrity_failure) + "\n")
            print("Post-test site verification failed: " + str(integrity_failure), flush=True)
            if first_failure is None:
                first_failure = integrity_failure
    if first_failure is not None:
        raise first_failure
    print("PASS exact actual v3 full-site eleven native lesson routes online and fresh saved offline guest evidence. Not a deployment or canonical release gate.", flush=True)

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
        qualify(lock, args.evidence_dir.resolve())

if __name__ == "__main__":
    main()
