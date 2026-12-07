#!/usr/bin/env python3
"""Summarize actual attempt-specific GitHub Actions job and step timestamps."""
import argparse
import datetime as dt
import json
from pathlib import Path

ROLES = ("build", "foundations", "tinydb-content", "systems-performance",
         "shared-companion", "union")
PREFIX = "Part pilot / "
REQUIRED_STEPS = {
    "build": (
        "Checkout exact source", "Install exact npm dependencies",
        "Restore immutable Linux inputs", "Build once and seal site artifact",
        "Upload immutable site artifact", "Upload raw builder evidence",
    ),
    "lane": (
        "Checkout exact source", "Install exact npm dependencies",
        "Install Chromium", "Download exact same-attempt site artifact",
        "Verify artifact and execute exact lane", "Upload raw lane evidence",
    ),
    "union": (
        "Checkout exact source", "Download builder receipt and raw evidence",
        "Download all lane evidence", "Check exact successful union",
    ),
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def instant(value):
    return dt.datetime.fromisoformat(value.replace("Z", "+00:00")) if value else None


def elapsed(start, end):
    if start is None or end is None:
        return None
    value = (end-start).total_seconds()
    require(value >= 0, "Negative elapsed time (mixed attempt or invalid metadata)")
    return value


def summarize(data, run, attempt):
    results = {}
    for job in data["jobs"]:
        name = job["name"]
        require(name.startswith(PREFIX), "Unexpected non-pilot job in attempt")
        role = name[len(PREFIX):]
        require(role in ROLES and role not in results, "Missing/duplicate/unknown pilot role")
        require(job["run_id"] == run and job["run_attempt"] == attempt,
                "Job metadata from another attempt")
        created, started, finished = [instant(job.get(k)) for k in ("created_at", "started_at", "completed_at")]
        skipped = job["conclusion"] == "skipped"
        steps = {}
        for step in job["steps"]:
            require(step["name"] not in steps, "Duplicate step timing label")
            steps[step["name"]] = {
                "status": step["status"],
                "conclusion": step["conclusion"],
                "runner_seconds": None if step["conclusion"] == "skipped" else elapsed(
                    instant(step.get("started_at")), instant(step.get("completed_at"))),
                "started_at": step.get("started_at"),
                "completed_at": step.get("completed_at"),
            }
        expected = REQUIRED_STEPS[role if role in ("build", "union") else "lane"]
        # A failed or skipped job may never get to some steps. Preserve that
        # actual absence; do not synthesize a zero duration or success.
        if job["conclusion"] == "success":
            require(all(s in steps and steps[s]["conclusion"] == "success"
                        for s in expected), "Successful job lacks a required successful step")
        results[role] = {
            "job_id": job["id"], "status": job["status"], "conclusion": job["conclusion"],
            "created_at": job.get("created_at"), "started_at": job.get("started_at"),
            "completed_at": job.get("completed_at"),
            "queue_seconds": None if skipped else elapsed(created, started),
            "runner_seconds": None if skipped else elapsed(started, finished),
            "steps": steps,
        }
    require(set(results) == set(ROLES), "Attempt metadata does not contain six exact pilot jobs")
    require(data["total_count"] == len(ROLES), "Unexpected count of actual pilot jobs")
    # Union is running during the hosted capture. Subsequent API snapshot
    # after completion can be processed by this same tool for final wall.
    all_started = [instant(r["created_at"]) for r in results.values() if r["created_at"]]
    all_finished = [instant(r["completed_at"]) for r in results.values() if r["completed_at"]]
    base = min(all_started) if all_started else None
    through_lanes = [instant(results[role]["completed_at"]) for role in ROLES if role != "union"]
    return {
        "schema": 1, "run_id": run, "run_attempt": attempt,
        "captured_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "observed_wall_through_build_and_lanes_seconds": (
            elapsed(base, max(through_lanes)) if through_lanes and all(through_lanes) else None),
        "observed_wall_through_completed_jobs_seconds": elapsed(base, max(all_finished)) if all_finished else None,
        "final_wall_seconds": elapsed(base, max(all_finished)) if len(all_finished) == len(ROLES) else None,
        "completed_runner_seconds": sum(r["runner_seconds"] for r in results.values() if r["runner_seconds"] is not None),
        "jobs": results,
    }


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--jobs", required=True, type=Path)
    p.add_argument("--run", required=True, type=int)
    p.add_argument("--attempt", required=True, type=int)
    p.add_argument("--output", required=True, type=Path)
    args = p.parse_args()
    data = summarize(json.loads(args.jobs.read_text()), args.run, args.attempt)
    with args.output.open("x") as stream:
        json.dump(data, stream, indent=2)
        stream.write("\n")
    print(json.dumps({k:v for k,v in data.items() if k != "jobs"}, indent=2))
    for name, row in data["jobs"].items():
        print(name, "queue", row["queue_seconds"], "runner", row["runner_seconds"], row["conclusion"])


if __name__ == "__main__":
    main()
