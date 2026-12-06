const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const baseline='8efb3436e136a80810a6f94592f2b4dc35b7bc01';
const ledgerPath='docs/course-audit/architecture-pilot.json',deltaPath='docs/course-audit/architecture-tlb-delta.json';
const current=JSON.parse(fs.readFileSync(ledgerPath,'utf8')).items;
const key=row=>JSON.stringify([row.route,row.source,row.field]);
const currentMap=new Map(current.map(row=>[key(row),row.replacement]));
require('./architecture-navigation-delta.cjs').beforeNavigation(currentMap);
const multicore='docs/course-audit/architecture-multicore-delta.json';
if(fs.existsSync(multicore)){for(const row of JSON.parse(fs.readFileSync(multicore,'utf8')).items){const id=key(row);assert.equal(currentMap.get(id)??null,row.replacement);if(row.original===null)currentMap.delete(id);else currentMap.set(id,row.original);}}
const scheduler='docs/course-audit/architecture-scheduler-delta.json';
if(fs.existsSync(scheduler)){
 for(const row of JSON.parse(fs.readFileSync(scheduler,'utf8')).items){
  const id=key(row);assert.equal(currentMap.get(id)??null,row.replacement);
  if(row.original===null)currentMap.delete(id);else currentMap.set(id,row.original);
 }
}
const status=row=>row.original===null?'add':row.replacement===null?'remove':row.original===row.replacement?'pass':'rewrite';
function rationale(row){
 if(row.route==='/architecture/tlb'||row.source==='dist/architecture.js (embedded TLB)')return 'Separate synthetic page-table/TLB translation, permission and LRU states from actual host mapping and byte bounds; verify independent transfer.';
 if(row.source.startsWith('native/architecture/')||row.source.startsWith('tools/check_machine'))return 'Verify valid bounded C and actual compiler artifacts and equivalent results.';
 if(row.source==='docs/architecture-coverage.md')return 'Record the two-level translation and TLB slice; preserve remaining coverage.';
 if(row.original===row.replacement)return 'Retain existing audited source, state or label.';
 return 'Integrate sixteenth machine route, independent transfer, shared navigation and coexistence with the prior virtual model.';
}
if(process.argv.includes('--write')){
 const old=JSON.parse(execFileSync('git',['show',baseline+':'+ledgerPath],{encoding:'utf8',maxBuffer:16*1024*1024})).items;
 const oldMap=new Map(old.map(row=>[key(row),row.replacement]));
 const items=[...new Set([...oldMap.keys(),...currentMap.keys()])].map(id=>{
  const [route,source,field]=JSON.parse(id),row={route,source,field,original:oldMap.get(id)??null,replacement:currentMap.get(id)??null};
  row.disposition=status(row);row.rationale=rationale(row);return row;
 });
 const head=JSON.stringify({baseline,scope:'Exact prior machine-route inventory compared with the current two-level translation/TLB extension, including deterministic state and shared navigation changes.'},null,2);
 fs.writeFileSync(deltaPath,head.slice(0,-2)+',\n  "items": [\n'+items.map(row=>'    '+JSON.stringify(row)).join(',\n')+'\n  ]\n}\n');
}
const delta=JSON.parse(fs.readFileSync(deltaPath,'utf8'));
assert.equal(delta.baseline,baseline);
const reconcile=items=>{
 const added=new Map();
 for(const row of items){
  assert.equal(row.disposition,status(row));assert.equal(row.rationale,rationale(row));
  if(row.replacement!==null){assert.ok(!added.has(key(row)));added.set(key(row),row.replacement);}
 }
 assert.deepEqual(added,currentMap,'Current machine delta differs from the actual reconciled inventory');
};
reconcile(delta.items);
if(process.argv.includes('--baseline')){
 const old=JSON.parse(execFileSync('git',['show',baseline+':'+ledgerPath],{encoding:'utf8',maxBuffer:16*1024*1024})).items;
 assert.deepEqual(new Map(delta.items.filter(row=>row.original!==null).map(row=>[key(row),row.original])),new Map(old.map(row=>[key(row),row.replacement])));
}
assert.throws(()=>reconcile(delta.items.map((row,i)=>i===0?{...row,disposition:'unreviewed'}:row)));
console.log('PASS TLB delta against prior machine inventory: '+delta.items.length+' exact source/field decisions');
