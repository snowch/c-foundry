#!/usr/bin/env python3
"""Actual local GCC integration + independent controlled lifecycle negatives."""
import contextlib, copy, hashlib, importlib.util, io, json, os, shutil, subprocess, tempfile, threading, time
from pathlib import Path
repo=Path(__file__).resolve().parent.parent
spec=importlib.util.spec_from_file_location("worker",repo/"tools/local-linux/native_example_worker.py")
worker=importlib.util.module_from_spec(spec);spec.loader.exec_module(worker)
cases=[c for c in json.loads((repo/"tests/native-ne7-cases.json").read_text())["cases"] if c["id"] in worker.HEAVY_BUILD_MANIFESTS]
assert len(cases)==4
serial=10000
proof_expected=[];proof_lines=[];proof_collect=True;proof_original=[]
def req(route,mode,source=None):
    global serial
    serial+=1
    return {"id":f"{serial:032x}","example":route,"file":"main.c","mode":mode,"source":source,"compiler":"gcc","action":"run"}
def source(case,variant):
    result=(repo/"native/examples"/case["id"]/"main.c").read_text()
    for edit in case["variants"][variant]["edits"]:
        assert result.count(edit["from"])==1;result=result.replace(edit["from"],edit["to"])
    return result
def runner(manager,request,progress=lambda _:None,cancelled=lambda:False):
    log=io.StringIO();stages=[];before=time.monotonic_ns()
    def observed(stage):stages.append(stage);progress(stage)
    with contextlib.redirect_stdout(log):
        result=worker.execute(request,manager.starter,observed,cancelled,companions=manager)
    lines=log.getvalue().splitlines()
    receipts=[json.loads(line.removeprefix("Native companion execution ")) for line in lines if line.startswith("Native companion execution ")]
    if proof_collect and receipts and result.get("status")=="ran":
        r=receipts[0];proof_expected.append({"id":request["id"],"example":request["example"],"mode":request["mode"],
          "sourceSha256":result["executedSourceSha256"],"ackBefore":str(before),"strategy":r["strategy"]})
        proof_lines.extend(lines)
    if proof_collect and not receipts and result.get("status")=="ran":
        # Capture the actual first arbitrary current original fallback; derive
        # expected command/source independently, not from returned receipt fields.
        manifest=json.loads((repo/"native/examples/tests.json").read_text())[request["example"]][0]
        flags=["-std=c17","-Wall","-Wextra","-Wpedantic","-Werror","-O1","-g",*manifest.get("flags",[])]
        command=["gcc",*[x for x in flags if not x.startswith("-l")],
                 *["native/examples/"+x for x in manifest["sources"]],
                 *[x for x in flags if x.startswith("-l")],"-o","example"]
        compact=lambda value:json.dumps(value,separators=(",",":"),ensure_ascii=False).encode()
        source_bytes=request["source"] if request["mode"]=="current" else (repo/"native/examples"/request["example"]/request["file"]).read_text()
        proof_original.append({"expected":{"id":request["id"],"example":request["example"],"file":request["file"],"mode":request["mode"],"compiler":"gcc",
          "sourceSha256":hashlib.sha256(source_bytes.encode()).hexdigest(),"manifestSha256":hashlib.sha256(compact(dict(sorted(manifest.items())))).hexdigest(),
          "commandSha256":hashlib.sha256(compact(command)).hexdigest(),"translationUnits":17,"budgetMaxSeconds":360,
          "ackBefore":str(before),"strategy":"original","expectedStatus":"ran"},"lines":lines})
    return result,stages,receipts,lines
def positive(result,want,source_bytes):
    assert result["status"]=="ran" and result["run"]["exit"]==want["exit"]==0
    assert result["run"]["stdout"]==want["stdout"] and result["run"]["stderr"]==""
    assert result["build"]["exit"]==0 and result["build"]["stdout"]==result["build"]["stderr"]==""
    assert all(result[stage][key] is False for stage in ("build","run") for key in ("timedOut","cancelled","stdoutTruncated","stderrTruncated"))
    assert result["executedSourceSha256"]==hashlib.sha256(source_bytes.encode()).hexdigest()
    assert result["sourceFiles"]==[{k:result[k] for k in ("file","sourcePath","submittedSourceSha256","executedSourceSha256")}]
def acknowledge(m,request):
    assert m.pending[request["example"]]==request["id"]
    out=io.StringIO()
    with contextlib.redirect_stdout(out):m.reconcile(request["id"],"ack")
    if proof_collect:proof_lines.extend(out.getvalue().splitlines())
    assert request["example"] not in m.pending
def actual_fallback(result,stages,receipts,lines):
    assert "companion-original" in stages and not receipts and "companion" not in result
    starts=[json.loads(x.split(" start ",1)[1]) for x in lines if x.startswith("Native worked-example build capacity start ")]
    ends=[json.loads(x.split(" finish ",1)[1]) for x in lines if x.startswith("Native worked-example build capacity finish ")]
    assert len(starts)==len(ends)==1 and 0<starts[0]["budgetSeconds"]<=360 and starts[0]["translationUnits"]==17
    assert ends[0]["exit"]==0
# Deterministic boundary checks on the actual helper's _run Budget selection.
# Stop before any compiler invocation; the actual host integration below
# independently exercises real GCC output, cancellation and expiry.
def verify_trial_deadlines():
    from unittest.mock import patch
    spec=importlib.util.spec_from_file_location('cold_budget_control',repo/'tools/local-linux/native_companion.py')
    helper=importlib.util.module_from_spec(spec);spec.loader.exec_module(helper)
    assert (helper.COLD_TRIAL_SECONDS,helper.TRIAL_SECONDS,helper.SHADOW_SECONDS)==(480,360,360)
    assert (worker.COMPANION_STARTER_SECONDS,worker.COMPANION_CURRENT_SECONDS)==(840,390)
    assert (helper.PREPROCESS_SECONDS,helper.COMPILE_SECONDS,helper.IDENTITY_SECONDS,helper.LINK_SECONDS,helper.RUN_SECONDS)==(20,45,60,30,30)
    assert (helper.SESSION_SECONDS,helper.ENTRY_SECONDS)==(3600,1800)
    unit=10**9;t0=4000*unit;clock=[t0];cancelled=[False];route=cases[0]['id']
    class StopProbe(Exception):pass
    with patch.object(helper,'now',side_effect=lambda:clock[0]),helper.CompanionTrial(repo/'native','a'*64,cancelled=lambda:cancelled[0]) as trial:
        found=[]
        @contextlib.contextmanager
        def capture(route,source,mode,budget):
            found.append(budget);raise StopProbe()
            yield
        trial._workspace=capture
        def probe(mode,shadow,outer):
            try:trial._run(route,mode,shadow=shadow,request_deadline_ns=t0+outer*unit)
            except StopProbe:return found[-1]
            raise AssertionError('Expected actual chosen budget')
        def rejects(fn):
            try:fn()
            except helper.TrialFailure:return
            raise AssertionError('Expired/cancelled/invalid trial not refused')
        cold=probe('starter',True,840);assert cold.deadline==t0+480*unit
        clock[0]=t0+361*unit;assert cold.seconds(20)==20
        clock[0]=t0+479*unit;assert cold.seconds(20)==1
        clock[0]=t0+480*unit;rejects(lambda:cold.seconds(20));clock[0]=t0
        assert probe('starter',True,370).deadline==t0+370*unit
        rejects(lambda:probe('current',True,840))
        trial.cache[route]=object();trial.admissions[route]=(t0-unit,None,None,None)
        for mode,outer in [('current',390),('starter',840)]:
            warm=probe(mode,False,outer);assert warm.deadline==t0+360*unit
            clock[0]=t0+360*unit;rejects(lambda:warm.seconds(20));clock[0]=t0
        trial.admissions[route]=(t0-1500*unit,None,None,None)
        assert probe('current',False,390).deadline==t0+300*unit
        trial.admissions[route]=(t0-1800*unit,None,None,None);rejects(lambda:probe('current',False,390))
        assert probe('starter',True,840).deadline==t0+480*unit
        cancelled[0]=True;rejects(lambda:cold.seconds(20));rejects(lambda:probe('starter',True,840));cancelled[0]=False
        trial.created=t0-3500*unit;assert probe('starter',True,840).deadline==t0+100*unit
        trial.created=t0-3600*unit;rejects(lambda:probe('starter',True,840))
    print('PASS controlled actual cold split480/warm360/private840/current390, unchanged per-command/session/entry clamp and cancellation (no compiler/guest claim)')
verify_trial_deadlines()

with tempfile.TemporaryDirectory(prefix="foundry-native-companion-host-") as temp:
    starter=Path(temp)/"native";shutil.copytree(repo/"native",starter)
    manager=worker.CompanionManager(starter)
    try:
        first=cases[0];route=first["id"];edited=source(first,1);original=source(first,0)
        first_request=req(route,"current",edited)
        result,progress,receipts,lines=runner(manager,first_request)
        positive(result,first["variants"][1],edited);actual_fallback(result,progress,receipts,lines)
        assert manager.helper is None and manager.trial is None
        print("PASS actual first arbitrary current original GCC once; no starter prerequisite/lazy helper/cache")
        for case in cases:
            route=case["id"];original=source(case,0);edited=source(case,1)
            cold_request=req(route,"starter");cold,progress,receipts,_=runner(manager,cold_request)
            positive(cold,case["variants"][0],original);assert len(receipts)==1
            c=receipts[0];assert c["strategy"]=="cold" and c["physicalCompanionCompiles"]==16 and c["cacheHits"]==0
            assert c["referenceVerified"] is True and c["binarySha256"]==c["referenceBinarySha256"] and c["selectedFresh"] is True
            assert c["stageCount"]==89 and c["admissionPendingAck"] is True and len(manager.trial.cache[route]["objects"])==16
            assert all(f"companion-part-{i}" in progress for i in range(1,17)) and "companion-reference" in progress
            assert not list(manager.trial.session.iterdir());acknowledge(manager,cold_request)
            warm_request=req(route,"current",edited);warm,progress,receipts,_=runner(manager,warm_request)
            positive(warm,case["variants"][1],edited);w=receipts[0]
            assert w["strategy"]=="warm" and w["cacheHits"]==16 and w["physicalCompanionCompiles"]==0 and w["referenceVerified"] is False
            assert w["stageCount"]==37 and w["companionKeysSha256"]==c["companionKeysSha256"] and "companion-reference" not in progress
            assert "companion-selected" in progress and "companion-link" in progress and "running" in progress
            assert not list(manager.trial.session.iterdir());acknowledge(manager,warm_request)
            # Valid exact starter warm uses one new selected compile/link/run.
            st=req(route,"starter");again,_,receipts,_=runner(manager,st)
            positive(again,case["variants"][0],original);assert receipts[0]["strategy"]=="warm" and receipts[0]["cacheHits"]==16 and not receipts[0]["referenceVerified"]
            acknowledge(manager,st)
            print("PASS actual cold exact original shadow and warm edited + warm starter fresh GCC",route)
        proof_collect=False
        assert len(proof_original)==1
        subprocess.run(["node",str(repo/"tests/native-companion-receipt-control.cjs")],input=json.dumps({"scope":"actual host compiler only","expected":proof_expected,"lines":proof_lines,"original":proof_original[0]}),text=True,check=True)
        # Chapter-79 headings are immutable route inputs, just like C sources.
        # Replacing only the reviewed ordinal with its prior value must fail
        # the same complete 98+18 member gate; never ignore documentation bytes.
        for index,case in enumerate(cases,1):
            pinned=case["id"];readme=starter/"examples"/pinned/"README.md";saved=readme.read_bytes()
            current=f"## 79.{index} ".encode();prior=f"## 78.{index} ".encode()
            assert pinned==f"local-db-service-{index}" and saved.count(current)==1
            assert manager.helper.input_tree(starter,pinned)==manager.helper.INPUT_PINS[pinned]
            readme.write_bytes(saved.replace(current,prior))
            try:
                try:manager.helper.input_tree(starter,pinned)
                except manager.helper.TrialFailure as error:assert "immutable full route/project input map mismatch" in str(error)
                else:raise AssertionError("stale route README accepted")
            finally:readme.write_bytes(saved)
        route=first["id"];original=source(first,0);edited=source(first,1)
        readme=starter/"examples"/route/"README.md";saved=readme.read_bytes();readme.write_bytes(saved.replace(b"## 79.1 ",b"## 78.1 "))
        try:
            r,st,rr,lines=runner(manager,req(route,"current",edited));positive(r,first["variants"][1],edited);actual_fallback(r,st,rr,lines)
            assert any("immutable full route/project input map mismatch" in x for x in lines) and route not in manager.trial.admissions
            assert all(c["id"] in manager.trial.admissions for c in cases[1:])
        finally:readme.write_bytes(saved)
        recovered=req(route,"starter");r,_,rr,_=runner(manager,recovered);positive(r,first["variants"][0],original)
        assert len(rr)==1 and rr[0]["strategy"]=="cold" and rr[0]["referenceVerified"] is True
        acknowledge(manager,recovered)
        print("PASS exact four current route README pins reject stale ordinals; actual warm fallback revokes only changed route, exact restore requalifies cold")
        broken_request=req(route,"current",edited+"\n#error intentional_companion_selected_failure\n")
        broken,progress,receipts,_=runner(manager,broken_request)
        assert broken["status"]=="build-failed" and broken["build"]["exit"]!=0 and "intentional_companion_selected_failure" in broken["build"]["stderr"]
        assert "run" not in broken and "companion-link" not in progress and receipts[0]["admissionPendingAck"] is True and receipts[0]["selectedErrorVerified"] is True and receipts[0]["stageCount"]==35
        acknowledge(manager,broken_request);fixed_request=req(route,"current",edited);fixed,_,receipts,_=runner(manager,fixed_request)
        positive(fixed,first["variants"][1],edited);assert receipts[0]["cacheHits"]==16;acknowledge(manager,fixed_request)
        print("PASS actual ordinary selected compiler diagnostic preserves verified companions after ack; repaired fresh selected/link/program")
        # A lost ack cannot leave an unconfirmed route reusable.
        pending=req(route,"current",edited);r,_,_,_=runner(manager,pending);assert r["status"]=="ran" and manager.pending[route]==pending["id"]
        lost=req(route,"current",edited);r,st,rr,lines=runner(manager,lost);positive(r,first["variants"][1],edited);actual_fallback(r,st,rr,lines)
        assert route not in manager.trial.admissions
        # Late abandon of newly published cold result revokes pending admission.
        cold_req=req(route,"starter");r,_,_,_=runner(manager,cold_req);assert r["status"]=="ran"
        manager.reconcile(cold_req["id"],"abandon");assert route not in manager.trial.admissions
        r,st,rr,lines=runner(manager,req(route,"current",edited));actual_fallback(r,st,rr,lines)
        print("PASS actual lost ack and late abandon revoke; next arbitrary current original once")
        # A matching late cancel wins admission over an acknowledgement.
        exchange=Path(temp)/"exchange";exchange.mkdir()
        cold_req=req(route,"starter");r,_,_,_=runner(manager,cold_req);assert r["status"]=="ran"
        transfer=cold_req["id"];prefix=worker.PREFIX+transfer
        (exchange/(prefix+".cancel")).write_text("cancel");(exchange/(prefix+".ack")).write_text("received")
        worker.reconcile_companion_marker(exchange,transfer,"ack",manager)
        assert route not in manager.trial.admissions and not list(exchange.iterdir())
        # An unowned wrong request must not revoke another route's valid
        # admitted objects, even if its stray cancellation marker exists.
        other=cases[2]["id"];foreign=req(other,"current",source(cases[2],1));prefix=worker.PREFIX+foreign["id"]
        (exchange/(prefix+".data")).write_text(json.dumps(foreign));(exchange/(prefix+".request")).write_text("run");(exchange/(prefix+".cancel")).write_text("cancel")
        worker.serve_request(exchange,exchange/(prefix+".request"),foreign["id"],starter,ownership={},companions=manager)
        assert other in manager.trial.admissions
        refused=json.loads((exchange/(prefix+".result")).read_text());assert refused["status"]=="failed"
        print("PASS actual late cancel beats ack; wrong unowned cancellation cannot revoke another valid route")
        # A real accepted same-ID admission can still be revoked by a
        # delayed abandon after ACK has already been consumed.
        cold_req=req(route,"starter");r,_,_,_=runner(manager,cold_req);assert r["status"]=="ran";acknowledge(manager,cold_req)
        assert manager.accepted[route]==cold_req["id"]
        manager.reconcile(cold_req["id"],"abandon")
        assert route not in manager.trial.admissions and route not in manager.accepted
        # Place a real matching cancellation marker in the exact report
        # publication window; serve_request must never erase it before
        # parent acknowledgement/abandon reconciliation.
        owned_request=req(route,"starter");transfer=owned_request["id"];prefix=worker.PREFIX+transfer
        (exchange/(worker.PREFIX+"v4.ready")).write_text("4")
        probe=exchange/(prefix+".probe");probe.write_text(json.dumps({"kind":"probe-request","id":transfer,"version":"4","example":route,"file":"main.c","mode":"starter","action":"run","compiler":"gcc"}))
        ack=worker.acknowledge_probe(probe,transfer,{},exchange)
        (exchange/(prefix+".data")).write_text(json.dumps(owned_request));(exchange/(prefix+".request")).write_text("run")
        actual_publish=worker.publish
        def publish_late_cancel(path,value):
            actual_publish(path,value)
            if path.name==prefix+".result":(exchange/(prefix+".cancel")).write_text("cancel")
        worker.publish=publish_late_cancel
        try:
            with contextlib.redirect_stdout(io.StringIO()):worker.serve_request(exchange,exchange/(prefix+".request"),transfer,starter,ownership={transfer:ack},companions=manager)
        finally:worker.publish=actual_publish
        assert (exchange/(prefix+".cancel")).exists() and manager.pending[route]==transfer
        (exchange/(prefix+".ack")).write_text("received");worker.reconcile_companion_marker(exchange,transfer,"ack",manager)
        assert route not in manager.trial.admissions and not (exchange/(prefix+".cancel")).exists()
        print("PASS actual accepted late abandon and cancellation marker arriving during real report publication revoke")


        # Exact expiry, no cross-route invalidation or stale objects.
        other=cases[1]["id"];pending_expired=req(other,"current",source(cases[1],1));r,_,_,_=runner(manager,pending_expired);assert r["status"]=="ran"
        existing=manager.trial.admissions[other];manager.trial.admissions[other]=(time.monotonic_ns()-manager.helper.ENTRY_SECONDS*10**9-1,*existing[1:])
        manager.reconcile(pending_expired["id"],"ack");assert other not in manager.trial.admissions
        r,st,rr,lines=runner(manager,req(other,"current",source(cases[1],1)));actual_fallback(r,st,rr,lines)
        assert other not in manager.trial.admissions and cases[2]["id"] in manager.trial.admissions
        # Actual worker ownership path (same actual host probe inode and
        # exact nonce) activates the live manager only after validation.
        case=cases[2];other=case["id"];owned_request=req(other,"current",source(case,1));transfer=owned_request["id"];prefix=worker.PREFIX+transfer
        (exchange/(worker.PREFIX+"v4.ready")).write_text("4")
        probe=exchange/(prefix+".probe");probe.write_text(json.dumps({"kind":"probe-request","id":transfer,"version":"4","example":other,"file":"main.c","mode":"current","action":"run","compiler":"gcc"}))
        ack=worker.acknowledge_probe(probe,transfer,{},exchange);assert ack["id"]==transfer
        (exchange/(prefix+".data")).write_text(json.dumps(owned_request));(exchange/(prefix+".request")).write_text("run")
        with contextlib.redirect_stdout(io.StringIO()):worker.serve_request(exchange,exchange/(prefix+".request"),transfer,starter,ownership={transfer:ack},companions=manager)
        response=json.loads((exchange/(prefix+".result")).read_text());positive(response,case["variants"][1],source(case,1));assert response["id"]==transfer and response["companion"]["cacheHits"]==16
        (exchange/(prefix+".ack")).write_text("received");worker.reconcile_companion_marker(exchange,transfer,"ack",manager)
        assert other in manager.trial.admissions and other not in manager.pending
        print("PASS actual same-inode owned host worker request and acknowledged warm result")
        # A changed actual copied immutable header breaks eligibility before
        # selected action; one fresh original fallback, no reused output.
        other=cases[2]["id"];header=starter/"projects/tinydb/table.h";saved=header.read_bytes();header.write_bytes(saved+b"\n/* benign changed immutable companion input */\n")
        try:
            r,st,rr,lines=runner(manager,req(other,"current",source(cases[2],1)));positive(r,cases[2]["variants"][1],source(cases[2],1));actual_fallback(r,st,rr,lines)
            assert any("immutable full route/project input map mismatch" in x for x in lines) and other not in manager.trial.admissions
        finally:header.write_bytes(saved)
        print("PASS expiry and actual changed immutable header fall back once, unrelated route admission retained")
        # Actual long private program cancellation, not Stop Linux.
        route=cases[3]["id"];cancel=threading.Event();timers=[]
        infinite="int main(void) { for (;;) {} }\n"
        def cancel_program(stage):
            if stage=="running":
                timer=threading.Timer(.08,cancel.set);timers.append(timer);timer.start()
        r,st,rr,lines=runner(manager,req(route,"current",infinite),cancel_program,cancel.is_set)
        for timer in timers:timer.join()
        assert r["status"]=="cancelled" and route not in manager.trial.admissions and "companion-original" not in st
        assert r["run"]["cancelled"] is True and r["run"]["exit"] is None and any("Native companion stopped" in x for x in lines)
        print("PASS actual warm private program cancellation revokes, no original retry/no mutable workspace changes")
        session=manager.trial.session;manager.trial.created=time.monotonic_ns()-manager.helper.SESSION_SECONDS*10**9-1
        r,st,rr,lines=runner(manager,req(route,"current",source(cases[3],1)));actual_fallback(r,st,rr,lines)
        assert not session.exists() and manager.trial is None
        print("PASS live session expires and removes private state; no cross-session hits")
    finally:manager.close()
assert all((repo/"native/examples"/c["id"]/"main.c").read_text()==source(c,0) for c in cases)
print("PASS scoped actual host integration; actual Browser Linux guest/default qualification HOLD")
