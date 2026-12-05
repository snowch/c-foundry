// Preserve the accepted ninth checkpoint and original profiling delta. The
// new opt-in restored compilation pilot has its own exact runner-only delta.
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const base='7e4d30462315b6e693440c5fceb9895d536226d9',inventory='docs/course-audit/tinydb-capstone.json',file='docs/course-audit/tinydb-reuse-delta.json';
const key=r=>JSON.stringify([r.source,r.field]);
const map=rows=>new Map(rows.filter(r=>r.replacement!==null).map(r=>[key(r),r.replacement]));
function verify({write=false,baseline=false}={}){
 const current=new Map(require('./tinydb-analytics-delta.cjs').verify({baseline:write||baseline}).map(r=>[key(r),r.replacement])),prior=new Map(current);
 let recorded;
 if(write||baseline){
  const actual=map(JSON.parse(execFileSync('git',['show',base+':'+inventory],{encoding:'utf8',maxBuffer:16*1024*1024})).items);
  if(write){prior.clear();for(const [k,v] of actual)prior.set(k,v);}
  else {
   recorded=JSON.parse(fs.readFileSync(file,'utf8'));
   for(const r of recorded.items){assert.equal(prior.get(key(r))??null,r.replacement);if(r.original===null)prior.delete(key(r));else prior.set(key(r),r.original);}
   assert.deepEqual(prior,actual);
  }
 }else{
  recorded=JSON.parse(fs.readFileSync(file,'utf8'));
  for(const r of recorded.items){assert.equal(prior.get(key(r))??null,r.replacement);if(r.original===null)prior.delete(key(r));else prior.set(key(r),r.original);}
 }
 const items=[];
 for(const k of new Set([...prior.keys(),...current.keys()])){
  const original=prior.get(k)??null,replacement=current.get(k)??null;if(original===replacement)continue;
  const [source,field]=JSON.parse(k);
  assert.ok(['tools/project_profile.py','tools/project_object_reuse.py','tools/check_project_object_reuse.py'].includes(source),'Non-runner change '+k);
  items.push({source,field,original,replacement,disposition:original===null?'add':replacement===null?'remove':'revise',
   rationale:'Verify private fresh-restoration-only translation-unit reuse with original diagnostic sources, exact identity and fresh link/test; preserve prior accepted runner and learner inventory.'});
 }
 // Preserve deterministic ordering independently of reverse-insertion order.
 items.sort((a,b)=>key(a).localeCompare(key(b)));
 const expected={issue:104,baseline:base,scope:'Bounded restored-GCC compile-only reuse pilot after accepted E1; prior nine-module and profiling histories unchanged.',items};
 if(write)fs.writeFileSync(file,JSON.stringify(expected,null,2)+'\n');
 assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),expected);
 const copy=structuredClone(expected);copy.items.pop();assert.throws(()=>assert.deepEqual(copy,expected));
 console.log('PASS exact restored-only object reuse runner delta: '+items.length+' fields; accepted ninth checkpoint reconstructed');
 return [...prior].map(([k,replacement])=>{const [source,field]=JSON.parse(k);return {source,field,replacement}});
}
module.exports={verify};
if(require.main===module)verify({write:process.argv.includes('--write'),baseline:process.argv.includes('--baseline')});
