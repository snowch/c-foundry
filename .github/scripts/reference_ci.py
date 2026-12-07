"""Required independent reference range jobs, actual raw union and shared-site lineage."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time

from part_ci import (BUILDER, OUTPUT_FIELDS, artifact_name, context, digest_json,
                     emit, fingerprint, fresh_env, restore_site, trusted_build,
                     validate_builder_outputs, write_json)
from pages_ci import JOB_NAMES, file_sha, require, verify_gate

GROUPS = ("core-parts5-6", "advanced-query-transaction",
          "advanced-coordination-versions", "advanced-journal-service")
JOBS = {
    "core-parts5-6": "guest-reference-core",
    "advanced-query-transaction": "guest-reference-query",
    "advanced-coordination-versions": "guest-reference-coordination",
    "advanced-journal-service": "guest-reference-journal",
}
RAW_FILES = (
    "tinydb-reference-framed-guest.json", "tinydb-project-profile-reference.json",
    "tinydb-project-profile-reference.json.raw.jsonl", "tinydb-project-profile-reference.json.origin.json",
    "reference-commands.jsonl", "c-tinydb-reference-journey.json",
    "guest-input-libraries.json", "reference-runner.log", "reference-build.json",
)
RECEIPT = "reference-range-receipt.json"
LOCK = Path(__file__).resolve().with_name("reference_plan.json")
ADAPTER = Path(__file__).resolve().with_name("reference_ci.cjs")
LOCK_SHA256 = "e6f3584ed750559ed765c5bc83143c4bfbfb68224e5a1c5c2e4e9e82165ba5d1"


def load_lock(repo):
    # Current integrated checkout is authoritative. Pin reviewed source helper
    # bytes/plan, not a past workflow commit, site or optional pilot receipt.
    require(file_sha(LOCK) == LOCK_SHA256, "Reference plan changed: independent exact review required")
    value = json.loads(LOCK.read_text())
    require(set(value) == {"schema", "sources", "groups", "full"} and value["schema"] == 1
            and tuple(value["groups"]) == GROUPS, "Wrong exact reference ranges")
    require(value["full"] == {"invocations": 34, "translation_units": 332, "headers": 816},
            "Wrong full reference profile plan")
    require(sum(len(v["stages"]) for v in value["groups"].values()) == 34 and
            sum(v["translation_units"] for v in value["groups"].values()) == 332,
            "Incomplete reference group union")
    for name, digest in value["sources"].items():
        require(file_sha(repo / name) == digest, "Reviewed reference source changed: " + name)
    return value


def coverage(lock, group=None):
    if group is None:
        return digest_json({"lock": LOCK_SHA256, "full": lock["full"], "groups": lock["groups"]})
    require(group in GROUPS, "Unknown reference range")
    return digest_json({"lock": LOCK_SHA256, "group": group, "plan": lock["groups"][group]})


def current_producer(outputs, identity, run_id, attempt):
    validate_builder_outputs(outputs, identity, run_id, attempt)
    require(outputs["artifact"] == artifact_name(run_id, attempt),
            "Reference range needs the current attempt producer; rerun all jobs on this exact head")


def environment(repo):
    env = fresh_env(repo)
    for name in ("FOUNDRY_RESTORED_OBJECT_DIR", "FOUNDRY_PROJECT_PROFILE_FILE"):
        env.pop(name, None)
    return env


def adapter_command(action, *args):
    return ["node", str(ADAPTER), action, str(LOCK), LOCK_SHA256, *args]


def adapter(repo, action, *args):
    subprocess.run(adapter_command(action, *args), cwd=repo, check=True, env=environment(repo))


def actual_runner(repo, group, logfile):
    command = adapter_command("run", group)
    # Actual original browser runner stdout/stderr, separate from oracle replay.
    # Failed invocation leaves partial evidence but cannot emit a success receipt.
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
    require(directory.is_dir() and not directory.is_symlink(), "Missing/linked reference evidence directory")
    for name in RAW_FILES:
        file = directory / name
        require(file.is_file() and not file.is_symlink(), "Missing/linked reference evidence: " + name)
        result[name] = file_sha(file)
    return result


def raw_receipt(directory, producer, builder, group, lock):
    return {"schema": 1, "producer": producer, "build_receipt": builder["receipt"],
            "group": group, "coverage": coverage(lock, group), "files": raw_hashes(directory)}


def run_range(repo, commit, run_id, attempt, group, archive, receipt, outputs):
    require(group in GROUPS, "Unknown required reference range")
    identity, _ = context(repo, commit)
    lock = load_lock(repo)
    current_producer(outputs, identity, run_id, attempt)
    directory = repo / "test-results"
    directory.mkdir(exist_ok=True)
    require(not directory.is_symlink() and not (directory / RECEIPT).exists()
            and all(not (directory / name).exists() and not (directory / name).is_symlink()
                    for name in RAW_FILES), "Fresh actual reference evidence required")
    require(archive.is_file() and not archive.is_symlink() and receipt.is_file() and not receipt.is_symlink(),
            "Missing or linked producer artifact files")
    identity_before, _, producer = restore_site(repo, commit, archive, receipt, outputs, run_id, attempt)
    require(identity_before == identity, "Source changed before reference range")
    # Keep exact original producer receipt bytes with actual small raw evidence.
    # Aggregate needs only these receipt bytes, not the full site again.
    shutil.copyfile(receipt, directory / "reference-build.json")
    require(file_sha(directory / "reference-build.json") == outputs["receipt"], "Copied producer receipt differs")
    started = time.monotonic()
    actual_runner(repo, group, directory / "reference-runner.log")
    print("Actual real reference range seconds:", round(time.monotonic()-started, 3), flush=True)
    adapter(repo, "lane", group, str(directory))
    require(context(repo, commit)[0] == identity, "Source changed during reference range")
    require(fingerprint(repo / ".build/site", commit) == outputs["site"], "Site changed during reference range")
    record = raw_receipt(directory, producer, outputs, group, lock)
    write_json(directory / RECEIPT, record)
    return {**outputs, "coverage": coverage(lock, group), "evidence": file_sha(directory / RECEIPT)}


def evidence_name(group, run_id, attempt):
    require(group in GROUPS, "Unknown reference range artifact")
    artifact_name(run_id, attempt)  # Validate trusted execution identity.
    return f"required-reference-{group}-{run_id}-{attempt}"


def verify_receipts(root, needs, identity, lock, run_id, attempt):
    exact = {BUILDER, *JOBS.values()}
    require(isinstance(needs, dict) and set(needs) == exact, "Missing or unexpected required reference dependency")
    for name in exact:
        require(isinstance(needs[name], dict) and needs[name].get("result") == "success",
                "Required reference dependency failed: " + name)
    builder = needs[BUILDER].get("outputs", {})
    current_producer(builder, identity, run_id, attempt)
    require(root.is_dir() and not root.is_symlink() and not any(parent.is_symlink() for parent in root.parents),
            "Missing/linked reference artifact root")
    dirs = {g: root / evidence_name(g, run_id, attempt) for g in GROUPS}
    require({p.name for p in root.iterdir()} == {p.name for p in dirs.values()},
            "Missing or unexpected reference artifact directory")
    nonces = set()
    for group, directory in dirs.items():
        require(directory.is_dir() and not directory.is_symlink(), "Missing/linked reference artifact")
        receipt = directory / RECEIPT
        require(receipt.is_file() and not receipt.is_symlink(), "Missing reference success receipt")
        outputs = needs[JOBS[group]].get("outputs", {})
        require(outputs == {**builder, "coverage": coverage(lock, group), "evidence": file_sha(receipt)},
                "Reference job output differs from exact source/site/receipt/coverage: " + group)
        raw_hashes(directory)
        producer = trusted_build(directory / "reference-build.json", builder, identity, run_id, attempt)
        require(json.loads(receipt.read_text()) == raw_receipt(directory, producer, builder, group, lock),
                "Wrong reference receipt/raw evidence identity: " + group)
        nonces.add(producer["nonce"])
        # All raw receipts are bound to the same independently verified producer.
        require(len(nonces) == 1, "Reference ranges used different site producers")
    return builder, dirs


def gate(repo, commit, run_id, attempt, needs, root):
    identity, _ = context(repo, commit)
    lock = load_lock(repo)
    builder, dirs = verify_receipts(root, needs, identity, lock, run_id, attempt)
    # Original unmodified full callback/profile oracle checks actual raw evidence,
    # exact 34 reference frames / 332 TUs / 816 headers / 42 unique nonces.
    adapter(repo, "union", json.dumps({g: str(p.resolve()) for g, p in dirs.items()}))
    require(context(repo, commit)[0] == identity, "Source changed during required reference union")
    print("All four required real reference ranges passed exact original union.")
    return {**builder, "coverage": coverage(lock)}


def verify_package_lineage(needs, identity, lock, run_id, attempt):
    """Additional guard; original pages_ci.verify_gate still runs unchanged.

    A GitHub unrelated failed-only retry can inherit already successful
    browser/reference aggregate contexts from the SAME run, only if both bind
    the same exact prior immutable producer. A changed producer/receipt/nonce
    or another run cannot pass. Actual newly executing reference jobs and
    aggregate demand CURRENT attempt evidence, never inherited raw lanes.
    """
    require(isinstance(needs, dict) and set(needs) == set(JOB_NAMES), "Missing or unexpected package dependency")
    verify_gate(needs)  # retain exact existing dependency and nine-site oracle
    browser = needs["browser-checks"].get("outputs", {})
    reference = needs["guest-reference-checks"].get("outputs", {})
    validate_builder_outputs(browser, identity, run_id, attempt)
    require(reference == {**browser, "coverage": coverage(lock)},
            "Browser and reference aggregate did not verify the same exact producer/coverage")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("run", "gate", "package-lineage"))
    parser.add_argument("group", nargs="?", choices=GROUPS)
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--receipt", type=Path)
    parser.add_argument("--lane-root", type=Path)
    args = parser.parse_args()
    repo = Path.cwd().resolve()
    commit, run_id = os.environ["GITHUB_SHA"], os.environ["GITHUB_RUN_ID"]
    attempt = int(os.environ["GITHUB_RUN_ATTEMPT"])
    if args.action == "run":
        require(args.group and args.archive is not None and args.receipt is not None,
                "Missing exact reference range/site inputs")
        emit(run_range(repo, commit, run_id, attempt, args.group, args.archive.absolute(),
                       args.receipt.absolute(), json.loads(os.environ["BUILD_OUTPUTS_JSON"])))
    elif args.action == "gate":
        require(args.group is None and args.lane_root is not None, "Missing exact reference evidence root")
        emit(gate(repo, commit, run_id, attempt, json.loads(os.environ["NEEDS_JSON"]), args.lane_root.absolute()))
    else:
        require(args.group is None, "Unexpected package lineage role")
        identity, _ = context(repo, commit)
        verify_package_lineage(json.loads(os.environ["NEEDS_JSON"]), identity, load_lock(repo), run_id, attempt)
        print("Browser and required reference aggregate share exact same-run producer lineage.")


if __name__ == "__main__":
    main()
