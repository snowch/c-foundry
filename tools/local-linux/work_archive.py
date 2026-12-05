#!/usr/bin/env python3
"""Bounded, current-version Browser Linux work backups.

The learner controls the guest; this is a file recovery tool, not an OS
snapshot, a sandbox for executing restored code, or a version migration.
"""

import argparse
import gzip
import os
import stat
import sys
import tarfile
import tempfile
import zlib
from pathlib import Path

ROOT = "c-foundry"
NAME = ROOT + "-work.tar.gz"
COMPRESSED_LIMIT = 32 * 1024 * 1024
EXPANDED_LIMIT = 256 * 1024 * 1024
ENTRY_LIMIT = 20000
CHUNK = 64 * 1024
BLOCK = tarfile.BLOCKSIZE
ZERO = bytes(BLOCK)


class ArchiveError(Exception):
    pass


def directory(path):
    if not stat.S_ISDIR(path.lstat().st_mode):
        raise ArchiveError(f"Expected a real directory: {path}")


def regular(path):
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode):
        raise ArchiveError(f"Expected a regular file: {path}")
    return info


def member_parts(name):
    parts = name.split("/")
    if (parts[0] != ROOT or any(p in ("", ".", "..") for p in parts)
            or any(ord(c) < 32 or ord(c) == 127 for c in name)
            or "\\" in name):
        raise ArchiveError("Unsupported work archive member name.")
    return parts


def save(home):
    work = home / "work"
    source = work / ROOT
    directory(work)
    directory(source)
    exports = home / ".foundry-work-export"
    exports.mkdir(exist_ok=True)
    directory(exports)
    destination = exports / NAME
    # Never write to an uploaded archive of the same name. Leave the previous
    # export intact until a complete new compressed archive is closed.
    entries = used = 0
    with tempfile.TemporaryDirectory(dir=exports, prefix=".save-") as scratch:
        staged = Path(scratch) / NAME
        with tarfile.open(staged, "w:gz", format=tarfile.USTAR_FORMAT,
                          compresslevel=3, encoding="utf-8", errors="strict") as archive:
            def add(path, name):
                nonlocal entries, used
                member_parts(name)
                info = path.lstat()
                is_dir = stat.S_ISDIR(info.st_mode)
                if not is_dir and not stat.S_ISREG(info.st_mode):
                    raise ArchiveError(f"Cannot archive a non-regular member: {name}")
                size = 0 if is_dir else info.st_size
                entries += 1
                used += BLOCK + (size + BLOCK - 1) // BLOCK * BLOCK
                if entries > ENTRY_LIMIT or used + tarfile.RECORDSIZE * 2 > EXPANDED_LIMIT:
                    raise ArchiveError("Work exceeds the archive member or expanded size limit.")
                member = tarfile.TarInfo(name)
                member.type = tarfile.DIRTYPE if is_dir else tarfile.REGTYPE
                member.size = size
                member.mode = stat.S_IMODE(info.st_mode) & 0o777
                member.mtime = max(0, int(info.st_mtime))
                if is_dir:
                    archive.addfile(member)
                    for child in sorted(path.iterdir()):
                        add(child, name + "/" + child.name)
                    if path.lstat().st_mtime_ns != info.st_mtime_ns:
                        raise ArchiveError("Work changed during save. Finish running programs and retry.")
                else:
                    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as data:
                        before = os.fstat(data.fileno())
                        if (not stat.S_ISREG(before.st_mode) or before.st_size != size
                                or before.st_mtime_ns != info.st_mtime_ns
                                or (before.st_dev, before.st_ino) != (info.st_dev, info.st_ino)):
                            raise ArchiveError("Work changed during save. Finish running programs and retry.")
                        archive.addfile(member, data)
                        after = os.fstat(data.fileno())
                        if after.st_size != size or after.st_mtime_ns != before.st_mtime_ns:
                            raise ArchiveError("Work changed during save. Finish running programs and retry.")
            add(source, ROOT)
        if regular(staged).st_size > COMPRESSED_LIMIT:
            raise ArchiveError("Archive exceeds the 32 MiB upload limit. Export critical files separately.")
        staged.replace(destination)
    return destination


class BoundedReader:
    def __init__(self, stream):
        self.stream = stream
        self.used = 0

    def read(self, count):
        data = self.stream.read(min(count, EXPANDED_LIMIT - self.used + 1))
        self.used += len(data)
        if self.used > EXPANDED_LIMIT:
            raise ArchiveError("Expanded archive exceeds the 256 MiB limit.")
        return data

    def exact(self, count):
        data = self.read(count)
        if len(data) != count:
            raise ArchiveError("Archive is truncated.")
        return data


def stage_archive(archive_path, stage):
    """Validate the whole gzip/tar stream while building only private scratch.

    Read actual header records with tarfile's parser; the current writer emits
    USTAR directories and regular members only. Do not run a general tar
    extractor, follow links, apply ownership, or accept extended records.
    """
    if regular(archive_path).st_size > COMPRESSED_LIMIT:
        raise ArchiveError("Archive exceeds the 32 MiB upload limit.")
    directories = []
    seen = {}
    with os.fdopen(os.open(archive_path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as raw:
        info = os.fstat(raw.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_size > COMPRESSED_LIMIT:
            raise ArchiveError("Choose a regular work backup within the upload limit.")
        with gzip.GzipFile(fileobj=raw, mode="rb") as compressed:
            stream = BoundedReader(compressed)
            while True:
                header = stream.exact(BLOCK)
                if header == ZERO:
                    if stream.exact(BLOCK) != ZERO:
                        raise ArchiveError("Archive end marker is incomplete.")
                    # Consume the remainder: gzip verifies its CRC/length at EOF.
                    # A tar end marker alone must not accept a broken download.
                    while tail := stream.read(CHUNK):
                        if any(tail):
                            raise ArchiveError("Unexpected data after archive end.")
                    if stream.used % BLOCK:
                        raise ArchiveError("Incomplete archive padding.")
                    break
                if header[257:265] != tarfile.POSIX_MAGIC:
                    raise ArchiveError("Not a supported current-version work archive.")
                member = tarfile.TarInfo.frombuf(header, "utf-8", "strict")
                parts = member_parts(member.name)
                name = "/".join(parts)
                is_dir = member.type == tarfile.DIRTYPE
                if (not is_dir and member.type not in (tarfile.REGTYPE, tarfile.AREGTYPE)) or member.linkname:
                    raise ArchiveError("Only directories and regular files are supported.")
                if (name in seen or len(seen) >= ENTRY_LIMIT or member.size < 0
                        or (is_dir and member.size != 0)
                        or member.size > EXPANDED_LIMIT - stream.used):
                    raise ArchiveError("Invalid, duplicate or oversized work archive member.")
                if len(parts) == 1:
                    if seen or not is_dir:
                        raise ArchiveError("Expected the c-foundry directory at the start of the archive.")
                elif seen.get("/".join(parts[:-1])) is not True:
                    raise ArchiveError("Archive member has no declared parent directory.")
                seen[name] = is_dir
                path = stage.joinpath(*parts)
                mode = member.mode & 0o777
                if is_dir:
                    path.mkdir(mode=0o700)
                    directories.append((path, mode, member.mtime))
                else:
                    with path.open("xb") as file:
                        remaining = member.size
                        while remaining:
                            chunk = stream.exact(min(CHUNK, remaining))
                            file.write(chunk)
                            remaining -= len(chunk)
                    if any(stream.exact(-member.size % BLOCK)):
                        raise ArchiveError("Invalid archive member padding.")
                    path.chmod(mode)
                    os.utime(path, (member.mtime, member.mtime))
    if not seen.get(ROOT):
        raise ArchiveError("Archive does not contain the c-foundry work directory.")
    for path, mode, mtime in reversed(directories):
        path.chmod(mode)
        os.utime(path, (mtime, mtime))


def restore(home, replace=False):
    work = home / "work"
    work.mkdir(exist_ok=True)
    directory(work)
    target = work / ROOT
    # Refuse existing guest work unless explicitly requested. A confirmed
    # restore still retains the whole previous directory as a separate copy.
    if os.path.lexists(target):
        directory(target)
        if not replace:
            raise ArchiveError("Current work exists. Use explicit confirmed restore; current work unchanged.")
    archive_path = home / NAME
    with tempfile.TemporaryDirectory(dir=work, prefix=".foundry-restore-") as scratch:
        stage = Path(scratch)
        stage_archive(archive_path, stage)
        backup = None
        try:
            if os.path.lexists(target):
                directory(target)
                if not replace:
                    raise ArchiveError("Current work exists. Restore cancelled; current work unchanged.")
                backup_dir = Path(tempfile.mkdtemp(dir=work, prefix="c-foundry-before-restore-"))
                backup = backup_dir / ROOT
                target.rename(backup)
            (stage / ROOT).rename(target)
        except BaseException:
            if backup is not None and backup.exists():
                # If the new directory has not reached its final name, undo
                # the rename. If it has, keep both directories rather than
                # replacing either of them during error handling.
                if not os.path.lexists(target):
                    try:
                        backup.rename(target)
                    except OSError:
                        pass
                if backup.exists():
                    print(f"Previous work retained at {backup}. Check that directory before continuing.", file=sys.stderr)
            if backup is not None and not backup.exists():
                backup.parent.rmdir()
            raise
    return backup


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("save")
    restore_command = commands.add_parser("restore")
    restore_command.add_argument("archive_path", type=Path)
    restore_command.add_argument("--replace", action="store_true", help="explicit restore of current work; retains previous directory")
    args = parser.parse_args()
    try:
        home = Path.home()
        if args.action == "save":
            path = save(home)
            print(f"Work archive prepared at {path}. Check that the browser download completes.")
        else:
            if args.archive_path != home / NAME:
                raise ArchiveError(f"Upload the intended backup as {home / NAME} before restoring.")
            backup = restore(home, args.replace)
            print("Work restored. Verify that your edited files and data are present.")
            if backup:
                print(f"Previous guest work retained at {backup}.")
        return 0
    except (OSError, EOFError, ValueError, tarfile.TarError, zlib.error, ArchiveError, RecursionError, OverflowError) as error:
        print(f"Cannot {args.action} work archive: {error}. No completed {args.action} reported. Check the terminal and keep your backups.", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print(f"Work archive {args.action} interrupted. Check the terminal and keep your backups.", file=sys.stderr)
        return 130


if __name__ == "__main__":
    sys.exit(main())
