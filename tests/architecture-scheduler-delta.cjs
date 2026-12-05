// Exact changed-only delta, retaining all historical machine audit decisions.
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const baseline='fb060db700bf24724e15bc836c8ae14a25b79ac7';
const ledger='docs/course-audit/architecture-pilot.json',path='docs/course-audit/architecture-scheduler-delta.json';
const key=r=>JSON.stringify([r.route,r.source,r.field]);
const map=rows=>new Map(rows.map(r=>[key(r),r.replacement]));
const current=map(JSON.parse(fs.readFileSync(ledger)).items);
require('./architecture-navigation-delta.cjs').beforeNavigation(current);
const successor='docs/course-audit/architecture-multicore-delta.json';if(fs.existsSync(successor))for(const r of JSON.parse(fs.readFileSync(successor)).items){assert.equal(current.get(key(r))??null,r.replacement);if(r.original===null)current.delete(key(r));else current.set(key(r),r.original);}
const previous=()=>map(JSON.parse(execFileSync('git',['show',baseline+':'+ledger],{encoding:'utf8',maxBuffer:32*1024*1024})).items);
const disposition=r=>r.original===null?'add':r.replacement===null?'remove':'rewrite';
const rationale=r=>r.source.startsWith('dist/scheduler-ui.js')||r.source==='dist/scheduler-model.js'?
 'Separate invented issue, readiness and ordered retirement from actual compiler output; check independent literal schedules and transfer.':
 r.source==='docs/architecture-coverage.md'?'Record accepted cache/TLB evidence and pending bounded scheduler coverage.':
 'Verify complete valid C, exact compiler evidence, independent literal edit and wrong-result controls.';
if(process.argv.includes('--write')){
 const old=previous(),items=[];
 for(const id of [...new Set([...old.keys(),...current.keys()])].sort()){
  const [route,source,field]=JSON.parse(id),row={route,source,field,original:old.get(id)??null,replacement:current.get(id)??null};
  if(row.original===row.replacement)continue;
  row.disposition=disposition(row);row.rationale=rationale(row);items.push(row);
 }
 const head=JSON.stringify({baseline,scope:'Changed-only exact machine inventory delta; unchanged prior authored decisions remain intact.'},null,2);
 fs.writeFileSync(path,head.slice(0,-2)+',\n  "items": [\n'+items.map(row=>'    '+JSON.stringify(row)).join(',\n')+'\n  ]\n}\n');
}
const delta=JSON.parse(fs.readFileSync(path));assert.equal(delta.baseline,baseline);
function reverse(items){
 const reconstructed=new Map(current),seen=new Set();
 for(const row of items){
  const id=key(row);assert.ok(!seen.has(id));seen.add(id);assert.notEqual(row.original,row.replacement);
  assert.equal(row.disposition,disposition(row));assert.equal(row.rationale,rationale(row));
  assert.equal(reconstructed.get(id)??null,row.replacement,id);
  if(row.original===null)reconstructed.delete(id);else reconstructed.set(id,row.original);
 }
 return reconstructed;
}
const old=reverse(delta.items);
// The existing exact accepted TLB delta represents the previous entire inventory.
const prior=map(JSON.parse(fs.readFileSync('docs/course-audit/architecture-tlb-delta.json')).items.filter(r=>r.replacement!==null));
assert.deepEqual(old,prior);
if(process.argv.includes('--baseline'))assert.deepEqual(old,previous());
assert.throws(()=>reverse(delta.items.map((r,i)=>i===0?{...r,disposition:'unreviewed'}:r)));
assert.throws(()=>assert.deepEqual(reverse(delta.items.slice(1)),prior));
console.log('PASS changed-only scheduler delta: '+delta.items.length+' reviewed changes, exact prior inventory reconstructed');
