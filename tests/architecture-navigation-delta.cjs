const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const baseline='88aa5dd9cb3f97acfaa0d156739effb4bffdbc3a',ledger='docs/course-audit/architecture-pilot.json',path='docs/course-audit/architecture-navigation-delta.json';
const key=r=>JSON.stringify([r.route,r.source,r.field]),map=rows=>new Map(rows.map(r=>[key(r),r.replacement]));
const previous=()=>map(JSON.parse(execFileSync('git',['show',baseline+':'+ledger],{encoding:'utf8',maxBuffer:32*1024*1024})).items);
const disposition=r=>r.original===null?'add':r.replacement===null?'remove':'rewrite';
function rationale(r){
 if(r.source==='docs/architecture-coverage.md')return 'Describe focused model routes without adding curricular requirements or claiming a new machine mechanism.';
 if(r.route.startsWith('/architecture/multicore')||r.source.includes('multicore-ui'))return 'Name each multicore exploration and its related C reading; preserve all model and transfer state while offering exact links and canonical return.';
 return 'Put machine exploration identity and the real C reading and chapter return before the compact architecture path; retain model content and independent progress.';
}
function reverse(current,items){const seen=new Set();for(const r of items){const id=key(r);assert.ok(!seen.has(id));seen.add(id);assert.notEqual(r.original,r.replacement);assert.equal(r.disposition,disposition(r));assert.equal(r.rationale,rationale(r));assert.equal(current.get(id)??null,r.replacement,id);if(r.original===null)current.delete(id);else current.set(id,r.original);}return current;}
// #164 adds Chapter 38 without changing any machine model or route. Reverse
// only its seven specifically reviewed current ordinal labels before replaying
// the immutable accepted #149 navigation and earlier historical delta chain.
const libraryBaseline='16439c734ff9aee103813aca0c03eb5f20774796',libraryPath='docs/course-audit/architecture-library-ordinal-delta.json';
const ordinalRationale='Chapter 38 library insertion advances this exact established reading ordinal by one; preserve route identity, model, evidence and historical decisions.';
const atomics='Atomics and the C memory model',threads='Threads, lifetimes, and shared state',coordination='Locks and coordination';
const ordinalRows=[
 ['/architecture/coherence','dist/architecture.js','root/div[2]/p[0]/#text[0]',46,atomics],
 ['/architecture/multicore','dist/multicore-ui.js','root/section[3]/p[1]/#text[0]',44,threads],
 ['/architecture/multicore','dist/multicore-ui.js','root/section[4]/p[1]/#text[0]',45,coordination],
 ['/architecture/multicore','dist/multicore-ui.js','root/section[5]/p[1]/#text[0]',46,atomics],
 ['/architecture/multicore/buffers','dist/multicore-ui.js','root/p[2]/#text[0]',46,atomics],
 ['/architecture/multicore/contexts','dist/multicore-ui.js','root/p[2]/#text[0]',44,threads],
 ['/architecture/multicore/placement','dist/multicore-ui.js','root/p[2]/#text[0]',45,coordination]
].map(([route,source,field,n,title])=>({route,source,field,original:`Related C lesson: Chapter ${n}: ${title} ·`,replacement:`Related C lesson: Chapter ${n+1}: ${title} ·`,disposition:'rewrite',rationale:ordinalRationale}));
const libraryDelta=JSON.parse(fs.readFileSync(libraryPath));
assert.equal(libraryDelta.baseline,libraryBaseline);
assert.equal(libraryDelta.scope,'Changed-only #164 ordinal labels on the exact accepted #165 machine inventory; no route, model, evidence or historic audit changes.');
// The Parts 1-2 learner-tax change replaces embedded machine models with
// optional links. Reverse exactly its recorded rows before the ordinal chain.
const learnerTaxPath='docs/course-audit/architecture-learner-tax-delta.json';
const learnerTaxRationale='Parts 1-2 teach C before machine models: replace each embedded model in those lessons with one optional link to its standalone route, and remove the lesson 1.1 build aside. Standalone models, later-part embeds, evidence and progress are unchanged.';
function beforeLearnerTax(current){
 const delta=JSON.parse(fs.readFileSync(learnerTaxPath));
 assert.equal(delta.baseline,'e9bc6d0780c97c45dbb146e152603d7af53d95cc');
 const seen=new Set();
 for(const r of delta.items){
  const id=key(r);assert.ok(!seen.has(id),id);seen.add(id);
  assert.notEqual(r.original,r.replacement);assert.equal(r.disposition,disposition(r));assert.equal(r.rationale,learnerTaxRationale);
  // Only Part 1-2 lesson routes change; standalone and later routes are untouched.
  assert.match(r.route,/^\/chapter\/(first-program|values|control-flow|functions|arrays-strings|pointers|allocation|structured-data|larger-programs|files-bytes)\//,id);
  assert.equal(current.get(id)??null,r.replacement,id);
  if(r.original===null)current.delete(id);else current.set(id,r.original);
 }
 return current;
}
function beforeLibraryOrdinals(current,items=libraryDelta.items){
 current=beforeLearnerTax(current);
 assert.deepEqual(items,ordinalRows,'Unexpected missing, extra, reordered or altered library ordinal decision');
 assert.equal(current.size,38039);
 for(const row of items){const id=key(row);assert.equal(current.get(id),row.replacement,id);current.set(id,row.original);}
 const sorted=[...current.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0);
 assert.equal(createHash('sha256').update(JSON.stringify(sorted)).digest('hex'),'552edac55d11d8f6e70ccad5ad4f09b782fb03d4ce289e60add3e42c3d8a9040','Unrelated machine field drift after exact ordinal reversal');
 if(process.argv.includes('--baseline')){
  const original=map(JSON.parse(execFileSync('git',['show',libraryBaseline+':'+ledger],{encoding:'utf8',maxBuffer:32*1024*1024})).items);
  assert.deepEqual(current,original,'Exact accepted #165 machine inventory differs after ordinal reversal');
 }
 return current;
}
function beforeNavigation(current){const delta=JSON.parse(fs.readFileSync(path));assert.equal(delta.baseline,baseline);return reverse(beforeLibraryOrdinals(current),delta.items);}
module.exports={beforeNavigation};
if(require.main===module){
 const current=map(JSON.parse(fs.readFileSync(ledger)).items),historical=beforeLibraryOrdinals(new Map(current));
 if(process.argv.includes('--write')){const old=previous(),items=[];for(const id of [...new Set([...old.keys(),...historical.keys()])].sort()){const [route,source,field]=JSON.parse(id),r={route,source,field,original:old.get(id)??null,replacement:historical.get(id)??null};if(r.original===r.replacement)continue;r.disposition=disposition(r);r.rationale=rationale(r);items.push(r);}const head=JSON.stringify({baseline,scope:'Changed-only architecture navigation inventory; exact accepted #149 predecessor and unchanged model states retained.'},null,2);fs.writeFileSync(path,head.slice(0,-2)+',\n  "items": [\n'+items.map(r=>'    '+JSON.stringify(r)).join(',\n')+'\n  ]\n}\n');}
 const delta=JSON.parse(fs.readFileSync(path)),prior=beforeNavigation(new Map(current));
 if(process.argv.includes('--baseline')||process.argv.includes('--write'))assert.deepEqual(prior,previous());
 // Prior chain is independently checked by the multicore successor test.
 assert.throws(()=>reverse(new Map(historical),delta.items.map((r,i)=>i?r:{...r,rationale:'unreviewed'})));
 assert.throws(()=>beforeLibraryOrdinals(new Map(current),libraryDelta.items.slice(1)));
 assert.throws(()=>beforeLibraryOrdinals(new Map(current),[...libraryDelta.items,libraryDelta.items[0]]));
 assert.throws(()=>beforeLibraryOrdinals(new Map(current),libraryDelta.items.map((r,i)=>i?r:{...r,original:r.replacement})));
 const staleOrdinal=new Map(current);staleOrdinal.set(key(ordinalRows[0]),ordinalRows[0].original);
 assert.throws(()=>beforeLibraryOrdinals(staleOrdinal));
 const unrelated=new Map(current);const other=[...unrelated.keys()].find(id=>!ordinalRows.some(row=>key(row)===id));unrelated.set(other,'unreviewed machine label');
 assert.throws(()=>beforeLibraryOrdinals(unrelated));
 console.log('PASS exact seven #164 ordinal-only decisions, reconstruct all38039 accepted machine field values; missing/duplicate/stale/other drift rejected');
 console.log('PASS changed-only architecture navigation delta: '+delta.items.length+' decisions');
}
