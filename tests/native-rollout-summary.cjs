// Actual host-native receipt input to the unmodified lesson summary renderer.
// This is not guest execution; no fabricated success or hardcoded run result.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const cases=require('./native-rollout-cases.json'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'foundry-native-rollout-'));
try{
 const receipt=path.join(temp,'actual-host-runs.json');
 execFileSync('python3',['tests/native-rollout-worker.py',receipt],{stdio:'inherit'});
 const actual=JSON.parse(fs.readFileSync(receipt,'utf8')),source=fs.readFileSync('dist/browser-linux.js','utf8');
 const begin=source.indexOf('  function pilotSummary('),end=source.indexOf('  function pilotResult(',begin);
 assert.ok(begin>=0&&end>begin);
 // Exact terminal allowlist must carry the same file identity as the
 // lesson/worker tests; no arbitrary path can cross the request boundary.
 const terminal=fs.readFileSync('dist/linux/terminal.mjs','utf8'),a=terminal.indexOf('const nativeExamples=new Map('),b=terminal.indexOf('async function runNativeExample',a);
 const profile={};vm.runInNewContext(terminal.slice(a,b)+'\nglobalThis.files=Object.fromEntries(nativeExamples);',profile);
 assert.deepEqual(JSON.parse(JSON.stringify(profile.files)),Object.fromEntries([
  ['files-bytes-1','main.c'],['typed-transactions-2','main.c'],['reliability-1','main.c'],
  ...cases.map(c=>[c.route.replace('/','-'),c.file]),
  ...require('./native-ne2-cases.json').map(c=>[c.route.replace('/','-'),c.route==='concurrent-storage/2'?['main.c','queue.h']:c.file]),
  ...require('./native-advanced-cases.cjs').map(c=>[c.id,c.file])
 ]));
 const context={};vm.runInNewContext(source.slice(begin,end)+'\nglobalThis.summarize=pilotSummary;',context);
 assert.deepEqual(actual.map(x=>x.route),cases.map(x=>x.route));
 for(const [i,c] of cases.entries()){
  const result=actual[i],id=c.route.replace('/','-');
  assert.equal(context.summarize(id,result.starter.run,false),c.starterSummary);
  assert.equal(context.summarize(id,result.edited.run,false),c.editedSummary);
  assert.match(context.summarize(id,{...result.starter.run,stdout:'different program output\n'},false),/No lesson-specific summary/);
  console.log('PASS actual host output parsed by current lesson summary '+c.route);
 }
}finally{fs.rmSync(temp,{recursive:true,force:true});}
