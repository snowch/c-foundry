// Controlled v4 envelope integration using actual shared host worker
// receipts. This does not execute a browser guest or qualify its provenance.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),cases=require('./native-advanced-cases.cjs');
const ctx=vm.createContext({crypto:crypto.webcrypto,TextEncoder});
for(const file of ['native-ne3-routes.js','native-editor-ne4.js','native-ne5-routes.js','native-ne6-routes.js','native-ne7-routes.js','native-ne3-ne7-adapter.js'])
 vm.runInContext(fs.readFileSync('dist/'+file,'utf8'),ctx);
const browserSource=fs.readFileSync('dist/browser-linux.js','utf8'),begin=browserSource.indexOf('  function advancedSourceReceipt('),end=browserSource.indexOf('  async function verifyNativeIdentity(',begin);
assert.ok(begin>=0&&end>begin);vm.runInContext(browserSource.slice(begin,end)+'\nglobalThis.inspectBoundAdvanced=inspectAdvancedReceipt;globalThis.reconcileBoundAdvanced=reconcileAdvancedInspection;',ctx);
const capBegin=browserSource.indexOf('  function rawCapture('),capEnd=browserSource.indexOf('  function captureState(',capBegin),gateBegin=browserSource.indexOf('  function validPilotResult('),gateEnd=browserSource.indexOf('  function checkerReceiptBound(',gateBegin);
vm.runInContext('const ne2={},advanced='+JSON.stringify(Object.fromEntries(cases.map(c=>[c.id,true])))+';'+browserSource.slice(capBegin,capEnd)+browserSource.slice(gateBegin,gateEnd)+'\nglobalThis.transportGate=validPilotResult;',ctx);
(async()=>{
 const manifest=JSON.parse(fs.readFileSync('dist/assets/native-example-cases.json')),sourceIndex=JSON.parse(fs.readFileSync('dist/assets/browser-linux-sources.json'));
 assert.deepEqual(fs.readFileSync('dist/assets/native-example-cases.json'),fs.readFileSync('native/examples/tests.json'));
 const registry=await ctx.nativeNE3NE7Adapter.createRegistry({manifest,sourceIndex});
 const measured=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
 assert.deepEqual([...new Set(measured.map(x=>x.example))],cases.map(c=>c.id));
 assert.equal(measured.length,cases.reduce((n,c)=>n+c.variants.length,0));
 let summaries=0,cpRaw=0,osRaw=0,negative=0;
 for(const item of measured){
  const route=registry.routes[item.example],r=item.result,mode=item.mode;
  const expected=await registry.plan({id:r.id,example:item.example,sourcePath:route.sourcePath,mode,source:mode==='starter'?null:item.source,compilerName:'gcc'});
  assert.ok(expected);assert.equal(expected.executedSourceSha256,r.executedSourceSha256);
  const active={example:item.example,sourcePath:route.sourcePath,source:item.source};
  const packet={example:item.example,file:route.file,mode,compiler:'gcc'};
  assert.equal(ctx.transportGate(r,packet,r.id),true);
  const wrongNonce={...r,id:'f'.repeat(32)};assert.equal(ctx.transportGate(wrongNonce,packet,r.id),false);
  for(const [key,value] of [['example','other'],['file','foreign.h'],['mode',mode==='starter'?'current':'starter'],['compilerName','clang']]){
   const wrong={...r,[key]:value};
   assert.equal(ctx.transportGate(wrong,packet,r.id),true,'same nonce must preserve bounded raw '+key);
   const unassociated=await ctx.inspectBoundAdvanced(registry,expected,wrong,active);
   assert.equal(unassociated.reason,'identity-mismatch');assert.equal(unassociated.identityBound,false);assert.equal(unassociated.summary,null);negative++;
   // Same actual current nonce, contradictory receipt and later changed
   // draft/route are independent conditions: mismatch always wins.
   for(const [routeActive,sourceChanged] of [[true,true],[false,false],[false,true]]){
    const combined=ctx.reconcileBoundAdvanced(unassociated,routeActive,sourceChanged);
    assert.equal(combined.reason,'identity-mismatch');assert.equal(combined.identityBound,false);assert.equal(combined.summary,null);negative++;
   }
  }
  for(const status of ['failed','cancelled']){
   const early={id:r.id,status,message:'controlled request failure shape',build:r.build,...(r.run?{run:r.run}:{})};
   assert.equal(ctx.transportGate(early,packet,r.id),true);
   const failure=await ctx.inspectBoundAdvanced(registry,expected,early,active);
   assert.equal(failure.reason,'worker-failure');assert.equal(failure.identityBound,false);
   assert.equal(ctx.reconcileBoundAdvanced(failure,false,true).reason,'worker-failure');negative++;
   for(const sourceFields of [{sourceFiles:[]},{sourceFiles:[{...r.sourceFiles[0],executedSourceSha256:'0'.repeat(64)}]},{example:item.example},{file:'foreign.h'}]){
    const bad={...early,...sourceFields};
    assert.equal(ctx.transportGate(bad,packet,r.id),true);
    const unassociated=await ctx.inspectBoundAdvanced(registry,expected,bad,active);
    assert.equal(unassociated.reason,'identity-mismatch');assert.equal(unassociated.identityBound,false);
    assert.equal(ctx.reconcileBoundAdvanced(unassociated,false,true).reason,'identity-mismatch');negative++;
   }
  }

  const presented=await ctx.inspectBoundAdvanced(registry,expected,r,active);
  const lateDraft=ctx.reconcileBoundAdvanced(presented,true,true);
  const lateRoute=ctx.reconcileBoundAdvanced(presented,false,true);
  assert.equal(lateDraft.reason,'stale-source');assert.equal(lateRoute.reason,'stale-route');assert.equal(lateDraft.summary,null);assert.equal(lateRoute.summary,null);

  if(r.status==='ran'&&r.build.exit===0&&r.run.exit===0){
   if(item.package>=6){assert.equal(presented.reason,'guest-project-provenance-unavailable');assert.equal(presented.summary,null);cpRaw++;}
   else if(item.package===4){assert.equal(presented.reason,'raw-only-route');assert.equal(presented.summary,null);osRaw++;}
   else if(presented.reason==='summary'){assert.ok(presented.summary);summaries++;}
   else assert.equal(presented.reason,'unrecognized-output');
   if(['starter','edited'].includes(item.variant)&&[3,5].includes(item.package))assert.equal(presented.reason,'summary',item.example+' '+item.variant);
  }else{assert.notEqual(presented.reason,'summary');assert.equal(presented.summary,null);}
  // Distinct missing/wrong metadata and complete capture mutations never
  // create a summary. Preserve CP raw even when a plausible hash is provided.
  for(const mutate of [
   x=>{x.id='f'.repeat(32);},x=>{x.file='foreign.h';},x=>{x.sourcePath='native/examples/other/main.c';},
   x=>{x.compilerName='clang';},x=>{x.mode=mode==='starter'?'current':'starter';},x=>{x.executedSourceSha256='0'.repeat(64);},
   x=>{delete x.submittedSourceSha256;},
   x=>{x.sourceFiles=[];},x=>{x.sourceFiles[0].executedSourceSha256='0'.repeat(64);},
   x=>{x.sourceFiles[0].submittedSourceSha256='0'.repeat(64);},x=>{x.sourceFiles.push({...x.sourceFiles[0],file:'foreign.h'});},
   x=>{x.sourceFiles[0].sourcePath='native/examples/other/main.c';},x=>{delete x.sourceFiles[0].file;},
   x=>{delete x.sourceFiles;},x=>{x.sourceFiles={};},x=>{x.sourceFiles=[null];},x=>{x.sourceFiles[0].extra=true;},
   x=>{x.build.stdoutTruncated=true;},x=>{delete x.build.cancelled;},
   x=>{if(x.run)x.run.stderrTruncated=true;},x=>{if(x.run)delete x.run.timedOut;}
  ]){
   const m=structuredClone(r);mutate(m);const q=await ctx.inspectBoundAdvanced(registry,expected,m,active);
   assert.equal(q.summary,null,item.example+' mutated raw');if(q.reason==='identity-mismatch')assert.equal(q.identityBound,false);negative++;
  }
  if(mode==='current'){
   const stale=await ctx.inspectBoundAdvanced(registry,expected,r,{...active,source:item.source+'\n/* new draft */'});
   assert.equal(stale.reason,'stale-source');assert.equal(stale.summary,null);negative++;
  }
  const staleRoute=await ctx.inspectBoundAdvanced(registry,expected,r,{...active,example:'other'});assert.equal(staleRoute.reason,'stale-route');negative++;
 }
 console.log('PASS controlled actual-host v4 envelopes: '+summaries+' recognized NE3/5 observations, '+osRaw+' OS raw, '+cpRaw+' CP raw provenance HOLD, '+negative+' negative identity/capture/stale controls; no guest acceptance');
})().catch(e=>{console.error(e);process.exitCode=1});
