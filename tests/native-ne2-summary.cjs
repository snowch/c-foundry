// Use actual host-native measured receipts; no fabricated guest success.
// Mutated copies are explicitly shape-only negative controls.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'native-ne2-actual-'));
try{
 const receipt=path.join(temp,'actual-host.json');
 execFileSync('python3',['tests/native-ne2-worker.py',receipt],{stdio:'inherit'});
 const evidence=JSON.parse(fs.readFileSync(receipt,'utf8')),actual=evidence.runs,source=fs.readFileSync('dist/browser-linux.js','utf8');
 const begin=source.indexOf('  function pilotSummary('),end=source.indexOf('  function pilotResult(',begin);
 const checkerBegin=source.indexOf('  function checkerReceiptBound('),checkerEnd=source.indexOf('  const artifactNames=',checkerBegin),context={};
 vm.runInNewContext(source.slice(begin,end)+source.slice(checkerBegin,checkerEnd)+'\nglobalThis.summarize=pilotSummary;globalThis.bound=checkerReceiptBound;globalThis.checker=checkerPresentation;globalThis.state=ne2ResultState;',context);
 const expected={
 'persistence-3':['Pages: 1 · byte 7: 42','Pages: 1 · byte 7: 17'],
 'persistence-4':['marker: 9','marker: 17'],
 'persistence-6':['reason: short row','reason: bad header'],
 'recovery-4':['value: 42','value: 17'],
 'concurrent-storage-1':['Joined result: 42','Joined result: 17'],
 'concurrent-storage-2':['caller: 9 · copied: 7','caller: 12 · copied: 7'],
 'concurrent-storage-3':['writer 36, processed 8','writer 21, processed 6'],
 'concurrent-storage-4':['cycles: 20','cycles: 25'],
 'maintenance-2':['Checkpoint: 10','Checkpoint: 17']
 };
 const raw=(route,r)=>assert.match(context.summarize(route,r.run,false,r),/No lesson-specific summary/);
 let controls=0;
 for(const [route,pair] of Object.entries(actual)){
  assert.equal(pair.length,2);
  for(const [i,r] of pair.entries())assert.ok(context.summarize(route,r.run,false,r).includes(expected[route][i]),route);
  const pristine=pair[0];
  for(const stage of ['build','run']){
   for(const key of ['timedOut','cancelled','stdoutTruncated','stderrTruncated']){
    for(const mutation of ['true','missing','wrong-type']){
     const r=structuredClone(pristine);
     if(mutation==='missing')delete r[stage][key];else r[stage][key]=mutation==='true'?true:'false';
     raw(route,r);controls++;
    }
   }
   for(const exit of [7,null,'0']){
    const r=structuredClone(pristine);r[stage].exit=exit;raw(route,r);controls++;
   }
  }
  for(const stdout of ['different actual stream',pristine.run.stdout+'extra line\n','extra line\n'+pristine.run.stdout,pristine.run.stdout+'\n']){
   const r=structuredClone(pristine);r.run.stdout=stdout;raw(route,r);controls++;
  }
  const wrongErr=structuredClone(pristine);wrongErr.run.stderr='unexpected diagnostic\n';raw(route,wrongErr);controls++;
  const wrongStatus=structuredClone(pristine);wrongStatus.status='run-timeout';raw(route,wrongStatus);controls++;
  console.log('PASS actual host receipt full summary and separate shape-only raw controls '+route);
 }
 for(const [label,r] of Object.entries(evidence.counterexamples)){
  raw('concurrent-storage-1',r);assert.equal(context.state(r),'complete');
  console.log('PASS actual host measured raw-only '+label+' exit '+r.run.exit);
 }
 // Actual independent checker receipt (not simulated): exact same run,
 // files, learner-submitted predictions, current request ID and raw output.
 const c=evidence.checker,make=(result=c.good,binding=c.binding)=>({
  id:c.run.id,files:c.run.artifacts.files,value:'17',wal:'7',check:{result,binding}
 });
 assert.equal(context.bound(c.good,c.binding,c.binding.requestId),true);
 const correct=context.checker(make());assert.match(correct.label,/passed for submitted predictions/);assert.equal(correct.stale,false);
 let stale=make();stale.value='31';assert.match(context.checker(stale).label,/current predictions not verified/i);assert.ok(context.checker(stale).stale);
 stale=make();stale.wal='0';assert.match(context.checker(stale).label,/current predictions not verified/i);
 const wrongBinding={...c.binding,requestId:c.wrong.id,expectedWalBytes:0},wrong=make(c.wrong,wrongBinding);wrong.wal='0';
 assert.equal(context.bound(c.wrong,wrongBinding,c.wrong.id),true);assert.match(context.checker(wrong).label,/mismatch or checker failure/);
 const cancelledBinding={...c.binding,requestId:c.cancelled.id};assert.equal(context.bound(c.cancelled,cancelledBinding,c.cancelled.id),true);assert.match(context.checker(make(c.cancelled,cancelledBinding)).label,/cancelled/);
 for(const field of ['id','receiptId','expectedValue','expectedWalBytes']){
  const r=structuredClone(c.good);r[field]=field.endsWith('Id')||field==='id'?'f'.repeat(32):field==='expectedValue'?31:0;
  assert.equal(context.bound(r,c.binding,c.binding.requestId),false);assert.doesNotMatch(context.checker(make(r)).label,/passed/);controls++;
 }
 for(const file of ['checkpoint.db','wal.log']){
  const r=structuredClone(c.good);r.fileDigests[file]='0'.repeat(64);assert.equal(context.bound(r,c.binding,c.binding.requestId),false);controls++;
 }
 for(const mutation of [
  r=>{r.fileDigests.extra='0'.repeat(64);},r=>{delete r.fileDigests['wal.log'];},r=>{r.status='ran';},
  r=>{delete r.check.stdout;},r=>{r.check.stderr=3;}
 ]){
  const r=structuredClone(c.good);mutation(r);assert.equal(context.bound(r,c.binding,c.binding.requestId),false);controls++;
 }
 const duplicateBinding={...c.binding,files:[c.binding.files[0],c.binding.files[0]]};
 assert.equal(context.bound(c.good,duplicateBinding,c.binding.requestId),false);controls++;
 const duplicateRecord=make();duplicateRecord.files=[...duplicateRecord.files,duplicateRecord.files[0]];
 assert.doesNotMatch(context.checker(duplicateRecord).label,/passed/);controls++;
 const relabeled=make();relabeled.id='f'.repeat(32);assert.doesNotMatch(context.checker(relabeled).label,/passed/);controls++;
 for(const key of ['timedOut','cancelled','stdoutTruncated','stderrTruncated']){
  for(const mutation of ['true','missing','wrong-type']){
   const r=structuredClone(c.good);
   if(mutation==='missing')delete r.check[key];else r.check[key]=mutation==='true'?true:'false';
   assert.equal(context.bound(r,c.binding,c.binding.requestId),true,'exact identity remains; preserve bounded raw metadata');
   assert.doesNotMatch(context.checker(make(r)).label,/passed/);controls++;
  }
 }
 for(const mutation of [
  r=>{r.check.exit=7;},r=>{r.check.exit='0';},r=>{r.check.exit=null;},r=>{r.check.stdout+='extra line\n';},
  r=>{r.check.stderr='unexpected\n';},r=>{r.check.stdout=r.check.stdout.replace('value=17','value=31');},
  r=>{r.status='check-timeout';r.check.timedOut=true;r.check.exit=null;},
  r=>{r.status='check-cancelled';r.check.cancelled=true;r.check.exit=null;}
 ]){
  const r=structuredClone(c.good);mutation(r);assert.doesNotMatch(context.checker(make(r)).label,/passed/);controls++;
 }
 console.log('PASS actual independent checker positive/nonzero, stale value/WAL, exact identity, and '+controls+' individual shape-only negative controls; no actual guest simulated.');
 if(process.argv[2])fs.writeFileSync(process.argv[2],fs.readFileSync(receipt));
}finally{fs.rmSync(temp,{recursive:true,force:true});}
