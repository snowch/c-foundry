"""Create isolated learner-specific validation-only helper from exact restored pilot."""
from pathlib import Path
import subprocess,sys
REPO=Path(sys.argv[1]).resolve()
HERE=Path(sys.argv[2]).resolve()
HERE.mkdir(parents=True,exist_ok=True)
def git(path):
    exact=subprocess.check_output(["git","-C",str(REPO),"show","HEAD:"+path])
    assert exact==(REPO/path).read_bytes(),"tracked exact helper changed: "+path
    return exact
def once(s,a,b):
    assert s.count(a)==1,(a,s.count(a))
    return s.replace(a,b)
s=git("tools/project_object_reuse.py").decode()
s=once(s,'"""Private restored-GCC pilot: reuse only verified translation-unit objects."""','"""LOCAL validation-only experiment; separate learner scope, fresh shadow compile each hit."""')
s=once(s,'ENV = "FOUNDRY_RESTORED_OBJECT_DIR"','''ENV = "FOUNDRY_LEARNER_OBJECT_EXPERIMENT_DIR"
ROLE = "FOUNDRY_LEARNER_OBJECT_EXPERIMENT_ROLE"
ALLOWED = {"tinydb", *("tinydb-"+name for name in "query persistence pager index planner recovery app column analytics operators transaction versions journal".split())}''')
s=s.replace("foundry-restored-objects-","foundry-learner-proof-").replace("restored-phase","learner-proof-phase")
s=once(s,' or not project.startswith("tinydb"):', ' or project not in ALLOWED or os.environ.get(ROLE) not in {"starter","edited"}:')
s=once(s,'"""Only opt-in restored runs call this. Never reuse the linked test binary."""','"""Explicit scratch experiment only; never reuse any linked test or test outcome."""')
s=once(s,'evidence["scope"] = cache.name','''evidence["scope"] = cache.name
        evidence["role"] = os.environ.get(ROLE)
        evidence["validation_only"] = True''')
# Full validation shadow compile per selected hit. Same original source, cwd and flags;
# compiled object is compared then discarded, not linked or admitted.
s=once(s,'record.update(status="hit", admitted=True)', '''record.update(status="hit", admitted=True)
                shadow = work / (str(index) + "-validation-only.o")
                proof = subprocess.run([cc] + flags + ["-c", source, "-o", str(shadow)],
                                       stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)
                if proof.stdout or proof.stderr or not shadow.stat().st_size:
                    raise ValueError("hit shadow compilation was not silent success")
                if dependency_snapshot([r[0] for r in detail["dependencies"]]) != detail["dependencies"]:
                    raise ValueError("dependency changed during hit validation")
                if file_sha(shadow) != actual:
                    raise ValueError("hit object differs from independent fresh original-source compiler output")
                record["fresh_shadow_sha256"] = actual
                shadow.unlink()''')
s=once(s,'objects.append(str(obj))','''# Recheck selected dependencies and bytes immediately before adding object.
            if dependency_snapshot([r[0] for r in detail["dependencies"]]) != detail["dependencies"]:
                raise ValueError("dependency changed before fresh linking")
            if file_sha(obj) != actual:
                raise ValueError("object changed before fresh linking")
            objects.append(str(obj))''')
# Explicitly distinguish local learner proof record from production restored object evidence.
(HERE/"learner_object_proof.py").write_text(s)
p=git("tools/project_profile.py").decode()
old='''            if destination and os.environ.get("FOUNDRY_RESTORED_OBJECT_DIR"):'''
new='''            if destination and os.environ.get("FOUNDRY_LEARNER_OBJECT_EXPERIMENT_DIR"):
                if os.environ.get("FOUNDRY_RESTORED_OBJECT_DIR"):
                    raise ValueError("learner proof and restored scope must never coexist")
                # Scratch-only experimental caller. No production restored scope changed.
                from learner_object_proof import compile_project
                record["learner_object_proof"] = {}
                compiled = compile_project(command, binary, project=project, reference=reference,
                    sanitize=sanitize, compiler=compiler, flags=flags, inputs=inputs,
                    source_paths=source_paths, evidence=record["learner_object_proof"])
            elif destination and os.environ.get("FOUNDRY_RESTORED_OBJECT_DIR"):'''
p=once(p,old,new)
(HERE/"scratch_project_profile.py").write_text(p)
