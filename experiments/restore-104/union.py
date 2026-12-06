"""Fail closed on the exact two finished experimental shard reports; not a release gate."""
import json,pathlib,sys,re,os
HERE=pathlib.Path(__file__).resolve().parent
LOCK=json.loads((HERE/"lock.json").read_text())
from prepare import PROJECTS,need
def verify(early,late,run,attempt,result):
    need(result=="success","experimental matrix failed/skipped/cancelled")
    scopes=[];sites=[];union=[]
    for report,shard,projects,tus in [(early,"early",PROJECTS[:11],77),(late,"late",PROJECTS[11:],72)]:
        need(report["identity"]=={"run":run,"attempt":attempt,"shard":shard},"wrong current experimental run/attempt/shard")
        need(report["source"]==LOCK and report["archive"]==LOCK["archive_sha256"],"wrong pinned experimental archive")
        need(report["projects"]==projects,"wrong restored contract shard")
        expected=["fresh_starter","uploaded_archive_sha","fresh_marker_build"]+["restored_edit_"+p for p in PROJECTS[:-1]]+["restored_contract_"+p for p in projects]
        need(report["stages"]==expected,"missing/duplicate experimental stages")
        scope=report["scope"];site=report["site"]
        need(re.fullmatch(r"foundry-restored-objects-[0-9a-f]{32}",scope),"bad cache scope")
        need(re.fullmatch(r"[0-9a-f]{64}",site),"bad site identity")
        offline=report["offline"]
        need(offline["active"] and offline["responsesServed"]==[] and
             "/__offline-probe/host-origin/refused" in offline["requestsRejected"],"origin refusal not proven")
        samples=offline["checkpoints"]
        need([s["phase"] for s in samples]==["Before offline transition","Browser offline emulation before origin disconnect","After offline reload","Fresh guest ready","Before restored contracts","After restored contracts"],"missing actual offline checkpoints")
        need(samples[0].get("status")==200 and samples[0].get("body")==samples[0]["probe"] and
             all(s.get("error")=="TypeError" for s in samples[2:]),"incorrect network probe evidence")
        need(len(set(s["probe"] for s in samples))==len(samples),"duplicate connectivity probe")
        totals=report["totals"];objects=totals["objectReuse"]
        need(totals["translationUnits"]==tus and totals["linkedInvocations"]==len(projects)
             and objects["freshLinks"]==len(projects) and objects["logicalUnits"]==tus,
             "wrong complete actual compilation/link coverage")
        need(objects["scope"]==scope and objects["fallbackUnits"]>=(0 if shard=="early" else 30)
             and objects["physicalCompiledUnits"]+objects["hits"]==tus
             and objects["physicalCompiledUnits"]==objects["misses"]+objects["fallbackUnits"],"invalid fresh private cache evidence")
        scopes.append(scope);sites.append(site);union.extend(projects)
    need(len(set(scopes))==2 and len(set(sites))==1 and union==PROJECTS,"wrong site/scope/exact ordered union")
def main():
    root=pathlib.Path(sys.argv[1])
    read=lambda shard:json.loads((root/f"restore-104-pass-{shard}-{os.environ['GITHUB_RUN_ATTEMPT']}"/"passed.json").read_text())
    verify(read("early"),read("late"),os.environ["GITHUB_RUN_ID"],os.environ["GITHUB_RUN_ATTEMPT"],os.environ["MATRIX_RESULT"])
    print("PASS two independently fresh offline guest restored shards, exact 16/149 logical TUs and 16 links; experimental result only")
if __name__=="__main__": main()
