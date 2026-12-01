"""Current CI mapping and negative controls for the release gate."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

from pages_ci import asset_paths, command_plan, isolate_locked_inputs, run_checks, site_identity, verify_gate


class PagesCI(unittest.TestCase):
    def test_package_mapping(self):
        scripts = json.loads(Path("package.json").read_text())["scripts"]
        plan = command_plan(scripts)
        old_browser = scripts["test:browser"].split(" && ")[1:]
        self.assertEqual(plan["browser-checks"][:-1], [part.split() for part in old_browser])
        self.assertEqual(plan["browser-checks"][-1], ["npm", "run", "test:hub"])
        self.assertEqual(plan["static-checks"], [["npm", "test"]])
        self.assertEqual(plan["guest-checks"], [["npm", "run", "test:linux"]])
        scripts["test:browser"] += " && node tests/future-chapter-browser.cjs"
        self.assertIn(["node", "tests/future-chapter-browser.cjs"], command_plan(scripts)["browser-checks"])
        scripts["test:browser"] += " && node tests/future-chapter-browser.cjs"
        with self.assertRaises(ValueError):
            command_plan(scripts)

    def test_unmapped_command(self):
        scripts = json.loads(Path("package.json").read_text())["scripts"]
        scripts["test:browser"] += " && npm run other"
        with self.assertRaises(ValueError):
            command_plan(scripts)

    def test_stops_on_failure(self):
        calls = []

        def fail(command, check):
            calls.append(command)
            self.assertTrue(check)
            raise subprocess.CalledProcessError(1, command)

        with self.assertRaises(subprocess.CalledProcessError):
            run_checks([["one"], ["two"]], fail)
        self.assertEqual(calls, [["one"]])

    def test_gate_rejects_missing_and_unsuccessful_results(self):
        needs = {
            "static-checks": {"result": "success"},
            "browser-checks": {"result": "success", "outputs": {"site": "a" * 64}},
            "guest-checks": {"result": "success", "outputs": {"site": "a" * 64}},
        }
        verify_gate(needs)
        for name in needs:
            for status in ("failure", "cancelled", "skipped", ""):
                with self.subTest(name=name, status=status):
                    changed = {**needs, name: {**needs[name], "result": status}}
                    with self.assertRaises(ValueError):
                        verify_gate(changed)
            with self.assertRaises(ValueError):
                verify_gate({key: value for key, value in needs.items() if key != name})
        for site in ("", "b" * 64):
            with self.assertRaises(ValueError):
                verify_gate({**needs, "guest-checks": {"result": "success", "outputs": {"site": site}}})

    def test_site_identity_detects_errors(self):
        with tempfile.TemporaryDirectory() as directory:
            site = Path(directory)
            identity = "c" * 64
            release_dir = site / "releases" / identity
            release_dir.mkdir(parents=True)
            body = b"example"
            release = {"schema": 1, "id": identity, "commit": "d" * 40,
                       "bytes": len(body), "files": [{"path": "index.html",
                       "bytes": len(body), "sha256": hashlib.sha256(body).hexdigest()}]}
            for folder in (site, release_dir):
                (folder / "index.html").write_bytes(body)
                (folder / "release.json").write_text(json.dumps(release))
            (site / "sw.js").write_text("worker")
            digest = site_identity(site, release["commit"])
            self.assertEqual(len(digest), 64)
            with self.assertRaises(ValueError):
                site_identity(site, "e" * 40)
            (release_dir / "index.html").write_bytes(b"changed")
            with self.assertRaises(ValueError):
                site_identity(site, release["commit"])
            (release_dir / "index.html").write_bytes(body)
            (site / "unexpected").touch()
            with self.assertRaises(ValueError):
                site_identity(site, release["commit"])

    def test_legacy_seed_only_keeps_hash_verified_inputs(self):
        with tempfile.TemporaryDirectory() as directory:
            cache = Path(directory) / "legacy"
            cache.mkdir()
            good = b"locked"
            digest = hashlib.sha256(good).hexdigest()
            assets = [{"name": name, "group": "base", "sha256": digest}
                      for name in ("valid.bin", "corrupt.bin", "absent.bin", "link.bin")]
            (cache / "valid.bin").write_bytes(good)
            (cache / "corrupt.bin").write_bytes(b"incorrect")
            (cache / "link.bin").symlink_to(cache / "valid.bin")
            (cache / "c-root").mkdir()
            (cache / "c-root" / "generated").write_text("discard")
            self.assertEqual(isolate_locked_inputs(cache, assets), 1)
            self.assertEqual(sorted(path.name for path in cache.iterdir()), ["valid.bin"])
            self.assertEqual((cache / "valid.bin").read_bytes(), good)

    def test_cache_contains_locked_inputs_only(self):
        assets = json.loads(Path("tools/local-linux/assets.json").read_text())
        paths = asset_paths(assets)
        self.assertEqual(len(paths), sum(item["group"] not in ("xterm", "build-only") for item in assets))
        self.assertTrue(all(path.startswith(".cache/local-linux/") for path in paths))
        self.assertFalse(any(path.endswith(("/c-root", "/c.cpio", "/c.lz4")) for path in paths))


if __name__ == "__main__":
    unittest.main()
