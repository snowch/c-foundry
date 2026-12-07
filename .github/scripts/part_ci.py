"""Required source/browser part lanes: exact command union and immutable site transfer."""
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
import tarfile
import time

from pages_ci import command_plan, file_sha, require, site_identity, run_checks

LANES = ("part-foundations", "part-tinydb-content", "part-systems-performance",
         "part-shared-companion")
BUILDER = "site-build"
POLICY = "static-policy-checks"
PLAN_FILE = Path(__file__).with_name("part_plan.json")
PLAN_SHA256 = "7b5c19108e2f490c1be8763428ce40617494133676331188e7e6d9c9eef1e7b5"
SHA256 = re.compile(r"[0-9a-f]{64}\Z")
SHA = re.compile(r"[0-9a-f]{40}\Z")
OUTPUT_FIELDS = {"site", "receipt", "plan", "commit", "artifact"}


def digest_json(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def read_manifest(path=PLAN_FILE):
    require(file_sha(path) == PLAN_SHA256, "Part assignment changed: review the exact baseline")
    value = json.loads(path.read_text())
    require(set(value) == {"schema", "lanes", "hub_children"} and value["schema"] == 1,
            "Wrong part plan schema")
    return value


def literal_commands(script):
    commands = [shlex.split(part) for part in script.split("&&")]
    for cmd in commands:
        require(len(cmd) >= 2 and (
            cmd[0] == "node" and re.fullmatch(r"(tests|tools)/[a-zA-Z0-9_-]+\.cjs", cmd[1])
            or cmd[0] == "python3" and re.fullmatch(r"(tests|tools)/[a-zA-Z0-9_-]+\.py", cmd[1])
        ) and all(re.fullmatch(r"--[a-zA-Z0-9_-]+", arg) for arg in cmd[2:]),
                "Unmapped nonliteral package command: " + repr(cmd))
    return commands


def part_plan(scripts, baseline=None):
    """Authoritative current package commands; reviewed baseline cannot disappear.

    New literal package commands go to shared-companion by default. No
    path-based selection, duplicate, skipped, or optional required lane.
    """
    reviewed = read_manifest() if baseline is None else baseline
    require(set(reviewed) == {"schema", "lanes", "hub_children"} and reviewed["schema"] == 1,
            "Wrong part plan schema")
    prior = reviewed["lanes"]
    require(set(prior) == set(LANES), "Wrong part lanes")
    original = command_plan(scripts)  # preserves hook/browser/guest mapping checks
    complete = {"source": literal_commands(scripts["test"]),
                "browser": original["browser-checks"]}
    children = literal_commands(scripts["test:hub"])
    require(len(reviewed["hub_children"]) == 4 and children == reviewed["hub_children"],
            "Unreviewed missing, reordered, replaced or added atomic hub child")
    assigned = {name: {"source": [], "browser": []} for name in LANES}
    seen = []
    for kind, commands in complete.items():
        keys = [tuple(cmd) for cmd in commands]
        require(len(keys) == len(set(keys)), "Duplicate " + kind + " package command")
        owners = {}
        for lane in LANES:
            require(set(prior[lane]) == set(complete), "Wrong part command category")
            baseline_keys = [tuple(cmd) for cmd in prior[lane][kind]]
            require(baseline_keys == [key for key in keys if key in baseline_keys],
                    "Missing, reordered or duplicate reviewed command in " + lane)
            for key in baseline_keys:
                require(key not in owners, "Duplicate reviewed part assignment")
                owners[key] = lane
        require(len(owners) == {"source": 76, "browser": 49}[kind],
                "Incomplete reviewed part assignment")
        for key, command in zip(keys, commands):
            assigned[owners.get(key, LANES[-1])][kind].append(command)
        actual = [tuple(cmd) for lane in LANES for cmd in assigned[lane][kind]]
        require(Counter(actual) == Counter(keys), "Missing or repeated " + kind + " command")
        seen.extend(actual)
    require(len(seen) == len(set(seen)), "Repeated source/browser command")
    child_keys = [tuple(cmd) for cmd in children]
    require(len(child_keys) == len(set(child_keys)) and not set(child_keys).intersection(seen),
            "Duplicate atomic hub child command")
    return assigned


def execution_plan(scripts):
    # Expanded hub children bind the atomic wrapper's actual argv as well as
    # the source/browser command union to the producer and lane coverage.
    return {"lanes": part_plan(scripts), "hub_children": literal_commands(scripts["test:hub"])}


def coverage(plan, name):
    commands = plan["lanes"][name]
    value = {"lane": name, "commands": commands}
    if ["npm", "run", "test:hub"] in commands["browser"]:
        value["hub_children"] = plan["hub_children"]
    return digest_json(value)


def git(repo, *args):
    return subprocess.check_output(["git", "-C", str(repo), *args])


def check_source(repo, commit):
    """Hash actual tracked bytes/modes and index, not merely HEAD or stat cache."""
    require(bool(SHA.fullmatch(commit)) and git(repo, "rev-parse", "HEAD").decode().strip() == commit,
            "Wrong exact workflow checkout")
    tree = git(repo, "rev-parse", "HEAD^{tree}").decode().strip()
    records = git(repo, "ls-tree", "-rz", "--full-tree", "HEAD").split(b"\0")[:-1]
    index = git(repo, "ls-files", "--stage", "-z").split(b"\0")[:-1]
    expected, checked = [], set()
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
        blob = hashlib.sha1(("blob %d\0" % st.st_size).encode())  # Git object identity
        with path.open("rb") as stream:
            while chunk := stream.read(1024 * 1024):
                blob.update(chunk)
        require(blob.hexdigest().encode() == oid, "Tracked bytes differ: " + relative)
    require(sorted(expected) == sorted(index), "Index differs from exact tree")
    require(not git(repo, "ls-files", "--others", "--exclude-standard", "-z"), "Unexpected untracked source")
    require(not git(repo, "ls-files", "--others", "--ignored", "--exclude-standard", "-z", "--", "dist"),
            "Unexpected ignored source under copied dist")
    return tree


def context(repo, commit):
    tree = check_source(repo, commit)
    plan = execution_plan(json.loads((repo / "package.json").read_text())["scripts"])
    return {"commit": commit, "tree": tree, "plan": digest_json(plan)}, plan


def fingerprint(site, commit):
    require(site.is_dir() and not site.is_symlink(), "Missing/linked site root")
    return site_identity(site, commit)


def pack_site(site, archive):
    require(not archive.exists(), "Artifact path exists")
    with tarfile.open(archive, "x", format=tarfile.PAX_FORMAT) as tar:
        for path in sorted(site.rglob("*")):
            require(not path.is_symlink(), "Linked site member")
            if path.is_dir():
                continue
            require(path.is_file(), "Nonregular site member")
            info = tarfile.TarInfo(path.relative_to(site).as_posix())
            info.size = path.stat().st_size
            info.mode, info.uid, info.gid, info.mtime = 0o644, 0, 0, 0
            with path.open("rb") as stream:
                tar.addfile(info, stream)


def unpack_site(archive, site):
    require(not site.exists() and not site.is_symlink(), "Use a fresh site destination")
    require(not site.parent.is_symlink(), "Linked build directory")
    site.mkdir(parents=True)
    seen = set()
    with tarfile.open(archive, "r:") as tar:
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


def write_json(path, data):
    with path.open("x") as stream:
        json.dump(data, stream, indent=2, sort_keys=True)
        stream.write("\n")


def artifact_name(run_id, attempt):
    require(bool(re.fullmatch(r"[1-9][0-9]*", run_id)) and type(attempt) is int and attempt >= 1,
            "Invalid workflow execution identity")
    return f"required-part-site-{run_id}-{attempt}"


def validate_builder_outputs(outputs, identity, run_id, attempt):
    require(isinstance(outputs, dict) and set(outputs) == OUTPUT_FIELDS and
            all(isinstance(value, str) for value in outputs.values()),
            "Missing or unexpected producer outputs")
    require(outputs["commit"] == identity["commit"] and outputs["plan"] == identity["plan"],
            "Producer source/plan differs from this checkout")
    require(all(isinstance(outputs[k], str) and SHA256.fullmatch(outputs[k]) for k in ("site", "receipt")),
            "Invalid producer fingerprint")
    require(bool(re.fullmatch(r"[1-9][0-9]*", run_id)) and type(attempt) is int and attempt >= 1,
            "Invalid workflow execution identity")
    match = re.fullmatch(r"required-part-site-" + run_id + r"-([1-9][0-9]*)", outputs["artifact"])
    require(match and int(match.group(1)) <= attempt, "Producer artifact not from this workflow run")
    return int(match.group(1))


def trusted_build(receipt, outputs, identity, run_id, attempt):
    producer_attempt = validate_builder_outputs(outputs, identity, run_id, attempt)
    require(file_sha(receipt) == outputs["receipt"], "Build receipt differs from trusted producer output")
    data = json.loads(receipt.read_text())
    expected = {**identity, "schema": 1, "site": outputs["site"], "run_id": run_id,
                "producer_attempt": producer_attempt, "artifact": outputs["artifact"]}
    require(isinstance(data, dict) and set(data) == {*expected, "tar_sha256", "nonce"} and
            type(data["schema"]) is int and type(data["producer_attempt"]) is int and
            all(data[k] == v for k, v in expected.items()), "Build belongs to another checkout/run/plan")
    require(all(isinstance(data[k], str) and SHA256.fullmatch(data[k]) for k in ("tar_sha256", "nonce")),
            "Invalid immutable site receipt")
    return data


def restore_site(repo, commit, archive, receipt, outputs, run_id, attempt, *, expected_site=None):
    identity, plan = context(repo, commit)
    expected = trusted_build(receipt, outputs, identity, run_id, attempt)
    if expected_site is not None:
        require(expected["site"] == expected_site, "Pages artifact differs from successful browser union")
    require(file_sha(archive) == expected["tar_sha256"], "Artifact hash mismatch")
    site = repo / ".build/site"
    started = time.monotonic()
    unpack_site(archive, site)
    require(fingerprint(site, commit) == expected["site"], "Restored site mismatch")
    print("Part site restore and verification seconds:", round(time.monotonic()-started, 3), flush=True)
    return identity, plan, expected


def fresh_env(repo):
    env = os.environ.copy()
    for key in ("SITE_ROOT", "PRACTICE_SITE", "CONCEPT_SITE_ROOT", "HUB_SITE", "NAV_SITE",
                "NODE_OPTIONS", "NODE_PATH"):
        env.pop(key, None)
    env["PATH"] = str(repo / "node_modules/.bin") + os.pathsep + env.get("PATH", "")
    return env


def build_site(repo, commit, archive, receipt, run_id, attempt):
    name = artifact_name(run_id, attempt)
    identity, _ = context(repo, commit)
    site = repo / ".build/site"
    require(not site.exists() and not site.is_symlink() and not site.parent.is_symlink(),
            "Build requires a fresh checkout")
    require(not archive.exists() and not receipt.exists(), "Build outputs already exist")
    started = time.monotonic()
    subprocess.run(["npm", "run", "build"], cwd=repo, check=True, env=fresh_env(repo))
    print("Part exact build seconds:", round(time.monotonic()-started, 3), flush=True)
    started = time.monotonic()
    first = fingerprint(site, commit)
    pack_site(site, archive)
    require(fingerprint(site, commit) == first, "Site changed while packed")
    require(context(repo, commit)[0] == identity, "Source changed during build")
    print("Part site packing and source verification seconds:", round(time.monotonic()-started, 3), flush=True)
    write_json(receipt, {**identity, "schema": 1, "site": first, "tar_sha256": file_sha(archive),
                         "nonce": secrets.token_hex(32), "run_id": run_id,
                         "producer_attempt": attempt, "artifact": name})
    print("Part site tar bytes:", archive.stat().st_size, flush=True)
    return {"site": first, "receipt": file_sha(receipt), "plan": identity["plan"],
            "commit": commit, "artifact": name}


def run_lane(repo, commit, name, archive, receipt, outputs, run_id, attempt):
    require(name in LANES, "Unknown required part lane")
    identity, plan, expected = restore_site(repo, commit, archive, receipt, outputs, run_id, attempt)
    env = fresh_env(repo)
    for kind in ("source", "browser"):
        # Retains actual per-command timing and stops on first real failure.
        run_checks(plan["lanes"][name][kind], lambda cmd, check: subprocess.run(cmd, cwd=repo, check=check, env=env))
    require(context(repo, commit)[0] == identity, "Source changed during lane")
    require(fingerprint(repo / ".build/site", commit) == expected["site"], "Site changed during lane")
    result = {**outputs, "coverage": coverage(plan, name)}
    evidence = repo / "test-results"
    evidence.mkdir(exist_ok=True)
    write_json(evidence / "part-receipt.json", {"lane": name, **result, "nonce": expected["nonce"]})
    return result


def verify_part_gate(needs, identity, plan, run_id, attempt, *, static):
    expected = {BUILDER, *LANES} | ({POLICY} if static else set())
    require(isinstance(needs, dict) and set(needs) == expected, "Missing or unexpected required part dependency")
    for name in expected:
        require(isinstance(needs[name], dict) and needs[name].get("result") == "success",
                "Required part dependency failed: " + name)
    outputs = needs[BUILDER].get("outputs", {})
    validate_builder_outputs(outputs, identity, run_id, attempt)
    for name in LANES:
        require(needs[name].get("outputs", {}) == {**outputs, "coverage": coverage(plan, name)},
                "Required part coverage or source/site/receipt differs: " + name)
    return outputs


def emit(outputs):
    with Path(os.environ["GITHUB_OUTPUT"]).open("a") as stream:
        for name, value in outputs.items():
            require(re.fullmatch(r"[a-z]+", name) and re.fullmatch(r"[a-zA-Z0-9-]+", value),
                    "Unexpected workflow output")
            stream.write(f"{name}={value}\n")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("action", choices=("build", "run", "gate", "restore-pages"))
    p.add_argument("role", nargs="?")
    p.add_argument("--archive", type=Path)
    p.add_argument("--receipt", type=Path)
    args = p.parse_args()
    repo = Path.cwd().resolve()
    commit, run_id = os.environ["GITHUB_SHA"], os.environ["GITHUB_RUN_ID"]
    attempt = int(os.environ["GITHUB_RUN_ATTEMPT"])
    if args.action == "gate":
        require(args.role in ("static", "browser"), "Unknown aggregate")
        identity, plan = context(repo, commit)
        needs = json.loads(os.environ["NEEDS_JSON"])
        # Raw dependency evidence, never consulted as an input to a check.
        evidence = repo / "test-results"
        evidence.mkdir(exist_ok=True)
        write_json(evidence / "part-needs.json", needs)
        outputs = verify_part_gate(needs, identity, plan, run_id, attempt, static=args.role == "static")
        # Keep the existing site output and expose producer provenance for
        # the additional package-lineage check shared with reference ranges.
        emit(outputs if args.role == "browser" else {"site": outputs["site"]})
        print("All exact required part lanes and independent aggregate dependencies succeeded.")
    else:
        require(args.archive is not None and args.receipt is not None, "Missing immutable site paths")
        if args.action == "build":
            require(args.role is None, "Unexpected build role")
            emit(build_site(repo, commit, args.archive, args.receipt, run_id, attempt))
        else:
            outputs = json.loads(os.environ["BUILD_OUTPUTS_JSON"])
            if args.action == "run":
                emit(run_lane(repo, commit, args.role, args.archive, args.receipt, outputs, run_id, attempt))
            else:
                require(args.role is None, "Unexpected Pages role")
                restore_site(repo, commit, args.archive, args.receipt, outputs, run_id, attempt,
                             expected_site=os.environ["EXPECTED_SITE"])


if __name__ == "__main__":
    main()
