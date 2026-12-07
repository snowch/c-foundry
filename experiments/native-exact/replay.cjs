// Independent host replay of actual raw captured guest evidence, never a guest,
// mock result or old host-replay entrypoint. Exact current source is cwd.
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const e=require(path.resolve('tests/native-companion-guest-evidence.cjs')),all=require(path.resolve('tests/native-advanced-cases.cjs'));
const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),scope=JSON.parse(process.argv[3]);
if(scope.suite==='mutable'){
 const cases=all.filter(c=>c.pkg===scope.group);
 a.equal(data.scope,'original mutable guest source digests');a.equal(data.offline,scope.offline);
 a.deepEqual(Object.keys(data).sort(),['offline','origin','rawFrames','records','scope']);
 const rows=e.verifyMutableFrames(data.rawFrames,cases);e.verifyOrigin(data.origin,scope.offline);
 a.deepEqual(data.records,data.rawFrames.map(x=>({offset:x.offset,begin:x.frame.begin,end:x.frame.end,rows:x.rows})));
 console.log(JSON.stringify({rows:rows.length,batches:data.rawFrames.length}));return;
}
a.ok(['default','advanced'].includes(scope.suite));
const result=e.verifyRawCompanionEvidence(data,scope);
const ids=data.requests.map(x=>x.expected.id),first=data.firstReady.diagnostics.requests[0].id;
a.equal(new Set(ids).size,ids.length);
const cards=data.requests.map(x=>({id:x.expected.id,example:x.expected.example,mode:x.expected.mode,width:x.width??null,text:x.card.text,status:x.expected.expectedStatus||'ran',strategy:x.expected.strategy??null}));
const rows=data.mutableFrames.reduce((n,x)=>n+x.rows.length,0);
console.log(JSON.stringify({ids,first,cards,rows,batches:data.mutableFrames.length,companion:result.companion.length,original:result.original.length,stopped:scope.suite==='default'?data.stopped.length:0}));
