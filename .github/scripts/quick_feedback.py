"""Fail-closed planning for *advisory* pre-PR feedback, never the Pages gate."""
import argparse
import json
import html
import os
import re
import subprocess
from pathlib import Path

SHA = re.compile(r"[0-9a-f]{40}")
REF = re.compile(r"refs/heads/feedback/[A-Za-z0-9][A-Za-z0-9_./-]*")
# Exact existing developer-only files, not broad docs/ or tests/ wildcards.
NOTES = frozenset("docs/ci/" + name for name in (
    "critical-path.md", "derived-artifacts.md", "guest-shards.md",
    "project-object-cache.md", "project-profile.md", "quick-feedback.md"))
# Every self-hosted mode imports these helpers at process start. Keep
# conservative all-mode coverage rather than infer a dependency from a name.
SELF_HOSTED = ("guest-simd-checks", "guest-performance-checks", "guest-os-gcc-checks", "guest-os-clang-checks",
               "guest-architecture-checks", "guest-checks", "guest-reference-checks")
AFFECTED = {
    "tests/linux-upload-guest.cjs": ("guest-upload-checks",),
    "tests/help-practice-browser.cjs": ("guest-help-checks",),
    "tests/tinydb-guest-evidence.cjs": SELF_HOSTED,
    "tests/guest-project-profile.cjs": SELF_HOSTED,
    "tests/cache-geometry-guest-evidence.cjs": SELF_HOSTED,
    "tests/tlb-guest-evidence.cjs": SELF_HOSTED,
}
SMOKE = ("static", "native-smoke", "browser-smoke", "guest-smoke")
EXTRA = ("guest-upload-checks", "guest-help-checks", *SELF_HOSTED)


def git(*args):
    return subprocess.check_output(["git", *args], stderr=subprocess.PIPE)


def sha(value):
    return bool(SHA.fullmatch(value))


def remote_tip(ref):
    output = git("ls-remote", "--exit-code", "origin", ref).decode().splitlines()
    if len(output) != 1:
        raise ValueError("Remote ref unavailable or ambiguous")
    value, actual_ref = output[0].split("\t")
    if not sha(value) or actual_ref != ref:
        raise ValueError("Remote ref identity mismatch")
    return value


def classify(changes):
    """A narrowly explicit allowlist. Add/delete/type/rename and unknown = full."""
    groups = set()
    reasons = []
    if not changes:
        reasons.append("empty diff")
    for status, path in changes:
        if status != "M" or path not in NOTES and path not in AFFECTED:
            reasons.append(f"full coverage required: {status} {path}")
        else:
            groups.update(AFFECTED.get(path, ()))
    selected = [] if reasons else [*SMOKE, *(group for group in EXTRA if group in groups)]
    return {"mode": "full-required" if reasons else "quick",
            "selected": selected, "reasons": reasons, "changes": changes}


def changes_between(base, head):
    # NUL separation handles spaces/newlines; disable rename guessing, so any
    # addition/deletion (including a rename) defers to full coverage.
    raw = git("diff", "--no-ext-diff", "--name-status", "-z", "--no-renames", base, head, "--")
    if not raw:
        return []
    fields = raw.decode("utf-8", errors="strict").split("\0")
    if fields[-1] or len(fields[:-1]) % 2:
        raise ValueError("Malformed diff")
    result = list(zip(fields[0:-1:2], fields[1:-1:2]))
    for status, path in result:
        if status == "M":
            # A mode change on an otherwise allowlisted file isn't an ordinary
            # edit. Check both tracked entries and reject symlinks/executables.
            for revision in (base, head):
                entry = git("ls-tree", "-z", revision, "--", path)
                if not entry.startswith(b"100644 blob ") or entry.count(b"\0") != 1:
                    return [("T", path)]
    return result


def plan(ref, head):
    base = None
    try:
        if not REF.fullmatch(ref) or not sha(head):
            raise ValueError("Not an explicit feedback branch and commit")
        if git("rev-parse", "HEAD").decode().strip() != head or remote_tip(ref) != head:
            raise ValueError("Stale or mismatched checkout/head")
        base = remote_tip("refs/heads/main")
        # Full ancestry available from checkout; never use a caller-supplied base.
        if subprocess.run(["git", "merge-base", "--is-ancestor", base, head],
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode:
            raise ValueError("Current main is not a proven ancestor")
        decision = classify(changes_between(base, head))
    except (ValueError, OSError, subprocess.CalledProcessError, UnicodeError) as error:
        decision = {"mode": "full-required", "selected": [], "changes": [],
                    "reasons": [str(error)]}
    return {"schema": 1, "ref": ref, "head": head, "base": base, **decision}


def report(decision):
    print(json.dumps(decision, indent=2))
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        # Do not interpolate untrusted filenames as workflow commands.
        with open(summary, "a", encoding="utf-8") as out:
            out.write("## Advisory only — never merge/deploy clearance\n\n")
            out.write(f"Head: `{decision['head']}`\n\n")
            out.write(f"Base: `{decision['base']}`\n\n")
            out.write(f"Mode: **{decision['mode']}**\n\n")
            out.write("Selected: " + (", ".join(decision["selected"]) or "none") + "\n\n")
            out.write("Not selected: " + ", ".join(
                group for group in (*SMOKE, *EXTRA) if group not in decision["selected"]) + "\n\n")
            if decision["mode"] == "full-required":
                out.write("<pre>" + html.escape(json.dumps(decision["reasons"], indent=2)) + "</pre>\n\n")
                out.write("Run the existing full Pages workflow on the exact branch or open/update a PR. "
                          "No advisory success; no required checks waived.\n")


def read_decision(path):
    value = json.loads(Path(path).read_text())
    if value.get("schema") != 1 or value.get("mode") != "quick":
        raise ValueError("No eligible quick-feedback plan")
    return value


def verify(plan_file):
    prior = read_decision(plan_file)
    current = plan(os.environ["GITHUB_REF"], os.environ["GITHUB_SHA"])
    # JSON stores pairs as lists; normalize canonical representation.
    if json.dumps(prior, sort_keys=True) != json.dumps(current, sort_keys=True):
        raise ValueError("Stale/changed plan, checkout or main — full coverage required")
    return prior


def guest_commands(decision):
    from pages_ci import GUEST_SHARDS
    return [list(GUEST_SHARDS[group]) for group in EXTRA if group in decision["selected"]]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("plan", "verify", "guest-groups"))
    parser.add_argument("--file", default=".build/quick-feedback-plan.json")
    args = parser.parse_args()
    if args.action == "plan":
        value = plan(os.environ["GITHUB_REF"], os.environ["GITHUB_SHA"])
        report(value)
        path = Path(args.file)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(value, indent=2) + "\n")
        # A full-required outcome is a deliberate non-success, not a skipped
        # required job. Existing PR workflow remains independent and mandatory.
        if value["mode"] != "quick":
            raise SystemExit("Full coverage required; run the existing full Pages workflow.")
    elif args.action == "verify":
        report(verify(args.file))
    else:
        from pages_ci import run_checks
        decision = verify(args.file)
        run_checks(guest_commands(decision))


if __name__ == "__main__":
    main()
