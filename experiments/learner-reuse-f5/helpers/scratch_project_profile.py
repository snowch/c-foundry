"""Optional disposable-run profiling; fresh link and test on every invocation."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time


def execute_project(command, binary, *, project, reference, compiler, inputs, source_paths, flags, sanitize, root, project_folder):
    """Keep the original compile/link and fresh scratch test invocations."""
    destination = os.environ.get("FOUNDRY_PROJECT_PROFILE_FILE")
    record = {
        "schema": 1, "project": project, "reference": reference,
        "compiler": compiler, "inputs": inputs, "flags": flags, "sanitize": sanitize,
        "compile_link_ms": None, "compile_exit": None, "test_run_ms": None,
        "test_exit": None,
    }
    try:
        # Record exact selected translation-unit bytes only for explicit
        # profiling. These are reuse candidates, not a dependency/cache key.
        if destination:
            record["input_sha256"] = {name: hashlib.sha256(Path(source).read_bytes()).hexdigest()
                                      for name, source in zip(inputs, source_paths)}
            # Conservative project header inventory, not a resolved compiler
            # dependency graph (system headers/conditional includes not inferred).
            record["project_header_sha256"] = {str(header.relative_to(root)): hashlib.sha256(header.read_bytes()).hexdigest()
                                               for header in sorted(project_folder.rglob("*.h"))}
        started = time.monotonic_ns()
        try:
            if destination and os.environ.get("FOUNDRY_LEARNER_OBJECT_TRIAL_DIR"):
                if os.environ.get("FOUNDRY_RESTORED_OBJECT_DIR") or os.environ.get("FOUNDRY_LEARNER_OBJECT_EXPERIMENT_DIR"):
                    raise ValueError("learner proof and restored scope must never coexist")
                # Scratch-only experimental caller. No production restored scope changed.
                from learner_object_trial import compile_project
                record["learner_object_trial"] = {}
                compiled = compile_project(command, binary, project=project, reference=reference,
                    sanitize=sanitize, compiler=compiler, flags=flags, inputs=inputs,
                    source_paths=source_paths, evidence=record["learner_object_trial"])
            elif destination and os.environ.get("FOUNDRY_RESTORED_OBJECT_DIR"):
                # Existing uncached scratch fixtures copy just this helper.
                # Resolve the optional dependency only for the explicit pilot.
                from project_object_reuse import compile_project
                record["object_reuse"] = {}
                compiled = compile_project(command, binary, project=project, reference=reference,
                    sanitize=sanitize, compiler=compiler, flags=flags, inputs=inputs,
                    source_paths=source_paths, evidence=record["object_reuse"])
            else:
                compiled = subprocess.run(command, check=True)
            record["compile_exit"] = compiled.returncode
        except subprocess.CalledProcessError as error:
            record["compile_exit"] = error.returncode
            raise
        finally:
            record["compile_link_ms"] = (time.monotonic_ns() - started) / 1_000_000
        with tempfile.TemporaryDirectory(prefix="c-foundry-project-") as work:
            started = time.monotonic_ns()
            try:
                result = subprocess.run([str(binary)], cwd=work, timeout=15)
                record["test_exit"] = result.returncode
                return result
            finally:
                record["test_run_ms"] = (time.monotonic_ns() - started) / 1_000_000
    finally:
        if destination:
            # The CI caller chooses a unique /tmp path outside the learner's
            # work archive. Local opt-in can supply another absolute path.
            path = Path(destination)
            if not path.is_absolute() or path.is_symlink() or (path.exists() and not path.is_file()):
                raise ValueError("Project profile destination must be an absolute regular-file path")
            with path.open("a", encoding="utf-8") as output:
                output.write(json.dumps(record, separators=(",", ":")) + "\n")
