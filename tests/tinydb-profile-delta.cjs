// Preserve the independently accepted checkpoint-8 snapshot. The profile-only
// runner refactor has a small separate exact delta; never rewrite that history.
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const base='3063c8e993c35085a358dbcc3d6d3ea3fd79ed0c';
const inventory='docs/course-audit/tinydb-capstone.json',app='docs/course-audit/tinydb-app-delta.json',file='docs/course-audit/tinydb-profile-delta.json';
const key=r=>JSON.stringify([r.source,r.field]);
const rows=path=>JSON.parse(fs.readFileSync(path,'utf8')).items.filter(r=>r.replacement!==null);
const map=items=>new Map(items.map(r=>[key(r),r.replacement]));
function verify({write=false,baseline=false}={}){
 const previous=rows(app),prior=map(previous),current=map(require("./tinydb-object-cache-delta.cjs").verify({baseline:write||baseline}));
 assert.equal(prior.size,previous.length,'Duplicate accepted field');
 if(write||baseline){
  const historical=JSON.parse(execFileSync('git',['show',base+':'+inventory],{encoding:'utf8',maxBuffer:16*1024*1024})).items.filter(r=>r.replacement!==null);
  assert.deepEqual(prior,map(historical),'Accepted checkpoint 8 snapshot differs from actual main');
 }
 const items=[];
 for(const k of new Set([...prior.keys(),...current.keys()])){
  const original=prior.get(k)??null,replacement=current.get(k)??null;
  if(original===replacement)continue;
  const [source,field]=JSON.parse(k);
  assert.ok(['tools/project.py','tools/project_profile.py'].includes(source),'Profiling-only package changed non-runner field '+k);
  items.push({source,field,original,replacement,disposition:original===null?'add':replacement===null?'remove':'revise',
   rationale:'Reconcile the explicit optional profile driver and measured compiler/test path without changing the selected source, test oracle or default learner outcome.'});
 }
 assert.ok(items.length,'Expected real runner refactor');
 const expected={issue:104,baseline:base,scope:'Profile-only runner delta after accepted checkpoint 8; preserve all learner material and prior authored checkpoint decisions.',items};
 if(write)fs.writeFileSync(file,JSON.stringify(expected,null,2)+'\n');
 const recorded=JSON.parse(fs.readFileSync(file,'utf8'));
 assert.deepEqual(recorded,expected,'Unreviewed runner delta');
 const omitted=structuredClone(recorded);omitted.items.pop();assert.throws(()=>assert.deepEqual(omitted,expected));
 const changed=structuredClone(recorded);changed.items[0].rationale='unreviewed';assert.throws(()=>assert.deepEqual(changed,expected));
 // Independently reverse the recorded delta against the actual current
 // inventory and require the complete prior accepted snapshot, not just counts.
 const reconstructed=new Map(current);
 for(const r of recorded.items){
  const k=key(r);
  assert.equal(reconstructed.get(k)??null,r.replacement,'Current profile field mismatch');
  if(r.original===null)reconstructed.delete(k);else reconstructed.set(k,r.original);
 }
 assert.deepEqual(reconstructed,prior,'Profile delta must reconstruct the accepted snapshot');
 console.log('PASS exact profiling-only runner delta: '+items.length+' changed fields; accepted checkpoint 8 inventory retained');
 return previous;
}
module.exports={verify};
if(require.main===module)verify({write:process.argv.includes('--write'),baseline:process.argv.includes('--baseline')});
