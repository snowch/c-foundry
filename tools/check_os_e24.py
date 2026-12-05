#!/usr/bin/env python3
"""Bounded local POSIX and ISO C frame contracts; never edit learner sources."""
import argparse
import os
import pathlib
import shlex
import shutil
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
FLAGS = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-O2"]
CASES = {
    "readiness-1": ('"C17!"', '"C23?"',
                    "empty_timeout=1 ready=1 drained=C17! eof=1",
                    "empty_timeout=1 ready=1 drained=C23? eof=1"),
    "readiness-2": ('const char message[] = "OK";', 'const char message[] = "NO";',
                    "would_block=1 bytes=OK eof=1 scripted=OK timeout_error_budget=1",
                    "would_block=1 bytes=NO eof=1 scripted=OK timeout_error_budget=1"),
    "readiness-3": ("action.sa_flags = 0;", "action.sa_flags = SA_RESTART;",
                    "before=1 flag_set=1 restart_requested=0",
                    "before=1 flag_set=1 restart_requested=1"),
    "ipc-1": ("{4,'C','1','7','!',2,'O','K'}", "{4,'C','2','3','?',2,'N','O'}",
              "frames=C17!,OK max16=1 zero_rejected=1 overlong=1 truncated=1",
              "frames=C23?,NO max16=1 zero_rejected=1 overlong=1 truncated=1"),
    "ipc-2": ("{4,'C','1','7','!',2,'O','K'}", "{4,'C','2','3','?',2,'N','O'}",
              "frames=C17!,OK request_eof=1 reply=Y reply_eof=1 epipe=1",
              "frames=C23?,NO request_eof=1 reply=Y reply_eof=1 epipe=1"),
    "ipc-3": ("{2,'O','K'}", "{2,'N','O'}",
              "actual=OK timeout=1 error=1 short_eof=1 budget=1 closed=10",
              "actual=NO timeout=1 error=1 short_eof=1 budget=1 closed=10"),
}


def substitute(source, old, new):
    assert source.count(old) == 1, old
    return source.replace(old, new)


def lesson(id):
    return ROOT / "native/examples" / ("os-" + id) / "main.c"


# Independent caller probes the actual lesson's static decoder. The literal
# oracle does not use the implementation to construct its expected frames.
FRAME_PROBE = r'''
#include <assert.h>
#include <string.h>
static void expect(const struct Decoder *d) {
    const unsigned char first[] = {'A',0,'B','C'};
    const unsigned char second[] = {'D','E'};
    assert(d->count == 2 && d->frames[0].length == 4 &&
           d->frames[1].length == 2);
    assert(memcmp(d->frames[0].data, first, 4) == 0);
    assert(memcmp(d->frames[1].data, second, 2) == 0);
}
int main(void) {
    const unsigned char bytes[] = {4,'A',0,'B','C',2,'D','E'};
    for (size_t cut = 0; cut <= sizeof bytes; ++cut) {
        struct Decoder d = { .count = 0 };
        unsigned char chunk[8];
        memcpy(chunk, bytes, sizeof bytes);
        assert(feed(&d, chunk, cut));
        memset(chunk, 0xff, cut); /* No borrowed input storage. */
        assert(d.count == (cut == 8 ? 2u : cut >= 5 ? 1u : 0u));
        assert(end(&d) == (cut == 0 || cut == 5 || cut == 8));
        assert(feed(&d, chunk+cut, sizeof bytes-cut));
        memset(chunk, 0x01, sizeof chunk);
        assert(end(&d));
        expect(&d);
        const unsigned char extra[] = {1,'F'};
        assert(!feed(&d, extra, sizeof extra));
        assert(!end(&d));
        expect(&d);
    }
    for (size_t length = 1; length <= 16; ++length) {
        struct Decoder d = { .count = 0 };
        unsigned char bytes16[17] = {0};
        bytes16[0] = (unsigned char)length;
        for (size_t i=0; i<length; ++i) bytes16[1+i] = (unsigned char)(255-i);
        assert(feed(&d, bytes16, 1) && d.count == 0 && !end(&d));
        for (size_t i=0; i<length; ++i)
            assert(feed(&d, bytes16+1+i, 1));
        assert(end(&d) && d.count == 1 && d.frames[0].length == length);
        assert(memcmp(d.frames[0].data, bytes16+1, length) == 0);
    }
    const unsigned char corrupt[] = {17,0,255};
    for (size_t i=0; i<sizeof corrupt; ++i) {
        struct Decoder d = { .count = 0 };
        assert(feed(&d, bytes, 5));
        assert(!feed(&d, corrupt+i, 1) && !end(&d) && d.count == 1);
        assert(d.frames[0].length == 4 && memcmp(d.frames[0].data,bytes+1,4)==0);
        assert(!feed(&d, bytes+5, 3) && d.count == 1);
    }
    puts("PASS literal frame split, binary, length and preserved output contract");
}
'''

RETRY_PROBE = r'''
#include <assert.h>
int main(void) {
    char out[] = {'A','B'};
    const enum Event failure[] = {BYTE,TIMEOUT};
    const enum Event error[] = {BYTE,ERROR};
    const enum Event success[] = {INTERRUPT,BYTE,NOT_READY,INTERRUPT,BYTE};
    const enum Event exhausted[] = {INTERRUPT, BYTE, NOT_READY, INTERRUPT,
                                    INTERRUPT, INTERRUPT, INTERRUPT, INTERRUPT, BYTE};
    assert(scripted(failure, 2, out) == EXPIRED && out[0]=='A' && out[1]=='B');
    assert(scripted(error, 2, out) == FAILED && out[0]=='A' && out[1]=='B');
    assert(scripted(exhausted, 9, out) == BUDGET && out[0]=='A' && out[1]=='B');
    assert(scripted(success, 5, out)==COMPLETE && out[0]=='O' && out[1]=='K');
    puts("PASS independent retry offsets, boundedness and publication");
}
'''

# Prefix includes OS headers before wrapping two ownership calls. The wrapper
# observes actual acquired descriptors, checks close attempts refer to those
# descriptors, and can inject an acquisition/cleanup failure safely.
OWNER_PREFIX = r'''
#define _POSIX_C_SOURCE 200809L
#include <assert.h>
#include <errno.h>
#include <fcntl.h>
#include <sys/socket.h>
#include <unistd.h>
static int acquired[2], observed_closes, mode;
static int observe_pair(int domain, int type, int protocol, int s[2]) {
    if (mode == 1) { errno = EMFILE; return -1; }
    int result = socketpair(domain,type,protocol,s);
    if (result == 0) {
        acquired[0] = s[0]; acquired[1] = s[1];
        observed_closes = 0;
    }
    return result;
}
static int observe_close(int fd) {
    assert(observed_closes < 2 && fd == acquired[observed_closes]);
    ++observed_closes;
    int result = close(fd);
    if (mode == 2 && observed_closes == 1) { errno = EIO; return -1; }
    return result;
}
#define socketpair observe_pair
#define close observe_close
'''
OWNER_PROBE = r'''
#undef socketpair
#undef close
#include <assert.h>
static void gone(void) {
    assert(observed_closes == 2);
    for (int i=0; i<2; ++i) {
        assert(fcntl(acquired[i],F_GETFL)==-1 && errno==EBADF);
    }
}
int main(void) {
    unsigned char out[] = {'A','B'};
    unsigned closed = 0;
    mode = 1;
    assert(run(actual, NULL, out, &closed) == FAILED &&
           out[0]=='A' && out[1]=='B' && !observed_closes && !closed);
    mode = 2;
    assert(run(actual, NULL, out, &closed) == FAILED &&
           out[0]=='A' && out[1]=='B' && closed == 1);
    gone();
    mode = 0;
    const enum Step partial[] = {PROGRESS,PROGRESS,PROGRESS,PROGRESS,PROGRESS,TIMEOUT};
    struct Script s = {partial, sizeof partial/sizeof *partial, 0};
    assert(run(scripted,&s,out,&closed)==EXPIRED &&
           out[0]=='A' && out[1]=='B' && closed == 3);
    gone();
    assert(run(actual,NULL,out,&closed)==OK && out[0]=='O' && out[1]=='K' && closed==5);
    gone();
    puts("PASS independently observed ownership, acquisition and cleanup errors");
}
'''


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compiler", default="gcc")
    parser.add_argument("--chapter", choices=("readiness", "ipc", "both"), default="both")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--learner-edited", action="store_true")
    mode.add_argument("--phase", choices=("full", "core", "run-only-readiness", "run-only-ipc",
                                            "learner-cli-readiness", "learner-cli-ipc"),
                      default="full", help="Internal host/guest CI phase; default runs every contract")
    args = parser.parse_args()
    if args.phase != "full" and args.chapter != "both":
        parser.error("CI phases require both chapters")
    cases = {id: case for id, case in CASES.items()
             if args.chapter == "both" or id.startswith(args.chapter)}
    sources = {id: lesson(id).read_text() for id in cases}
    with tempfile.TemporaryDirectory(prefix="foundry-e24-") as temp:
        scratch = pathlib.Path(temp)
        src, exe = scratch / "main.c", scratch / "example"
        cc = shlex.split(args.compiler)

        def run(source):
            src.write_text(source)
            subprocess.run(cc + FLAGS + [str(src), "-o", str(exe)], check=True, timeout=60)
            p = subprocess.run([str(exe)], cwd=scratch, timeout=15,
                               capture_output=True, text=True)
            return p.returncode, p.stdout.strip(), p.stderr

        def check(code, expected):
            result = run(code)
            assert result == (0, expected, ""), (expected, result)

        def probe(code, caller, prefix=""):
            return prefix + "\n#define main lesson_main\n" + code + "\n#undef main\n" + caller

        if args.phase in ("full", "core"):
            for id, (old, new, original, edited) in cases.items():
                code = sources[id]
                if args.learner_edited:
                    result = run(code)
                    if result != (0, edited, ""):
                        raise SystemExit(f"os-{id}: expected {edited!r}, got {result!r}. "
                                         "Check the documented edit. Sources were not changed.")
                else:
                    check(code, original)
                    check(substitute(code, old, new), edited)
                    # Original and edited literal oracles must discriminate.
                    assert run(substitute(code, old, new)) != (0, original, "")
                    print("PASS E2.4 original and literal edit: os-" + id)
            if args.learner_edited:
                print("PASS E2.4 documented learner edits; sources unchanged")
                return

            if "readiness-2" in cases:
                code = sources["readiness-2"]
                literal = "PASS independent retry offsets, boundedness and publication"
                check(probe(code, RETRY_PROBE), literal)
                # Safe wrong-result mutation: overwrite an earlier result on timeout.
                wrong = substitute(code, "case TIMEOUT: return EXPIRED;",
                                   "case TIMEOUT: out[0] = 'X'; return EXPIRED;")
                assert run(probe(wrong, RETRY_PROBE)) != (0, literal, "")
                print("PASS E2.4 independent retry failure and boundedness oracle")
            if "ipc-1" in cases:
                literal = "PASS literal frame split, binary, length and preserved output contract"
                for id in ("ipc-1", "ipc-2"):
                    code = sources[id]
                    check(probe(code, FRAME_PROBE), literal)
                    # Reject a legal max-length value: no out-of-bounds mutation.
                    wrong = substitute(code, "in[i] > LIMIT", "in[i] >= LIMIT")
                    assert run(probe(wrong, FRAME_PROBE)) != (0, literal, "")
                print("PASS E2.4 independent framing oracle on both decoder copies")
                code = sources["ipc-3"]
                literal = "PASS independently observed ownership, acquisition and cleanup errors"
                check(probe(code, OWNER_PROBE, OWNER_PREFIX), literal)
                wrong = substitute(code, "if (result == OK) { out[0]",
                                   "if (result == OK || result == EXPIRED) { out[0]")
                assert run(probe(wrong, OWNER_PROBE, OWNER_PREFIX)) != (0, literal, "")
                print("PASS E2.4 independent resource ownership and failed publication oracle")
        if args.phase == "core":
            return

        # Actual edited CLI runs on a disposable copy, not a generated result.
        tree = scratch / "learner"
        tool = tree / "tools/check_os_e24.py"
        tool.parent.mkdir(parents=True)
        tool.write_text(pathlib.Path(__file__).read_text())
        edited_sources = {}
        for id, (old, new, _, _) in cases.items():
            path = tree / lesson(id).relative_to(ROOT)
            path.parent.mkdir(parents=True)
            edited_sources[path] = substitute(sources[id], old, new)
            path.write_text(edited_sources[path])
        # Test the actual documented Run Only commands after edits, not just
        # the checker. Keep make's inherited recursive flags out of the copy.
        for relative in ("Makefile", "tools/lab.py", "native/course.json",
                         "native/examples/tests.json"):
            shutil.copyfile(ROOT / relative, tree / relative)
        env = os.environ.copy()
        for key in ("MAKEFLAGS", "MFLAGS", "MAKELEVEL", "MAKEOVERRIDES",
                    "SANITIZE", "KEEP_FILES"):
            env.pop(key, None)
        for id, (_, _, _, edited) in cases.items():
            if args.phase != "full" and args.phase != "run-only-" + id.split("-")[0]:
                continue
            made = subprocess.run(["make", "example", "EXAMPLE=os-" + id,
                                   "RUN_ONLY=1", "CC=" + args.compiler],
                                  cwd=tree, env=env, capture_output=True,
                                  text=True, timeout=90)
            assert (made.returncode, made.stdout.splitlines()[-1], made.stderr) == (
                0, edited, "")
        assert all(path.read_text() == code for path, code in edited_sources.items())
        if args.phase.startswith("run-only-"):
            print("PASS E2.4 actual edited Run Only and preserved sources: " + args.phase.removeprefix("run-only-"))
            return
        chapters = ("readiness", "ipc") if args.chapter == "both" else (args.chapter,)
        for chapter in chapters:
            if args.phase != "full" and args.phase != "learner-cli-" + chapter:
                continue
            cmd = ["python3", str(tool), "--compiler", args.compiler,
                   "--chapter", chapter, "--learner-edited"]
            p = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
            assert (p.returncode, p.stdout.strip(), p.stderr) == (
                0, "PASS E2.4 documented learner edits; sources unchanged", "")
            assert all(path.read_text() == code for path, code in edited_sources.items())
            bad_id = next(id for id in cases if id.startswith(chapter))
            bad = tree / lesson(bad_id).relative_to(ROOT)
            bad.write_text(sources[bad_id])
            p = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
            assert p.returncode == 1 and "Sources were not changed" in p.stderr
            assert bad.read_text() == sources[bad_id]
            assert all(path.read_text() == code for path, code in edited_sources.items()
                       if path != bad)
            bad.write_text(edited_sources[bad])
        if args.phase == "full":
            print("PASS E2.4 actual edited CLI accepts edits, rejects wrong bytes, preserves sources")
        else:
            print("PASS E2.4 actual edited CLI accepts edits, rejects wrong bytes, preserves sources: " +
                  args.phase.removeprefix("learner-cli-"))


if __name__ == "__main__":
    main()
