#!/usr/bin/env python3
"""Actual local Linux ELF library lab. Builds in a fresh temporary directory."""
import argparse
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SAMPLE = ROOT / "native/libraries/sample"
KIT = ROOT / "native/libraries/tinydb"
PROJECT = ROOT / "native/projects/tinydb"
EXAMPLES = ROOT / "native/examples"
STRICT = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror", "-O2", "-g"]
EXPECTED = {
    1: "value=9 rejected=1 retained=1",
    2: "value=12 rejected=1 retained=1",
    3: "value=15 rejected=1 retained=1",
    4: "abi=1 value=9",
    5: "loaded ABI 1",
    6: "abi=1 value=18",
    7: "abi=1 value=21",
    8: "id=8 name=Lin score=10\nmissing retained=1",
}

def run(args, *, check=True, env=None, cwd=None):
    result = subprocess.run([str(x) for x in args], text=True, capture_output=True,
                            timeout=60, env=env, cwd=cwd)
    if check and result.returncode:
        raise RuntimeError("command failed: " + shlex.join(map(str,args)) + "\n" +
                           result.stdout + result.stderr)
    return result

def require(condition, message):
    if not condition:
        raise AssertionError(message)

def tools_needed():
    if not sys.platform.startswith("linux"):
        raise RuntimeError("This workshop needs an actual Linux ELF toolchain; no other platform is claimed.")
    for tool in ("ar", "nm", "readelf", "make"):
        if not shutil.which(tool):
            raise RuntimeError("Required tool not found: " + tool)
    pkg = shutil.which("pkg-config") or shutil.which("pkgconf")
    if not pkg:
        raise RuntimeError("Install pkg-config or pkgconf on the supported Linux toolchain.")
    return pkg

def compile_obj(cc, flags, src, out, includes=(), pic=False):
    run(cc + flags + (["-fPIC"] if pic else []) +
        [item for inc in includes for item in ("-I", inc)] + ["-c", src, "-o", out])

def build_sample(cc, flags, src, d, version=True, alternate=False, shared=False):
    objects = []
    for name in ("sample_v2.c" if alternate else "sample.c",) + (("version.c",) if version else ()):
        obj = d / (name + ".o")
        compile_obj(cc, flags, src/name, obj, pic=shared)
        objects.append(obj)
    return objects

def shared_sample(cc, flags, src, d, alternate=False):
    lib = d/"libsample.so.1"
    run(cc + flags + ["-shared", "-Wl,-soname,libsample.so.1"] +
        build_sample(cc, flags, src, d, alternate=alternate, shared=True) + ["-o", lib])
    return lib

def export_names(path):
    result = run(["nm","-D","--defined-only",path])
    return {line.split()[-1].split("@")[0] for line in result.stdout.splitlines() if line.split()}

def kit(cc, flags, src, d, reference, caller, shared=True):
    """Only explicitly requested reference mode selects reference project modules."""
    module_dir = PROJECT/".reference" if reference else PROJECT
    wrapper = src/".reference/tinydbkit.c" if reference and src == KIT else src/"tinydbkit.c"
    objects = []
    for unit in (wrapper,module_dir/"table.c",module_dir/"query.c"):
        obj = d/(unit.stem+".o")
        compile_obj(cc,flags,unit,obj,(src,PROJECT),pic=shared)
        objects.append(obj)
    stage=d/"stage/usr"
    public=stage/"include"; public.mkdir(parents=True)
    libdir=stage/"lib"; pcdir=libdir/"pkgconfig";pcdir.mkdir(parents=True)
    shutil.copyfile(src/"tinydbkit.h",public/"tinydbkit.h")
    (pcdir/"tinydbkit.pc").write_text(
        "prefix=${pcfiledir}/../..\nlibdir=${prefix}/lib\nincludedir=${prefix}/include\n"
        "Name: tinydbkit\nDescription: Bounded TinyDB table/query library\nVersion: 1.0.0\n"
        "Libs: -L${libdir} -ltinydbkit\nCflags: -I${includedir}\n")
    env=dict(os.environ,PKG_CONFIG_PATH=str(pcdir),PKG_CONFIG_LIBDIR=str(pcdir))
    pkg=shutil.which("pkg-config") or shutil.which("pkgconf")
    cflags=shlex.split(run([pkg,"--cflags","tinydbkit"],env=env).stdout)
    libs=shlex.split(run([pkg,"--libs","tinydbkit"],env=env).stdout)
    require(run([pkg,"--modversion","tinydbkit"],env=env).stdout.strip()=="1.0.0","kit package version")
    client = d/"caller.c"; shutil.copyfile(caller,client)
    caller_obj = d/"caller.o"
    run(cc+flags+cflags+["-c",client,"-o",caller_obj])
    if shared:
        lib = libdir/"libtinydbkit.so.1.0.0"
        run(cc+flags+["-shared","-Wl,-soname,libtinydbkit.so.1",
            "-Wl,--version-script="+str(KIT/"exports.txt")]+objects+["-o",lib])
        require(export_names(lib)=={"tinydbkit_abi","tinydbkit_open","tinydbkit_statement","tinydbkit_close"},
                "private TinyDB symbols escaped")
        (libdir/"libtinydbkit.so.1").symlink_to(lib.name)
        (libdir/"libtinydbkit.so").symlink_to("libtinydbkit.so.1")
        run(cc+flags+[caller_obj]+libs+["-Wl,-rpath,"+str(libdir),"-o",d/"client"])
        require("libtinydbkit.so.1" in run(["readelf","-d",d/"client"]).stdout,"kit NEEDED missing")
    else:
        lib=libdir/"libtinydbkit.a"
        run(["ar","rcs",lib]+objects)
        run(cc+flags+[caller_obj,lib,"-o",d/"client"])
    return run([d/"client"])

def example(cc, flags, number, d, pkg):
    src=EXAMPLES/f"building-libraries-{number}"
    exe=d/"client"; caller=d/"caller.o"
    if number == 8:
        return kit(cc,flags,src,d,True,src/"main.c").stdout.strip()
    compile_obj(cc,flags,src/"main.c",caller,(src,))
    if number == 1:
        run(cc+flags+[caller]+build_sample(cc,flags,src,d,False)+["-o",exe])
    elif number == 2:
        lib=d/"libsample.a"
        run(["ar","rcs",lib]+build_sample(cc,flags,src,d,False))
        require("sample_get" in run(["nm",lib]).stdout,"archive symbol missing")
        run(cc+flags+[caller,lib,"-o",exe])
    elif number in (3,4):
        lib=shared_sample(cc,flags,src,d)
        run(cc+flags+[caller,lib,"-Wl,-rpath,$ORIGIN","-o",exe])
        if number == 4:
            before=run([exe]).stdout
            shared_sample(cc,flags,src,d,alternate=True)
            require(run([exe]).stdout==before,"unchanged caller changed result after private layout replacement")
    elif number == 5:
        lib=shared_sample(cc,flags,src,d)
        run(cc+flags+[caller,"-ldl","-o",exe])
        return run([exe,lib]).stdout.strip()
    elif number in (6,7):
        stage=d/"stage"; build=d/"objects"
        run(["make","-f",SAMPLE/"Makefile",f"SRC={src}",f"BUILD={build}",
             "CC="+shlex.join(cc),"CFLAGS="+shlex.join(flags[4:]),f"DESTDIR={stage}",
             "PREFIX=/usr","install"])
        pcdir=stage/"usr/lib/pkgconfig"
        env=dict(os.environ,PKG_CONFIG_PATH=str(pcdir),PKG_CONFIG_LIBDIR=str(pcdir))
        require(run([pkg,"--modversion","sample"],env=env).stdout.strip()=="1.0.0","pkg-config version")
        cflags=shlex.split(run([pkg,"--cflags","sample"],env=env).stdout)
        libs=shlex.split(run([pkg,"--libs","sample"],env=env).stdout)
        # Copy the client away from its original headers; use only installed headers.
        external=d/"consumer.c"; shutil.copyfile(src/"main.c",external)
        run(cc+flags+cflags+[external]+libs+["-Wl,-rpath,"+str(stage/"usr/lib"),"-o",exe])
        if number==7:
            dynamic=run(["readelf","-d",exe]).stdout
            require("libsample.so.1" in dynamic,"consumer NEEDED missing ABI-major name")
            require("libsample.so.1" in run(["readelf","-d",stage/"usr/lib/libsample.so.1.0.0"]).stdout,"SONAME absent")
    return run([exe]).stdout.strip()

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--compiler",default="gcc")
    p.add_argument("--example",type=int,choices=range(1,9))
    p.add_argument("--run-only",action="store_true")
    p.add_argument("--sanitize",action="store_true")
    p.add_argument("--learner",action="store_true")
    p.add_argument("--reference",action="store_true")
    p.add_argument("--static",action="store_true")
    args=p.parse_args()
    cc=shlex.split(args.compiler); flags=STRICT.copy()
    if args.sanitize: flags += ["-fsanitize=address,undefined","-fno-omit-frame-pointer"]
    if not cc or not shutil.which(cc[0]): raise RuntimeError('Requested compiler unavailable: '+args.compiler)
    pkg=tools_needed()
    if args.learner or args.reference:
        with tempfile.TemporaryDirectory(prefix="library-kit-") as d:
            result=kit(cc,flags,KIT,Path(d),args.reference,KIT/"contract.c",not args.static)
            print(result.stdout,end="")
        return
    for number in ([args.example] if args.example else range(1,9)):
        with tempfile.TemporaryDirectory(prefix="library-lab-") as d:
            actual=example(cc,flags,number,Path(d),pkg)
        if args.run_only: print(actual)
        else:
            require(actual==EXPECTED[number],f"lesson {number}: expected {EXPECTED[number]!r}, got {actual!r}")
            print(f"PASS library lesson {number}: {actual}")
if __name__=="__main__":
    try: main()
    except (RuntimeError,AssertionError,OSError,subprocess.TimeoutExpired) as exc:
        print(str(exc),file=sys.stderr)
        sys.exit(1)
