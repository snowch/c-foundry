const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const baseline='69410ca72a098f00b00e28fab42e6e067919a638';
const ledgerPath='docs/course-audit/architecture-pilot.json',deltaPath='docs/course-audit/architecture-layout-delta.json';
const localityDelta='docs/course-audit/architecture-locality-delta.json';
const current=fs.existsSync(localityDelta)?JSON.parse(fs.readFileSync(localityDelta,'utf8')).items.filter(row=>row.original!==null).map(row=>({...row,replacement:row.original})):JSON.parse(fs.readFileSync(ledgerPath,'utf8')).items;
const key=row=>JSON.stringify([row.route,row.source,row.field]);
const currentMap=new Map(current.map(row=>[key(row),row.replacement]));
const status=row=>row.original===null?'add':row.replacement===null?'remove':row.original===row.replacement?'pass':'rewrite';
function rationale(row){
 if(row.route==='/chapter/structured-data/3'||row.route==='/architecture/layout')return 'Explain actual recorded member offsets, alignment/padding, element stride and scaled named-member load; independent valid layout/field-address prediction; no padding value or hardware/cache claim.';
 if(row.source.startsWith('native/architecture/')||row.source.startsWith('tools/check_machine'))return 'Verify valid native C, actual member layout constraints and actual compiler artifacts.';
 if(row.source==='docs/architecture-coverage.md')return 'Record actual merged call/loop and bounded layout slice; keep remaining architecture explicit.';
 if(row.original===row.replacement)return 'Retain existing audited source, state or label.';
 return 'Integrate eighth machine route, independent transfer flag and shared navigation.';
}
if(process.argv.includes('--write')){
 const old=JSON.parse(execFileSync('git',['show',baseline+':'+ledgerPath],{encoding:'utf8',maxBuffer:16*1024*1024})).items;
 const oldMap=new Map(old.map(row=>[key(row),row.replacement]));
 const items=[...new Set([...oldMap.keys(),...currentMap.keys()])].map(id=>{
  const [route,source,field]=JSON.parse(id),row={route,source,field,original:oldMap.get(id)??null,replacement:currentMap.get(id)??null};
  row.disposition=status(row);row.rationale=rationale(row);return row;
 });
 const head=JSON.stringify({baseline,scope:'Exact prior machine-route inventory compared with the current layout extension, including deterministic state and shared navigation changes.'},null,2);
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
console.log('PASS layout delta against prior machine inventory: '+delta.items.length+' exact source/field decisions');
