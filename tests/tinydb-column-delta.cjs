// Preserve the complete accepted eight-module and profile-only inventories.
// Verify the ninth-module delta against the prior reconstructed snapshot.
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const base='0f0d6ed9dfd367d428344879300ebacbd47af496',inventory='docs/course-audit/tinydb-capstone.json',file='docs/course-audit/tinydb-column-delta.json';
const key=r=>JSON.stringify([r.source,r.field]),rows=p=>JSON.parse(fs.readFileSync(p,'utf8')).items;
function verify({write=false,baseline=false}={}){
 const previous=new Map(rows('docs/course-audit/tinydb-app-delta.json').filter(r=>r.replacement!==null).map(r=>[key(r),r.replacement]));
 for(const r of rows('docs/course-audit/tinydb-profile-delta.json')){
  assert.equal(previous.get(key(r))??null,r.original);
  if(r.replacement===null)previous.delete(key(r));else previous.set(key(r),r.replacement);
 }
 if(write||baseline){
  const actual=JSON.parse(execFileSync('git',['show',base+':'+inventory],{encoding:'utf8',maxBuffer:16*1024*1024})).items;
  assert.deepEqual(previous,new Map(actual.filter(r=>r.replacement!==null).map(r=>[key(r),r.replacement])));
 }
 const current=new Map(require('./tinydb-reuse-delta.cjs').verify({baseline:write||baseline}).map(r=>[key(r),r.replacement])),items=[];
 for(const k of new Set([...previous.keys(),...current.keys()])){
  const original=previous.get(k)??null,replacement=current.get(k)??null;
  if(original===replacement)continue;
  const [source,field]=JSON.parse(k);
  assert.ok(source.startsWith('native/projects/tinydb/column')||source.includes('/.reference/column.c')||source.includes('/.reference/column-portable.c')||source.endsWith('/COLUMN.md')||
    ['dist/index.html','dist/course-presentation.js','tools/project.py','Makefile','tools/check_tinydb_column.py'].includes(source),'Unrelated TinyDB field '+k);
  items.push({source,field,original,replacement,disposition:original===null?'add':replacement===null?'remove':'revise',
   rationale:'Reconcile the copied column checkpoint, independent ordered selection/failure oracle, fresh application action and cumulative runner while retaining all earlier decisions.'});
 }
 const expected={issue:13,baseline:base,scope:'Ninth learner-owned TinyDB checkpoint, exact delta after accepted eight-module and profiling history.',items};
 if(write)fs.writeFileSync(file,JSON.stringify(expected,null,2)+'\n');
 const recorded=JSON.parse(fs.readFileSync(file,'utf8'));assert.deepEqual(recorded,expected);
 const reverse=new Map(current);for(const r of recorded.items){
  assert.equal(reverse.get(key(r))??null,r.replacement);
  if(r.original===null)reverse.delete(key(r));else reverse.set(key(r),r.original);
 }
 assert.deepEqual(reverse,previous);
 const mutated=structuredClone(recorded);mutated.items.pop();assert.throws(()=>assert.deepEqual(mutated,expected));
 console.log('PASS exact TinyDB column delta: '+items.length+' changed fields; prior eight-module/profile snapshot reconstructed');
 return [...previous].map(([k,replacement])=>{const [source,field]=JSON.parse(k);return {source,field,replacement}});
}
module.exports={verify};
if(require.main===module)verify({write:process.argv.includes('--write'),baseline:process.argv.includes('--baseline')});
