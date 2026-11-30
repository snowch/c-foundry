const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const base='68c89932c1fa866023e658f3e495bddf59d6df25',path='docs/course-audit/tinydb-query-delta.json',inventory='docs/course-audit/tinydb-capstone.json';
const key=r=>JSON.stringify([r.source,r.field]);
// CI uses a shallow checkout. The committed delta retains the exact prior
// snapshot; --write and --baseline independently verify it against Git.
const write=process.argv.includes('--write'),baseline=process.argv.includes('--baseline');
const recorded=write?null:JSON.parse(fs.readFileSync(path,'utf8'));
const historical=()=>JSON.parse(execFileSync('git',['show',base+':'+inventory],{encoding:'utf8',maxBuffer:16*1024*1024})).items.filter(r=>r.replacement!==null);
const previous=write?historical():recorded.items.filter(r=>r.original!==null).map(r=>({...r,replacement:r.original}));
const successor='docs/course-audit/tinydb-persistence-delta.json';
const current=fs.existsSync(successor)?JSON.parse(fs.readFileSync(successor,'utf8')).items.filter(r=>r.original!==null).map(r=>({...r,replacement:r.original})):JSON.parse(fs.readFileSync(inventory,'utf8')).items.filter(r=>r.replacement!==null);
const oldMap=new Map(previous.map(r=>[key(r),r.replacement])),newMap=new Map(current.map(r=>[key(r),r.replacement]));
if(baseline)assert.deepEqual(oldMap,new Map(historical().map(r=>[key(r),r.replacement])));
function rationale(r){
 if(r.source.includes('query')||r.source.endsWith('QUERY.md'))return 'Validate complete bounded INSERT/SELECT syntax, actual caller-owned object and dispatch through the existing table module.';
 if(r.source==='dist/index.html'||r.source==='dist/course-presentation.js')return 'Describe available versus planned checkpoints, actual grammar/controls and explicit two-module backup without overwriting learner data.';
 if(r.source==='Makefile'||r.source==='tools/project.py')return 'Verify actual student and separate-reference builds use the intended two modules; preserve the prior table-only target.';
 return r.original===r.replacement?'Retain prior audited table/project field.':'Reconcile exact existing project guide and linked scope.';
}
function rows(){return [...new Set([...oldMap.keys(),...newMap.keys()])].map(k=>{const [source,field]=JSON.parse(k),original=oldMap.get(k)??null,replacement=newMap.get(k)??null,r={source,field,original,replacement,disposition:original===replacement?'retain':original===null?'add':replacement===null?'remove':'revise'};return {...r,rationale:rationale(r)};});}
const expected={issue:13,baseline:base,scope:'Exact checkpoint 1 capstone inventory to bounded checkpoint 2, including retained table fields, actual parser/executor and caller, guide, controls and runner.',items:rows()};
if(write)fs.writeFileSync(path,JSON.stringify(expected,null,2)+'\n');
assert.deepEqual(JSON.parse(fs.readFileSync(path,'utf8')),expected);
const changed=structuredClone(expected);changed.items[0].rationale='unreviewed';assert.throws(()=>assert.deepEqual(changed,expected));
console.log('PASS exact TinyDB query delta: '+expected.items.length+' fields against prior checkpoint inventory');
