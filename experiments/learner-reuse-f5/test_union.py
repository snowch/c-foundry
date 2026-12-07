"""Synthetic current proof shapes only, not actual new guest results."""
from copy import deepcopy
from analyze import verify_union,LOCK,VALIDATION,EXACT_SOURCE_SHA256
identity={"run":"fixture","attempt":"1"}
def report(lane):
    uncached=lane=="uncached"
    totals={"links":60,"logical":605,"hits":0 if uncached else 91,"misses":0 if uncached else 104,
            "shadows":0 if uncached else 43,"fallback":0 if uncached else 367,"starterHits":0 if uncached else 41,
            "editedHits":0 if uncached else 50,"strictClang":0 if uncached else 289,"strictPthread":0 if uncached else 78,
            "physicalCompilations":605 if uncached else 514,"preprocessAttempts":0 if uncached else 238,
            "profileCompileLinkMs":1000,"profileTestRunMs":5}
    archive={"sha256":("a" if uncached else "b")*64,"bytes":12345,"source_sha256":EXACT_SOURCE_SHA256,"source_files":1465}
    return {"identity":{**identity,"lane":lane},"source":LOCK,"site":"c"*64,"learner_profile_signature":VALIDATION["profile_signature"],
            "learner_scope":None if uncached else "foundry-learner-trial-"+"1"*32,"learner_totals":totals,"archive":archive,
            "uploaded_archive_sha256":archive["sha256"],"restored_scope":"foundry-restored-objects-"+("2" if uncached else "3")*32,
            "restored_contracts":17,"restored_logical":166,"restored_links":17,"offline":True,"validation_run":VALIDATION["run"],
            "measurements":{"stage_ms":{"bootstrap":20,"tinydb":1000,"archive":200},"journey_ms":1220,"host_wall_ms":1300,
                "physical_learner_tus":totals["physicalCompilations"],"preprocess_attempts":totals["preprocessAttempts"],
                "learner_compile_link_ms":totals["profileCompileLinkMs"],"learner_test_ms":totals["profileTestRunMs"]}}
a,b=report("uncached"),report("reuse")
verify_union(a,b,identity,"success")
def reject(fn,status="success"):
    x,y=deepcopy(a),deepcopy(b);fn(x,y)
    try:verify_union(x,y,identity,status)
    except (ValueError,KeyError,TypeError):return
    raise AssertionError("mutated proof accepted")
reject(lambda x,y:None,"failure")
reject(lambda x,y:y["learner_totals"].update(shadows=0))
reject(lambda x,y:y["learner_totals"].update(strictPthread=44))
reject(lambda x,y:y["learner_totals"].update(physicalCompilations=471))
reject(lambda x,y:y["measurements"].update(physical_learner_tus=471))
reject(lambda x,y:y.update(site="e"*64))
reject(lambda x,y:y.update(restored_contracts=16))
reject(lambda x,y:y.update(uploaded_archive_sha256="e"*64))
reject(lambda x,y:y.update(offline=False))
reject(lambda x,y:y["measurements"].update(host_wall_ms=100))
reject(lambda x,y:y["measurements"].update(learner_compile_link_ms=float("nan")))
print("PASS SYNTHETIC current F5 union and wrong role/count/shadow/site/archive/offline/timing controls; no current guest result")
