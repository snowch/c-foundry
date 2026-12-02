// Preserve the independently accepted profiling-only snapshot; audit the
// object-path refactor separately and reconstruct all preceding decisions.
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const base='e957d9c6f92e3d9c77cfa38030524986f74c09c4';
const inventory='docs/course-audit/tinydb-capstone.json',app='docs/course-audit/tinydb-app-delta.json',profile='docs/course-audit/tinydb-profile-delta.json',file='docs/course-audit/tinydb-object-cache-delta.json';
const key=r=>JSON.stringify([r.source,r.field]);
const rows=path=>JSON.parse(fs.readFileSync(path,'utf8')).items.filter(r=>r.replacement!==null);
const map=items=>new Map(items.map(r=>[key(r),r.replacement]));
function verify({write=false,baseline=false}={}){
 const prior=map(rows(app));
 for(const r of JSON.parse(fs.readFileSync(profile,'utf8')).items){
  const k=key(r);assert.equal(prior.get(k)??null,r.original);
  if(r.replacement===null)prior.delete(k);else prior.set(k,r.replacement);
 }
 const current=map(rows(inventory));
 if(write||baseline){
  const historical=JSON.parse(execFileSync('git',['show',base+':'+inventory],{encoding:'utf8',maxBuffer:16*1024*1024})).items.filter(r=>r.replacement!==null);
  assert.deepEqual(prior,map(historical),'Accepted profiling snapshot differs from actual main');
 }
 const items=[];
 for(const k of new Set([...prior.keys(),...current.keys()])){
  const original=prior.get(k)??null,replacement=current.get(k)??null;
  if(original===replacement)continue;
  const [source,field]=JSON.parse(k);
  assert.ok(['tools/project_profile.py','tools/project_object_cache.py'].includes(source),'Object-only package changed non-runner field '+k);
  items.push({source,field,original,replacement,disposition:original===null?'add':replacement===null?'remove':'revise',
   rationale:'Reconcile explicit isolated GCC object reuse while preserving actual preprocessing, compiler flags, fresh caller/link/test and prior learner outcomes.'});
 }
 assert.ok(items.length);
 const expected={issue:104,baseline:base,scope:'Disposable GCC module-object path after accepted profiling; preserve all learner material and prior authored snapshots.',items};
 if(write)fs.writeFileSync(file,JSON.stringify(expected,null,2)+'\n');
 const recorded=JSON.parse(fs.readFileSync(file,'utf8'));assert.deepEqual(recorded,expected);
 const omitted=structuredClone(recorded);omitted.items.pop();assert.throws(()=>assert.deepEqual(omitted,expected));
 const reconstructed=new Map(current);
 for(const r of recorded.items){
  const k=key(r);assert.equal(reconstructed.get(k)??null,r.replacement);
  if(r.original===null)reconstructed.delete(k);else reconstructed.set(k,r.original);
 }
 assert.deepEqual(reconstructed,prior);
 console.log('PASS exact object-only runner delta: '+items.length+' changed fields; accepted profiling snapshot retained');
 return [...prior].map(([k,replacement])=>{const [source,field]=JSON.parse(k);return {source,field,replacement};});
}
module.exports={verify};
if(require.main===module)verify({write:process.argv.includes('--write'),baseline:process.argv.includes('--baseline')});
