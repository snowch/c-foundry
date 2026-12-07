#!/usr/bin/env bash
# Actual bounded external CUDA GPU-B algorithm experiment; source read-only, evidence writable.
set -eo pipefail
ulimit -c 0
ulimit -f 32768
[[ $# -ge 1 && $# -le 260 ]]
args=("$@")
out=/evidence
sim=/opt/gpgpu-sim
[[ $(uname -m) == x86_64 && -f /algorithm-source/algorithms.cu && -d $out ]]
# Actual Linux mount proof before compiler or learner code executes. The
# write attempts must fail with EROFS (not mode-bit EACCES); no source mutation.
python3 - <<'PYMOUNT'
import errno,hashlib,json,os,stat
from pathlib import Path
paths={"source":Path("/algorithm-source"),"runner":Path("/run-algorithms.sh"),"evidence":Path("/evidence")}
out=paths["evidence"];raw=Path("/proc/self/mountinfo").read_bytes()
assert len(raw)<=1024*1024
with (out/"mountinfo.txt").open("xb") as f:f.write(raw)
def identity(p):
 st=p.stat()
 return {"path":str(p),"device":st.st_dev,"inode":st.st_ino,
         "readonly":bool(os.statvfs(p).f_flag & os.ST_RDONLY),"mode":stat.S_IMODE(st.st_mode),"owner":st.st_uid}
observed={k:identity(v) for k,v in paths.items()}
assert (os.getuid()==os.geteuid()!=0) and os.getgid()==os.getegid()
assert observed["source"]["readonly"] and observed["runner"]["readonly"] and not observed["evidence"]["readonly"]
assert observed["source"]["mode"]==0o700 and observed["runner"]["mode"]==0o600
assert all(x["owner"]==os.getuid() for x in observed.values())
def refused(p,flags):
 try:fd=os.open(p,flags,0o600)
 except OSError as error:
  assert error.errno==errno.EROFS,(str(p),error.errno)
  return error.errno
 else:
  os.close(fd)
  raise RuntimeError("Unexpected writable read-only path: "+str(p))
source_file=paths["source"]/"algorithms.cu"
assert identity(source_file)["mode"]==0o600 and identity(source_file)["owner"]==os.getuid()
probes={
 "source_create":refused(paths["source"]/"mount-readonly-refusal-probe",os.O_WRONLY|os.O_CREAT|os.O_EXCL),
 "source_open_write":refused(source_file,os.O_WRONLY|os.O_APPEND),
 "runner_open_write":refused(paths["runner"],os.O_WRONLY|os.O_APPEND)}
sentinel=b"c-foundry GPU-B: writable evidence only\n"
with (out/"mount-evidence-sentinel.txt").open("xb") as f:f.write(sentinel)
proof={"uid":os.getuid(),"euid":os.geteuid(),"gid":os.getgid(),"egid":os.getegid(),
       "container":observed,"source_file":identity(source_file),"probes":probes,
       "source_entries":sorted(p.name for p in paths["source"].iterdir()),
       "runner_sha256":hashlib.sha256(paths["runner"].read_bytes()).hexdigest(),
       "sentinel_sha256":hashlib.sha256(sentinel).hexdigest()}
assert proof["source_entries"]==["algorithms.cu"]
with (out/"container-mapping.json").open("x") as f:json.dump(proof,f,indent=2);f.write("\n")
PYMOUNT
cd "$sim"
source "$sim/setup" > "$out/setup.log" 2>&1
set -u
{
  printf 'requested simulator mode: PTX functional (not physical performance)\n'
  printf 'stream ordering: line-buffered stdout and stderr\n'
  stdbuf --version
  printf 'architecture: '; uname -m
  printf 'simulator revision: '; git -c safe.directory="$sim" -C "$sim" rev-parse HEAD
  printf 'CUDA toolchain:\n'; nvcc --version
  printf 'C toolchain:\n'; cc --version
} | tee "$out/provenance.txt"
[[ $(git -c safe.directory="$sim" -C "$sim" rev-parse HEAD) == c3eeb6d19016960ab66789efdd8a3200cc30222a ]]
grep -Eq 'V12[.]8[.]61' "$out/provenance.txt"
grep -Eq '^cc .* 13[.]3[.]0$' "$out/provenance.txt"
(cd /algorithm-source; sha256sum algorithms.cu) | tee "$out/source.sha256"
record() { printf '+ '; printf '%q ' "$@"; printf '\n'; "$@"; }
mkdir "$out/build"
cd "$out/build"
record timeout -k 10s 180s nvcc -std=c++17 -O2 --cudart shared -gencode arch=compute_70,code=compute_70 /algorithm-source/algorithms.cu -o ./algorithms \
  2>&1 | tee "$out/cuda-build.log"
ldd ./algorithms | tee "$out/ldd.txt"
runtime=$(awk '/libcudart[.]so/{print $3}' "$out/ldd.txt")
[[ -n $runtime && $(readlink -f "$runtime") == "$sim"/lib/* ]] || { echo 'CUDA runtime is not pinned GPGPU-Sim' >&2; exit 1; }
cp "$sim"/configs/tested-cfgs/SM7_QV100/* .
sha256sum ./*.config ./*.icnt ./*.xml | tee "$out/config.sha256"
# This actual program status is retained independently of the outer Docker status.
# Runtime/semantic negative cases must reach actual execution, not generic compile failure.
set +e
record env PTX_SIM_MODE_FUNC=1 timeout -k 10s 180s stdbuf -oL -eL ./algorithms "${args[@]}" 2>&1 | tee "$out/simulator.log"
statuses=("${PIPESTATUS[@]}")
set -e
[[ ${statuses[1]} -eq 0 ]] || exit 1
printf '%s\n' "${statuses[0]}" > "$out/program-exit.txt"
exit "${statuses[0]}"
