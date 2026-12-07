#!/usr/bin/env bash
# Trusted learner snapshot, external x86-64 Linux Docker host only. No in-page CUDA.
set -euo pipefail
export LC_ALL=C
ulimit -c 0
ulimit -f 65536
[[ $# -ge 4 && $# -le 263 ]] || { echo 'Usage: bash run-algorithms.sh IMAGE_ID_RECEIPT algorithms.cu NEW_EVIDENCE_DIR OP [U32_WORDS...]' >&2; exit 2; }
[[ $(uname -s) == Linux && $(uname -m) == x86_64 && $(id -u) != 0 ]] || { echo 'Requires ordinary non-root x86-64 Linux Docker host' >&2; exit 2; }
receipt=$1;src=$2;out=$3;shift 3
op=$1;args=("$@")
case "$op" in neighbor|group-sums|reduce|local-scan|scan|compact|gather|scatter|transpose|tiled-transpose) ;; *) echo 'Unknown bounded GPU-B operation' >&2; exit 2;; esac
for word in "${args[@]:1}"; do
 [[ $word =~ ^-?[0-9]{1,10}$ ]] || { echo 'Require bounded decimal CLI arguments' >&2; exit 2; }
done
root=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
base=sha256:1ae7da75d01d7b1317621c7a8f8b0f507a6e26182232f0ebfc38beb45ed3362d
revision=c3eeb6d19016960ab66789efdd8a3200cc30222a
[[ -f $receipt && ! -L $receipt && $(wc -c < "$receipt") -le 80 ]]
image=$(cat "$receipt");[[ $image =~ ^sha256:[0-9a-f]{64}$ ]]
[[ $(docker image inspect --format '{{.Id}}' "$image") == "$image" ]]
[[ $(docker image inspect --format '{{.Os}}/{{.Architecture}}' "$image") == linux/amd64 ]]
[[ $(docker image inspect --format '{{index .Config.Labels "org.c-foundry.gpu.base"}}' "$image") == "$base" ]]
[[ $(docker image inspect --format '{{index .Config.Labels "org.c-foundry.gpu.sim-revision"}}' "$image") == "$revision" ]]
# Output directory is owned by this invocation; never replace an existing tree.
[[ ! -e $out && ! -L $out && -d $(dirname "$out") ]] || { echo 'Choose a new evidence directory in an existing parent' >&2; exit 2; }
python3 - "$out" <<'PYOUT'
from pathlib import Path
import os,stat,sys
path=Path(os.path.abspath(sys.argv[1]))
for parent in path.parents:
    if not stat.S_ISDIR(parent.lstat().st_mode): raise SystemExit("Linked or non-directory evidence parent")
PYOUT
mkdir "$out";out=$(realpath "$out")
work=$(mktemp -d)
name=cf-gpu-b-${work##*.}
cleanup() {
 if [[ -s $work/container.id ]]; then docker rm -f "$(cat "$work/container.id")" >/dev/null 2>&1 || true; fi
 python3 - "$work" <<'PY'
from pathlib import Path
import shutil,sys
p=Path(sys.argv[1])
if p.is_dir() and not p.is_symlink(): shutil.rmtree(p)
PY
}
trap cleanup EXIT
[[ $name =~ ^cf-gpu-b-[A-Za-z0-9]+$ ]]
existing=$(docker container ls -aq --filter "name=^/$name$")
[[ -z $existing ]]
mkdir -m 700 "$work/source"
# Copy a bounded ordinary file twice, compare bytes/mode/size, fail closed on links.
# Private backing remains owner-writable so EROFS tests prove the read-only mount,
# not an unrelated chmod permission denial.
python3 - "$src" "$work/source/algorithms.cu" <<'PY'
from pathlib import Path
import hashlib,os,stat,sys
p=Path(os.path.abspath(sys.argv[1])); dst=Path(sys.argv[2])
for parent in p.parents:
 if not stat.S_ISDIR(parent.lstat().st_mode): raise SystemExit("Linked or non-directory source parent")
before=p.lstat()
if not stat.S_ISREG(before.st_mode) or before.st_size>16384: raise SystemExit("Require regular source <=16 KiB")
a=p.read_bytes();b=p.read_bytes();after=p.lstat()
if a!=b or len(a)!=before.st_size or (before.st_ino,before.st_size,before.st_mode,before.st_mtime_ns)!=(after.st_ino,after.st_size,after.st_mode,after.st_mtime_ns):
 raise SystemExit("Source changed during capture; stop concurrent editing")
dst.write_bytes(a);dst.chmod(0o600)
PY
cp "$root/in-container-algorithms.sh" "$work/in-container-algorithms.sh"
chmod 600 "$work/in-container-algorithms.sh"
(cd "$work/source";sha256sum algorithms.cu) | tee "$out/source-before.sha256"
# Retain the exact captured source for independent review; compiled binaries stay excluded from uploads.
cp "$work/source/algorithms.cu" "$out/algorithms.cu"
{
 printf 'local image id from build receipt: %s\n' "$image"
 sha256sum "$receipt"
 docker image inspect --format 'platform: {{.Os}}/{{.Architecture}} base={{index .Config.Labels "org.c-foundry.gpu.base"}} sim={{index .Config.Labels "org.c-foundry.gpu.sim-revision"}}' "$image"
 (cd "$work";sha256sum in-container-algorithms.sh)
 printf 'argument: %s\n' "${args[@]}"
} | tee "$out/host-provenance.txt"
argv=(timeout -k 10s 1200s docker run --rm --pull=never --platform linux/amd64 --network none
 --cidfile "$work/container.id" --name "$name" --cpus 2 --memory 6g --memory-swap 6g --pids-limit 512
 --cap-drop ALL --security-opt no-new-privileges
 --user "$(id -u):$(id -g)" --env HOME=/tmp --env NVIDIA_VISIBLE_DEVICES=void --env LC_ALL=C
 --mount "type=bind,src=$work/source,dst=/algorithm-source,readonly"
 --mount "type=bind,src=$work/in-container-algorithms.sh,dst=/run-algorithms.sh,readonly"
 --mount "type=bind,src=$out,dst=/evidence"
 --entrypoint bash "$image" /run-algorithms.sh "${args[@]}")
# Record exact argv from the same array executed below, plus host bind identity.
python3 - "$out" "$work" "$name" "${argv[@]}" <<'PYHOST'
import hashlib,json,os,stat,sys
from pathlib import Path
out,work,name=Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3]
paths={"source":work/"source","runner":work/"in-container-algorithms.sh","evidence":out}
def identity(p):
 st=p.stat();return {"path":str(p),"device":st.st_dev,"inode":st.st_ino,"mode":stat.S_IMODE(st.st_mode),"owner":st.st_uid}
proof={"argv":sys.argv[4:],"uid":os.getuid(),"gid":os.getgid(),"name":name,
       "host":{k:identity(v) for k,v in paths.items()},
       "source_file":identity(paths["source"]/"algorithms.cu"),
       "runner_sha256":hashlib.sha256(paths["runner"].read_bytes()).hexdigest(),
       "container_absent_before":True}
with (out/"host-docker-command.json").open("x") as f:json.dump(proof,f,indent=2);f.write("\n")
PYHOST
status=0
"${argv[@]}" 2>&1 | tee "$out/container.log" || status=$?
printf '%s\n' "$status" > "$out/container-exit.txt"
(cd "$work/source";sha256sum -c "$out/source-before.sha256") | tee "$out/source-after.txt"
cmp "$out/source-before.sha256" "$out/source.sha256"
# Check the actual sentinel appeared only in dedicated evidence and original
# source/runner stayed untouched. --rm must have removed our named container.
existing=$(docker container ls -aq --filter "name=^/$name$")
[[ -z $existing ]]
python3 - "$out" "$work" "$name" <<'PYAFTER'
import hashlib,json,sys
from pathlib import Path
out,work,name=Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3]
before=json.loads((out/"host-docker-command.json").read_text())
sentinel=b"c-foundry GPU-B: writable evidence only\n"
assert (out/"mount-evidence-sentinel.txt").read_bytes()==sentinel
assert sorted(p.name for p in (work/"source").iterdir())==["algorithms.cu"]
assert hashlib.sha256((work/"in-container-algorithms.sh").read_bytes()).hexdigest()==before["runner_sha256"]
proof={"name":name,"container_absent_after":True,"source_entries":["algorithms.cu"],
       "runner_sha256":before["runner_sha256"],"sentinel_sha256":hashlib.sha256(sentinel).hexdigest()}
with (out/"host-mapping-after.json").open("x") as f:json.dump(proof,f,indent=2);f.write("\n")
PYAFTER
printf 'PASS: captured inputs match container inputs and post-run bytes\n' > "$out/source-attestation.txt"
exit "$status"
