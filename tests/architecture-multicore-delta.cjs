// Successor changed-only audit; prior authored scheduler/TLB decisions remain byte-identical.
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const baseline='aac497d916050c9920ff94b529832f5ff2801fb9',ledger='docs/course-audit/architecture-pilot.json',path='docs/course-audit/architecture-multicore-delta.json';
const key=r=>JSON.stringify([r.route,r.source,r.field]),map=rows=>new Map(rows.map(r=>[key(r),r.replacement]));
const current=map(JSON.parse(fs.readFileSync(ledger)).items);
const depth=JSON.parse(fs.readFileSync('docs/course-audit/architecture-compiler-depth-delta.json'));
const depthSeen=new Set();
for(const r of depth.items){
 const id=key(r);assert.ok(!depthSeen.has(id));depthSeen.add(id);
 assert.notEqual(r.original,r.replacement);assert.equal(current.get(id)??null,r.replacement);
 assert.equal(r.disposition,r.original===null?'add':r.replacement===null?'remove':'rewrite');
 assert.equal(r.rationale,'Link the existing recorded call model to the actual two-ISA compiler evidence without changing its x86 trace or transfer.');
 if(r.original===null)current.delete(id);else current.set(id,r.original);
}
if(process.argv.includes('--baseline'))assert.deepEqual(current,map(JSON.parse(execFileSync('git',['show',depth.baseline+':'+ledger],{encoding:'utf8',maxBuffer:32*1024*1024})).items));
const previous=()=>map(JSON.parse(execFileSync('git',['show',baseline+':'+ledger],{encoding:'utf8',maxBuffer:32*1024*1024})).items);
const disposition=r=>r.original===null?'add':r.replacement===null?'remove':'rewrite';
const rationale=r=>r.source.includes('multicore')?'Distinguish bounded context admission, pending-store visibility and first-touch placement from actual valid POSIX C; independently check transfer and storage states.':r.source==='docs/architecture-coverage.md'?'Record accepted scheduler and new bounded multicore coverage.':'Integrate the new route and linked evidence without revising historical authored decisions.';
if(process.argv.includes('--write')){const old=previous(),items=[];for(const id of [...new Set([...old.keys(),...current.keys()])].sort()){const [route,source,field]=JSON.parse(id),r={route,source,field,original:old.get(id)??null,replacement:current.get(id)??null};if(r.original===r.replacement)continue;r.disposition=disposition(r);r.rationale=rationale(r);items.push(r);}const head=JSON.stringify({baseline,scope:'Changed-only exact multicore inventory; prior accepted scheduler and earlier decisions retained.'},null,2);fs.writeFileSync(path,head.slice(0,-2)+',\n  "items": [\n'+items.map(r=>'    '+JSON.stringify(r)).join(',\n')+'\n  ]\n}\n');}
const delta=JSON.parse(fs.readFileSync(path));assert.equal(delta.baseline,baseline);
function reverse(items){const old=new Map(current),seen=new Set();for(const r of items){const id=key(r);assert.ok(!seen.has(id));seen.add(id);assert.notEqual(r.original,r.replacement);assert.equal(r.disposition,disposition(r));assert.equal(r.rationale,rationale(r));assert.equal(old.get(id)??null,r.replacement);if(r.original===null)old.delete(id);else old.set(id,r.original);}return old;}
const prior=map(JSON.parse(fs.readFileSync('docs/course-audit/architecture-tlb-delta.json')).items.filter(r=>r.replacement!==null));for(const r of JSON.parse(fs.readFileSync('docs/course-audit/architecture-scheduler-delta.json')).items){assert.equal(prior.get(key(r))??null,r.original);if(r.replacement===null)prior.delete(key(r));else prior.set(key(r),r.replacement);}
assert.deepEqual(reverse(delta.items),prior);if(process.argv.includes('--baseline'))assert.deepEqual(prior,previous());assert.throws(()=>reverse(delta.items.map((r,i)=>i? r:{...r,rationale:'unreviewed'})));assert.throws(()=>assert.deepEqual(reverse(delta.items.slice(1)),prior));console.log('PASS changed-only multicore delta: '+delta.items.length+' decisions; exact accepted scheduler inventory reconstructed');
