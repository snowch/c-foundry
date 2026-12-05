// Successor changed-only audit; retain the exact corrected #150 navigation ledger.
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync,spawnSync}=require('node:child_process'),crypto=require('node:crypto');
const baseline='b703622b50dd3f213fd20d1bf18e0dbd39104df9',ledger='docs/course-audit/architecture-pilot.json',path='docs/course-audit/architecture-riscv-delta.json';
const key=r=>JSON.stringify([r.route,r.source,r.field]),map=rows=>new Map(rows.map(r=>[key(r),r.replacement]));
const previous=()=>map(JSON.parse(execFileSync('git',['show',baseline+':'+ledger],{encoding:'utf8',maxBuffer:32*1024*1024})).items);
// Locked canonical digest computed from the exact corrected #150 Git ledger.
// Sorting pairs by their JSON key makes the check independent of insertion
// order while retaining every route/source/field and its precise replacement.
const previousDigest='552edac55d11d8f6e70ccad5ad4f09b782fb03d4ce289e60add3e42c3d8a9040';
const canonicalHash=rows=>crypto.createHash('sha256').update(JSON.stringify([...rows].sort(([a],[b])=>a<b?-1:a>b?1:0)),'utf8').digest('hex');
function checkPrevious(rows){assert.equal(rows.size,38039,'exact corrected #150 field count');assert.equal(canonicalHash(rows),previousDigest,'RISC-V delta must reconstruct the locked exact corrected #150 inventory');}
const hasBaseline=()=>spawnSync('git',['cat-file','-e',baseline+':'+ledger],{stdio:'ignore'}).status===0;
const disposition=r=>r.original===null?'add':r.replacement===null?'remove':'rewrite';
function rationale(r){
 if(r.source==='docs/architecture-coverage.md')return 'Inventory actual recorded compiler target/ABI and model versus evidence; identify qualified RISC-V companion and limitations.';
 if(r.route==='/architecture/riscv-listings')return 'Guide actual current-source export, RV64GC TinyCC/objdump execution and independent native cross-compiler optimization comparison; preserve drafts and return paths.';
 return 'Connect foundational C concepts to the relevant verified RISC-V lesson, preserving existing actual x86-64 model and independent transfers.';
}
function reverse(current,items){const seen=new Set();for(const r of items){const id=key(r);assert.ok(!seen.has(id));seen.add(id);assert.notEqual(r.original,r.replacement);assert.equal(r.disposition,disposition(r));assert.equal(r.rationale,rationale(r));assert.equal(current.get(id)??null,r.replacement,id);if(r.original===null)current.delete(id);else current.set(id,r.original);}return current;}
function beforeRiscv(current){
 const delta=JSON.parse(fs.readFileSync(path));assert.equal(delta.baseline,baseline);
 assert.throws(()=>reverse(new Map(current),delta.items.map((r,i)=>i?r:{...r,rationale:'unreviewed'})));
 const originalIndex=delta.items.findIndex(r=>r.original!==null&&r.replacement!==null);
 assert.ok(originalIndex>=0);assert.throws(()=>checkPrevious(reverse(new Map(current),delta.items.map((r,i)=>i===originalIndex?{...r,original:r.original+' unreviewed'}:r))));
 const before=reverse(current,delta.items);checkPrevious(before);
 if(hasBaseline()){const exact=previous();checkPrevious(exact);assert.deepEqual(before,exact);}
 else {
  assert.ok(!process.argv.includes('--baseline'),'Full Git history required for explicit --baseline check');
  console.log('INFO corrected #150 Git object unavailable (shallow/source-only): exact canonical SHA-256 and field count verified');
 }
 return before;
}
module.exports={beforeRiscv};
if(require.main===module){
 const current=map(JSON.parse(fs.readFileSync(ledger)).items);
 if(process.argv.includes('--write')){const old=previous(),items=[];for(const id of [...new Set([...old.keys(),...current.keys()])].sort()){const [route,source,field]=JSON.parse(id),r={route,source,field,original:old.get(id)??null,replacement:current.get(id)??null};if(r.original===r.replacement)continue;r.disposition=disposition(r);r.rationale=rationale(r);items.push(r);}const head=JSON.stringify({baseline,scope:'Changed-only exact RV64GC companion and current edited-source learning route; all accepted model states are retained.'},null,2);fs.writeFileSync(path,head.slice(0,-2)+',\n  "items": [\n'+items.map(r=>'    '+JSON.stringify(r)).join(',\n')+'\n  ]\n}\n');}
 const delta=JSON.parse(fs.readFileSync(path));beforeRiscv(new Map(current));
 assert.throws(()=>reverse(new Map(current),delta.items.map((r,i)=>i?r:{...r,rationale:'unreviewed'})));
 console.log('PASS changed-only RISC-V alignment delta: '+delta.items.length+' decisions; exact corrected #150 predecessor recovered');
}
