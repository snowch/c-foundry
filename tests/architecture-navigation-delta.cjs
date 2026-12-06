const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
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
function beforeNavigation(current){const delta=JSON.parse(fs.readFileSync(path));assert.equal(delta.baseline,baseline);return reverse(require('./architecture-riscv-delta.cjs').beforeRiscv(current),delta.items);}
module.exports={beforeNavigation};
if(require.main===module){
 const current=map(JSON.parse(fs.readFileSync(ledger)).items);
 if(process.argv.includes('--write')){const latest=require('./architecture-riscv-delta.cjs').beforeRiscv(new Map(current)),old=previous(),items=[];for(const id of [...new Set([...old.keys(),...latest.keys()])].sort()){const [route,source,field]=JSON.parse(id),r={route,source,field,original:old.get(id)??null,replacement:latest.get(id)??null};if(r.original===r.replacement)continue;r.disposition=disposition(r);r.rationale=rationale(r);items.push(r);}const head=JSON.stringify({baseline,scope:'Changed-only architecture navigation inventory; exact accepted #149 predecessor and unchanged model states retained.'},null,2);fs.writeFileSync(path,head.slice(0,-2)+',\n  "items": [\n'+items.map(r=>'    '+JSON.stringify(r)).join(',\n')+'\n  ]\n}\n');}
 const delta=JSON.parse(fs.readFileSync(path)),prior=beforeNavigation(new Map(current));
 if(process.argv.includes('--baseline')||process.argv.includes('--write'))assert.deepEqual(prior,previous());
 // Prior chain is independently checked by the multicore successor test.
 assert.throws(()=>reverse(new Map(current),delta.items.map((r,i)=>i?r:{...r,rationale:'unreviewed'})));
 console.log('PASS changed-only architecture navigation delta: '+delta.items.length+' decisions');
}
