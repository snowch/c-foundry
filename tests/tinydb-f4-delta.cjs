// Exact predecessor and reverse reconstruction for the fourteenth and fifteenth learner modules.
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const base='2e3d2ba3fc9362cdca8ff6c029333387a3649844',inventory='docs/course-audit/tinydb-capstone.json',file='docs/course-audit/tinydb-f4-delta.json';
const key=r=>JSON.stringify([r.source,r.field]);
const map=rows=>new Map(rows.filter(r=>r.replacement!==null).map(r=>[key(r),r.replacement]));
function verify({write=false,baseline=false}={}){
 const current=map(require('./tinydb-f5-delta.cjs').verify({baseline:write||baseline}));let prior=new Map(current),removedPriorPositions=[];
 if(write){
  prior.clear();for(const [k,v] of map(JSON.parse(execFileSync('git',['show',base+':'+inventory],{encoding:'utf8',maxBuffer:16*1024*1024})).items))prior.set(k,v);
  removedPriorPositions=[...prior.keys()].flatMap((k,i)=>current.has(k)?[]:[[k,i]]);
 }else{
  const recorded=JSON.parse(fs.readFileSync(file,'utf8'));
  removedPriorPositions=recorded.removedPriorPositions;
  for(const r of recorded.items){
   assert.equal(prior.get(key(r))??null,r.replacement);
   if(r.original===null)prior.delete(key(r));else prior.set(key(r),r.original);
  }
  // Preserve the predecessor insertion order, required by its historical
  // chapter delta tests. Removed fields are restored at their exact positions.
  const keys=[...prior.keys()].filter(k=>current.has(k));
  for(const [k,i] of removedPriorPositions){
   assert.ok(prior.has(k)&&!current.has(k)&&Number.isInteger(i)&&i>=0&&i<=keys.length);
   keys.splice(i,0,k);
  }
  assert.equal(keys.length,prior.size);assert.equal(new Set(keys).size,prior.size);
  prior=new Map(keys.map(k=>[k,prior.get(k)]));
  if(baseline)assert.deepEqual([...prior], [...map(JSON.parse(execFileSync('git',['show',base+':'+inventory],{encoding:'utf8',maxBuffer:16*1024*1024})).items)]);
 }
 const items=[];
 for(const k of new Set([...prior.keys(),...current.keys()])){
  const original=prior.get(k)??null,replacement=current.get(k)??null;if(original===replacement)continue;
  const [source,field]=JSON.parse(k);
  assert.ok(source.includes('/versions')||source.includes('/journal')||source.endsWith('/VERSIONS.md')||source.endsWith('/JOURNAL.md')||source.endsWith('/coordinator.c')||source.endsWith('/COORDINATOR.md')||['dist/index.html','dist/course-presentation.js','tools/project.py','Makefile','tools/check_tinydb_f4.py'].includes(source),'Unrelated change '+k);
  items.push({source,field,original,replacement,disposition:original===null?'add':replacement===null?'remove':'revise',
   rationale:'Reconcile exact retained versions, complete journal and verified checkpoint, independent native checks, export and scoped profile fallback.'});
 }
 items.sort((a,b)=>key(a).localeCompare(key(b)));
 const expected={issue:13,baseline:base,scope:'Fourteenth and fifteenth learner-owned checkpoints on exact F3 merge #157; F4 hosted checks and separate publication verification remain mandatory.',removedPriorPositions,items};
 if(write)fs.writeFileSync(file,JSON.stringify(expected,null,2)+'\n');
 assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),expected);
 const copy=structuredClone(expected);copy.items.pop();assert.throws(()=>assert.deepEqual(copy,expected));
 console.log('PASS exact TinyDB retained versions and journal delta: '+items.length+' fields; merged thirteen-module inventory reconstructed');
 return [...prior].map(([k,replacement])=>{const [source,field]=JSON.parse(k);return {source,field,replacement}});
}
module.exports={verify};if(require.main===module)verify({write:process.argv.includes('--write'),baseline:process.argv.includes('--baseline')});
