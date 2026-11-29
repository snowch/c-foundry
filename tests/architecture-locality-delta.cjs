const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const baseline='425666ab2ad6046d718e1e71955759ec6b3da713';
const ledgerPath='docs/course-audit/architecture-pilot.json',deltaPath='docs/course-audit/architecture-locality-delta.json';
const pipelineDelta='docs/course-audit/architecture-pipeline-delta.json';
const current=fs.existsSync(pipelineDelta)?JSON.parse(fs.readFileSync(pipelineDelta,'utf8')).items.filter(row=>row.original!==null).map(row=>({...row,replacement:row.original})):JSON.parse(fs.readFileSync(ledgerPath,'utf8')).items;
const key=row=>JSON.stringify([row.route,row.source,row.field]);
const currentMap=new Map(current.map(row=>[key(row),row.replacement]));
const status=row=>row.original===null?'add':row.replacement===null?'remove':row.original===row.replacement?'pass':'rewrite';
function rationale(row){
 if(row.route==='/chapter/execution/1'||row.route==='/architecture/locality')return 'Explain actual equivalent C traversal and compiler address/load evidence, explicit illustrative cache mapping/access order and independent novel line prediction; no measured timing or hardware miss claim.';
 if(row.source.startsWith('native/architecture/')||row.source.startsWith('tools/check_machine'))return 'Verify valid bounded C and actual compiler artifacts and equivalent results.';
 if(row.source==='docs/architecture-coverage.md')return 'Record actual merged layout and bounded locality slice; keep remaining architecture explicit.';
 if(row.original===row.replacement)return 'Retain existing audited source, state or label.';
 return 'Integrate ninth machine route, independent transfer flag and shared navigation.';
}
if(process.argv.includes('--write')){
 const old=JSON.parse(execFileSync('git',['show',baseline+':'+ledgerPath],{encoding:'utf8',maxBuffer:16*1024*1024})).items;
 const oldMap=new Map(old.map(row=>[key(row),row.replacement]));
 const items=[...new Set([...oldMap.keys(),...currentMap.keys()])].map(id=>{
  const [route,source,field]=JSON.parse(id),row={route,source,field,original:oldMap.get(id)??null,replacement:currentMap.get(id)??null};
  row.disposition=status(row);row.rationale=rationale(row);return row;
 });
 const head=JSON.stringify({baseline,scope:'Exact prior machine-route inventory compared with the current locality extension, including deterministic state and shared navigation changes.'},null,2);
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
console.log('PASS locality delta against prior machine inventory: '+delta.items.length+' exact source/field decisions');
