'use strict';
// Read-only independent checks layered on the byte-identical published range
// verifier, never modifies original stage commands, oracles, or copied code.
const a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const range=require('./range-runtime.cjs'),C=process.cwd(),local=x=>path.join(C,x);
const modules=()=>require(local('tests/tinydb-guest-evidence.cjs')).restoredModules;
const original=()=>require(local('tests/guest-project-profile.cjs'));
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const stageKeys=['label','begin','end','timeout','exitCode','elapsedMs','capture','transcriptTail'];
function lateFields(label,continuity=false){
 if(/^journal_owner_edited_(gcc|clang)$/.test(label))return {project:'tinydb-journal-owner',phase:'edited',compiler:label.split('_').at(-1)};
 const m=label.match(/^checkpoint(\d+)_(.+)$/);a.ok(m,'Unexpected checkpoint stage '+label);
 const n=Number(m[1]),project=modules()[n-1]?.[0],suffix=m[2];a.ok(n>=7&&n<=16&&project);
 if(n===7&&['gcc','clang'].includes(suffix))return {project,phase:'starter',compiler:suffix};
 if(n===7&&suffix==='edited')return {project,phase:'edited',...(continuity?{compiler:'clang'}:{})};
 if(suffix==='edit_source')return {project,phase:'edit-source'};
 const c=suffix.match(/^(starter|edited)_(gcc|clang)$/);a.ok(c,'Unexpected checkpoint role '+label);
 return {project,phase:c[1],compiler:c[2]};
}
function verifyFrame(stage,expected,nonces){
 const {label,timeout,fields}=expected;
 a.ok(nonces instanceof Set,'One explicit global bare-nonce set required');
 a.deepEqual(Object.keys(stage).sort(),[...stageKeys,...Object.keys(fields)].sort(),'Wrong exact stage metadata field inventory '+label);
 a.equal(stage.label,label);a.equal(stage.timeout,timeout);a.equal(stage.exitCode,0);
 for(const [key,value] of Object.entries(fields))a.deepEqual(stage[key],value,'Wrong stage '+key+' '+label);
 a.ok(Number.isFinite(stage.elapsedMs)&&stage.elapsedMs>=0&&stage.elapsedMs<=timeout+60000,'Invalid actual stage timing');
 a.equal(typeof stage.transcriptTail,'string');
 const prefix='__FOUNDRY_TINYDB_'+label+'_',suffix=':BEGIN';
 a.ok(typeof stage.begin==='string'&&stage.begin.startsWith(prefix)&&stage.begin.endsWith(suffix),'Wrong actual begin marker');
 const nonce=stage.begin.slice(prefix.length,-suffix.length);a.match(nonce,/^[a-f0-9]{32}$/);
 a.equal(stage.end,prefix+nonce+':EXIT:');
 a.ok(!nonces.has(nonce),'Duplicate bare actual frame nonce '+nonce);nonces.add(nonce);
 const c=require(local('tests/cache-geometry-guest-evidence.cjs')).captureStage;
 const observed=c({begin:stage.begin,end:stage.end,limit:65536,transcript:stage.capture.raw});
 a.deepEqual(stage.capture,observed,'Contradictory raw frame '+label);
 a.equal(observed.exitCode,0);
 return observed.lines;
}
function verifyReport(report,expected,nonces){
 a.deepEqual(Object.keys(report).sort(),['lastCompleted','stages'],'Unexpected frame report metadata');
 a.ok(Array.isArray(expected)&&expected.length);
 a.equal(report.stages.length,expected.length,'Wrong exact report stage count');
 const lines=[];
 for(const [i,want] of expected.entries())lines.push(verifyFrame(report.stages[i],want,nonces));
 const last=expected.at(-1);
 a.deepEqual(report.lastCompleted,{...last.fields,label:last.label,exitCode:0},'Contradictory complete lastCompleted metadata '+last.label);
 return lines;
}
const entry=(label,timeout,fields)=>({label,timeout,fields});
function verifyBootstrap(report,nonces){
 range.bootstrapEvidence(report);
 return verifyReport(report,[entry('input_libraries',90000,{phase:'bootstrap'})],nonces);
}
function restoredPlan(){
 const edit=modules().map(([project])=>entry('restored_edit_'+project,30000,{project,phase:'edit'}));
 const contracts=range.lanePlans.flatMap(range.projects).map(project=>entry('restored_contract_'+project,240000,{project,phase:'contract'}));
 return [...edit,...contracts];
}
function verifyRestoredFrames(report,nonces){
 range.restoredFrames(report);
 return verifyReport(report,restoredPlan(),nonces);
}
function verifyRestoredProfile(report){
 a.equal(report.phase,'restored','Wrong retained restored profile phase');
 const scope=report.totals.objectReuse.scope;
 a.match(scope,/^foundry-restored-objects-[0-9a-f]{32}$/);
 const raw=report.records.map(JSON.stringify).join('\n')+'\n';
 const recomputed=original().verifyProfile(raw,modules(),'restored',{expectedScope:scope});
 a.deepEqual(report,recomputed,'Contradictory complete retained restored profile report');
 const totals=range.restoredProfile(report); // exact original site/source digest binding
 a.deepEqual(totals,recomputed.totals);
 return totals;
}
function rangeControlPlan(p){
 const base=[['clean_bootstrap',90000],['initial_starter',180000]];
 if(p===null){
  for(let i=1;i<=13;i++){base.push(['edit_'+i,90000]);if([3,8,13].includes(i))base.push(['state_export_'+i,180000]);}
 }else{
  if(p.start)base.push(['uploaded_archive',90000],['actual_restored_predecessor',180000]);
  base.push(['clean_after_actual_contracts',90000],['state_export_'+p.end,180000]);
 }
 return base.map(([name,timeout])=>({file:name+'.json',expected:[entry('pilot_'+name,timeout,{phase:'pilot'})]}));
}
async function verifyRangeRaw(rangeOut,finalDir){
 // Separate global set for the retained prior range workflow, across every
 // preparation/lane/bootstrap/late/control/final-restored report.
 const nonces=new Set();
 for(const p of [null,...range.lanePlans]){
  const dir=path.join(rangeOut,p===null?'prepare':p.name);
  verifyBootstrap(await read(path.join(dir,'guest-input-libraries.json')),nonces);
  for(const {file,expected} of rangeControlPlan(p))verifyReport(await read(path.join(dir,file)),expected,nonces);
  if(p)for(const {file,stages} of range.laterFramePlans(p))verifyReport(await read(path.join(dir,file)),stages.map(([label,timeout])=>entry(label,timeout,lateFields(label))),nonces);
 }
 verifyBootstrap(await read(path.join(finalDir,'guest-input-libraries.json')),nonces);
 for(const [label,timeout] of [['restore_pristine',180000],['restore_uploaded_archive',90000],['restore_clean',90000],['restore_exact_source',180000]])verifyReport(await read(path.join(finalDir,label+'.json')),[entry(label,timeout,{phase:'pilot-restore'})],nonces);
 verifyRestoredFrames(await read(path.join(finalDir,'restore-frames.json')),nonces);
 verifyRestoredProfile(await read(path.join(finalDir,'restore-profile.json')));
 a.equal(nonces.size,133,'Wrong exact retained prior range raw frame inventory');
 return nonces.size;
}
async function verifyRetainedRange(rangeOut,unionFile,identity){
 const actual=await read(unionFile);
 for(const key of ['commit','site','run'])a.equal(actual[key],identity[key],'Wrong retained range identity '+key);
 const recomputed=await range.union(rangeOut,identity);
 a.deepEqual(actual,recomputed,'Actual current range union differs from independently reverified lane artifacts');
 // The exact terminal-success artifact also contains the distinct actual
 // final offline proof. Do not treat the union-only JSON as terminal proof.
 const root=path.dirname(unionFile),finalDir=path.join(root,'learner-range-final-restore');
 const verified=await range.verifyRestoreReceipt(finalDir,identity,unionFile);
 const claimed=await read(path.join(root,'learner-restore-verified.json'));
 a.deepEqual(claimed,verified,'Contradictory retained final restore summary');
 const frameNonces=await verifyRangeRaw(rangeOut,finalDir);
 a.ok(frameNonces>0);
 return {union:recomputed,finalRestore:verified,frameNonces};
}
module.exports={entry,lateFields,verifyFrame,verifyReport,verifyBootstrap,restoredPlan,verifyRestoredFrames,verifyRestoredProfile,rangeControlPlan,verifyRangeRaw,verifyRetainedRange};
