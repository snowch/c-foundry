const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const base='19b00177ea66a13ab2749958baf4a87870f61f41',path='docs/course-audit/tinydb-pager-delta.json',inventory='docs/course-audit/tinydb-capstone.json';
const key=r=>JSON.stringify([r.source,r.field]);
// CI uses a shallow checkout. The committed delta retains the exact prior
// snapshot; --write and --baseline independently verify it against Git.
const write=process.argv.includes('--write'),baseline=process.argv.includes('--baseline');
const recorded=write?null:JSON.parse(fs.readFileSync(path,'utf8'));
const historical=()=>JSON.parse(execFileSync('git',['show',base+':'+inventory],{encoding:'utf8',maxBuffer:16*1024*1024})).items.filter(r=>r.replacement!==null);
const previous=write?historical():recorded.items.filter(r=>r.original!==null).map(r=>({...r,replacement:r.original}));
const successor='docs/course-audit/tinydb-index-delta.json';
const current=fs.existsSync(successor)?JSON.parse(fs.readFileSync(successor,'utf8')).items.filter(r=>r.original!==null).map(r=>({...r,replacement:r.original})):JSON.parse(fs.readFileSync(inventory,'utf8')).items.filter(r=>r.replacement!==null);
const oldMap=new Map(previous.map(r=>[key(r),r.replacement])),newMap=new Map(current.map(r=>[key(r),r.replacement]));
if(baseline)assert.deepEqual(oldMap,new Map(historical().map(r=>[key(r),r.replacement])));
function rationale(r){
 if(r.source.includes('pager')||r.source.endsWith('PAGER.md'))return 'Verify explicit page layout, bounded validation, stable snapshot locator and cumulative actual student modules.';
 if(r.source==='dist/index.html'||r.source==='dist/course-presentation.js')return 'Describe available versus planned checkpoints, actual page format, controls and explicit four-module backup without overwriting learner data.';
 if(r.source==='Makefile'||r.source==='tools/project.py')return 'Verify actual student and separate-reference builds use the intended four modules; preserve the prior table-only target.';
 return r.original===r.replacement?'Retain prior audited table/project field.':'Reconcile exact existing project guide and linked scope.';
}
function rows(){return [...new Set([...oldMap.keys(),...newMap.keys()])].map(k=>{const [source,field]=JSON.parse(k),original=oldMap.get(k)??null,replacement=newMap.get(k)??null,r={source,field,original,replacement,disposition:original===replacement?'retain':original===null?'add':replacement===null?'remove':'revise'};return {...r,rationale:rationale(r)};});}
const expected={issue:13,baseline:base,scope:'Exact checkpoint 3 inventory to packed pages checkpoint 4, including retained table, query and persistence modules, independent byte and locator caller, guide, controls and runner.',items:rows()};
if(write)fs.writeFileSync(path,JSON.stringify(expected,null,2)+'\n');
assert.deepEqual(JSON.parse(fs.readFileSync(path,'utf8')),expected);
const changed=structuredClone(expected);changed.items[0].rationale='unreviewed';assert.throws(()=>assert.deepEqual(changed,expected));
console.log('PASS exact TinyDB pager delta: '+expected.items.length+' fields against prior checkpoint inventory');
