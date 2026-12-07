"""Independent current actual native guest raw-card oracles; historical code, not outcomes."""
import json, re, hashlib
from pathlib import Path
def need(ok, message):
    if not ok:
        raise RuntimeError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def route_name(example):
    chapter, topic = example.rsplit("-", 1)
    return chapter + "/" + topic


def card_expectation(lock, suite, example, slot):
    """Literal independent expectations; no inference from observed guest text."""
    if suite["family"]=="advanced":
        variant="starter" if slot=="starter" else "edited"
        matches=[x for x in lock["host_variants"] if x["example"]==example and x["variant"]==variant]
        need(len(matches)==1 and matches[0]["build"] is True,"missing recognized advanced card expectation")
        return {**matches[0],"stderr":""}
    matches=[x for x in lock["prior_cards"] if x["example"]==example and x["slot"]==slot]
    need(len(matches)==1,"missing recognized prior20 card expectation")
    return matches[0]


def verify_card(card, want, slot, seen_runs):
    """Exact concatenated DOM text contract from the pinned source test scripts.

    No synthetic positive claim: card text must be present in the actual raw
    suite log. Known successful output is completely matched, not substrings.
    V4 reports a 12-hex display prefix, not a full per-run request nonce.
    """
    heading="Starter" if slot=="starter" else "Edited / current source"
    need(card.startswith(heading),"actual card heading missing or reordered")
    rest=card[len(heading):]
    compiler=want.get("compiler")
    if compiler:
        match=re.match(r"Compiler: "+re.escape(compiler)+r" — ([^\n]{1,240}?)(?=Run [0-9a-f]{12} · )",rest)
        need(match is not None and match[1].startswith(compiler+" "),"actual compiler identity/version missing or wrong")
        rest=rest[match.end():]
    run_prefix=None
    if "sourceSha256" in want:
        match=re.match(r"Run ([0-9a-f]{12}) · "+re.escape(want["file"])+
                       r" · source SHA-256 "+re.escape(want["sourceSha256"]),rest)
        need(match is not None,"actual card selected source file/hash/run identity missing or wrong")
        run_prefix=match[1]
        need(run_prefix not in seen_runs,"duplicate actual card run display identity")
        seen_runs.add(run_prefix)
        rest=rest[match.end():]
    presentation=want["presentation"]
    stdout=want["stdout"];stderr=want["stderr"]
    if presentation=="schedule-bounded":
        # This program actually measures scheduling. Require the same canonical
        # count in summary and stderr, bounded by completed updates, not a fixed
        # arbitrary scheduling outcome.
        match=re.fullmatch(r".*stderrobserved_busy_attempts=(0|[1-9][0-9]{0,3})\n",rest,re.DOTALL)
        need(match is not None and int(match[1])<=want["busyMax"],"actual busy observation missing or out of workload bound")
        count=match[1]
        presentation="Completed updates: "+str(want["busyMax"])+" · forced busy attempts: 1 · observed busy attempts (this schedule): "+count
        stderr="observed_busy_attempts="+count+"\n"
    exit_label=want.get("exitLabel","completed" if want["exit"]==0 else "nonzero program exit")
    expected=(presentation+"Program exit "+str(want["exit"])+" · "+exit_label+
              "Actual program outputstdout"+(stdout or "(empty)")+"stderr"+(stderr or "(empty)"))
    # No extra lines, unassociated/stale headings, truncation, unexpected
    # compiler diagnostics, or unrelated output can masquerade as this card.
    need(rest==expected,"actual card literal streams/status/presentation mismatch")
    return {"sha256":sha(card.encode()),"runDisplayPrefix":run_prefix}


def require_ownership_receipt(evidence_location, name, example, seen_nonces):
    """Independently validate the actual first fresh guest ownership receipt."""
    log = evidence_location / (name + ".log")
    prefix = "NATIVE_GUEST_READY_RECEIPT "
    records = [json.loads(line[len(prefix):]) for line in log.read_text().splitlines() if line.startswith(prefix)]
    need(len(records) == 1, "Expected exactly one actual first-ready receipt for " + name)
    record = records[0]
    need(isinstance(record, dict), "first-ready record is not an object")
    route = example.rsplit("-", 1)
    need(len(route) == 2 and record.get("phase") == "/".join(route) + " width 390 starter",
         "not the exact first fresh guest starter phase")
    guest = record.get("guest")
    need(isinstance(guest, dict) and guest.get("commandReady") is True and
         isinstance(guest.get("transcript"), str) and "LAB_READY" in guest["transcript"] and
         "FOUNDRY_NATIVE_WORKER_LAUNCH_V4" in guest["transcript"], "missing actual retained guest transcript/ready control")
    diagnostics = guest.get("diagnostics")
    need(isinstance(diagnostics, dict) and diagnostics.get("ready") is True, "actual guest diagnostics missing")
    boot = diagnostics.get("boot")
    integer = lambda value: type(value) is int
    need(isinstance(boot, dict) and integer(boot.get("shellReadyAt")) and integer(boot.get("startedAt")) and
         0 <= boot["startedAt"] <= boot["shellReadyAt"] and boot.get("error") is None, "missing actual boot timing")
    lifecycle = diagnostics.get("startup")
    need(isinstance(lifecycle, dict) and lifecycle.get("kind") == "native-startup" and
         lifecycle.get("expectedVersion") == "4" and lifecycle.get("launched") is True and
         lifecycle.get("available") is True and lifecycle.get("reason") == "worker-marker-observed" and
         lifecycle.get("lastMarker") == "4", "actual one-time worker startup observation missing")
    init_started, init_finished, init_elapsed, init_deadline = (lifecycle.get(key) for key in
        ("hostStartedAt","hostFinishedAt","elapsedMs","deadline"))
    need(all(integer(value) for value in (init_started,init_finished,init_elapsed,init_deadline)) and
         boot["shellReadyAt"] <= init_started <= init_finished < init_deadline == init_started + 60000 and
         0 <= init_elapsed == init_finished-init_started < 60000 and init_finished < boot["shellReadyAt"] + 60000,
         "actual separate worker startup clock or finite maximum invalid")
    initial_observations = lifecycle.get("observations")
    init_attempts = lifecycle.get("attempts")
    need(isinstance(initial_observations, list) and integer(init_attempts) and
         1 <= init_attempts <= 128 and len(initial_observations) == init_attempts,
         "actual bounded startup observation count inconsistent")
    cursor = init_started
    for item in initial_observations:
        need(isinstance(item, dict) and integer(item.get("hostAt")) and integer(item.get("hostAfter")) and
             cursor <= item["hostAt"] <= item["hostAfter"] <= init_finished and
             item.get("marker") in ("expected","empty","not-found","error"),
             "actual startup marker observation impossible or outside bound")
        cursor = item["hostAfter"]
    initial_matching = [item for item in initial_observations if item["marker"] == "expected"]
    need(len(initial_matching) == 1 and initial_matching[0] is initial_observations[-1],
         "startup has no exact final marker observation")
    for key,marker_outcome in (("missingReads","not-found"),("readErrors","error")):
        need(integer(lifecycle.get(key)) and lifecycle[key] == sum(item["marker"] == marker_outcome for item in initial_observations),
             "actual startup marker count inconsistent")
    requests = diagnostics.get("requests")
    need(isinstance(requests, list) and len(requests) == 1 and isinstance(requests[0], dict),
         "expected one actual first-request observation in a fresh guest")
    observed = requests[0]
    receipt = observed.get("probeReceipt")
    nonce = observed.get("id")
    need(isinstance(nonce, str) and re.fullmatch(r"[0-9a-f]{32}", nonce) and nonce not in seen_nonces,
         "actual nonce malformed or reused across fresh guest logs")
    need(isinstance(receipt, dict) and observed.get("kind") == "native-readiness" and observed.get("available") is True and
         observed.get("reason") == "matching-worker-receipt-observed" and observed.get("example") == example and
         observed.get("mode") == "starter" and observed.get("expectedVersion") == "4" and
         observed.get("probeCreated") is True and receipt.get("kind") == "probe-receipt" and
         receipt.get("id") == nonce and receipt.get("example") == example and receipt.get("file") == "main.c" and
         receipt.get("mode") == observed["mode"] and receipt.get("version") == observed["expectedVersion"] and
         receipt.get("action") == "run" and receipt.get("compiler") == "gcc" and
         receipt.get("marker") == "4", "actual first guest did not confirm exact current starter ownership")
    inode = receipt.get("inode")
    need(isinstance(inode, dict) and all(isinstance(inode.get(key), str) and re.fullmatch(r"[0-9]{1,24}", inode[key]) for key in ("device","number")),
         "actual guest probe inode identity missing")
    startup = receipt.get("startup")
    need(isinstance(startup, dict), "actual guest startup timestamp missing")
    imports = startup.get("moduleImports")
    modules = ["json","base64","hashlib","sys","os","selectors","signal","stat","re","shutil","subprocess","tempfile","pathlib"]
    need(isinstance(imports, list) and len(imports) == len(modules) and all(
         isinstance(item, dict) and item.get("module") == module for item,module in zip(imports,modules)),
         "actual interpreter stage receipt missing or reordered")
    stamps = [startup.get("scriptEntry"), *imports, startup.get("importsComplete"), startup.get("started"),
              startup.get("markerBefore"), startup.get("markerPublished"), receipt.get("ackBefore")]
    need(all(isinstance(stamp, dict) and all(isinstance(stamp.get(key), str) and re.fullmatch(r"[0-9]{1,24}", stamp[key]) for key in ("monotonicNs","wallNs")) for stamp in stamps),
         "actual guest startup/publication/ack timestamp missing")
    monotonic = [int(stamp["monotonicNs"]) for stamp in stamps]
    need(monotonic == sorted(monotonic), "actual guest monotonic receipt chronology invalid")
    started, finished, elapsed = (observed.get(key) for key in ("hostStartedAt","hostFinishedAt","elapsedMs"))
    need(all(integer(value) for value in (started,finished,elapsed)) and
         init_finished <= started <= finished and 0 <= finished-started == elapsed < 30000,
         "actual host chronology or unchanged 30-second readiness duration invalid")
    observations = observed.get("observations")
    attempts, probe_reads = observed.get("attempts"), observed.get("probeReads")
    need(isinstance(observations, list) and integer(attempts) and integer(probe_reads) and
         1 <= attempts <= 64 and len(observations) == attempts == probe_reads,
         "actual bounded per-attempt observation count inconsistent")
    previous = started
    marker_outcomes = ("expected","unexpected","not-found","timeout","error")
    probe_outcomes = ("matching-receipt","awaiting-worker","oversized","invalid-receipt","read-error")
    for item in observations:
        need(isinstance(item, dict) and integer(item.get("hostAt")) and integer(item.get("hostAfter")) and
             previous <= item["hostAt"] <= item["hostAfter"] <= finished and
             item.get("marker") in marker_outcomes and item.get("probe") in probe_outcomes,
             "actual host observation was out of the bounded request interval or impossible")
        previous = item["hostAfter"]
    matching = [item for item in observations if item["probe"] == "matching-receipt"]
    need(len(matching) == 1 and matching[0] is observations[-1], "actual matching receipt must complete the final observation")
    counts = {
        "missingReads": sum(item["marker"] == "not-found" for item in observations),
        "timeoutReads": sum(item["marker"] == "timeout" for item in observations),
        "otherReadErrors": sum(item["marker"] == "error" for item in observations),
        "wrongVersionReads": sum(item["marker"] == "unexpected" for item in observations),
        "probeInvalidReads": sum(item["probe"] in ("oversized","invalid-receipt") for item in observations),
        "probeReadErrors": sum(item["probe"] == "read-error" for item in observations),
    }
    need(all(integer(observed.get(key)) and observed[key] == value for key,value in counts.items()),
         "actual per-attempt outcome counters do not match observations")
    events = diagnostics.get("shareEvents")
    need(isinstance(events, list) and 3 <= len(events) <= 128, "actual host 9p event receipt unavailable")
    # The marker is guest-created; the probe is host-created, guest-written.
    # These clocks are exclusively the browser host clock. Guest monotonic
    # ordering above is checked independently, never cross-clock compared.
    marker = "foundry-native-example-v4.ready"
    probe = "foundry-native-example-" + nonce + ".probe"
    marker_create, marker_write, probe_write = [], [], []
    for index,event in enumerate(events):
        need(isinstance(event, dict) and integer(event.get("hostAt")) and integer(event.get("detail")) and
             boot["startedAt"] <= event["hostAt"] <= matching[0]["hostAfter"],
             "actual 9p event is outside boot-to-observed-ack chronology")
        kind,path = event.get("kind"),event.get("name")
        if kind == "9p-create" and path == marker:
            need(event["detail"] >= 0, "invalid marker parent inode event")
            marker_create.append((index,event["hostAt"]))
        elif kind == "9p-write-end" and path == marker:
            need(event["detail"] == 1, "actual v4 marker write was not one byte")
            marker_write.append((index,event["hostAt"]))
        elif kind == "9p-write-end" and path == probe:
            need(event["detail"] > 0 and started <= event["hostAt"] <= matching[0]["hostAfter"],
                 "actual nonce-specific probe write outside request ownership window")
            probe_write.append((index,event["hostAt"]))
        else:
            raise RuntimeError("unrelated or guest-created nonce probe event in first fresh guest")
    need(len(marker_create) == 1 and marker_write and probe_write, "actual marker/probe creation/write evidence not observed")
    # Compare both actual ordered event position and host callback timestamp.
    create_index, create_at = marker_create[0]
    need(all(index > create_index and at >= create_at for index,at in marker_write) and
         all(index > max(i for i,_ in marker_write) and at >= max(t for _,t in marker_write) for index,at in probe_write),
         "actual marker-create/marker-write/probe-write chronology reversed")
    need(all(at <= initial_matching[0]["hostAfter"] for _,at in marker_write) and
         all(at >= init_finished for _,at in probe_write),
         "worker marker was not actually published/observed before private nonce ownership")
    marker_hints, marker_reads, marker_waits = (lifecycle.get(key) for key in
        ("markerWriteHints","markerWakeReads","markerWakeWaits"))
    # Millisecond timestamps can tie at observer registration/disposal; only
    # the strictly interior callbacks are unambiguously in the lifecycle.
    interior = sum(init_started < at < init_finished for _,at in marker_write)
    inclusive = sum(init_started <= at <= init_finished for _,at in marker_write)
    need(all(integer(value) for value in (marker_hints,marker_reads,marker_waits)) and
         min(8,interior) <= marker_hints <= min(8,inclusive) and 0 <= marker_hints <= 8 and
         0 <= marker_reads <= min(marker_hints,init_attempts) and
         0 <= marker_waits <= min(marker_reads,init_attempts-1),
         "actual worker marker wake counters contradict raw lifecycle events")
    # This successor consumes the same actual write-end callbacks recorded in
    # shareEvents. A hint never substitutes for the read receipt above. Check the
    # bounded counters against the raw exact nonce events, not inferred startup.
    hints, wake_reads, wake_waits = (observed.get(key) for key in
                                     ("probeWriteHints", "probeWakeReads", "probeWakeWaits"))
    need(all(integer(value) for value in (hints, wake_reads, wake_waits)) and
         hints == min(8, len(probe_write)) and 1 <= hints <= 8 and
         0 <= wake_reads <= min(hints, probe_reads) and 0 <= wake_waits <= min(wake_reads, attempts-1),
         "actual event wake counters do not match bounded exact nonce writes/reads")
    seen_nonces.add(nonce)
    
    return nonce, record



def one_record(lines,prefix):
    indices=[i for i,x in enumerate(lines) if x.startswith(prefix)]
    need(len(indices)==1,"missing/duplicate raw record "+prefix)
    return indices[0],json.loads(lines[indices[0]][len(prefix):])

def split_log(path):
    raw=path.read_text()
    need(raw.endswith("\n") and not any(x in raw for x in ("NATIVE_GUEST_FAILURE_DIAGNOSTIC","Actual native companion phase")), "truncated or failed actual raw suite")
    return raw[:-1].split("\n")

def expected_card_order(suite,offline,prefix):
    # Independently derive the exact responsive card order. Only scoped online
    # NE7 runs both widths adjacently for each route; every pair remains required.
    family=suite["family"]
    widths=(390,) if offline else (390,768)
    itinerary=([(r,w) for r in suite["routes"] for w in widths] if family=="advanced" and suite["package"]==7 and not offline
               else [(r,w) for w in widths for r in suite["routes"]])
    return [(prefix+route_name(r["id"])+(" "+r["file"] if family=="rollout" else "")+" width "+str(w),r["id"],w)
            for r,w in itinerary]


def verify_card_order(lines,expected,final):
    observed=[(i,x) for i,x in enumerate(lines) if x.startswith("PASS ")]
    need([x for _,x in observed]==[r[0] for r in expected]+[final] and observed[0][0]==1 and observed[-1][0]==len(lines)-1,"wrong exact ordered actual pair/final inventory")
    return observed


def check_cards(lock, directory, name, suite, offline, seen_nonces, seen_runs, replay):
    lines=split_log(directory/(name+".log"))
    need(lines[0].startswith("NATIVE_GUEST_READY_RECEIPT "),"actual first readiness must precede measured cards")
    first,first_record=require_ownership_receipt(directory,name,suite["routes"][0]["id"],seen_nonces)
    family=suite["family"]
    if family=="pilot":
        prefix="PASS full guest live native pair "
        final="PASS mutable guest source tree unchanged after pilot runs"+(" in fresh saved offline copy" if offline else "")
    elif family=="rollout":
        prefix="PASS actual full guest "
        final="PASS private header rebuild/compile failure/repair and original mutable guest source tree preserved"+(" in fresh offline guest" if offline else "")
    elif family=="ne2":
        prefix="PASS actual v4 guest "
        final="PASS actual v4 guest mutable workspace preserved, all nine routes"+(" fresh full offline" if offline else " online")
    else:
        need(family=="advanced","wrong suite family")
        prefix="PASS actual v4 NE"+str(suite["package"])+" "
        final="PASS actual v4 guest "+str(len(suite["routes"]))+" routes "+("fresh saved offline" if offline else "online")+"; original mutable files "+str(suite["mutablePaths"])+" preserved. Raw CP results are not checkpoint qualification."
    expected=expected_card_order(suite,offline,prefix)
    observed=verify_card_order(lines,expected,final)
    trailing=observed[-1][0]; mutable_rows=0; batches=0; companion_data=None; all_ids=[]
    if family=="advanced":
        mi,mutable=one_record(lines,"NATIVE_GUEST_MUTABLE_SOURCE_RECEIPTS ")
        need(mi==len(lines)-2,"missing/reordered last mutable evidence")
        m=replay(mutable,{"suite":"mutable","group":suite["package"],"offline":offline})
        need(m=={"rows":suite["mutablePaths"],"batches":(suite["mutablePaths"]+23)//24},"wrong exact mutable inventory")
        mutable_rows,batches=m["rows"],m["batches"];trailing=mi
        if suite["package"]==7:
            ci,raw=one_record(lines,"NATIVE_GUEST_BUILD_CAPACITY_RECEIPTS ")
            need(ci==mi-1 and raw["firstReady"]==first_record["guest"] and raw["mutableFrames"]==mutable["rawFrames"] and raw["origin"]==mutable["origin"],"contradictory NE7 actual raw scope")
            companion_data=replay(raw,{"suite":"advanced","group":7,"offline":offline});trailing=ci
            need(companion_data["first"]==first and len(companion_data["ids"])==(8 if offline else 16) and companion_data["rows"]==mutable_rows,"wrong exact NE7 actual request inventory")
            all_ids=companion_data["ids"]
    rows=[]
    for i,(_,example,width) in enumerate(expected):
        begin=observed[i][0]+1;end=observed[i+1][0] if i+1<len(expected) else trailing
        block="\n".join(lines[begin:end]);separator="\nEdited / current source"
        need(block.startswith("Starter") and block.count(separator)==1,"missing/reordered/extra actual pair cards")
        a,b=block.split(separator,1);b="Edited / current source"+b
        first_card=verify_card(a,card_expectation(lock,suite,example,"starter"),"starter",seen_runs)
        current_card=verify_card(b,card_expectation(lock,suite,example,"current"),"current",seen_runs)
        rows.append({"example":example,"width":width,"offline":offline,"starter":first_card,"current":current_card})
        if i==0 and first_card["runDisplayPrefix"] is not None:need(first_card["runDisplayPrefix"]==first[:12],"first actual ownership not bound to first card")
        if companion_data and example.startswith("local-db-service-"):
            actual=[r for r in companion_data["cards"] if r["example"]==example and r["width"]==width]
            need(len(actual)==2 and [r["mode"] for r in actual]==["starter","current"] and [r["text"] for r in actual]==[a,b] and [r["id"][:12] for r in actual]==[first_card["runDisplayPrefix"],current_card["runDisplayPrefix"]],"NE7 raw companion receipt not exact observed card/width/source")
    if family!="advanced":need(not any(x.startswith(("NATIVE_GUEST_MUTABLE_SOURCE_RECEIPTS ","NATIVE_GUEST_BUILD_CAPACITY_RECEIPTS ")) for x in lines),"foreign advanced evidence")
    return {"pairs":rows,"first":first,"ids":all_ids,"mutableRows":mutable_rows,"mutableBatches":batches}

def check_default(path,route,offline,expiry,replay):
    lines=split_log(path);ri,first=one_record(lines,"NATIVE_GUEST_READY_RECEIPT ");i,raw=one_record(lines,"NATIVE_COMPANION_DEFAULT_RECEIPTS ")
    need(ri==0 and i==len(lines)-2,"wrong readiness/default raw/final order")
    need(first["phase"]==route+" current original ran" and first["guest"]==raw["firstReady"],"wrong default edited-first actual ownership")
    result=replay(raw,{"suite":"default","route":route,"offline":offline,"expiry":expiry})
    need(result["first"]==result["ids"][0] and len(result["ids"])==(7 if expiry else 8) and result["rows"]==115 and result["batches"]==5 and result["companion"]==5 and result["original"]==2 and result["stopped"]==(0 if expiry else 1),"wrong exact default actual request/card/mutable counts")
    # Each actual printed card is also bound byte-for-byte to independently
    # replayed worker ownership. Cancelled card is retained in raw, not printed.
    expected=[]
    for c in result["cards"]:
        if c["status"]!="cancelled":
            expected.append("PASS actual default "+route+" "+c["mode"]+" "+c["strategy"]+" "+c["status"]+"\n"+c["text"])
    need("\n".join(lines[1:i])=="\n".join(expected),"missing/reordered/contradictory default actual card log")
    final="PASS actual scoped default Browser Linux companion guest "+route+" "+("fresh saved offline" if offline else "online")+" "+("real entry expiry" if expiry else "cancel and retained guest")
    need(lines[-1]==final,"wrong exact scoped actual completion")
    return {"first":result["first"],"ids":result["ids"],"mutableRows":result["rows"],"mutableBatches":result["batches"],"companion":result["companion"],"original":result["original"],"stopped":result["stopped"],"expiry":expiry}
