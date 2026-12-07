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

SAMPLE_EXPORTS = {"sample_create","sample_set","sample_get","sample_free","sample_abi_version"}

def shared_sample(cc, flags, src, d, alternate=False):
    lib = d/"libsample.so.1"
    run(cc + flags + ["-shared", "-Wl,-soname,libsample.so.1",
                      "-Wl,--version-script="+str(SAMPLE/"exports.txt")] +
        build_sample(cc, flags, src, d, alternate=alternate, shared=True) + ["-o", lib])
    require(export_names(lib)==SAMPLE_EXPORTS,"Sample public exports do not match contract")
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

def check_kit_ownership(cc, flags, src, d, reference):
    module_dir = PROJECT/".reference" if reference else PROJECT
    wrapper = src/".reference/tinydbkit.c" if reference and src == KIT else src/"tinydbkit.c"
    wrapper_obj = d/"wrapper.o"
    compile_obj(cc,flags+["-Dmalloc=kit_probe_malloc","-Dcalloc=kit_probe_calloc",
                          "-Dfree=kit_probe_free"],wrapper,wrapper_obj,(src,PROJECT))
    objects=[wrapper_obj]
    for module in ("table","query"):
        obj=d/(module+".o")
        compile_obj(cc,flags,module_dir/(module+".c"),obj,(PROJECT,))
        objects.append(obj)
    probe_obj=d/"probe.o"
    probe=d/"probe.c"; shutil.copyfile(KIT/"ownership_contract.c",probe)
    compile_obj(cc,flags,probe,probe_obj,(src,))
    exe=d/"ownership"
    run(cc+flags+[probe_obj]+objects+["-o",exe])
    result=run([exe])
    require(result.stdout=="PASS TinyDB ownership: occupied/NULL refusal before allocation; NOMEM preserves output; allocations=2 releases=2\n",
            "TinyDB ownership probe output")
    return result.stdout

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
        require(export_names(stage/"usr/lib/libsample.so.1.0.0")==SAMPLE_EXPORTS,
                "staged Sample public exports do not match contract")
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
    modes=p.add_mutually_exclusive_group()
    modes.add_argument("--example",type=int,choices=range(1,9))
    modes.add_argument("--learner",action="store_true")
    modes.add_argument("--reference",action="store_true")
    p.add_argument("--run-only",action="store_true")
    p.add_argument("--sanitize",action="store_true")
    p.add_argument("--static",action="store_true")
    p.add_argument("--caller",type=Path,help="an extra public-only learner C caller, not the mandatory gate")
    p.add_argument("--manifest-expected",help="exact expected value from the shipped example manifest")
    args=p.parse_args()
    if args.caller and not args.learner: p.error("--caller requires --learner")
    if args.caller and (not args.caller.is_file() or args.caller.suffix!=".c"):
        p.error("--caller requires an existing C source file")
    if args.static and not (args.learner or args.reference): p.error("--static requires a project mode")
    if args.run_only and (args.learner or args.reference): p.error("--run-only is for worked examples")
    if args.manifest_expected is not None and (not args.example or args.run_only):
        p.error("--manifest-expected requires a checked worked example")
    if args.manifest_expected is not None:
        require(args.manifest_expected==EXPECTED[args.example],
                "example manifest expected output disagrees with independent library oracle")
    cc=shlex.split(args.compiler); flags=STRICT.copy()
    if args.sanitize: flags += ["-fsanitize=address,undefined","-fno-omit-frame-pointer"]
    if not cc or not shutil.which(cc[0]): raise RuntimeError("Requested compiler unavailable: "+args.compiler)
    pkg=tools_needed()
    if args.learner or args.reference:
        caller=args.caller or KIT/"contract.c"
        with tempfile.TemporaryDirectory(prefix="library-kit-") as d:
            result=kit(cc,flags,KIT,Path(d),args.reference,caller,not args.static)
            if args.caller: print("Learner custom caller (not the independent acceptance gate):")
            print(result.stdout,end="")
        if not args.caller:
            with tempfile.TemporaryDirectory(prefix="library-kit-ownership-") as d:
                print(check_kit_ownership(cc,flags,KIT,Path(d),args.reference),end="")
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
