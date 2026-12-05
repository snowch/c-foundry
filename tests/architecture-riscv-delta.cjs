// Successor changed-only audit; retain the exact corrected #150 navigation ledger.
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const baseline='b703622b50dd3f213fd20d1bf18e0dbd39104df9',ledger='docs/course-audit/architecture-pilot.json',path='docs/course-audit/architecture-riscv-delta.json';
const key=r=>JSON.stringify([r.route,r.source,r.field]),map=rows=>new Map(rows.map(r=>[key(r),r.replacement]));
const previous=()=>map(JSON.parse(execFileSync('git',['show',baseline+':'+ledger],{encoding:'utf8',maxBuffer:32*1024*1024})).items);
const disposition=r=>r.original===null?'add':r.replacement===null?'remove':'rewrite';
function rationale(r){
 if(r.source==='docs/architecture-coverage.md')return 'Inventory actual recorded compiler target/ABI and model versus evidence; identify qualified RISC-V companion and limitations.';
 if(r.route==='/architecture/riscv-listings')return 'Guide actual current-source export, RV64GC TinyCC/objdump execution and independent native cross-compiler optimization comparison; preserve drafts and return paths.';
 return 'Connect foundational C concepts to the relevant verified RISC-V lesson, preserving existing actual x86-64 model and independent transfers.';
}
function reverse(current,items){const seen=new Set();for(const r of items){const id=key(r);assert.ok(!seen.has(id));seen.add(id);assert.notEqual(r.original,r.replacement);assert.equal(r.disposition,disposition(r));assert.equal(r.rationale,rationale(r));assert.equal(current.get(id)??null,r.replacement,id);if(r.original===null)current.delete(id);else current.set(id,r.original);}return current;}
function beforeRiscv(current){const delta=JSON.parse(fs.readFileSync(path));assert.equal(delta.baseline,baseline);assert.throws(()=>reverse(new Map(current),delta.items.map((r,i)=>i?r:{...r,rationale:'unreviewed'})));const before=reverse(current,delta.items);assert.deepEqual(before,previous(),'RISC-V delta must reconstruct the exact corrected #150 inventory');return before;}
module.exports={beforeRiscv};
if(require.main===module){
 const current=map(JSON.parse(fs.readFileSync(ledger)).items);
 if(process.argv.includes('--write')){const old=previous(),items=[];for(const id of [...new Set([...old.keys(),...current.keys()])].sort()){const [route,source,field]=JSON.parse(id),r={route,source,field,original:old.get(id)??null,replacement:current.get(id)??null};if(r.original===r.replacement)continue;r.disposition=disposition(r);r.rationale=rationale(r);items.push(r);}const head=JSON.stringify({baseline,scope:'Changed-only exact RV64GC companion and current edited-source learning route; all accepted model states are retained.'},null,2);fs.writeFileSync(path,head.slice(0,-2)+',\n  "items": [\n'+items.map(r=>'    '+JSON.stringify(r)).join(',\n')+'\n  ]\n}\n');}
 const delta=JSON.parse(fs.readFileSync(path)),prior=beforeRiscv(new Map(current));
 assert.deepEqual(prior,previous());
 assert.throws(()=>reverse(new Map(current),delta.items.map((r,i)=>i?r:{...r,rationale:'unreviewed'})));
 console.log('PASS changed-only RISC-V alignment delta: '+delta.items.length+' decisions; exact corrected #150 predecessor recovered');
}
