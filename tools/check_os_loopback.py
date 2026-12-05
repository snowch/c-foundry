#!/usr/bin/env python3
"""Actual fixed IPv4-loopback fixtures, independent contracts, and edited CLI."""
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
    1: ("sent = 'Y'", "sent = 'Z'",
        "loopback=1 assigned_port=1 accepted=1 byte=Y closed=3",
        "loopback=1 assigned_port=1 accepted=1 byte=Z closed=3"),
    2: ("{4,'C','1','7','!',2,'O','K'}", "{4,'C','2','3','?',2,'N','O'}",
        "frames=C17!,OK request_eof=1 reply=Y reply_eof=1 closed=3",
        "frames=C23?,NO request_eof=1 reply=Y reply_eof=1 closed=3"),
    3: ("{4,'C','1','7','!',3,'X'}", "{4,'C','2','3','?',3,'X'}",
        "complete=C17! frames=1 incomplete=1 reply=N closed=3",
        "complete=C23? frames=1 incomplete=1 reply=N closed=3"),
}


def lesson(n):
    return ROOT / f"native/examples/os-loopback-{n}"


def substitute(source, old, new):
    assert source.count(old) == 1, old
    return source.replace(old, new)


# Calls to actual bind/connect are guarded BEFORE forwarding. The deliberate
# wildcard mutation below never binds anything but loopback; the guard rejects it.
# Wrappers also observe exact descriptor ownership and simulate only failures.
PROBE = r'''
#define _POSIX_C_SOURCE 200809L
#include <arpa/inet.h>
#include <assert.h>
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <sys/socket.h>
#include <unistd.h>

static int acquired[3], released[3], count, socket_calls, closes, mode;
static unsigned bound, connected;

static int observe_socket(int domain, int type, int protocol) {
    assert(domain == AF_INET && type == SOCK_STREAM && protocol == 0);
    ++socket_calls;
    if (mode == 1 && socket_calls == 2) { errno = EMFILE; return -1; }
    int fd = socket(domain,type,protocol);
    if (fd >= 0) { assert(count < 3); acquired[count++] = fd; }
    return fd;
}
static int observe_bind(int fd, const struct sockaddr *sa, socklen_t n) {
    if (n != sizeof(struct sockaddr_in)) { errno = EINVAL; return -1; }
    const struct sockaddr_in *a = (const struct sockaddr_in *)sa;
    if (a->sin_family != AF_INET ||
        a->sin_addr.s_addr != htonl(INADDR_LOOPBACK) || a->sin_port != 0) {
        errno = EINVAL;
        return -1; /* No kernel bind on a wrong address. */
    }
    assert(count == 1 && fd == acquired[0]);
    ++bound;
    return bind(fd, sa, n);
}
static int observe_connect(int fd, const struct sockaddr *sa, socklen_t n) {
    if (n != sizeof(struct sockaddr_in)) { errno = EINVAL; return -1; }
    const struct sockaddr_in *a = (const struct sockaddr_in *)sa;
    struct sockaddr_in own;
    socklen_t m = sizeof own;
    if (a->sin_family != AF_INET ||
        a->sin_addr.s_addr != htonl(INADDR_LOOPBACK) ||
        getsockname(acquired[0], (struct sockaddr *)&own, &m) == -1 ||
        m != sizeof own || !a->sin_port || a->sin_port != own.sin_port) {
        errno = EINVAL;
        return -1; /* Never forward an external or different destination. */
    }
    assert(count == 2 && fd == acquired[1]);
    ++connected;
    int result = connect(fd, sa, n);
    if (mode == 4 && result == 0) { errno = EINPROGRESS; return -1; }
    return result;
}
static int observe_option(int fd, int level, int option, void *out, socklen_t *n) {
    int result = getsockopt(fd, level, option, out, n);
    if (mode == 4 && result == 0 && level == SOL_SOCKET &&
        option == SO_ERROR && *n == sizeof(int)) *(int *)out = ECONNREFUSED;
    return result; /* Controlled completion-error fixture, not kernel timing. */
}
static int observe_accept(int fd, struct sockaddr *sa, socklen_t *n) {
    if (mode == 2) { errno = ECONNABORTED; return -1; }
    int accepted = accept(fd, sa, n);
    if (accepted >= 0) { assert(count < 3); acquired[count++] = accepted; }
    return accepted;
}
static int observe_close(int fd) {
    int i;
    for (i=0; i<count; ++i) if (acquired[i] == fd) break;
    assert(i < count && !released[i]);
    released[i]=1;
    ++closes;
    int result = close(fd);
    if (mode == 3 && closes == 1 && result == 0) { errno = EIO; return -1; }
    return result;
}

#define socket observe_socket
#define bind observe_bind
#define connect observe_connect
#define getsockopt observe_option
#define accept observe_accept
#define close observe_close
#include "local.c"
#undef socket
#undef bind
#undef connect
#undef getsockopt
#undef accept
#undef close
#include "framed.h"

static void reset(int selected_mode) {
    memset(released,0,sizeof released);
    count=socket_calls=closes=0;
    bound=connected=0;
    mode=selected_mode;
}
static void marker(int signo) { (void)signo; }
static void gone(const struct Local *link, int expected) {
    assert(count==expected && closes==expected);
    assert(link->listener==-1 && link->client==-1 && link->peer==-1 &&
           !link->pipe_policy);
    for (int i=0;i<count;++i) {
        assert(released[i] && fcntl(acquired[i],F_GETFL)==-1 && errno==EBADF);
    }
    struct sigaction check;
    assert(sigaction(SIGPIPE,NULL,&check)==0 && check.sa_handler==marker &&
           (check.sa_flags & SA_RESTART) && sigismember(&check.sa_mask,SIGUSR1)==1);
}
static struct sockaddr_in endpoint(int fd, int remote) {
    struct sockaddr_in address;
    socklen_t n=sizeof address;
    int r=remote?getpeername(fd,(struct sockaddr *)&address,&n):
                 getsockname(fd,(struct sockaddr *)&address,&n);
    assert(r==0 && n==sizeof address && address.sin_family==AF_INET &&
           address.sin_addr.s_addr==htonl(INADDR_LOOPBACK) && address.sin_port);
    return address;
}
static void check_pair(const struct Local *link) {
    assert(count==3 && bound==1 && connected==1 &&
           link->listener==acquired[0] && link->client==acquired[1] &&
           link->peer==acquired[2]);
    struct sockaddr_in l=endpoint(link->listener,0);
    struct sockaddr_in c=endpoint(link->client,0);
    struct sockaddr_in p=endpoint(link->peer,0);
    struct sockaddr_in cr=endpoint(link->client,1);
    struct sockaddr_in pr=endpoint(link->peer,1);
    assert(ntohs(l.sin_port)==link->port && link->port &&
           p.sin_port==l.sin_port && cr.sin_port==l.sin_port &&
           pr.sin_port==c.sin_port);
    for(int i=0;i<count;++i) {
        int flags=fcntl(acquired[i],F_GETFL);
        assert(flags!=-1 && (flags&O_NONBLOCK));
    }
}
static void start(struct Local *link, unsigned *closed) {
    reset(0);
    assert(local_open(link));
    check_pair(link);
    assert(local_stop(link,closed) && *closed==1 && closes==1);
    assert(fcntl(link->client,F_GETFL)!=-1 && fcntl(link->peer,F_GETFL)!=-1);
    assert(local_stop(link,closed) && *closed==1); /* no duplicate close */
}
static void first(const struct Decoder *d, size_t n) {
    const unsigned char expected[]={'A',0,'B','C'};
    assert(d->count==n && d->frames[0].length==4 &&
           memcmp(d->frames[0].data,expected,4)==0);
}
int main(void) {
    struct sigaction prior={.sa_flags=SA_RESTART}, original;
    prior.sa_handler=marker;
    assert(sigemptyset(&prior.sa_mask)==0 && sigaddset(&prior.sa_mask,SIGUSR1)==0);
    assert(sigaction(SIGPIPE,&prior,&original)==0);

    struct Local link;
    unsigned closed=0;
    start(&link,&closed);
    unsigned char spare[35]={0};
    assert(!local_write(link.client,spare,0) && !local_write(link.client,spare,35));
    assert(local_read(link.peer,spare,3).status==IO_TIMEOUT);
    const unsigned char bytes[]={4,'A',0,'B','C',2,'D','E'};
    struct Decoder d={.count=0};
    assert(local_write(link.client,bytes,sizeof bytes));
    assert(shutdown(link.client,SHUT_WR)==0 && receive_frames(link.peer,&d)==BOUNDARY_OK);
    first(&d,2);
    assert(d.frames[1].length==2 && d.frames[1].data[0]=='D' && d.frames[1].data[1]=='E');
    assert(local_close(&link,&closed) && closed==3);
    gone(&link,3);
    puts("PASS independent actual loopback endpoints, nonblocking flags, admission and binary frames");

    const unsigned char maxwire[]={16,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,
                                   16,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31};
    closed=0; start(&link,&closed); d=(struct Decoder){.count=0};
    assert(local_write(link.client,maxwire,sizeof maxwire) &&
           shutdown(link.client,SHUT_WR)==0 && receive_frames(link.peer,&d)==BOUNDARY_OK);
    assert(d.count==2 && d.frames[0].length==16 && d.frames[1].length==16);
    for (unsigned i=0;i<16;++i)
        assert(d.frames[0].data[i]==i && d.frames[1].data[i]==i+16);
    assert(local_close(&link,&closed) && closed==3); gone(&link,3);

    const unsigned char bad[]={4,'A',0,'B','C',17};
    const unsigned char zero[]={4,'A',0,'B','C',0};
    const unsigned char partial[]={4,'A',0,'B','C',3,'X'};
    const unsigned char complete[]={4,'A',0,'B','C'};
    const unsigned char *inputs[]={bad,zero,partial,complete};
    const size_t lengths[]={sizeof bad,sizeof zero,sizeof partial,sizeof complete};
    const enum Boundary outcomes[]={INVALID_FRAME,INVALID_FRAME,INCOMPLETE,TRANSFER_ERROR};
    for(size_t i=0;i<sizeof inputs/sizeof *inputs;++i) {
        closed=0; start(&link,&closed); d=(struct Decoder){.count=0};
        assert(local_write(link.client,inputs[i],lengths[i]));
        if(i!=3) assert(shutdown(link.client,SHUT_WR)==0);
        assert(receive_frames(link.peer,&d)==outcomes[i]); first(&d,1);
        assert(local_close(&link,&closed) && closed==3); gone(&link,3);
    }
    puts("PASS actual maximum, invalid/zero header, incomplete EOF and live timeout retain prior frame");

    closed=0; reset(1);
    assert(!local_open(&link) && local_close(&link,&closed) && closed==1); gone(&link,1);
    closed=0; reset(2);
    assert(!local_open(&link) && local_close(&link,&closed) && closed==2); gone(&link,2);
    closed=0; reset(4);
    assert(!local_open(&link) && local_close(&link,&closed) && closed==2); gone(&link,2);
    closed=0; reset(3);
    assert(local_open(&link) && !local_close(&link,&closed) && closed==2); gone(&link,3);
    assert(sigaction(SIGPIPE,&original,NULL)==0);
    puts("PASS independent acquisition, pending-connect error and cleanup failure ownership");
}
'''

EXPECTED_PROBE = (
    "PASS independent actual loopback endpoints, nonblocking flags, admission and binary frames\n"
    "PASS actual maximum, invalid/zero header, incomplete EOF and live timeout retain prior frame\n"
    "PASS independent acquisition, pending-connect error and cleanup failure ownership"
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compiler", default="gcc")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--learner-edited", action="store_true")
    mode.add_argument("--phase", choices=("full", "core", "run-only", "learner-cli"),
                      default="full", help="Internal host/guest CI phase; default runs every contract")
    args = parser.parse_args()
    cc = shlex.split(args.compiler)
    files = {n: {p.name: p.read_text() for p in lesson(n).iterdir()
                 if p.suffix in (".c", ".h")} for n in CASES}
    # Same implementations used in every lesson; do not silently duplicate or
    # drift from the accepted earlier portable decoder.
    assert all(files[n]["local.c"] == files[1]["local.c"] and
               files[n]["local.h"] == files[1]["local.h"] for n in CASES)
    for name in ("frame.h", "framed.h"):
        assert files[2][name] == files[3][name]
    prior = (ROOT / "native/examples/os-ipc-1/main.c").read_text()
    decoder = prior[prior.index("enum { LIMIT"):prior.index("\nint main(void)")].rstrip()
    expected_header = ("#ifndef FRAME_H\n#define FRAME_H\n\n#include <stddef.h>\n\n"
                       "/* Extracted unchanged from os-ipc/1; only the header wrapper is new. */\n"
                       + decoder + "\n\n#endif\n")
    assert files[2]["frame.h"] == expected_header

    with tempfile.TemporaryDirectory(prefix="foundry-loopback-") as directory:
        scratch = pathlib.Path(directory)
        exe = scratch / "example"

        def run(selected, probe=False):
            for name, content in selected.items():
                (scratch / name).write_text(content)
            if probe:
                (scratch / "probe.c").write_text(PROBE)
                source = ["probe.c"]
            else:
                source = ["main.c", "local.c"]
            subprocess.run(cc + FLAGS + source + ["-o", str(exe)], cwd=scratch,
                           check=True, timeout=60)
            result = subprocess.run([str(exe)], cwd=scratch, capture_output=True,
                                    text=True, timeout=15)
            return result.returncode, result.stdout.strip(), result.stderr

        if args.phase in ("full", "core"):
            for n, (old, new, original, edited) in CASES.items():
                selected = files[n]
                if args.learner_edited:
                    observed = run(selected)
                    if observed != (0, edited, ""):
                        raise SystemExit(f"Lesson {n}: expected {edited!r}, got {observed!r}. "
                                         "Check the documented main.c edit; sources were not changed.")
                else:
                    assert run(selected) == (0, original, "")
                    mutation = {**selected, "main.c": substitute(selected["main.c"], old, new)}
                    observed = run(mutation)
                    assert observed == (0, edited, "") and observed != (0, original, "")
                    print(f"PASS E3 original and literal edit: os-loopback-{n}")
            if args.learner_edited:
                print("PASS E3 documented learner edits; sources unchanged")
                return

            selected = files[2]
            assert run(selected, True) == (0, EXPECTED_PROBE, "")
            # Wildcard mutation is guarded BEFORE the actual bind call; it never
            # opens a wildcard listener or connects to an external endpoint.
            for name, old, new in (
                ("local.c", "htonl(INADDR_LOOPBACK) }\n    };", "htonl(INADDR_ANY) }\n    };"),
                ("local.c", "error != 0) return 0;", "error < 0) return 0;"),
                ("local.c", "write(fd, bytes + sent, request)", "write(fd, bytes, request)"),
                ("framed.h", "end(d) ? BOUNDARY_OK : INCOMPLETE", "end(d) ? BOUNDARY_OK : BOUNDARY_OK"),
                ("local.c", "if (!release(&link->peer, closed)) ok = 0;", "/* omitted peer release */"),
            ):
                wrong = {**selected, name: substitute(selected[name], old, new)}
                assert run(wrong, True) != (0, EXPECTED_PROBE, "")
            print("PASS E3 independent endpoint, frame, timeout and acquired-descriptor oracle; five safe wrong-result controls")

        if args.phase == "core":
            return

        # Follow the actual learner workflow in a disposable tree.
        tree = scratch / "learner"
        tool = tree / "tools/check_os_loopback.py"
        tool.parent.mkdir(parents=True)
        tool.write_text(pathlib.Path(__file__).read_text())
        originals = {}
        for n, (old, new, _, _) in CASES.items():
            target = tree / lesson(n).relative_to(ROOT)
            target.mkdir(parents=True)
            for name, code in files[n].items():
                if name == "main.c":
                    code = substitute(code, old, new)
                path = target / name
                path.write_text(code)
                originals[path] = code
        earlier = tree / "native/examples/os-ipc-1/main.c"
        earlier.parent.mkdir(parents=True)
        earlier.write_text(prior)
        for relative in ("Makefile", "tools/lab.py", "native/course.json",
                         "native/examples/tests.json"):
            shutil.copyfile(ROOT / relative, tree / relative)
        env = os.environ.copy()
        for key in ("MAKEFLAGS", "MFLAGS", "MAKELEVEL", "MAKEOVERRIDES",
                    "SANITIZE", "KEEP_FILES"):
            env.pop(key, None)
        for n, (_, _, _, expected) in CASES.items():
            if args.phase == "learner-cli":
                continue
            made = subprocess.run(["make", "example", f"EXAMPLE=os-loopback-{n}",
                                   "RUN_ONLY=1", "CC=" + args.compiler],
                                  cwd=tree, env=env, capture_output=True, text=True, timeout=90)
            assert (made.returncode, made.stdout.splitlines()[-1], made.stderr) == (0, expected, "")
        if args.phase == "run-only":
            assert all(path.read_text() == code for path, code in originals.items())
            print("PASS E3 actual edited Run Only and preserved sources")
            return
        cmd = ["python3", str(tool), "--compiler", args.compiler, "--learner-edited"]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=150)
        assert (result.returncode, result.stdout.strip(), result.stderr) == (
            0, "PASS E3 documented learner edits; sources unchanged", "")
        assert all(path.read_text() == code for path, code in originals.items())
        bad = tree / lesson(3).relative_to(ROOT) / "main.c"
        bad.write_text(files[3]["main.c"])
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=150)
        assert result.returncode == 1 and "sources were not changed" in result.stderr
        assert bad.read_text() == files[3]["main.c"]
        assert all(path.read_text() == code for path, code in originals.items() if path != bad)
        print("PASS E3 actual edited CLI accepts all documented changes, rejects wrong result, preserves sources")


if __name__ == "__main__":
    main()
