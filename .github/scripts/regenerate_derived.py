#!/usr/bin/env python3
"""Reconcile only the four mechanically generated course artifacts."""

import argparse
import hashlib
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
ARTIFACTS = (
    "docs/course-audit/coverage.md",
    "dist/assets/browser-linux-sources.json",
    "dist/assets/c-foundry-browser-manifest.json",
    "dist/assets/c-foundry-browser.tar.gz",
)


def unmerged_paths(root):
    """A source-only copy has no index; a checkout must have a readable index."""
    if not (root / ".git").exists():
        return set()
    result = subprocess.run(
        ["git", "diff", "--name-only", "--diff-filter=U", "-z"],
        cwd=root, check=True, stdout=subprocess.PIPE,
    )
    return {path.decode("utf-8", errors="surrogateescape")
            for path in result.stdout.split(b"\0") if path}


def validate_paths(root):
    for name in ARTIFACTS:
        path = root / name
        # Never let a conflicted/generated path redirect a builder elsewhere.
        if any(part.is_symlink() for part in [path, *path.parents] if part != root):
            raise ValueError(f"Unexpected symlink on derived path: {name}")
        if path.exists() and not path.is_file():
            raise ValueError(f"Not a regular derived file: {name}")


def build(root, write=False):
    validate_paths(root)
    if write:
        unresolved = unmerged_paths(root) - set(ARTIFACTS)
        if unresolved:
            raise ValueError("Resolve authored/unclassified conflicts first: "
                             + ", ".join(sorted(unresolved)))
    else:
        missing = [name for name in ARTIFACTS if not (root / name).is_file()]
        if missing:
            raise ValueError("Missing derived artifacts: " + ", ".join(missing))

    report = ["node", "tools/report_course_audit.cjs"]
    bundle = [sys.executable, "tools/build_browser_linux.py"]
    commands = [report + (["--write"] if write else []),
                bundle + ([] if write else ["--check"])]
    for command in commands:
        subprocess.run(command, cwd=root, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--check", action="store_true", help="Verify without writing (default)")
    modes.add_argument("--write", action="store_true", help="Regenerate, then verify")
    args = parser.parse_args()
    try:
        if args.write:
            build(ROOT, write=True)
        build(ROOT)
        for name in ARTIFACTS:
            data = (ROOT / name).read_bytes()
            print(f"{hashlib.sha256(data).hexdigest()}  {len(data):>8}  {name}")
        print("PASS all four derived artifacts; no authored ledger rewritten.")
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Derived artifact reconciliation failed: {error}\n")


if __name__ == "__main__":
    main()
