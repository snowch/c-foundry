"""Exercise the real generators on an isolated copy, without changing the checkout."""

import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from regenerate_derived import ARTIFACTS, ROOT, build


def digest_authored(root):
    derived = set(ARTIFACTS)
    return {path.relative_to(root).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
            for path in root.rglob("*") if path.is_file()
            and path.relative_to(root).as_posix() not in derived}


class DerivedArtifacts(unittest.TestCase):
    def test_real_outputs_and_negative_controls(self):
        # Copy only actual inputs and builders; no browser state, caches, or
        # historical Git dependency. The original checkout remains untouched.
        with tempfile.TemporaryDirectory(prefix="derived-artifacts-") as temp:
            root = Path(temp)
            for folder in ("dist", "native", "tools", "docs"):
                shutil.copytree(ROOT / folder, root / folder,
                                ignore=shutil.ignore_patterns("__pycache__"))
            for name in ("LICENSE", "README.md", "Makefile"):
                shutil.copyfile(ROOT / name, root / name)
            script = root / ".github/scripts/regenerate_derived.py"
            script.parent.mkdir(parents=True)
            shutil.copyfile(ROOT / ".github/scripts/regenerate_derived.py", script)
            def command(*args, success=True):
                result = subprocess.run([sys.executable, str(script), *args], cwd=root,
                                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                        text=True)
                self.assertEqual(result.returncode == 0, success, result.stdout)
                return result.stdout
            authored = digest_authored(root)
            expected = {name: (root / name).read_bytes() for name in ARTIFACTS}
            command("--check")
            for name, original in expected.items():
                with self.subTest(corrupt=name):
                    path = root / name
                    # Append bytes to each real format; even the gzip trailing
                    # bytes must be rejected, not silently accepted by extraction.
                    path.write_bytes(original + b"\nSTALE\n")
                    command("--check", success=False)
                    self.assertEqual(path.read_bytes(), original + b"\nSTALE\n")
                    path.write_bytes(original)
            for name in ARTIFACTS:
                (root / name).unlink()
            output = command("--check", success=False)
            self.assertIn("Missing derived artifacts", output)
            self.assertTrue(all(not (root / name).exists() for name in ARTIFACTS))
            command("--write")
            self.assertEqual({name: (root / name).read_bytes() for name in ARTIFACTS}, expected)
            command("--write")
            self.assertEqual({name: (root / name).read_bytes() for name in ARTIFACTS}, expected)
            self.assertEqual(digest_authored(root), authored)

    def test_authored_conflict_stops_before_any_generator(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            with patch("regenerate_derived.unmerged_paths",
                       return_value={ARTIFACTS[0], "docs/course-audit/chapter-28.json"}):
                with patch("regenerate_derived.subprocess.run") as run:
                    with self.assertRaisesRegex(ValueError, "Resolve authored/unclassified conflicts"):
                        build(root, write=True)
                    run.assert_not_called()


if __name__ == "__main__":
    unittest.main()
