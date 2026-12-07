#!/usr/bin/env python3
"""Read-only exact-source NE6/NE7 capacity and mutable-frame QA; no remote mutation, deployment or release claim."""
from pathlib import Path, PurePosixPath
import argparse
import hashlib
import importlib.util
import json
import os
import re
import shutil
import subprocess
import tempfile

REPO = "snowch/c-foundry"
ORIGIN = "https://github.com/snowch/c-foundry.git"
TRIGGER = 'refs/heads/experiment/216-native-companion-guest'
TRIAL_TARGET="741aa70d25889e187df47f9b63042c5cac92d949"
TRIAL_TREE="3141ecff81da17e2909127abe393e61dbeb33443"
TRIAL_OWNER={"sha":"1754280df74bfff9130e3f84952ed876c0a41343","tree":"d5e4737a2eb88f8ddf6b88ca2acb1746af2a7f43"}
CORRECTED_MANIFEST_OWNER={"sha":"501b8f08425f64991cbde08674bc355ccd4cc769","tree":"5f5106dadbccb361fb29314c2e4f10ffef17a058"}
TRIAL_ROUTES=[f"local-db-service-{i}" for i in range(1,5)]
BASE = 'cda543055b36840c1630209bb026e9f912623132'
BASE_TREE = '4f363c7f7638aa261f6a720cbe11b42e52d1a96e'
EVIDENCE = {'p2': {'sha': '6dc85b4b963e9919c1ca9c96af4f13b9e81fcf69', 'tree': '8dd9669e788093dba798be8fd63d6041aa5f47ce'}, 'downstream': {'sha': '4253727f9f132bbe1ac46c47032240b7ad334b97', 'tree': '617b1ae0e20ea38d7e31608990525ef83d1659cc'}, 'native': {'sha': 'ae31cfde90182fcdc67580ba861acb4a5b578df7', 'tree': 'aefbd2c64767adfdbf786aae6bb20f7bcb460cb3'}, 'diagnostic': {'sha': 'a49161d7a55771e3c9fe27cbc29dc32a25c3c4af', 'tree': '29635ffc9a40884e6f9962ddf8f147c7a177e396'}, 'ownership': {'sha': '5737a0bd6836ff69dc3ce04d12a410e53693c8b8', 'tree': 'fe32740f3288ca4cc0c3e1513cf8879dec456963'}, 'event': {'sha': 'ccf511af6048a9d5d39e053413fab1097a9d6fcb', 'tree': '9189a96762590424d23b561784a8fcb5bfdd4034'}, 'event_audit': {'sha': 'bd343fbe680bbf8919ded31f954f689ff7b3fbdd', 'tree': '565950ec5256883eda3b7610c587b339baab0c09'}, 'startup': {'sha': '3ef774766013b7defb7e410a650560ad53333809', 'tree': '4910cb9a8452d42b389f1111459681183713bca8'}, 'v4_prepared': {'sha': 'bb98c67369e1fbc2461a2cbc8660ac56e63ef923', 'tree': '4601b0a382852ac484a4bf66b98b6a673c70d68c'}, 'all63': {'sha': 'f387f40fa62e05c9deaa96726d905af03e6a8101', 'tree': '55731ccfd2dba46aaa18dfd91496e826df52cf44'}, 'all63_raw': {'sha': 'f573216ad7041c7ae9822deb8eb449cf2fe825c1', 'tree': '436c82d3d1b4119bf8d87887a51a3b132ae20233'}, 'all63_combined': {'sha': '853d330ca4dcd6cdfc39487d12f550b8963ef269', 'tree': '1bdce59742a91c462740e12aa1e65a7e6c97ca0d'}, 'cp_capacity': {'sha': '03573d230d1a8f3eef1d05d63e4d341198c2a588', 'tree': 'b57e5db1a53ef22ddb988e07c7d50dd92ea5972f'}, 'mutable_framing': {'sha': 'd4c9d5630ac8a3d014cdd8bcc4368c4053ae87e1', 'tree': 'ae57c1fc4f63c5843c7c8f71d34e55a78329df09'}}
LAUNCH_PARENT = {'sha': '8cdf94ae43813f8f3b47092409cac3baf832cdc6', 'tree': 'e87bc5cfbdd2d758c4094f0ec1a20d21491ccb7b'}
TARGET = 'd3ebfde968c98a54d26310692eb038c8e46d7f00'
TARGET_TREE = 'a634159aa35bf3b6c7c02afd7bb5ba3450a4d138'
SOURCE_ONLY_ID = 'e4fca81404e99e729608e7a1406c61b881343d0fd83383760571cb9d50359c1c'
SOURCE_ONLY_RECEIPT = 'cdf4919698b8ddb0d89023aa366873e244e31ae87f486b438d31b3714fc1cffd'
SOURCE_ONLY_SITE = '2e62406b51459b69233405372ce0006516b22c9178b4121ffe9a7647f00bfbbb'
BUNDLE_OWNERS = ['p2', 'downstream', 'native', 'diagnostic', 'ownership', 'event', 'event_audit', 'startup', 'v4_prepared', 'v4_prepared', 'all63', 'all63_raw', 'all63_combined', 'cp_capacity', 'cp_capacity', 'mutable_framing']
MANIFEST_OWNERS = ['p2', 'downstream', 'downstream', 'native', 'diagnostic', 'ownership', 'event', 'event_audit', 'startup', 'v4_prepared', 'v4_prepared', 'v4_prepared', 'all63', 'all63_raw', 'all63_combined', 'cp_capacity', 'mutable_framing']
GROUPS = {'ne6': [{'key': 'ne6', 'script': 'tests/native-advanced-guest.cjs', 'family': 'advanced', 'routes': [{'id': 'typed-transactions-1', 'file': 'main.c'}, {'id': 'typed-transactions-3', 'file': 'main.c'}, {'id': 'bounded-coordinator-1', 'file': 'main.c'}, {'id': 'bounded-coordinator-2', 'file': 'main.c'}, {'id': 'bounded-coordinator-3', 'file': 'main.c'}, {'id': 'snapshot-workers-1', 'file': 'main.c'}, {'id': 'snapshot-workers-2', 'file': 'main.c'}], 'args': ['--package=6'], 'package': 6, 'mutablePaths': 194}], 'ne7': [{'key': 'ne7', 'script': 'tests/native-advanced-guest.cjs', 'family': 'advanced', 'routes': [{'id': 'service-frames-1', 'file': 'main.c'}, {'id': 'service-frames-2', 'file': 'main.c'}, {'id': 'service-frames-3', 'file': 'main.c'}, {'id': 'local-db-service-1', 'file': 'main.c'}, {'id': 'local-db-service-2', 'file': 'main.c'}, {'id': 'local-db-service-3', 'file': 'main.c'}, {'id': 'local-db-service-4', 'file': 'main.c'}], 'args': ['--package=7'], 'package': 7, 'mutablePaths': 172}]}

CAPACITY_PINS = {'local-db-service-1': {'manifestSha256': 'b738708c64d833d4833e5876754b84194319cb3e02f1b36c9cb73f3a13e1e302', 'commandSha256': '95a5e62f803b555754dd7ee6b8428504f693b15894d98f2f57906a6d5ec1dd7f', 'translationUnits': 17, 'budgetSeconds': 210}, 'local-db-service-2': {'manifestSha256': 'ce0e0583a013331313683d60699d76a6a1fdb083dfbbe6d32093d38cbedf94f0', 'commandSha256': '9f0ed7a86192ceee003d0a013b20f01ff230a72661308fef47c5dad1902334f9', 'translationUnits': 17, 'budgetSeconds': 210}, 'local-db-service-3': {'manifestSha256': '9007e31b9994bfde875204d1487dc60111b6af54f9e821cc4e2f2fc477f08ba2', 'commandSha256': '65a8dba1e6d62536b76bd3b882a62ffcc986cfb8bd90bd24e3d5edefc643bb09', 'translationUnits': 17, 'budgetSeconds': 210}, 'local-db-service-4': {'manifestSha256': '9791a276fe9c14e9fbfd9aad7072d2cb9534e537fc9839599ce3263db8c69ac9', 'commandSha256': 'efd631a0e9cfff94e743dfb41f7c288b7e79b5cfd0ccc903a9c245c3b91a4ed8', 'translationUnits': 17, 'budgetSeconds': 210}}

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
    need(lock["launcher_parent"]==LAUNCH_PARENT,"actual main launcher parent lock mismatch")
    need(lock["evidence"] == EVIDENCE, "fixed evidence owner lock mismatch")
    need(lock["target"]["sha"] == TARGET and lock["target"]["tree"] == TARGET_TREE, "candidate lock mismatch")
    need(len(lock["bundles"]) == 16 and len(lock["chain"]) == 50 and len(lock["manifests"]) == 17 and
         sum(len(b["parts"]) for b in lock["bundles"])==47 and sum(b["size"] for b in lock["bundles"])==51853508,
         "missing or extra bundle/commit/manifest")
    need([b["evidence"] for b in lock["bundles"]] == BUNDLE_OWNERS and
         [m["evidence"] for m in lock["manifests"]] == MANIFEST_OWNERS, "wrong evidence provenance")
    need(lock["source_only"] == {"id": SOURCE_ONLY_ID, "receiptSha256": SOURCE_ONLY_RECEIPT, "files": 258,
         "bytes": 56769502, "commit": TARGET, "date": "2026-12-07", "siteFingerprint": SOURCE_ONLY_SITE},
         "source-only receipt lock mismatch")
    need(len(lock["inputs"]) == 59 and len({x["path"] for x in lock["inputs"]})==59, "missing/duplicate immutable source inputs")
    need(lock["groups"] == GROUPS and lock["capacity_pins"]==CAPACITY_PINS, "exact NE6/NE7 scope mismatch")
    routes={x["id"] for suites in GROUPS.values() for x in suites[0]["routes"]}
    variants=lock["host_variants"]
    need(len(routes)==14 and len(variants)==46 and len({(x["example"],x["variant"]) for x in variants})==46 and
         {x["example"] for x in variants}==routes, "fixed NE6/NE7 literal variant inventory mismatch")
    primary=[x for x in variants if x["variant"] in ("starter","edited")]
    need(len(primary)==28 and {(x["example"],x["variant"]) for x in primary}==
         {(route,variant) for route in routes for variant in ("starter","edited")}, "fixed NE6/NE7 pair inventory mismatch")
    for x in primary:
        need(x["build"] is True and type(x["exit"]) is int and x["exit"]==0 and x["file"]=="main.c" and
             x["mode"]==("starter" if x["variant"]=="starter" else "current") and
             re.fullmatch(r"[0-9a-f]{64}",x["sourceSha256"]) and isinstance(x["stdout"],str) and
             x["presentation"]=="Raw reference-linked worked example. The actual private project/companion provenance is not independently qualified; this is not a learner checkpoint.",
             "fixed raw NE6/NE7 card expectation mismatch")
    mutable=lock["mutable_files"]
    need(set(mutable)==set(GROUPS),"missing exact scope mutable source inventories")
    for group,suites in GROUPS.items():
        rows=mutable[group]
        need(len(rows)==suites[0]["mutablePaths"] and [r["path"] for r in rows]==sorted({r["path"] for r in rows}),
             "wrong exact mutable source path inventory")
        for r in rows:
            need(set(r)=={"path","size","sha256","blob"} and
                 re.fullmatch(r"native/[A-Za-z0-9_./-]+",r["path"]) and ".." not in r["path"] and
                 type(r["size"]) is int and r["size"]>=0 and re.fullmatch(r"[0-9a-f]{64}",r["sha256"]) and
                 re.fullmatch(r"[0-9a-f]{40}",r["blob"]),"invalid locked mutable source identity")
    previous = BASE
    for record in lock["chain"]:
        need(record["parent"] == previous, "chain is not exact ordered sole-parent sequence")
        previous = record["sha"]
    need(previous == TARGET and lock["chain"][-1] == lock["target"], "candidate missing from ordered chain")
    previous = BASE
    for bundle in lock["bundles"]:
        need(bundle["prerequisite"] == previous, "bundle prerequisite order mismatch")
        previous = bundle["head"]
    need(previous == TARGET, "bundle sequence does not reach candidate")


def verify_launcher_event():
    need(os.environ.get("GITHUB_REPOSITORY") == REPO and os.environ.get("GITHUB_REF") == TRIGGER,
         "not the exact branch-only experiment")
    need(text("rev-parse", "HEAD") == os.environ.get("GITHUB_SHA"), "launcher checkout does not match event SHA")
    need(text("show","-s","--format=%P","HEAD")==LAUNCH_PARENT["sha"],"launcher does not have exact actual main sole parent")
    identity(LAUNCH_PARENT)
    expected_paths={".github/workflows/native-companion-guest-experiment.yml","experiments/native-companion-guest/README.md",
                    "experiments/native-companion-guest/run.py","experiments/native-companion-guest/lock.json",
                    "experiments/native-companion-guest/guest.py","experiments/native-companion-guest/browser.cjs"}
    changes=text("diff-tree","--no-commit-id","--name-status","-r","HEAD").splitlines()
    need(len(changes)==6 and set(changes)=={"A\t"+path for path in expected_paths},
         "launcher modifies paths outside the exact six branch-only additions")
    need(text("remote", "get-url", "origin") in {ORIGIN, ORIGIN.removesuffix(".git")}, "unexpected source origin")
    need(text("status", "--porcelain") == "", "launcher checkout is not clean")


def import_exact(lock, location, evidence_location):
    verify_launcher_event()
    validate_lock(lock);validate_trial(lock)
    fetch_exact(BASE)
    identity(lock["base"])
    for owner in EVIDENCE:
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
    # Restore all three exact trial-only increments separately. The complete
    # full site remains the exact independently reviewed d3e source, because
    # these later files are not part of the production/runtime asset build.
    trial=lock["trial"];fetch_exact(TRIAL_OWNER["sha"]);identity(TRIAL_OWNER)
    fetch_exact(CORRECTED_MANIFEST_OWNER["sha"]);identity(CORRECTED_MANIFEST_OWNER)
    for manifest in trial["manifests"]:
        verified_blob((CORRECTED_MANIFEST_OWNER if manifest["owner"]=="corrected_manifest" else TRIAL_OWNER)["sha"],manifest)
    for bundle in trial["bundles"]:
        dest=location/bundle["name"]
        reassemble(bundle,lambda part:verified_blob(TRIAL_OWNER["sha"],part),dest);header(dest,bundle)
        git("bundle","verify",dest)
        expected=bundle["head"]+" "+bundle["ref"]
        need(text("bundle","list-heads",dest)==expected and text("bundle","unbundle",dest)==expected,"trial bundle ref mismatch")
    need(text("rev-list","--reverse","--ancestry-path",TARGET+".."+TRIAL_TARGET).splitlines()==[x["sha"] for x in trial["chain"]],"trial chain mismatch")
    for record in trial["chain"]:identity(record)
    need(text("rev-parse",TRIAL_TARGET+"^{tree}")==TRIAL_TREE,"exact trial tree mismatch")
    changed=set(text("diff","--name-only",TARGET,TRIAL_TARGET).splitlines())
    need(changed=={x["path"] for x in trial["files"]},"trial changed default/source runtime")
    for record in trial["files"]:verified_blob(TRIAL_TARGET,record)
    launcher=Path(__file__).parent
    (launcher/"helper.py").write_bytes(verified_blob(TRIAL_TARGET,next(x for x in trial["files"] if x["path"].endswith("/helper.py"))))
    # Change the disposable local checkout only, not any repository ref.
    git("checkout", "--detach", TARGET)
    need(text("rev-parse", "HEAD") == TARGET and text("rev-parse", "HEAD^{tree}") == TARGET_TREE, "checkout identity mismatch")
    need(text("status", "--porcelain") == "", "candidate checkout is not clean")
    evidence_location.mkdir(parents=True, exist_ok=True)
    (evidence_location / "exact-import.json").write_text(json.dumps({
        "base": lock["base"], "launcherParent":lock["launcher_parent"], "evidence": lock["evidence"], "target": lock["target"],
        "chain": lock["chain"], "bundle_sha256": [bundle["sha256"] for bundle in lock["bundles"]],
        "trial":trial
    }, indent=2) + "\n")
    print("PASS nineteen immutable bundles, all fifty locked pieces and fifty-three exact successor commit/tree/parent identities including separate trial. Local detached checkout only.", flush=True)

def logged(evidence_location, name, *command):
    print("+", *command, flush=True)
    with (evidence_location / (name + ".log")).open("w") as log:
        process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
        for line in process.stdout:
            print(line, end="", flush=True)
            log.write(line)
            log.flush()
        need(process.wait() == 0, name + " failed; experiment is not qualified")

def source_provenance(lock, evidence_location, keep_preview=False):
    """Verify exact source/build locks before constructing actual guest."""
    for record in lock["inputs"]:
        verified_blob(TARGET, record)
        data = Path(record["path"]).read_bytes()
        need(len(data) == record["size"] and sha(data) == record["sha256"] and blob_hash(data) == record["blob"],
             "checked out locked input/source changed: " + record["path"])
    (evidence_location / "locked-inputs.json").write_text(json.dumps(lock["inputs"], indent=2) + "\n")
    for group,rows in lock["mutable_files"].items():
        for record in rows:
            verified_blob(TARGET, record)
            data=Path(record["path"]).read_bytes()
            need(len(data)==record["size"] and sha(data)==record["sha256"] and blob_hash(data)==record["blob"],
                 "exact mutable source input changed: "+group+" "+record["path"])
    (evidence_location/"locked-mutable-files.json").write_text(json.dumps(lock["mutable_files"],indent=2)+"\n")
    for route,data in lock["trial"]["routes_data"].items():
        for name,expected_hash in data["sourceRows"]:
            path=Path("native")/name
            need(sha(path.read_bytes())==expected_hash and sha(git("show",TARGET+":"+path.as_posix()))==expected_hash,"locked private route/project source row changed")
    expected = lock["source_only"]
    with tempfile.TemporaryDirectory(prefix="native-offline-startup-source-only-") as temporary:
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
        if keep_preview:
            preview = Path(".build/site")
            need(not preview.exists(), "unexpected pre-existing generated site")
            preview.parent.mkdir(parents=True, exist_ok=True)
            shutil.copytree(site, preview)
    print("PASS exact reviewed source-only receipt and all checked source assets (not a guest)", flush=True)

def verify_site(expected, evidence_location, output):
    after = subprocess.check_output(["python3", ".github/scripts/pages_ci.py", "verify-site"], text=True,
                                    env={**os.environ, "EXPECTED_SITE": expected.removeprefix("site=")}).strip()
    need(after == expected, "site changed during experiment")
    (evidence_location / output).write_text(after + "\n")
    need(text("diff", "--name-only") == "", "tracked source changed during experiment")


def check_full_release(path):
    """Independent artifact inventory gate, not a substitute for site byte checks."""
    raw=path.read_bytes();release=json.loads(raw)
    need(isinstance(release,dict) and type(release.get("schema")) is int and release["schema"]==1 and
         release.get("commit")==TARGET and release.get("date")=="2026-12-07" and
         isinstance(release.get("id"),str) and re.fullmatch(r"[0-9a-f]{64}",release["id"]) and
         release["id"]!=SOURCE_ONLY_ID,"full release commit/identity mismatch or source-only identity")
    # Mirror the pinned shared release-contract's canonical relative grammar,
    # reserve its generated root/namespace paths, and retain the independent
    # pages_ci site verifier's POSIX canonicality constraints. This raw gate
    # only has the manifest, not the full site; actual byte checks remain in
    # the built site's before/after fingerprint verification.
    files=release.get("files")
    max_safe=9007199254740991
    need(isinstance(files,list) and 258<len(files)<=10000,"invalid full release inventory count")
    paths=set();total=0
    for item in files:
        need(isinstance(item,dict) and isinstance(item.get("path"),str) and
             type(item.get("bytes")) is int and 0<=item["bytes"]<=max_safe and
             isinstance(item.get("sha256"),str) and re.fullmatch(r"[0-9a-f]{64}",item["sha256"]),
             "invalid full release asset record")
        name=item["path"];posix=PurePosixPath(name)
        need(re.fullmatch(r"(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_.-]+",name) and
             not posix.is_absolute() and all(part not in (".","..") for part in name.split("/")) and
             posix.as_posix()==name and name not in paths and name not in ("release.json","sw.js","releases") and
             not name.startswith("releases/"),"noncanonical, reserved or duplicate full release asset path")
        paths.add(name);total+=item["bytes"]
        need(total<=max_safe,"unsafe full release total byte count")
    # A real site cannot have a file and its child path coexist.
    for name in paths:
        need(not any(parent.as_posix() in paths for parent in PurePosixPath(name).parents if parent.as_posix()!="."),
             "contradictory full release file/directory path")
    need(type(release.get("bytes")) is int and 56769502<release["bytes"]<=max_safe and total==release["bytes"] and
         "index.html" in paths,"actual full guest release assets or exact total missing")
    # The independently pinned exact source-only release provides a trusted
    # path inventory. Full-site HTML may differ after build-ID substitution;
    # this checks presence, not equality of all asset bytes. The actual site
    # fingerprint remains the separate byte-integrity gate.
    source_raw=path.with_name("source-only-release.json").read_bytes()
    need(sha(source_raw)==SOURCE_ONLY_RECEIPT,"exact source-only inventory receipt changed")
    source=json.loads(source_raw)
    need(source.get("id")==SOURCE_ONLY_ID and source.get("commit")==TARGET and
         source.get("date")=="2026-12-07" and source.get("bytes")==56769502 and
         isinstance(source.get("files"),list) and len(source["files"])==258,
         "exact source-only inventory identity mismatch")
    source_paths={row["path"] for row in source["files"]}
    need(len(source_paths)==258 and source_paths<=paths,"full release omitted exact source-only asset paths")
    extras=paths-source_paths
    # Names derived from the pinned tools/local-linux/build.py recipe and
    # split-image.py. Only those fixed notice/runtime assets and its
    # canonical contiguous guest chunks can be added to the source-only site.
    notices={"linux/notices/"+name for name in (
        "assets.json","packages.tsv","rebuild.sh","init","newc.py","lz4-legacy.py",
        "split-image.py","export_file","upload_worker.py","native_example_worker.py",
        "work_archive.py","support.py","build.py","fetch-and-build-seabios.sh",
        "seabios.config","seabios-debug.config","COPYING.LESSER","SOURCES.md")}
    runtime={"linux/runtime/"+name for name in (
        "libv86.mjs","v86.wasm","v86-LICENSE.txt","seabios.bin","vgabios.bin",
        "vmlinuz-virt","COPYING.LESSER","parts.json","image.json")}
    chunks={}
    for name in extras-notices-runtime:
        match=re.fullmatch(r"linux/runtime/guest-([0-9]{2,})\.bin",name)
        need(match is not None,"foreign full release generated asset path")
        index=int(match[1])
        need(name=="linux/runtime/guest-"+f"{index:02d}"+".bin" and index not in chunks,
             "noncanonical or duplicate guest chunk index")
        chunks[index]=name
    need((notices|runtime)<=extras and chunks and sorted(chunks)==list(range(len(chunks))),
         "missing exact generated notice/runtime assets or noncontiguous guest chunks")
    by_path={item["path"]:item for item in files}
    block=16*1024**2
    need(all(by_path[chunks[index]]["bytes"]==block for index in range(len(chunks)-1)) and
         0<by_path[chunks[len(chunks)-1]]["bytes"]<=block and
         all(by_path[name]["bytes"]>0 for name in notices|runtime),
         "guest chunk sizes or fixed generated assets contradict the split/build recipe")
    return sha(raw),release["id"],len(files),release["bytes"]




# The trial oracle is independent of the uploaded driver: no guest-declared
# "PASS", mere completion marker or timing-only record qualifies evidence.
import base64, posixpath, zlib
def canonical(value):return json.dumps(value,sort_keys=True,separators=(",",":"),ensure_ascii=True).encode()
def hex64(x):return isinstance(x,str) and re.fullmatch(r"[0-9a-f]{64}",x) is not None
def stamp(x):
    need(isinstance(x,str) and re.fullmatch(r"[1-9][0-9]{0,19}",x),"invalid guest monotonic stamp")
    return int(x)
def validate_trial(lock):
    t=lock["trial"]
    need(t["owner"]==TRIAL_OWNER and t["corrected_manifest_owner"]==CORRECTED_MANIFEST_OWNER and t["target"]["sha"]==TRIAL_TARGET and t["target"]["tree"]==TRIAL_TREE and
         t["routes"]==TRIAL_ROUTES and set(t["routes_data"])==set(TRIAL_ROUTES),"trial owner/target/route scope differs")
    need(len(t["chain"])==len(t["bundles"])==len(t["manifests"])==3 and len(t["files"])==4,"trial exact inventory mismatch")
    previous=TARGET
    for c,b in zip(t["chain"],t["bundles"]):
        need(c["parent"]==b["prerequisite"]==previous and b["head"]==c["sha"] and len(b["parts"])==1,"trial exact sequential chain mismatch")
        previous=c["sha"]
    need(previous==TRIAL_TARGET and t["chain"][-1]==t["target"],"trial chain not exact")
    need([x["head"] for x in t["bundles"]]==["9c7d7485667d06c3be64fc3b4dede00dcf0dd313","00a883d255236fb26eaef8cae13d38e923d9b683",TRIAL_TARGET] and
         [x["sha256"] for x in t["bundles"]]==["eed67254989b9fbbb88de0cb51c6296c6dc655f6eeb6fb99209566cf287fbb1b","20e59239952690d54ea45f0e0e7fedc1e53e09fd842adb5e2ca66746a1f1dc60","4f5e457f78d763e23211ba3e4701fe43d117a64d5e7769c3a34d83d2344693ac"],"wrong exact trial bundle pins")
    need([m["owner"] for m in t["manifests"]]==["trial","corrected_manifest","trial"] and t["manifests"][1]["blob"]=="f03f3148b6f09b270c981aa99a7a330a910ac11e" and
         t["source_bundle"]=={"files":1520,"bytes":1877344,"sha256":"ce1251ee9774420a5dce726cce7afaa9363395a63ffa5373934c01720e0cbfbb"},"exact manifest/source archive lock mismatch")
    need([c["id"] for c in t["cases"]]==TRIAL_ROUTES,"trial exact case scope differs")
    for route,data in t["routes_data"].items():
        need(data["manifestSha256"]==CAPACITY_PINS[route]["manifestSha256"] and len(data["sources"])==17 and len(set(data["sources"]))==17 and
             data["sources"][0]==f"native/examples/{route}/main.c" and all(x.startswith(f"native/examples/{route}/") for x in data["sources"]) and
             all(hex64(data[k]) for k in ("inputSha256","inputSha256ForRun","negativeSourceSha256")) and data["scope"]=="origin-served-external-blocked-fresh-browser-linux","bad exact trial native scope")
        rows=data["sourceRows"]
        need(len(rows)==116 and [r[0] for r in rows]==sorted({r[0] for r in rows}) and
             all(len(r)==2 and re.fullmatch(r"(?:projects/tinydb|examples/"+route+r")/[A-Za-z0-9_./-]+",r[0]) and ".." not in r[0] and hex64(r[1]) for r in rows) and
             sha(canonical(rows))==data["inputSha256"],"exact locked source row inventory differs")
def raw_bytes(x):
    need(isinstance(x,dict) and set(x)=={"b64"} and isinstance(x["b64"],str),"invalid raw stream")
    data=base64.b64decode(x["b64"],validate=True)
    need(base64.b64encode(data).decode()==x["b64"] and len(data)<=65536,"noncanonical/oversized raw stream")
    return data
def raw_capture(x,exitcode=0,stdout=None,stderr=b""):
    need(isinstance(x,dict) and set(x)=={"exit","timedOut","cancelled","stdout","stderr","stdoutTruncated","stderrTruncated"} and
         type(x["exit"]) is int and (exitcode is None or x["exit"]==exitcode) and all(x[key] is False for key in ("timedOut","cancelled","stdoutTruncated","stderrTruncated")),"incomplete/contradictory raw capture")
    out,err=raw_bytes(x["stdout"]),raw_bytes(x["stderr"])
    need((stdout is None or out==stdout) and (stderr is None or err==stderr),"actual raw output mismatch")
    return out,err
RECORD_ORDER=["guest","session","unadmitted","cold","admission","warm-shadow","warm","compile-negative","stale","identity-negative","cross-route","dependency-negative","subprocesses","identity-processes","toolchain-detail","dependency-detail","new-session","cleanup"]
PHASES=["unadmitted","cold","warm-shadow","warm","compile-negative","stale","identity-negative","cross-route","dependency-negative","new-session"]
def parse_transcript(transcript,nonce):
    need(re.fullmatch(r"[0-9a-f]{32}",nonce) is not None and len(transcript)<=1024*1024,"invalid raw guest scope")
    lines=re.sub(r"\r+\n","\n",transcript).split("\n")
    begin="COMPANION_TRIAL_BEGIN_"+nonce;end="COMPANION_TRIAL_EXIT_"+nonce+":"
    starts=[i for i,x in enumerate(lines) if x==begin];ends=[i for i,x in enumerate(lines) if x.startswith(end)]
    need(len(starts)==len(ends)==1 and starts[0]<ends[0]<len(lines)-1 and lines[ends[0]]==end+"0","missing/failed/duplicate exact actual terminal frame")
    chunks={};progress={p:[] for p in PHASES};last=None;phase_index=-1;last_time=0
    record_index=0
    for line in lines[starts[0]+1:ends[0]]:
        if not line:continue
        if line.startswith("TRIAL_PROGRESS "):
            m=re.fullmatch(r"TRIAL_PROGRESS ([0-9a-f]{32}) ([a-z-]+) ([1-9][0-9]{0,19}) ([A-Za-z0-9_./ -]+)",line)
            need(m is not None and m[1]==nonce and m[2] in progress,"foreign/malformed progress")
            p,t,stage=m[2],int(m[3]),m[4]
            need(t>=last_time,"reversed guest monotonic progress");last_time=t
            if not progress[p]:
                predecessor={"unadmitted":"session","cold":"unadmitted","warm-shadow":"admission","warm":"warm-shadow","compile-negative":"warm",
                             "stale":"compile-negative","identity-negative":"stale","cross-route":"identity-negative","dependency-negative":"cross-route","new-session":"dependency-detail"}[p]
                need(PHASES.index(p)==phase_index+1 and stage=="request-begin" and last==predecessor and
                     len(chunks[last][1])==chunks[last][0],"out-of-order actual phase start or missing preceding raw record");phase_index+=1
            else:need(PHASES[phase_index]==p and progress[p][-1][1]!="request-end","reordered/duplicate progress")
            progress[p].append((t,stage))
        elif line.startswith("TRIAL_RECORD "):
            m=re.fullmatch(r"TRIAL_RECORD ([0-9a-f]{32}) ([a-z-]+) zlib ([1-9][0-9]*)/([1-9][0-9]*) ([A-Za-z0-9+/=]+)",line)
            need(m is not None and m[1]==nonce and m[2] in RECORD_ORDER and len(m[5])<=960,"foreign/malformed trial record")
            kind=m[2];i,total=int(m[3]),int(m[4])
            need(0<i<=total<=1024 and (i==total or len(m[5])==960),"bad record chunk bounds")
            if kind not in chunks:
                need(i==1 and record_index<len(RECORD_ORDER) and kind==RECORD_ORDER[record_index],"missing or reordered raw trial records")
                if last is not None:need(len(chunks[last][1])==chunks[last][0],"truncated preceding trial record")
                if kind in PHASES:need(progress[kind] and progress[kind][-1][1]=="request-end","phase result appeared before actual completion")
                chunks[kind]=[total,[]];record_index+=1;last=kind
            need(last==kind and chunks[kind][0]==total and len(chunks[kind][1])+1==i,"duplicate/interleaved trial chunks")
            chunks[kind][1].append(m[5])
        else:raise RuntimeError("unexpected actual framed terminal content")
    need(list(chunks)==RECORD_ORDER and phase_index==len(PHASES)-1,"raw trial record/phase coverage incomplete")
    records={}
    for key,(total,parts) in chunks.items():
        need(len(parts)==total,"truncated trial record")
        joined="".join(parts);compressed=base64.b64decode(joined,validate=True)
        need(base64.b64encode(compressed).decode()==joined,"noncanonical record encoding")
        decoder=zlib.decompressobj();raw=decoder.decompress(compressed,1024*1024+1)
        need(len(raw)<=1024*1024 and decoder.eof and not decoder.unused_data and not decoder.unconsumed_tail,"invalid, trailing or oversized compressed raw record")
        def unique(pairs):
            result={}
            for k,v in pairs:
                need(k not in result,"duplicate JSON field");result[k]=v
            return result
        records[key]=json.loads(raw,object_pairs_hook=unique)
    for phase in PHASES:
        x=records[phase];need(set(x)=={"startNs","finishNs","value"},"bad request record")
        start,finish=stamp(x["startNs"]),stamp(x["finishNs"])
        seq=progress[phase]
        need(start<=seq[0][0]<=seq[-1][0] and seq[0][1]=="request-begin" and seq[-1][1]=="request-end" and
             seq[-2][0]<=seq[-1][0] and start<finish<=seq[-1][0] and finish-start<=(725 if phase in ("cold","warm-shadow") else 365)*1_000_000_000,"bad actual request monotonic duration")
        need(all(start<=t<=finish for t,_ in seq[1:-1]),"phase progress outside actual request")
    need(all(stamp(records[a]["finishNs"])<=stamp(records[b]["startNs"]) for a,b in zip(PHASES,PHASES[1:])),"overlapping serial actual requests")
    return records,progress
def expected_variant(lock,route,mode):
    row=next(x for x in lock["host_variants"] if x["example"]==route and x["variant"]==mode)
    need(row["build"] is True and row["exit"]==0,"bad fixed literal expected variant")
    return row
def positive(lock,route,result,phase,progress):
    flags=lock["trial"]["routes_data"][route]["flags"];data=lock["trial"]["routes_data"][route]
    mode="starter" if phase=="cold" else "current";variant=expected_variant(lock,route,"starter" if phase=="cold" else "edited")
    v=result["value"];reference=phase!="warm";cold=phase=="cold"
    need(v["route"]==route and v["mode"]==mode and v["status"]=="ran" and v["sourceSha256"]==variant["sourceSha256"] and
         v["selectedFresh"] is True and v["currentReferenceVerified"] is reference and v["shadowVerified"] is cold and
         type(v["cacheHits"]) is int and v["cacheHits"]==(0 if cold else 16) and type(v["physicalCompanionCompiles"]) is int and
         v["physicalCompanionCompiles"]==(16 if cold else 0) and hex64(v["binarySha256"]),"wrong actual route/source/compile/reference identity")
    raw_capture(v["run"],0,variant["stdout"].encode())
    keys=v["companionKeys"]
    need(len(keys)==16 and [k["source"] for k in keys]==data["sources"][1:] and len({k["key"] for k in keys})==16,"missing actual complete ordered dependency identity")
    for k in keys:
        need(set(k)=={"key","source","dependencySha256","dependencyCount","preprocessedSha256","toolchainSha256"} and
             all(hex64(k[x]) for x in ("key","dependencySha256","preprocessedSha256","toolchainSha256")) and
             type(k["dependencyCount"]) is int and k["dependencyCount"]>1,"invalid actual dependency/toolchain receipt")
    tool={k["toolchainSha256"] for k in keys};need(len(tool)==1,"contradictory actual toolchain identity")
    # Actual measured chronological stage ledger including all fresh passes.
    expected=[]
    def identities(name):
        expected.append(("toolchain-identity",name))
        expected.extend((f"preprocess-companion {i}/16",name) for i in range(1,17))
    identities("initial")
    if cold:
        expected.extend((f"compile-companion {i}/16",None) for i in range(1,17));identities("post-companions")
    expected.append(("compile-selected",None));identities("pre-link");expected.extend((x,None) for x in ("fresh-link","fresh-program"))
    if reference:
        expected.extend((x,None) for x in ("original-shadow-compile","original-shadow-program"));identities("post-shadow")
    stages=v["stages"]
    need([(x["stage"],x.get("phase")) for x in stages]==expected,"actual measured stage order/inventory differs")
    for s,(stage,p) in zip(stages,expected):
        # Helper stage cap applies to the owned command; a small separate
        # readback/drain/cleanup allowance is only for elapsed observation.
        cap=60 if stage=="toolchain-identity" else 360 if stage.startswith("preprocess-companion") else 45 if stage.startswith("compile-") else 360 if stage=="original-shadow-compile" else 30
        need(0<stamp(s["elapsedNs"])<=(cap+5)*1_000_000_000,"impossible actual measured stage duration")
        if p:
            if stage=="toolchain-identity":need(s["toolchainSha256"] in tool,"fresh toolchain phase mismatch")
            else:
                i=int(stage.split()[1].split("/")[0])-1;k=keys[i]
                need(all(s[x]==k[x] for x in ("source","dependencyCount","preprocessedSha256")),"fresh measured dependency stage mismatch")
        else:need(type(s["exit"]) is int and s["exit"]==0 and s["timedOut"] is False and s["cancelled"] is False,"failed actual measured compile/link/run")
    need(sum(stamp(s["elapsedNs"]) for s in stages)<=stamp(result["finishNs"])-stamp(result["startNs"]),"overlapping/excess actual measured stage durations")
    # Progress occurs before actual operations, not after fabricated summary.
    expected_progress=["request-begin","prepare-private-source"]
    for stage,p in expected:
        expected_progress.append("preprocess-companion "+data["sources"][int(stage.split()[1].split("/")[0])] if p and stage.startswith("preprocess-companion ") else stage)
    expected_progress.append("request-end")
    need([x[1] for x in progress]==expected_progress,"actual guest progress coverage differs")
    return v

def query_detail(row,argv,raw_required=True):
    need(0<stamp(row["finishNs"])-stamp(row["startNs"])<=(25 if "-E" in argv else 65)*1_000_000_000,"impossible actual identity subprocess elapsed")
    need(row["argv"]==argv and type(row["exit"]) is int and row["exit"]==0 and
         all(row[k] is False for k in ("timedOut","cancelled","stdoutTruncated","stderrTruncated")) and
         row["stderrSha256"]==sha(b"") and hex64(row["stdoutSha256"]),"incomplete actual identity subprocess")
    if raw_required:
        out=raw_bytes(row["stdout"]);need(sha(out)==row["stdoutSha256"],"actual identity query bytes/hash differ");return out
    need("stdout" not in row,"unexpected oversized query bytes")
    return row["stdoutSha256"]

def exact_identity_details(rec,data,session,keys,route,cold_progress):
    t=rec["toolchain-detail"];reads=t["readbacks"];queries=t["queries"];cwd=session["path"]+"/"+route
    windows={stage:stamp for stamp,stage in reversed(cold_progress) if stage=="toolchain-identity" or stage.startswith("preprocess-companion ") or stage=="compile-companion 1/16"}
    prior=windows["toolchain-identity"]
    for q in queries:
        start,finish=stamp(q["startNs"]),stamp(q["finishNs"])
        need(prior<=start<finish<=windows["preprocess-companion "+data["sources"][1]],"actual toolchain query overlap or outside initial identity stage")
        prior=finish
    need(t["cwd"]==cwd and t["guestContext"]==rec["guest"]["contextSha256"] and t["platform"]==rec["guest"]["uname"] and
         hex64(t["environment"]) and len(reads)>=8 and len(queries)==13,"missing complete actual toolchain details")
    need(all(set(r)=={"path","resolved","sha256"} and r["path"].startswith("/") and r["resolved"].startswith("/") and hex64(r["sha256"]) for r in reads),"malformed actual toolchain file readback")
    tools=[[r["path"],r["resolved"],r["sha256"]] for r in reads[:5]]
    need(tools[0][1]==session["gccPath"],"actual compiler readback differs")
    for n,component in enumerate(("cc1","as","collect2","ld"),1):
        value=query_detail(queries[n-1],["gcc","-print-prog-name="+component]).decode().strip()
        need(re.fullmatch(r"[A-Za-z0-9_./+@-]+",value) and (tools[n][0]==value if value.startswith("/") else Path(tools[n][0]).name==value),"actual GCC component resolution differs")
    loader=[reads[5]["path"],reads[5]["resolved"],reads[5]["sha256"]]
    offset=6;dependencies=[]
    for i,(_,tool,_) in enumerate(tools):
        out=query_detail(queries[4+i],[loader[0],tool]);rows=[]
        for line in out.decode().splitlines():
            line=line.strip()
            if not line or re.fullmatch(r"linux-(?:gate|vdso)\.so\.1\s+\(0x[0-9a-fA-F]+\)",line):continue
            match=re.fullmatch(r"(?:(?:[A-Za-z0-9_+.-]+)\s+=>\s+)?(/[A-Za-z0-9_./+@-]+) \(0x[0-9a-fA-F]+\)",line)
            need(match is not None and offset<len(reads) and reads[offset]["path"]==match[1],"actual loader dependency rows differ")
            rows.append([match[1],reads[offset]["resolved"],reads[offset]["sha256"]]);offset+=1
        need(rows,"missing actual compiler dynamic libraries");dependencies.append([tool,rows])
    target=query_detail(queries[9],["gcc","-dumpmachine"]).decode().strip()
    version=query_detail(queries[10],["gcc","--version"]);specs=query_detail(queries[11],["gcc","-dumpspecs"],False);search=query_detail(queries[12],["gcc","-print-search-dirs"],False)
    need(offset+2==len(reads) and reads[offset]["path"]=="/etc/os-release" and reads[offset]["sha256"]==sha(rec["guest"]["osRelease"].encode()) and
         reads[offset+1]["path"]=="/proc/version" and reads[offset+1]["sha256"]==rec["guest"]["kernelSha256"],"actual OS/kernel readback differs")
    identity={"tools":tools,"libraries":dependencies,"loader":loader,"target":target,"version":sha(version),"specs":specs,"search":search,
              "environment":t["environment"],"cwd":cwd,"guestContext":t["guestContext"],"platform":t["platform"],"osRelease":reads[offset]["sha256"],"kernel":reads[offset+1]["sha256"]}
    tool=sha(canonical(identity))
    need(t["identity"]==tool and all(k["toolchainSha256"]==tool for k in keys),"actual complete toolchain identity digest contradicts raw readbacks")
    details=rec["dependency-detail"]
    route_identity=sha(canonical({"route":route,"manifest":data["manifestSha256"],"immutableInputs":data["inputSha256"],"cwd":cwd}))
    need(len(details)==16,"missing actual complete companion dependency pass")
    for i,(detail,key) in enumerate(zip(details,keys)):
        source=data["sources"][i+1]
        need(detail["source"]==source and detail["cwd"]==cwd and detail["flags"]==data["flags"] and detail["routeIdentity"]==route_identity and
             detail["toolchain"]==tool and detail["identity"]==key and len(detail["queries"])==1,"actual dependency scope mismatch")
        q=detail["queries"][0];later="preprocess-companion "+data["sources"][i+2] if i<15 else "compile-companion 1/16"
        need(windows["preprocess-companion "+source]<=stamp(q["startNs"])<stamp(q["finishNs"])<=windows[later],"actual preprocessing subprocess outside initial ordered stage")
        dep=cwd+"/identity.d";preprocessed=query_detail(q,["gcc",*data["flags"],"-Wdate-time","-E","-MD","-MF",dep,"-MT","foundry-deps",source],False)
        rows=detail["readbacks"];need(len(rows)>1 and rows[0]["path"]==rows[0]["resolved"]==dep,"actual dependency file missing")
        raw=raw_bytes(rows[0]["bytes"]);need(sha(raw)==rows[0]["sha256"],"actual dependency file bytes/hash differ")
        text=raw.decode().replace("\\\n"," ")
        need(text.startswith("foundry-deps:"),"actual complete dependency rule missing")
        names=text[len("foundry-deps:"):].split()
        need(len(names)==len(rows)-1==key["dependencyCount"] and names[0]==source and all(re.fullmatch(r"[A-Za-z0-9_./+@-]+",n) for n in names),"actual ordered dependency names differ")
        records=[]
        for name,row in zip(names,rows[1:]):
            want=str(Path(name) if name.startswith("/") else Path(cwd)/name)
            need(set(row)=={"path","resolved","sha256"} and row["path"]==want and row["resolved"].startswith("/") and hex64(row["sha256"]),"actual dependency path/byte readback differs")
            resolved=row["resolved"]
            if resolved.startswith(cwd+"/native/"):
                relative=resolved[len(cwd+"/native/"):]
                source_map=dict(data["sourceRows"])
                need(resolved==posixpath.normpath(want) and relative in source_map and row["sha256"]==source_map[relative],"actual private source dependency contradicts locked source bytes/path")
            else:
                need(name.startswith("/") and not resolved.startswith(cwd+"/") and not resolved.startswith("/tmp/native-companion-trial-"),"foreign private dependency path")
            records.append([name,resolved,row["sha256"]])
        key_detail={"routeIdentity":route_identity,"toolchain":tool,"cwd":cwd,"source":source,"flags":data["flags"],"preprocessedSha256":preprocessed,"dependencies":records}
        need(key["key"]==sha(canonical(key_detail)) and key["dependencySha256"]==sha(canonical(records)) and key["preprocessedSha256"]==preprocessed,"actual complete dependency/preprocessor digest contradicts raw readbacks")
    return {"toolchain":tool,"target":target,"versionSha256":sha(version),"dependencyReads":sum(len(x["readbacks"])-1 for x in details)}
def validate_source_bundle(lock,path,assets):
    bundle=lock["trial"]["source_bundle"];source_log=(path/"source-bundle.log").read_text().splitlines()
    need(source_log==[f'PASS browser Linux bundle: {bundle["files"]} files, {bundle["bytes"]} bytes, reproducible and source-only'],"missing exact source-only archive reproducibility raw PASS")
    for name in ("c-foundry-browser.tar.gz","c-foundry-browser-manifest.json","browser-linux-sources.json","native-example-cases.json"):
        record=next(r for r in lock["inputs"] if r["path"]=="dist/assets/"+name)
        actual=assets["assets/"+name]
        need(actual["bytes"]==record["size"] and actual["sha256"]==record["sha256"],"full site source bundle/index differs from exact input")

def validate_runtime_receipts(path,assets):
    # Pinned actual local-linux build.py writes image.json from exact sorted
    # runtime files before adding image.json itself. split-image.py fixes 16MiB
    # chunks; c memory is exactly1024MiB. Compare cross-record identities to
    # full release and actual raw build output rather than a hash-only claim.
    image=json.loads((path/"runtime-image.json").read_bytes());parts=json.loads((path/"runtime-parts.json").read_bytes())
    names=sorted(n.removeprefix("linux/runtime/") for n in assets if n.startswith("linux/runtime/") and n!="linux/runtime/image.json")
    need(set(image)=={"id","format","go_version","bytes","memory_mib","files"} and image["format"]=="v86-initramfs-v1" and image["go_version"] is None and
         type(image["memory_mib"]) is int and image["memory_mib"]==1024 and type(image["bytes"]) is int,"invalid actual C runtime image metadata")
    expected=[{"path":name,"sha256":assets["linux/runtime/"+name]["sha256"],"bytes":assets["linux/runtime/"+name]["bytes"]} for name in names]
    need(image["files"]==expected and all(type(r["bytes"]) is int and r["bytes"]>0 and hex64(r["sha256"]) for r in image["files"]) and
         image["bytes"]==sum(r["bytes"] for r in expected) and image["id"]==sha(json.dumps(expected,sort_keys=True).encode()),"actual image identity/inventory differs from full runtime release")
    chunks=sorted((n for n in names if re.fullmatch(r"guest-[0-9]{2,}\.bin",n)),key=lambda n:int(n[6:-4]))
    need(chunks==[f"guest-{i:02d}.bin" for i in range(len(chunks))] and chunks and set(parts)=={"parts","bytes","memory_mib"} and parts["parts"]==chunks and
         type(parts["memory_mib"]) is int and parts["memory_mib"]==1024 and type(parts["bytes"]) is int and
         parts["bytes"]==sum(assets["linux/runtime/"+n]["bytes"] for n in chunks) and
         all(assets["linux/runtime/"+n]["bytes"]==16*1024**2 for n in chunks[:-1]) and 0<assets["linux/runtime/"+chunks[-1]]["bytes"]<=16*1024**2,"actual parts/chunk identity mismatch")
    builds=[line for line in (path/"build-full-guest.log").read_text().splitlines() if line.startswith("Built self-hosted c Linux ")]
    need(builds==["Built self-hosted c Linux "+image["id"]],"missing exact actual C guest image raw build identity")
    return image["id"]

def verify_lane(lock,path,route,driver_sha):
    need(route in TRIAL_ROUTES,"bad lane scope")
    need(path.is_dir() and not path.is_symlink() and not any((path/name).exists() for name in ("first-test-failure.txt","site-after-failure.txt")),"actual lane failure diagnostic or invalid artifact path")
    exact=json.loads((path/"exact-import.json").read_bytes())
    need(exact=={"base":lock["base"],"launcherParent":lock["launcher_parent"],"evidence":lock["evidence"],"target":lock["target"],
        "chain":lock["chain"],"bundle_sha256":[b["sha256"] for b in lock["bundles"]],"trial":lock["trial"]},"missing or contradictory exact source import receipt")
    need(json.loads((path/"locked-inputs.json").read_bytes())==lock["inputs"] and
         json.loads((path/"locked-mutable-files.json").read_bytes())==lock["mutable_files"] and
         (path/"source-only-site.txt").read_text().strip()=="site="+SOURCE_ONLY_SITE,"missing or contradictory exact build inputs receipt")
    full=check_full_release(path/"release.json")
    builds=[re.fullmatch(r"Built C Foundry: ([0-9]+) verified files, ([0-9]+\.[0-9]) MB\.",line) for line in (path/"build-full-guest.log").read_text().splitlines() if line.startswith("Built C Foundry: ")]
    need(len(builds)==1 and builds[0] is not None and int(builds[0].group(1))==full[2],"actual full-site build inventory mismatch")
    site=(path/"site-before.txt").read_text().strip();after=(path/"site-after.txt").read_text().strip()
    need(re.fullmatch(r"site=[0-9a-f]{64}",site) and after==site and site!="site="+SOURCE_ONLY_SITE and not (path/"first-test-failure.txt").exists(),"full site missing, changed or failed")
    raw_release=json.loads((path/"release.json").read_bytes());assets={x["path"]:x for x in raw_release["files"]}
    validate_source_bundle(lock,path,assets)
    validate_runtime_receipts(path,assets)
    need(all(sha((path/f"runtime-{name}.json").read_bytes())==assets[f"linux/runtime/{name}.json"]["sha256"] and
             len((path/f"runtime-{name}.json").read_bytes())==assets[f"linux/runtime/{name}.json"]["bytes"] for name in ("image","parts")),"actual guest image/parts not in exact full release")
    config_raw=(path/"config.json").read_bytes();config=json.loads(config_raw)
    nonce=config["nonce"]
    need(re.fullmatch(r"[0-9a-f]{32}",nonce) and config["route"]==route,"foreign config scope")
    context={"scope":"actual-origin-served-external-blocked-fresh-browser-linux-companion-trial","route":route,"nonce":nonce,"site":site,
             "source":TARGET,"trial":TRIAL_TARGET,"releaseId":full[1],"releaseSha256":full[0],
             "imageSha256":sha((path/"runtime-image.json").read_bytes()),"partsSha256":sha((path/"runtime-parts.json").read_bytes())}
    starter=expected_variant(lock,route,"starter");edited=expected_variant(lock,route,"edited");data=lock["trial"]["routes_data"][route]
    need(config=={"route":route,"nonce":nonce,"context":context,"contextSha256":sha(canonical(context)),
         "case":next(c for c in lock["trial"]["cases"] if c["id"]==route),"starterSha256":starter["sourceSha256"],"editedSha256":edited["sourceSha256"]},"wrong exact uploaded trial input/context")
    browser=json.loads((path/"browser-receipt.json").read_bytes())
    need(browser["nonce"]==nonce and browser["route"]==route and browser["scope"]==data["scope"] and type(browser["hostElapsedMs"]) is int and 0<browser["hostElapsedMs"]<=55*60*1000+5000 and type(browser["exit"]) is int and browser["exit"]==0 and browser["errors"]==[],"missing actual browser terminal completion")
    boot=json.loads((path/"boot.json").read_bytes())
    need(boot["diagnostics"]["ready"] is True and isinstance(boot["transcript"],str) and "LAB_READY" in boot["transcript"],"actual Browser Linux shell boot receipt missing")
    rec,progress=parse_transcript((path/"guest-transcript.txt").read_text(),nonce)
    g=rec["guest"];helper=next(x for x in lock["trial"]["files"] if x["path"].endswith("/helper.py"))
    need(g["route"]==route and g["context"]==context and g["contextSha256"]==config["contextSha256"] and
         g["helperSha256"]==helper["sha256"] and g["driverSha256"]==driver_sha and g["configSha256"]==sha(config_raw) and
         g["before"]==[data["inputSha256"]]*2 and g["manifestSha256"]==data["manifestSha256"] and
         g["starterSha256"]==starter["sourceSha256"] and g["editedSha256"]==edited["sourceSha256"] and
         "alpine" in g["osRelease"].lower() and isinstance(g["uname"],list) and len(g["uname"])==5 and g["uname"][0]=="Linux" and
         g["uname"][4] in ("i386","i486","i586","i686") and hex64(g["kernelSha256"]),"actual guest source/toolchain context not independently bound")
    return verify_trial_records(lock,route,rec,progress,nonce,site,full,starter,edited,data)
def process_window(progress,phase,stage,start,end):
    matches=[(i,t,seq[i+1][0]) for seq in (progress[phase],) for i,(t,name) in enumerate(seq[:-1])
             if name==stage and t<=start<end<=seq[i+1][0]]
    need(len(matches)==1,"actual subprocess outside/ambiguous exact progress stage window")
    return matches[0]

def verify_identity_processes(rec,progress,data,session,positive_results):
    detail_queries=rec["toolchain-detail"]["queries"];cwd=session["path"]+"/"+rec["guest"]["route"]
    rows=rec["identity-processes"];buckets={};last=0
    for row in rows:
        phase,stage,argv=row["phase"],row["stage"],row["argv"]
        need(phase in PHASES and (stage=="toolchain-identity" or stage.startswith("preprocess-companion ")) and row["cwd"]==cwd and
             (row.get("executable")==session["gccPath"] if argv[0]=="gcc" else "executable" not in row),"foreign actual fresh identity subprocess")
        start,end=stamp(row["startNs"]),stamp(row["finishNs"])
        need(last<=start<end,"overlapping/reversed serial identity subprocesses");last=end
        n,_,_=process_window(progress,phase,stage,start,end)
        buckets.setdefault((phase,n),[]).append(row)
    def loader_paths(out):
        result=[]
        for line in out.decode().splitlines():
            line=line.strip()
            if not line or re.fullmatch(r"linux-(?:gate|vdso)\.so\.1\s+\(0x[0-9a-fA-F]+\)",line):continue
            m=re.fullmatch(r"(?:(?:[A-Za-z0-9_+.-]+)\s+=>\s+)?(/[A-Za-z0-9_./+@-]+) \(0x[0-9a-fA-F]+\)",line)
            need(m is not None,"actual fresh loader library path ambiguous");result.append(m[1])
        need(result,"actual fresh dynamic dependency set missing")
        return result
    tool_order=[q["argv"] for q in detail_queries]
    expected_buckets=set();phase_queries=[]
    for phase in PHASES:
        occurrences=0;v=positive_results.get(phase)
        ledger=v["stages"] if v else rec[phase]["value"].get("stages",[])
        ledger_index=0
        for n,(at,stage) in enumerate(progress[phase][:-1]):
            if stage in ("request-begin","prepare-private-source"):continue
            current=None
            if ledger:
                need(ledger_index<len(ledger),"extra measured progress stage");current=ledger[ledger_index];ledger_index+=1
            if stage!="toolchain-identity" and not stage.startswith("preprocess-companion "):continue
            expected_buckets.add((phase,n));batch=buckets.get((phase,n),[])
            if stage=="toolchain-identity":
                occurrences+=1;need(len(batch)==13 and [r["argv"] for r in batch]==tool_order,"actual fresh toolchain query inventory differs")
                for i,(actual,prior) in enumerate(zip(batch,detail_queries)):
                    raw=i not in (11,12)
                    out=query_detail(actual,prior["argv"],raw)
                    previous=query_detail(prior,prior["argv"],raw)
                    if 4<=i<=8:need(loader_paths(out)==loader_paths(previous),"actual fresh dynamic compiler library identity changed")
                    else:need(out==previous,"actual fresh compiler query identity changed")
                    if i in (9,10):phase_queries.append((phase,actual))
                    if phase=="cold" and occurrences==1:
                        need({k:actual[k] for k in prior}==prior,"detailed initial actual toolchain query differs from all-phase identity receipt")
            else:
                source=stage.removeprefix("preprocess-companion ");need(source in data["sources"][1:] and len(batch)==1,"missing actual fresh GCC preprocessing")
                actual=batch[0];expected=["gcc",*data["flags"],"-Wdate-time","-E","-MD","-MF",cwd+"/identity.d","-MT","foundry-deps",source]
                pre=query_detail(actual,expected,False)
                if current is not None:need(pre==current["preprocessedSha256"],"actual measured preprocessing digest contradicts executed GCC")
                elif phase in ("identity-negative","dependency-negative") and (phase!="dependency-negative" or occurrences==1):
                    key=next(k for k in positive_results["cold"]["companionKeys"] if k["source"]==source);need(pre==key["preprocessedSha256"],"actual fresh negative initial companion preprocess differs")
                if phase=="cold" and occurrences==1:
                    prior=next(x for x in rec["dependency-detail"] if x["source"]==source)["queries"][0]
                    need({k:actual[k] for k in prior}==prior,"detailed dependency query differs from all-phase actual identity receipt")
            if current is not None:
                duration=sum(stamp(r["finishNs"])-stamp(r["startNs"]) for r in batch)
                need(duration<=stamp(current["elapsedNs"]),"actual measured identity stage shorter than owned subprocess intervals")
        if ledger:need(ledger_index==len(ledger),"missing measured progress stage")
    need(set(buckets)==expected_buckets,"foreign/missing actual fresh identity stage")
    observed=[(p,r) for p,r in [(row["phase"],row) for row in rec["subprocesses"]] if r["argv"] in (["gcc","-dumpmachine"],["gcc","--version"])]
    need(len(observed)==len(phase_queries),"actual duplicate toolchain observation coverage differs")
    for (p,a),(q,b) in zip(observed,phase_queries):
        need(p==q and a["argv"]==b["argv"] and a["startNs"]==b["startNs"] and a["finishNs"]==b["finishNs"] and
             sha(raw_bytes(a["capture"]["stdout"]))==b["stdoutSha256"],"actual fresh toolchain observation contradicts raw identity subprocess")
    return len(rows)

def object_row(row,path,cwd):
    need(isinstance(row,dict) and set(row)=={"path","resolved","bytes","sha256","magic","regular"} and row["path"]==path and
         row["resolved"]==cwd+"/"+path and row["regular"] is True and row["magic"]=="7f454c46" and
         type(row["bytes"]) is int and 0<row["bytes"]<=2*1024*1024 and hex64(row["sha256"]),"invalid actual regular ELF object readback")
    return {"bytes":row["bytes"],"sha256":row["sha256"]}

def verify_trial_records(lock,route,rec,progress,nonce,site,full,starter,edited,data):
    session=rec["session"];session_path=session["path"]
    need(re.fullmatch(r"/tmp/native-companion-trial-[A-Za-z0-9_-]+",session_path) and type(session["mode"]) is int and session["mode"]==0o700 and
         re.fullmatch(r"/[A-Za-z0-9_./+-]+gcc[A-Za-z0-9_.+-]*",session["gccPath"]) and stamp(session["createdNs"])<=stamp(rec["unadmitted"]["startNs"]),"invalid actual private guest trial session")
    cold,shadow,warm=[positive(lock,route,rec[p],p,progress[p]) for p in ("cold","warm-shadow","warm")]
    need(cold["companionKeys"]==shadow["companionKeys"]==warm["companionKeys"] and shadow["binarySha256"]==warm["binarySha256"] and shadow["run"]==warm["run"],"actual warm companion or fresh selected result differs")
    identity_detail=exact_identity_details(rec,data,session,cold["companionKeys"],route,progress["cold"])
    all_identity_queries=verify_identity_processes(rec,progress,data,session,{"cold":cold,"warm-shadow":shadow,"warm":warm})
    a=rec["admission"];admit=stamp(a["admittedNs"])
    need(stamp(rec["cold"]["startNs"])<=admit<=stamp(rec["cold"]["finishNs"]) and
         stamp(rec["dependency-negative"]["finishNs"])<admit+1800*10**9 and
         stamp(rec["dependency-negative"]["finishNs"])<stamp(session["createdNs"])+3600*10**9 and
         a["keyDigest"]==sha(canonical(cold["companionKeys"])) and a["shadowBinarySha256"]==cold["binarySha256"] and
         a["cacheKeys"]==["keys","objects"] and type(a["routeCount"]) is int and type(a["admissionCount"]) is int and
         a["routeCount"]==a["admissionCount"]==1 and a["requestTreeEmpty"] is True,"bad actual admission scope/lifetime")
    objects=a["objects"];need(len(objects)==16 and len(a["objectSha256"])==16 and
        a["objectSha256"]==[o["sha256"] for o in objects] and all(hex64(o["sha256"]) and type(o["bytes"]) is int and 0<o["bytes"]<=2*1024*1024 for o in objects) and
        sum(o["bytes"] for o in objects)<=16*1024*1024,"missing/bad immutable companion objects")
    # Independently verify actual subprocess argv, clean per-request execution,
    # actual raw original shadow and before/after executable bytes, not a
    # guest-asserted equivalent boolean alone.
    expected_commands={};expected_refs={}
    for p in ("cold","warm-shadow","warm","compile-negative","dependency-negative"):
        rows=[]
        if p=="cold":rows += [(f"compile-companion {i}/16",["gcc",*data["flags"],"-c",source,"-o",f"objects/{i}.o"]) for i,source in enumerate(data["sources"][1:],1)]
        rows.append(("compile-selected",["gcc",*data["flags"],"-c",data["sources"][0],"-o","objects/0.o"]))
        if p not in ("compile-negative","dependency-negative"):
            rows.extend([("fresh-link",["gcc",*data["flags"],*[f"objects/{i}.o" for i in range(17)],"-o","example"]),("fresh-program",[session_path+"/"+route+"/example"])])
        if p in ("cold","warm-shadow"):
            rows.extend([("original-shadow-compile",["gcc",*data["flags"],*data["sources"],"-o","example"]),("original-shadow-program",[session_path+"/"+route+"/example"])])
        expected_commands[p]=rows
    commands={p:[] for p in expected_commands};queries={p:[] for p in PHASES};last=0
    for row in rec["subprocesses"]:
        p=row["phase"];stage=row["stage"];argv=row["argv"]
        need(p in PHASES and p!="new-session" and isinstance(argv,list) and argv,"foreign subprocess row")
        t,end=stamp(row["startNs"]),stamp(row["finishNs"]);phase=rec[p]
        need(last<=t<end and stamp(phase["startNs"])<=t<end<=stamp(phase["finishNs"]),"overlapping/out-of-phase actual subprocess")
        last=end
        _,window_start,window_end=process_window(progress,p,stage,t,end)
        if argv[0]=="gcc":
            need(row["executable"]==session["gccPath"] and row["cwd"]==session_path+"/"+route,"actual GCC path/cwd identity mismatch")
        if argv in (["gcc","--version"],["gcc","-dumpmachine"]):
            out,_=raw_capture(row["capture"]);need(stage=="toolchain-identity" and out,"missing actual toolchain query")
            if argv==["gcc","-dumpmachine"]:need(re.fullmatch(rb"i[3-6]86-[A-Za-z0-9_.-]*linux-musl[A-Za-z0-9_.-]*\n?",out),"actual compiler target is not x86 musl")
            if p=="cold" and len(queries[p])<2:
                detail=rec["toolchain-detail"]["queries"][9 if argv[1]=="-dumpmachine" else 10]
                need(detail["startNs"]==row["startNs"] and detail["finishNs"]==row["finishNs"] and detail["stdoutSha256"]==sha(out),"detailed toolchain raw subprocess contradicts observed command")
            queries[p].append((argv[1],out));continue
        need(p in expected_commands,"unexpected actual compiler/program in rejected request")
        commands[p].append(row)
        # Exact measured compile/link/program stages bind to the same actual
        # ordered subprocess interval, not just a plausible total.
        result={"cold":cold,"warm-shadow":shadow,"warm":warm,"compile-negative":rec["compile-negative"]["value"]}.get(p)
        if result is not None:
            measured=[x for x in result["stages"] if x["stage"]==stage and "phase" not in x]
            need(len(measured)==1 and end-t<=stamp(measured[0]["elapsedNs"])<=window_end-window_start,"measured actual compile/link/program duration contradicts raw process/progress window")
        if argv[0]!="gcc":
            src=starter if p=="cold" else edited;result={"cold":cold,"warm-shadow":shadow,"warm":warm}[p]
            need(row["cwd"]==session_path+"/"+route+"/run" and row["inputSha256"]==data["inputSha256ForRun"] and
                 row["beforeSha256"]==row["afterSha256"]==result["binarySha256"] and row["capture"]==result["run"],"actual fresh split/reference executable or raw run mismatch")
            raw_capture(row["capture"],0,src["stdout"].encode())
        elif p=="compile-negative":
            out,err=raw_capture(row["capture"],None,b"",None);need(row["capture"]["exit"]!=0 and b"intentional_trial_selected_failure" in err,"actual selected error not observed")
        else:raw_capture(row["capture"],0,b"")
    for p,want in expected_commands.items():
        need([(r["stage"],r["argv"]) for r in commands[p]]==want,"missing/reordered actual compiler/program subprocesses for "+p)
    cwd=session_path+"/"+route
    cold_objects=[object_row(row["objectAfter"],f"objects/{i}.o",cwd) for i,row in enumerate(commands["cold"][:16],1)]
    need(cold_objects==objects,"stored immutable admission contradicts actual immediate cold companion object bytes")
    for p in ("cold","warm-shadow","warm"):
        selected=next(row for row in commands[p] if row["stage"]=="compile-selected")
        link=next(row for row in commands[p] if row["stage"]=="fresh-link")
        selected_object=object_row(selected["objectAfter"],"objects/0.o",cwd)
        need(len(link["linkInputs"])==17 and [object_row(row,f"objects/{i}.o",cwd) for i,row in enumerate(link["linkInputs"])]==[selected_object,*cold_objects],"actual fresh selected or companion pre-link objects contradict compiler/admission readbacks")
    need("objectAfter" not in commands["compile-negative"][0],"failed selected compile declared object")
    object_row(commands["dependency-negative"][0]["objectAfter"],"objects/0.o",cwd)
    qcounts={"cold":4,"warm-shadow":3,"warm":2,"compile-negative":1,"identity-negative":1,"dependency-negative":2}
    for p,rows in queries.items():
        need([x[0] for x in rows]==["-dumpmachine","--version"]*qcounts.get(p,0),"missing/reordered actual compiler target/version query "+p)
    qvalues={x[0]:{value for rows in queries.values() for flag,value in rows if flag==x[0]} for x in queries["cold"]}
    need(all(len(v)==1 for v in qvalues.values()) and next(iter(qvalues["-dumpmachine"])).decode().strip()==identity_detail["target"] and
         sha(next(iter(qvalues["--version"])))==identity_detail["versionSha256"],"actual toolchain target/version changed")
    bad=rec["compile-negative"]["value"]
    need(bad["status"]=="build-failed" and bad["sourceSha256"]==data["negativeSourceSha256"] and bad["route"]==route and bad["mode"]=="current" and
         bad["selectedFresh"] is True and bad["cacheHits"]==16 and bad["physicalCompanionCompiles"]==0 and "run" not in bad and
         bad["build"]==commands["compile-negative"][0]["capture"],"actual error substituted stale result")
    negative={"unadmitted":"no independently shadow-admitted","stale":"stale companion identity","identity-negative":"stale companion identity",
              "cross-route":"no independently shadow-admitted","dependency-negative":"companion identity changed before fresh link","new-session":"no independently shadow-admitted"}
    identity_progress=["toolchain-identity",*["preprocess-companion "+source for source in data["sources"][1:]]]
    for p in ("compile-negative","identity-negative","dependency-negative"):
        expected=["request-begin","prepare-private-source",*identity_progress]
        if p!="identity-negative":expected+=["compile-selected"]
        if p=="dependency-negative":expected+=identity_progress
        expected+=["request-end"]
        need([x[1] for x in progress[p]]==expected,"actual negative request dependency/compiler progress differs "+p)
    for p,token in negative.items():
        v=rec[p]["value"];need(isinstance(v,dict) and set(v)=={"rejected","capture"} and token in v["rejected"] and v["capture"] is None,"missing exact rejection "+p)
        seq=[s for _,s in progress[p]]
        need("fresh-link" not in seq and "fresh-program" not in seq and "original-shadow-compile" not in seq and "original-shadow-program" not in seq,"rejected trial executed program")
        if p in ("unadmitted","stale","cross-route","new-session"):need(seq==["request-begin","request-end"],"pre-admission rejection executed")
    c=rec["cleanup"]
    need(c["sessionRemoved"] is True and c["cacheEmpty"] is True and c["admissionsEmpty"] is True and c["freshRemoved"] is True and
         c["freshSession"]!=session_path and re.fullmatch(r"/tmp/native-companion-trial-[A-Za-z0-9_-]+",c["freshSession"]) and
         c["after"]==[data["inputSha256"]]*2,"actual cleanup/original mutable source proof missing")
    measured={}
    for p,v in (("cold",cold),("warm-shadow",shadow),("warm",warm)):
        rows=v["stages"];measured[p]={"totalNs":stamp(rec[p]["finishNs"])-stamp(rec[p]["startNs"]),
          "identityAndPreprocessNs":sum(stamp(x["elapsedNs"]) for x in rows if "phase" in x),
          "companionCompileNs":sum(stamp(x["elapsedNs"]) for x in rows if x["stage"].startswith("compile-companion")),
          "selectedCompileNs":sum(stamp(x["elapsedNs"]) for x in rows if x["stage"]=="compile-selected"),
          "freshLinkNs":sum(stamp(x["elapsedNs"]) for x in rows if x["stage"]=="fresh-link"),
          "programNs":sum(stamp(x["elapsedNs"]) for x in rows if x["stage"]=="fresh-program"),
          "originalShadowCompileNs":sum(stamp(x["elapsedNs"]) for x in rows if x["stage"]=="original-shadow-compile"),
          "originalShadowProgramNs":sum(stamp(x["elapsedNs"]) for x in rows if x["stage"]=="original-shadow-program")}
    return {"route":route,"nonce":nonce,"session":session_path,"site":site,"fullRelease":list(full),
         "starterBinarySha256":cold["binarySha256"],"editedBinarySha256":warm["binarySha256"],
         "toolchain":cold["companionKeys"][0]["toolchainSha256"],"target":next(iter(qvalues["-dumpmachine"])).decode().strip(),
         "companionObjects":16,"companionBytes":sum(o["bytes"] for o in objects),"actualProgramExecutions":5,"identityDetail":identity_detail,"actualIdentitySubprocesses":all_identity_queries,
         "negativeRequests":7,"measured":measured}

def qualify(lock,path,route):
    need(os.environ.get("GITHUB_REPOSITORY")==REPO and os.environ.get("GITHUB_REF")==TRIGGER,"wrong experiment branch")
    need(route in TRIAL_ROUTES and text("rev-parse","HEAD")==TARGET and text("rev-parse","HEAD^{tree}")==TARGET_TREE and text("status","--porcelain")=="","wrong disposable full-site source")
    path.mkdir(parents=True,exist_ok=True)
    launcher=Path(__file__).parent;driver=launcher/"guest.py";helper=launcher/"helper.py"
    need(sha(helper.read_bytes())==next(x["sha256"] for x in lock["trial"]["files"] if x["path"].endswith("/helper.py")),"extracted exact trial helper changed")
    logged(path,"source-bundle","python3","tools/build_browser_linux.py","--check");source_provenance(lock,path)
    logged(path,"build-full-guest","npm","run","build")
    need(text("diff","--name-only")=="","actual build changed source")
    (path/"release.json").write_bytes(Path(".build/site/release.json").read_bytes());check_full_release(path/"release.json")
    site=subprocess.check_output(["python3",".github/scripts/pages_ci.py","fingerprint"],text=True).strip()
    need(re.fullmatch(r"site=[0-9a-f]{64}",site) and site!="site="+SOURCE_ONLY_SITE,"no actual full-site identity")
    (path/"site-before.txt").write_text(site+"\n")
    failure=None
    try:
        os.environ.update(TRIAL_SITE=site,TRIAL_SITE_SOURCE=TARGET,TRIAL_SOURCE=TRIAL_TARGET)
        logged(path,"actual-browser-guest","node",str(launcher/"browser.cjs"),route,str(path),str(helper),str(driver))
    except Exception as e:
        failure=e;(path/"first-test-failure.txt").write_text(str(e)+"\n")
    finally:
        try:verify_site(site,path,"site-after.txt")
        except Exception as e:
            (path/"site-after-failure.txt").write_text(str(e)+"\n")
            if failure is None:failure=e
    if failure:raise failure
    receipt=verify_lane(lock,path,route,sha(driver.read_bytes()))
    (path/"lane-pass.json").write_text(json.dumps(receipt,indent=2)+"\n")
    print("PASS actual local-service trial route, no default/runtime or hardware speed claim",route,flush=True)

def verify_matrix_result(artifact_root,result):
    need(result=="success","actual qualify matrix did not succeed")
    expected={"native-companion-guest-"+route for route in TRIAL_ROUTES}
    need(artifact_root.is_dir() and not artifact_root.is_symlink() and {p.name for p in artifact_root.iterdir()}==expected and
         all(p.is_dir() and not p.is_symlink() for p in artifact_root.iterdir()),"missing/extra/foreign actual lane artifact set")
def verify_scope(artifact_root):
    verify_launcher_event()
    verify_matrix_result(artifact_root,os.environ.get("QUALIFY_RESULT"))

def verify(lock,artifact_root,output):
    output.mkdir(parents=True,exist_ok=True);driver_sha=sha((Path(__file__).parent/"guest.py").read_bytes())
    receipts=[];issues=[]
    try:verify_scope(artifact_root)
    except Exception as e:issues.append("actual experiment scope: "+str(e))
    if not issues:
        for route in TRIAL_ROUTES:
            path=artifact_root/("native-companion-guest-"+route)
            try:
                receipt=verify_lane(lock,path,route,driver_sha)
                need(json.loads((path/"lane-pass.json").read_bytes())==receipt,"saved lane differs from independent raw recomputation")
                receipts.append(receipt)
            except Exception as e:issues.append(route+": "+str(e))
    if len(receipts)!=4 or len({x["nonce"] for x in receipts})!=4 or len({x["site"] for x in receipts})!=1 or len({tuple(x["fullRelease"]) for x in receipts})!=1:
        issues.append("exact four fresh guest routes/nonce/shared full-site union incomplete")
    verdict={"scope":"actual origin-served external-blocked fresh Browser Linux companion-object trial only; not saved offline, default learner runtime, NE7 repair or physical hardware performance","source":TARGET,"trial":TRIAL_TARGET,
           "status":"hold" if issues else "passed","expectedRoutes":4,"actualRoutes":len(receipts),"actualProgramExecutions":sum(x["actualProgramExecutions"] for x in receipts),"receipts":receipts,"issues":issues}
    (output/"trial-verdict.json").write_text(json.dumps(verdict,indent=2)+"\n");need(not issues,"actual companion guest HOLD: "+"; ".join(issues))


def main():
    parser=argparse.ArgumentParser();parser.add_argument("action",choices=("import","qualify","verify"));parser.add_argument("--lock",required=True,type=Path);parser.add_argument("--lock-sha256",required=True);parser.add_argument("--staging",required=True,type=Path);parser.add_argument("--evidence-dir",required=True,type=Path);parser.add_argument("--route")
    a=parser.parse_args();raw=a.lock.read_bytes();need(sha(raw)==a.lock_sha256,"locked bytes changed");lock=json.loads(raw);validate_lock(lock);validate_trial(lock)
    if a.action=="import":import_exact(lock,a.staging.resolve(),a.evidence_dir.resolve())
    elif a.action=="qualify":qualify(lock,a.evidence_dir.resolve(),a.route)
    else:verify(lock,a.staging.resolve(),a.evidence_dir.resolve())
if __name__=="__main__":main()
