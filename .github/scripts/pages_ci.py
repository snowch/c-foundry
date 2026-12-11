"""Checked command plan, site identity and fail-closed Pages CI gate."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shlex
import shutil
import subprocess
import tempfile
import time


# The existing local command remains the complete sequential coverage
# manifest. Hosted jobs partition it without skipping any substantive stage.
GUEST_LOCAL = (
    ("node", "tests/linux-upload-guest.cjs"),
    ("node", "tests/self-hosted-linux.cjs", "c"),
    ("node", "tests/help-practice-browser.cjs"),
)
GUEST_SHARDS = {
    "guest-upload-checks": GUEST_LOCAL[0],
    "guest-simd-checks": GUEST_LOCAL[1] + ("simd",),
    "guest-performance-checks": GUEST_LOCAL[1] + ("performance",),
    # Each compiler's eleven POSIX/loopback commands run in their own guest.
    "guest-os-gcc-checks": GUEST_LOCAL[1] + ("os-gcc",),
    "guest-os-clang-checks": GUEST_LOCAL[1] + ("os-clang",),
    "guest-architecture-checks": GUEST_LOCAL[1] + ("machine",),
    "guest-checks": GUEST_LOCAL[1] + ("tinydb-learner",),
    "guest-reference-checks": GUEST_LOCAL[1] + ("tinydb-reference",),
    "guest-help-checks": GUEST_LOCAL[2],
}
JOB_NAMES = ("static-checks", "browser-checks", *GUEST_SHARDS)
SITE_JOBS = ("browser-checks", *GUEST_SHARDS)
SHA256 = re.compile(r"[0-9a-f]{64}")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def command_plan(scripts):
    """The package scripts remain authoritative, including future lesson tests."""
    required = ("test", "build", "test:browser", "test:hub", "test:linux")
    require(all(scripts.get(name) for name in required), "Missing required npm script")
    for name in required:
        require(not scripts.get("pre" + name) and not scripts.get("post" + name),
                "Review npm lifecycle hooks before changing the CI plan")
    browser = [shlex.split(part) for part in scripts["test:browser"].split("&&")]
    require(browser[0] == ["npm", "run", "build"], "Browser suite must begin with the build")
    checks = browser[1:]
    require(bool(checks), "Empty browser suite")
    for command in checks:
        require(len(command) == 2 and command[0] == "node" and
                re.fullmatch(r"tests/[a-zA-Z0-9_-]+\.cjs", command[1]),
                "Unmapped browser command: " + repr(command))
    require(len({command[1] for command in checks}) == len(checks),
            "Duplicate browser test")
    guest = tuple(tuple(shlex.split(part)) for part in scripts["test:linux"].split("&&"))
    require(guest == GUEST_LOCAL,
            "Unmapped or reordered guest command: update and review the exact shard manifest")
    return {
        "static-checks": [["npm", "test"]],
        "browser-checks": checks + [["npm", "run", "test:hub"]],
        **{name: [list(command)] for name, command in GUEST_SHARDS.items()},
    }


def run_checks(commands, runner=subprocess.run):
    for command in commands:
        print("+", shlex.join(command), flush=True)
        began = time.monotonic()
        status = "failure"
        try:
            runner(command, check=True)
            status = "success"
        finally:
            print("CI command timing:", json.dumps({
                "command": command, "status": status,
                "elapsed_seconds": round(time.monotonic() - began, 3)
            }), flush=True)


def asset_paths(assets):
    paths = []
    for item in assets:
        if item["group"] in ("xterm", "build-only"):
            continue
        name = item.get("path", item.get("name")).replace("/", "-")
        require(re.fullmatch(r"[A-Za-z0-9_.+-]+", name) and name not in (".", ".."),
                "Unexpected asset cache filename")
        require(SHA256.fullmatch(item["sha256"]), "Missing locked asset digest")
        paths.append(".cache/local-linux/" + name)
    require(paths and len(paths) == len(set(paths)), "Invalid asset cache manifest")
    return paths


def file_sha(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def isolate_locked_inputs(cache, assets):
    """Recover only hash-validated lock entries from a restored legacy cache."""
    paths = asset_paths(assets)
    selected = [item for item in assets if item["group"] not in ("xterm", "build-only")]
    if not cache.exists():
        print("No legacy cache available; build will fetch locked inputs.")
        return 0
    require(cache.is_dir() and not cache.is_symlink(), "Unexpected legacy cache root")
    count = 0
    with tempfile.TemporaryDirectory(prefix="locked-linux-", dir=cache.parent) as temporary:
        clean = Path(temporary) / "inputs"
        clean.mkdir()
        for path, item in zip(paths, selected):
            source = cache / Path(path).name
            if (source.is_file() and not source.is_symlink() and
                    file_sha(source) == item["sha256"]):
                shutil.copyfile(source, clean / source.name)
                count += 1
        # The restored path belongs to this disposable CI runner. Discard all
        # generated root/image state; only checked files enter the new cache.
        shutil.rmtree(cache)
        clean.rename(cache)
    print(f"Recovered {count}/{len(paths)} validated immutable Linux inputs.")
    return count


def site_identity(site, commit):
    release_path = site / "release.json"
    release = json.loads(release_path.read_text())
    identity = release["id"]
    require(SHA256.fullmatch(identity), "Invalid release identity")
    require(release["schema"] == 1 and release["commit"] == commit,
            "Site was not built from this checkout")
    prefix = "releases/" + identity + "/"
    expected = {"release.json", "sw.js", prefix + "release.json"}
    total = 0
    for asset in release["files"]:
        name = asset["path"]
        path = PurePosixPath(name)
        require(not path.is_absolute() and ".." not in path.parts and
                path.as_posix() == name and name not in expected and
                not name.startswith("releases/"), "Unexpected release asset path")
        for relative in (name, prefix + name):
            actual = site / relative
            require(actual.is_file() and not actual.is_symlink() and
                    actual.stat().st_size == asset["bytes"] and
                    file_sha(actual) == asset["sha256"], "Asset mismatch: " + relative)
            expected.add(relative)
        total += asset["bytes"]
    require(total == release["bytes"] and release["files"], "Invalid release size")
    require(file_sha(release_path) == file_sha(site / (prefix + "release.json")),
            "Released manifest differs from root manifest")
    actual_files = set()
    for path in site.rglob("*"):
        require(not path.is_symlink(), "Unexpected symlink in generated site")
        if path.is_file():
            actual_files.add(path.relative_to(site).as_posix())
    require(actual_files == expected, "Site contains missing or unexpected files")
    # All asset bytes above were checked against the manifest. Include the
    # worker separately because it is not listed in that manifest.
    return hashlib.sha256(
        (file_sha(release_path) + file_sha(site / "sw.js")).encode()
    ).hexdigest()


def verify_gate(needs):
    require(set(needs) == set(JOB_NAMES), "Missing or unexpected CI dependency")
    for name in JOB_NAMES:
        require(needs[name].get("result") == "success", "CI dependency failed: " + name)
    sites = [needs[name].get("outputs", {}).get("site", "") for name in SITE_JOBS]
    require(all(isinstance(site, str) and SHA256.fullmatch(site) for site in sites)
            and len(set(sites)) == 1,
            "Browser and every guest shard did not test identical site bytes")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("run", "cache-paths", "seed-cache", "fingerprint", "verify-site", "gate"))
    parser.add_argument("job", nargs="?")
    args = parser.parse_args()
    if args.action == "run":
        scripts = json.loads(Path("package.json").read_text())["scripts"]
        run_checks(command_plan(scripts)[args.job])
    elif args.action == "cache-paths":
        assets = json.loads(Path("tools/local-linux/assets.json").read_text())
        print("paths<<EOF")
        print("\n".join(asset_paths(assets)))
        print("EOF")
    elif args.action == "seed-cache":
        assets = json.loads(Path("tools/local-linux/assets.json").read_text())
        isolate_locked_inputs(Path(".cache/local-linux"), assets)
    elif args.action in ("fingerprint", "verify-site"):
        commit = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
        digest = site_identity(Path(".build/site"), commit)
        if args.action == "verify-site":
            require(digest == os.environ["EXPECTED_SITE"], "Site changed during tests")
        print("site=" + digest)
    else:
        verify_gate(json.loads(os.environ["NEEDS_JSON"]))
        print("All required package shards passed and site identity agrees.")


if __name__ == "__main__":
    main()
