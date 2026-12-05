#!/usr/bin/env python3
"""Local ordinary-archive recovery contracts; never uses actual learner work."""
import gzip
import importlib.util
import io
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

HELPER = Path(__file__).resolve().parents[1] / "tools/local-linux/work_archive.py"
spec = importlib.util.spec_from_file_location("work_archive", HELPER)
work_archive = importlib.util.module_from_spec(spec)
spec.loader.exec_module(work_archive)


class Recovery(unittest.TestCase):
    def setUp(self):
        self.scratch = tempfile.TemporaryDirectory()
        self.addCleanup(self.scratch.cleanup)
        self.home = Path(self.scratch.name)
        self.work = self.home / "work" / "c-foundry"
        self.work.mkdir(parents=True)
        (self.work / "draft.c").write_bytes(b"current draft\n")
        (self.work / "notes.txt").write_bytes(b"keep only in current work")
        self.upload = self.home / work_archive.NAME

    def preserved(self):
        self.assertEqual((self.work / "draft.c").read_bytes(), b"current draft\n")
        self.assertEqual((self.work / "notes.txt").read_bytes(), b"keep only in current work")
        self.assertEqual(list(self.work.parent.iterdir()), [self.work])

    def upload_fixture(self):
        # Independent, ordinary archive writer. This is not the accepted
        # actual browser export/fresh guest proof; it tests failure cleanup.
        with tarfile.open(self.upload, "w:gz", format=tarfile.USTAR_FORMAT) as archive:
            root = tarfile.TarInfo("c-foundry")
            root.type = tarfile.DIRTYPE
            root.mode = 0o755
            archive.addfile(root)
            content = b"restored draft\n"
            entry = tarfile.TarInfo("c-foundry/draft.c")
            entry.size = len(content)
            archive.addfile(entry, io.BytesIO(content))

    def cli(self, *args):
        return subprocess.run([sys.executable, str(HELPER), *args], text=True,
                              capture_output=True, env={**os.environ, "HOME": str(self.home)})

    def test_missing_malformed_and_partial_archives_do_not_publish(self):
        self.upload_fixture()
        valid = self.upload.read_bytes()
        cases = [None, b"ordinary text, not a backup", valid[:-5],
                 gzip.compress(gzip.decompress(valid)[:1024])]
        for bytes_ in cases:
            with self.subTest(bytes=bytes_ is not None and len(bytes_)):
                self.upload.unlink(missing_ok=True)
                if bytes_ is not None:
                    self.upload.write_bytes(bytes_)
                result = self.cli("restore", str(self.upload), "--replace")
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("Cannot restore work archive:", result.stderr)
                self.assertNotIn("Work restored.", result.stdout)
                self.preserved()

    def test_failed_read_and_interrupt_discard_only_scratch(self):
        self.upload_fixture()
        original = work_archive.BoundedReader.read
        for exception in (OSError("ordinary read failure"), KeyboardInterrupt()):
            def fail(reader, count):
                if reader.used >= 1024:
                    raise exception
                return original(reader, count)
            with self.subTest(error=type(exception).__name__), patch.object(work_archive.BoundedReader, "read", fail):
                with self.assertRaises(type(exception)):
                    work_archive.restore(self.home, replace=True)
            self.preserved()

    def test_publication_failure_rolls_back_current_directory(self):
        self.upload_fixture()
        rename = Path.rename
        def fail(path, target):
            if path.parent.name.startswith(".foundry-restore-"):
                raise OSError("ordinary publication failure")
            return rename(path, target)
        with patch.object(Path, "rename", fail):
            with self.assertRaises(OSError):
                work_archive.restore(self.home, replace=True)
        self.preserved()

    def test_default_refuses_and_confirmed_restore_keeps_previous_directory(self):
        self.upload_fixture()
        result = self.cli("restore", str(self.upload))
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Current work exists.", result.stderr)
        self.preserved()
        result = self.cli("restore", str(self.upload), "--replace")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Work restored.", result.stdout)
        self.assertIn("Previous guest work retained at", result.stdout)
        prior, = self.work.parent.glob("c-foundry-before-restore-*")
        self.assertEqual((prior / "c-foundry/draft.c").read_bytes(), b"current draft\n")
        self.assertEqual((prior / "c-foundry/notes.txt").read_bytes(), b"keep only in current work")
        self.assertEqual((self.work / "draft.c").read_bytes(), b"restored draft\n")
        self.assertFalse((self.work / "notes.txt").exists())

    def test_save_failure_never_replaces_uploaded_or_previous_export(self):
        self.upload_fixture()
        uploaded = self.upload.read_bytes()
        first = work_archive.save(self.home)
        old = first.read_bytes()
        (self.work / "draft.c").write_bytes(b"edited")
        addfile = tarfile.TarFile.addfile
        def fail(archive, member, fileobj=None):
            if member.name.endswith("notes.txt"):
                raise OSError("ordinary source read error")
            return addfile(archive, member, fileobj)
        with patch.object(tarfile.TarFile, "addfile", fail):
            with self.assertRaises(OSError):
                work_archive.save(self.home)
        self.assertEqual(first.read_bytes(), old)
        self.assertEqual(self.upload.read_bytes(), uploaded)
        self.assertEqual((self.work / "draft.c").read_bytes(), b"edited")
        self.assertEqual(list(first.parent.iterdir()), [first])
        self.assertEqual(first, work_archive.save(self.home))
        with tarfile.open(first, "r:gz") as archive:
            self.assertEqual(archive.extractfile("c-foundry/draft.c").read(), b"edited")
        self.assertEqual(self.upload.read_bytes(), uploaded)

    def test_current_writer_round_trip_preserves_binary_empty_and_nested_files(self):
        self.upload_fixture()
        original_upload = self.upload.read_bytes()
        nested = self.work / "nested"
        nested.mkdir()
        (nested / "binary.bin").write_bytes(bytes((0, 65, 255, 10)))
        (nested / "empty.txt").touch()
        (nested / "run.sh").write_text("#!/bin/sh\nprintf hello\n")
        (nested / "run.sh").chmod(0o755)
        export = work_archive.save(self.home)
        self.assertEqual(self.upload.read_bytes(), original_upload)
        expected = {str(p.relative_to(self.work)): p.read_bytes()
                    for p in self.work.rglob("*") if p.is_file()}
        with tempfile.TemporaryDirectory() as fresh:
            fresh = Path(fresh)
            (fresh / work_archive.NAME).write_bytes(export.read_bytes())
            self.assertIsNone(work_archive.restore(fresh))
            recovered = fresh / "work" / work_archive.ROOT
            self.assertEqual({str(p.relative_to(recovered)): p.read_bytes()
                              for p in recovered.rglob("*") if p.is_file()}, expected)
            self.assertEqual((recovered / "nested/run.sh").stat().st_mode & 0o777, 0o755)

    def test_bounded_ordinary_archive_limits(self):
        self.upload_fixture()
        for attribute, value in (("COMPRESSED_LIMIT", 1), ("EXPANDED_LIMIT", 1024), ("ENTRY_LIMIT", 1)):
            with self.subTest(limit=attribute), patch.object(work_archive, attribute, value):
                with self.assertRaises(work_archive.ArchiveError):
                    work_archive.restore(self.home, replace=True)
                self.preserved()


if __name__ == "__main__":
    unittest.main()
