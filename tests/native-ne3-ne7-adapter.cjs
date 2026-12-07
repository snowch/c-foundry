#!/usr/bin/env node
// Pure adapter qualification with actual retained host captures; not a guest test.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const zlib=require('node:zlib');
const base=path.resolve(__dirname,'..');
const inputs=process.argv.slice(2);
assert.equal(inputs.length,6,'usage: node tests/native-ne3-ne7-adapter.cjs <exact-source-index.json> <NE3-receipts[.gz]> <NE4-receipts[.gz]> <NE5-receipts> <NE6-receipts> <NE7-receipts>');
const json=file=>JSON.parse(file.endsWith('.gz')?zlib.gunzipSync(fs.readFileSync(file)):fs.readFileSync(file));
const manifestPath=path.join(base,'native/examples/tests.json');
const manifest=json(manifestPath);
const sourceIndex=json(inputs[0]);
const ctx=vm.createContext({crypto:crypto.webcrypto,TextEncoder});
const load=file=>vm.runInContext(fs.readFileSync(path.join(base,'dist',file),'utf8'),ctx);
['native-ne3-routes.js','native-editor-ne4.js','native-ne5-routes.js','native-ne6-routes.js','native-ne7-routes.js','native-ne3-ne7-adapter.js'].forEach(load);
const create=ctx.nativeNE3NE7Adapter.createRegistry;
const js=x=>JSON.parse(JSON.stringify(x));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const fixed=['ship/5','ship/6','ship/7','c-guarantees/8','c-guarantees/9','c-guarantees/10','portable-c/1','portable-c/4','portable-c/9','hardening-tinydb/2',
 'os-processes/1','os-processes/2','os-fd-io/1','os-fd-io/2','os-readiness/1','os-readiness/2','os-readiness/3','os-ipc/2','os-ipc/3','os-loopback/1','os-loopback/2','os-loopback/3',
 'atomics/1','atomics/2','atomics/3','atomics/4','multi-client/1','multi-client/3','isolation/1',
 'typed-transactions/1','typed-transactions/3','bounded-coordinator/1','bounded-coordinator/2','bounded-coordinator/3','snapshot-workers/1','snapshot-workers/2',
 'service-frames/1','service-frames/2','service-frames/3','local-db-service/1','local-db-service/2','local-db-service/3','local-db-service/4'];
const id=route=>route.replace('/','-');
const edits=(original,changes)=>{
  for(const e of changes){assert.equal(original.split(e.from).length,2);original=original.replace(e.from,e.to);}
  return original;
};
const byPkg={
  3:json(path.join(base,'tests/native-ne3-cases.json')),
  4:json(path.join(base,'tests/native-ne4-cases.json')).pairs,
  5:json(path.join(base,'tests/native-ne5-cases.json')),
  6:json(path.join(base,'tests/native-ne6-cases.json')).cases,
  7:json(path.join(base,'tests/native-ne7-cases.json')).cases
};
// Full independently reviewed source fixture map, not receipt-derived.
const projectFiles=json(path.join(base,'tests/native-ne6-cases.json')).projectFiles;
assert.deepEqual(projectFiles,json(path.join(base,'tests/native-ne7-cases.json')).projectFiles);
assert.equal(Object.keys(projectFiles).length,98);
const projectJSON='{'+Object.entries(projectFiles).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([p,h])=>JSON.stringify(p)+': '+JSON.stringify(h)).join(', ')+'}';
assert.equal(sha(projectJSON),'8f7813275b0242aafa404cba038eda46604d7c29b6465c86117e2911d34ffbe3');
const reports=Object.fromEntries(inputs.slice(1).map((file,i)=>[i+3,json(file)]));
const measured=Object.fromEntries(Object.entries(reports).map(([p,r])=>[p, r.compilers?r.compilers.gcc.variants:r.records]));
function records(caseId,pkg){
  return measured[pkg].filter(r=>(r.id??id(r.route))===caseId);
}
(async()=>{
  const registry=await create({manifest,sourceIndex,projectFiles});
  const noProjectRegistry=await create({manifest,sourceIndex});
  const {routes,locate,inspectHost,inspectGuest,plan}=registry;
  assert.deepEqual(Object.keys(routes).sort(),fixed.map(id).sort());
  assert.equal(Object.keys(routes).length,43);
  assert.ok(Object.isFrozen(routes));
  const rejected=['files-bytes-1','coordination-2','typed-transactions-2','persistence-3','maintenance-2','multi-client-2','isolation-3','ship-8','__proto__','constructor'];
  for(const rejectedId of rejected)assert.equal(locate(rejectedId,'native/examples/'+rejectedId+'/main.c','x'),null);
  let anchorCount=0,validSummaries=0,missingFlags=0,nonzero=0,wrongSummaries=0,actualRecords=0,separateCount=0,unboundCP=0;
  for(const route of Object.values(routes)){
    const pkg=route.package, c=byPkg[pkg].find(c=>(c.id??id(c.route))===route.id);
    assert.ok(c);assert.ok(Object.isFrozen(route)&&Object.isFrozen(route.edits)&&Object.isFrozen(route.headers));
    const original=sourceIndex.files[route.sourcePath];
    assert.equal(route.originalSha256,sha(original));
    assert.ok(Object.isFrozen(route.originalFilesSha256));
    for(const [file,hash] of Object.entries(route.originalFilesSha256))assert.equal(sha(sourceIndex.files[file]),hash);
    assert.equal(route.sourcePath,'native/examples/'+route.id+'/'+(route.id==='multi-client-3'?'queue.h':'main.c'));
    assert.deepEqual(js(route.sources),manifest[route.id][0].sources.map(s=>'native/examples/'+s));
    assert.deepEqual(js(route.flags),manifest[route.id][0].flags??[]);
    assert.equal(route.input,manifest[route.id][0].input);
    for(const [file,h] of Object.entries(c.sourceFiles??{})){
      const actualPath=file.startsWith('native/')?file:'native/examples/'+route.id+'/'+file;
      assert.equal(sha(sourceIndex.files[actualPath]),h);
      if(file.endsWith('.h'))assert.ok(route.headers.includes(actualPath));
    }
    if(pkg>=6){
      assert.equal(route.checkpoint,pkg===7?16:route.id.startsWith('typed-transactions-')?12:13);
      assert.ok(route.ownership.includes('not your cumulative learner project'));
      assert.ok(route.workspaceNote.includes('archive'));
      assert.ok(route.learnerFile.startsWith('native/projects/tinydb/'));
      assert.ok(!route.sources.includes(route.learnerFile)&&!route.referenceModules.includes(route.learnerFile));
      assert.equal(route.referenceModules.length,route.sources.length-1);
      const fixture=json(path.join(base,'tests/native-ne'+pkg+'-cases.json'));
      assert.equal(sha(fs.readFileSync(manifestPath)),fixture.manifestSha256);
      for(const r of route.referenceModules)assert.equal(sha(sourceIndex.files[r]),fixture.projectFiles[r]);
      for(const h of route.headers)assert.equal(sha(sourceIndex.files[h]),fixture.projectFiles[h]);
    }else{
      assert.equal(route.checkpoint,null);assert.equal(route.learnerFile,null);assert.equal(route.referenceModules.length,0);
    }
    if(pkg!==4){
      const primary=c.variants.find(v=>v.name==='edited');
      assert.deepEqual(js(route.edits.map(e=>e.anchor)),primary.edits.map(e=>e.from));
      const separate=c.variants.find(v=>v.name.endsWith('-separate'));
      assert.deepEqual(js(route.separate.map(e=>e.anchor)),separate?.edits.map(e=>e.from)??[]);
    }
    for(const v of ['primary','separate']){
      const a=v==='primary'?route.edits:route.separate;
      if(v==='separate')separateCount+=a.length;
      for(const [step,edit] of a.entries()){
        anchorCount++;
        const selection=locate(route.id,route.sourcePath,original,step,v);
        assert.ok(selection);
        assert.equal(original.slice(selection.start,selection.end),edit.selection);
        assert.equal(selection.line,original.slice(0,selection.start).split('\n').length);
        assert.ok(edit.instruction);
        assert.equal(locate(route.id,'native/examples/different/'+route.file,original,step,v),null);
        assert.equal(locate(route.id,route.sourcePath,original.replace(edit.anchor,''),step,v),null);
        assert.equal(locate(route.id,route.sourcePath,original+'\n'+edit.anchor,step,v),null);
        assert.equal(locate(route.id,route.sourcePath,original,step,'unknown'),null);
      }
    }
    assert.equal(locate(route.id,route.sourcePath,original,99),null);
    assert.equal(locate(route.id,route.sourcePath,original,-1),null);
    assert.equal(locate(route.id,route.sourcePath,original,0.5),null);
    for(const record of records(route.id,pkg)){
      const variant=record.variant??record.case;
      // For NE4 the reviewed full anchor/replacement is used only in the test,
      // not the normalized registry nor an auto-edit. Other fixtures independently
      // specify the complete edited source and actual stdout.
      let source;
      if(pkg===4){
        for(const [file,hash] of Object.entries(record.shippedSha256)){
          if(file.endsWith('.c')||file.endsWith('.h'))
            assert.equal(route.originalFilesSha256['native/examples/'+route.id+'/'+file],hash);
        }
        if(variant==='starter'||variant==='starter-after-edit')source=original;
        else if(variant==='edited')source=edits(original,ctx.FoundryNativeEditorNE4[route.id].edits);
        else continue; // independent extra controls already preserved in NE4 harness
      }else{
        const fixture=c.variants.find(v=>v.name===variant);
        assert.ok(fixture,route.id+' '+variant);
        source=edits(original,fixture.edits);
      }
      assert.equal(sha(source),record.sourceSha256);
      const expected={example:route.id,sourcePath:route.sourcePath,variant,source,compilerName:'gcc'};
      const run=record.runs?.[0]??record.run;
      const actual=await inspectHost(expected,record);
      actualRecords++;
      if(pkg>=6){
        const unbound=await noProjectRegistry.inspectHost(expected,record);
        assert.equal(unbound.summary,null);
        if(actual.summary!==null){
          assert.equal(unbound.reason,'host-project-provenance-unavailable');unboundCP++;
        }else assert.equal(unbound.reason,actual.reason);
        assert.deepEqual(js(unbound.raw),js(actual.raw));
      }
      assert.equal(actual.scope,'host-native-only');
      if(run)assert.equal(actual.raw.run.stdout,run.stdout);
      assert.equal(actual.raw.build.stdout,record.build.stdout);
      if(pkg===3||pkg===4){
        // These authentic old receipts lack explicit stage metadata; no
        // fabricated flags or status/summary may upgrade them.
        assert.equal(actual.summary,null);
        assert.equal(actual.reason,'incomplete-build');
        assert.ok(!Object.hasOwn(actual.raw.build,'cancelled'));
        missingFlags++;
      }else if(record.build.exit!==0||run?.exit!==0){
        assert.equal(actual.summary,null);
        assert.equal(actual.reason,record.build.exit!==0?'compiler-nonzero':'program-nonzero');
        nonzero++;
      }else{
        assert.equal(actual.reason,'summary');
        assert.equal(typeof actual.summary,'string');
        validSummaries++;
        if(variant==='wrong-result'||variant==='wrong-arithmetic-control'){
          assert.ok(actual.summary);
          assert.notEqual(actual.raw.run.stdout,c.variants.find(v=>v.name==='edited').stdout);
          wrongSummaries++;
        }
      }
      for(const altered of [{...expected,example:'nope'},{...expected,sourcePath:'native/examples/other/'+route.file},{...expected,source:source+'\n'}, {...expected,variant:'unexpected'}, {...expected,compilerName:'clang'}]){
        assert.equal((await inspectHost(altered,record)).summary,null);
      }
    }
  }
  assert.equal(anchorCount,54);assert.equal(separateCount,3);
  assert.equal(validSummaries,74);assert.equal(missingFlags,69);assert.equal(nonzero,6);assert.equal(wrongSummaries,15);
  assert.equal(actualRecords,149);assert.equal(unboundCP,56);
  assert.equal(routes['multi-client-3'].file,'queue.h');
  assert.deepEqual(js(routes['multi-client-3'].headers),['native/examples/multi-client-3/admission.h','native/examples/multi-client-3/queue.h']);
  assert.equal(locate('multi-client-3','native/examples/multi-client-3/main.c',sourceIndex.files[routes['multi-client-3'].sourcePath]),null);
  assert.equal(routes['ship-7'].edits.length,5);
  assert.equal(routes['os-processes-2'].edits.length,3);
  assert.equal(routes['typed-transactions-1'].sources.length,13);
  assert.equal(routes['bounded-coordinator-1'].sources.length,14);
  assert.equal(routes['local-db-service-1'].sources.length,17);
  // Fail closed on a wrong, reordered, extra or malformed manifest field.
  for(const change of [
    m=>m['c-guarantees-8'][0].flags=[],
    m=>m['ship-5'][0].flags=null,
    m=>m['ship-5'][0].input='unexpected changed manifest input',
    m=>m['portable-c-4'][0].sources.reverse(),
    m=>m['multi-client-3'][0].sources.pop(),
    m=>m['service-frames-1'][0].sources.push('service-frames-1/other.c'),
    m=>m['ship-7'].push({...m['ship-7'][0]}),
    m=>delete m['ship-7']
  ]){const invalid=structuredClone(manifest);change(invalid);await assert.rejects(create({manifest:invalid,sourceIndex}));}
  for(const change of [
    f=>delete f['native/examples/multi-client-3/queue.h'],
    f=>f['native/examples/ship-7/main.c']+='\n'+routes['ship-7'].edits[0].anchor,
    f=>delete f['native/examples/os-loopback-2/frame.h'],
    f=>delete f['native/projects/tinydb/table.h'],
    f=>f['native/projects/tinydb/table.h']+='\n#include "service-test-hooks.h"\n',
    f=>f['native/examples/typed-transactions-1/reference_table.c']=f['native/examples/typed-transactions-1/reference_query.c'],
    f=>f['native/examples/typed-transactions-1/reference_query.c']='#include "../../projects/tinydb/query.c"\n'
  ]){const invalid=structuredClone(sourceIndex);change(invalid.files);await assert.rejects(create({manifest,sourceIndex:invalid}));}
  const saved=ctx.nativeNE3Routes;
  ctx.nativeNE3Routes={...saved,routes:{...saved.routes,'unknown-1':saved.routes['ship-5']}};
  await assert.rejects(create({manifest,sourceIndex}));
  ctx.nativeNE3Routes=saved;
  // Ordinary concurrent mutation regression: the exact inputs must have
  // been validated/copied *before* WebCrypto first yields.
  const mutableManifest=structuredClone(manifest), mutableIndex=structuredClone(sourceIndex), mutableMap=structuredClone(projectFiles);
  const mutableModule={...saved,routes:structuredClone(saved.routes)};
  ctx.nativeNE3Routes=mutableModule;
  const pending=create({manifest:mutableManifest,sourceIndex:mutableIndex,projectFiles:mutableMap});
  mutableManifest['ship-5'][0].input='unexpected changed manifest input';
  mutableManifest['c-guarantees-8'][0].flags.push('-ffast-math');
  mutableManifest['local-db-service-4'][0].sources.pop();
  mutableIndex.files['native/examples/ship-5/main.c']='mutated source after validation';
  mutableModule.routes['ship-5'].explain='mutated explanation after validation';
  mutableModule.routes['ship-7'].edits[0].anchor='mutated anchor after validation';
  mutableMap[Object.keys(mutableMap)[0]]='0'.repeat(64);
  const snapped=await pending;
  ctx.nativeNE3Routes=saved;
  assert.deepEqual(js(snapped.routes),js(routes));
  assert.equal(snapped.routes['ship-5'].input,'');
  // Full-map acceptance is independently pinned, including docs not in the
  // browser index. Invalid map cannot be made valid by a shaped digest.
  for(const alter of [
    m=>delete m[Object.keys(m)[0]],
    m=>m[Object.keys(m)[0]]='0'.repeat(64),
    m=>m[Object.keys(m).find(p=>p.endsWith('.md'))]='0'.repeat(64),
    m=>m['native/projects/tinydb/fake.md']='0'.repeat(64)
  ]){
    const invalid=structuredClone(projectFiles);alter(invalid);
    await assert.rejects(create({manifest,sourceIndex,projectFiles:invalid}));
  }
  const wrongProjectIndex=structuredClone(sourceIndex);
  wrongProjectIndex.files['native/projects/tinydb/table.c']+='\n';
  await assert.rejects(create({manifest,sourceIndex:wrongProjectIndex,projectFiles}));
  // Own stage fields must be exactly false at both stages. Negative tests
  // mutate copies of authentic complete host captures, not measured positives.
  const route=routes['typed-transactions-1'];
  const measuredCapture=records(route.id,6).find(r=>r.variant==='starter'&&!r.replay);
  const original=sourceIndex.files[route.sourcePath];
  const expected={example:route.id,sourcePath:route.sourcePath,variant:'starter',source:original,compilerName:'gcc'};
  assert.equal((await inspectHost(expected,measuredCapture)).reason,'summary');
  assert.equal((await snapped.inspectHost(expected,measuredCapture)).reason,'summary');
  // Reproduce each previously accepted wrong host identity/provenance
  // counterexample independently, including valid-shaped wrong project SHA,
  // contradictory aliases and selection of unavailable runs.
  for(const value of ['0'.repeat(64),undefined,null,'bad']){
    const bad=structuredClone(measuredCapture);
    if(value===undefined)delete bad.privateProjectSha256;else bad.privateProjectSha256=value;
    const view=await inspectHost(expected,bad);
    assert.equal(view.summary,null);assert.equal(view.reason,'host-project-provenance-mismatch');
  }
  for(const alias of [{route:'bounded-coordinator/3'},{case:'edited'},{route:'typed-transactions/1',case:'starter'}]){
    const view=await inspectHost(expected,{...measuredCapture,...alias});
    assert.equal(view.summary,null);assert.equal(view.reason,'host-identity-mismatch');
  }
  for(const index of [99,1,-1,0.5,null]){
    const wrong=await inspectHost(expected,measuredCapture,index);
    assert.equal(wrong.summary,null);assert.equal(wrong.reason,'host-run-index-mismatch');
    assert.ok(!Object.hasOwn(wrong.raw,'run'));
  }
  for(const invalid of [
    {...measuredCapture,runs:[measuredCapture.run]},
    {...measuredCapture,run:null},
    {...measuredCapture,run:undefined}
  ]){
    const wrong=await inspectHost(expected,invalid);
    assert.equal(wrong.summary,null);assert.equal(wrong.reason,'host-run-shape-mismatch');
    assert.ok(!Object.hasOwn(wrong.raw,'run'));
  }
  const missingRun=structuredClone(measuredCapture);delete missingRun.run;
  const unavailable=await inspectHost(expected,missingRun);
  assert.equal(unavailable.reason,'incomplete-run');assert.ok(!Object.hasOwn(unavailable.raw,'run'));
  for(const pkg of [3,4,5,7]){
    const r=Object.values(routes).find(r=>r.package===pkg);
    const cap=records(r.id,pkg).find(c=>(c.variant??c.case)==='starter');
    const exp={example:r.id,sourcePath:r.sourcePath,variant:'starter',source:sourceIndex.files[r.sourcePath],compilerName:'gcc'};
    const bad={...cap,...(pkg>=6?{route:'wrong/1',case:'edited'}:{id:'wrong-1',...(pkg===4?{variant:'edited'}:{case:'edited'})})};
    assert.equal((await inspectHost(exp,bad)).reason,'host-identity-mismatch');
  }
  const repeatedRoute=routes['atomics-1'];
  const repeated=records(repeatedRoute.id,5).find(r=>r.variant==='starter');
  const repeatExpected={example:repeatedRoute.id,sourcePath:repeatedRoute.sourcePath,variant:'starter',source:sourceIndex.files[repeatedRoute.sourcePath],compilerName:'gcc'};
  assert.ok(repeated.runs.length>1);
  for(let i=0;i<repeated.runs.length;i++){
    const view=await inspectHost(repeatExpected,repeated,i);
    assert.equal(view.reason,'summary');assert.equal(view.raw.run.stdout,repeated.runs[i].stdout);
  }
  const tooFar=await inspectHost(repeatExpected,repeated,repeated.runs.length);
  assert.equal(tooFar.reason,'host-run-index-mismatch');assert.ok(!Object.hasOwn(tooFar.raw,'run'));
  const sparse=structuredClone(repeated);delete sparse.runs[1];
  for(const bad of [sparse,{...repeated,runs:null},{...repeated,runs:undefined},{...repeated,run:repeated.runs[0]}]){
    const view=await inspectHost(repeatExpected,bad,0);
    assert.equal(view.reason,'host-run-shape-mismatch');assert.ok(!Object.hasOwn(view.raw,'run'));
  }
  const sparseIndex=await inspectHost(repeatExpected,sparse,1);
  assert.equal(sparseIndex.reason,'host-run-index-mismatch');assert.ok(!Object.hasOwn(sparseIndex.raw,'run'));
  const wrongFormat=structuredClone(repeated);wrongFormat.run=wrongFormat.runs[0];delete wrongFormat.runs;
  assert.equal((await inspectHost(repeatExpected,wrongFormat)).reason,'host-run-shape-mismatch');
  // A host record changed while source hashing yields must not change the
  // already-snapshotted selected run/identity or supplied hash.
  const changedRecord=structuredClone(measuredCapture);
  const pendingInspection=inspectHost(expected,changedRecord);
  changedRecord.privateProjectSha256='0'.repeat(64);
  changedRecord.run.stdout='mutated after capture';
  changedRecord.variant='edited';
  assert.deepEqual(js(await pendingInspection),js(await inspectHost(expected,measuredCapture)));
  let stageControls=0;
  for(const stage of ['build','run']){
    for(const flag of ['stdoutTruncated','stderrTruncated','timedOut','cancelled']){
      for(const malfunction of [true,undefined,'false',0,null]){
        const invalid=structuredClone(measuredCapture);
        if(malfunction===undefined)delete invalid[stage][flag];else invalid[stage][flag]=malfunction;
        const actual=await inspectHost(expected,invalid);
        assert.equal(actual.summary,null);
        assert.equal(actual.reason,'incomplete-'+stage);
        assert.equal(actual.raw[stage].stdout,invalid[stage].stdout);
        assert.equal(Object.hasOwn(actual.raw[stage],flag),malfunction!==undefined);
        stageControls++;
      }
    }
    for(const field of ['exit','stdout','stderr'])for(const value of [undefined,null,{},field==='exit'?'0':1]){
      const invalid=structuredClone(measuredCapture);
      if(value===undefined)delete invalid[stage][field];else invalid[stage][field]=value;
      assert.equal((await inspectHost(expected,invalid)).summary,null);stageControls++;
    }
  }
  for(const alter of [
    rec=>rec.build.argv.push('-ffast-math'),
    rec=>rec.build.argv[0]=42,
    rec=>rec.submittedSourceHashes[route.sources[1]]='0'.repeat(64),
    rec=>rec.privateProjectSha256=null
  ]){
    const invalid=structuredClone(measuredCapture);alter(invalid);
    assert.equal((await inspectHost(expected,invalid)).summary,null);
  }
  const unreadable=structuredClone(measuredCapture);unreadable.run.stdout='unrecognized output\n';
  const unrecognized=await inspectHost(expected,unreadable);
  assert.equal(unrecognized.summary,null);assert.equal(unrecognized.reason,'unrecognized-output');
  assert.equal(unrecognized.raw.run.stdout,'unrecognized output\n');
  // Pure planned guest identities; no actual guest execution is claimed.
  // Each guest-shaped synthetic control is *deliberately invalid*; never
  // produce or count a successful guest summary or fill host capture metadata.
  const planInput={id:'a'.repeat(32),example:route.id,sourcePath:route.sourcePath,mode:'current',source:original,compilerName:'gcc'};
  const planned=await plan(planInput);
  assert.equal(await plan(null),null);
  assert.ok(planned&&Object.isFrozen(planned));
  assert.equal(planned.submittedSourceSha256,sha(original));
  assert.equal(planned.executedSourceSha256,sha(original));
  const starter=await plan({...planInput,mode:'starter',source:null});
  assert.equal(starter.submittedSourceSha256,null);
  assert.equal(starter.executedSourceSha256,route.originalSha256);
  for(const invalid of [
    {...planInput,id:'wrong'}, {...planInput,example:'unknown'}, {...planInput,sourcePath:route.learnerFile},
    {...planInput,compilerName:'clang'},{...planInput,mode:'wrong'},{...planInput,mode:'starter'},
    {...planInput,source:null},{...planInput,source:'x'.repeat(1024*1024+1)}
  ])assert.equal(await plan(invalid),null);
  const active={example:route.id,sourcePath:route.sourcePath,source:original};
  const realHostAsGuest=await inspectGuest(planned,measuredCapture,active);
  assert.equal(realHostAsGuest.reason,'identity-mismatch');assert.equal(realHostAsGuest.summary,null);
  assert.equal((await inspectGuest({...planned},measuredCapture,active)).reason,'unmatched-plan');
  // Unassociated receipt-shaped negative: stage data comes from measured host
  // values only for raw-display exercise; the identity is intentionally wrong
  // or a true flag/stale source is supplied. No guest PASS is asserted.
  const negative=()=>({...planned,status:'ran',build:structuredClone(measuredCapture.build),run:structuredClone(measuredCapture.run)});
  for(const key of Object.keys(planned)){
    const bad=negative();bad[key]='mismatch';
    const view=await inspectGuest(planned,bad,active);
    assert.equal(view.reason,'identity-mismatch');assert.equal(view.summary,null);
    delete bad[key];
    assert.equal((await inspectGuest(planned,bad,active)).reason,'identity-mismatch');
  }
  assert.equal((await inspectGuest(planned,negative(),{...active,sourcePath:route.learnerFile})).reason,'stale-route');
  assert.equal((await inspectGuest(planned,negative(),{...active,source:original+'\n'})).reason,'stale-source');
  for(const stage of ['build','run'])for(const flag of ['stdoutTruncated','stderrTruncated','timedOut','cancelled']){
    const bad=negative();delete bad[stage][flag];
    assert.equal((await inspectGuest(planned,bad,active)).reason,'incomplete-'+stage);
  }
  assert.equal((await inspectGuest(planned,negative(),null)).reason,'stale-route');
  const mutableActive={...active};
  const pendingGuestInspection=inspectGuest(planned,negative(),mutableActive);
  mutableActive.source+='\n';
  const afterEdit=await pendingGuestInspection;
  assert.equal(afterEdit.reason,'stale-source');assert.equal(afterEdit.summary,null);
  const changedRoute={...active};
  const pendingRouteInspection=inspectGuest(planned,negative(),changedRoute);
  changedRoute.example='ship-5';
  assert.equal((await pendingRouteInspection).reason,'stale-route');
  for(const extra of [{route:'typed-transactions/1'},{case:'starter'},{variant:'starter'},{runs:[measuredCapture.run]}]){
    const view=await inspectGuest(planned,{...negative(),...extra},active);
    assert.equal(view.reason,'identity-mismatch');assert.equal(view.summary,null);
  }
  // Guest-shaped NEGATIVE controls only: selected source/complete stages
  // are insufficient for a CP reference-linked summary. An unverified
  // caller-added project digest must not upgrade the raw HOLD.
  for(const extra of [{},{privateProjectSha256:'8f7813275b0242aafa404cba038eda46604d7c29b6465c86117e2911d34ffbe3'}]){
    const view=await inspectGuest(planned,{...negative(),...extra},active);
    assert.equal(view.reason,'guest-project-provenance-unavailable');
    assert.equal(view.summary,null);assert.equal(view.raw.run.stdout,measuredCapture.run.stdout);
  }
  const nonRun=negative();nonRun.status='failed';
  assert.equal((await inspectGuest(planned,nonRun,active)).reason,'non-run-status');
  console.log('PASS fixed 43 routes, 54 manual anchors (3 separate), actual exact source/manifest/header/reference/CP provenance and wrong-target controls');
  console.log('PASS '+actualRecords+' authentic retained host records: '+validSummaries+' actual stdout summaries; '+missingFlags+' legacy incomplete captures raw; '+nonzero+' genuine failed captures raw; '+wrongSummaries+' successful wrong-value outputs remain observations, not passes');
  console.log('PASS independent asynchronous input/record snapshot, exact run index/shape, contradictory aliases and pinned full 98-file map; '+unboundCP+' complete CP host observations downgraded raw without map; guest CP provenance HOLD always raw');
  console.log('PASS '+stageControls+' independent both-stage missing/malformed/true flags and fields; guest identity/stale/unknown/invalid controls only. NO actual guest/UI result claimed.');
})().catch(error=>{console.error(error);process.exitCode=1});
