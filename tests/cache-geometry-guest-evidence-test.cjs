const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {captureStage,stageCommand,assertCacheStage,runCacheGeometry}=require('./cache-geometry-guest-evidence.cjs');
const oldMarker='__CACHE_GEOMETRY_gcc_PASSED__';
const oldWait=/(?:^|[\r\n])__CACHE_GEOMETRY_gcc_PASSED__\r?(?:\n|$)/;
// BusyBox line editing can echo an exactly wrapped command before execution.
// The old oracle accepts the marker even at a partial end of transcript.
// Verbatim raw tail of the isolated pinned-Chromium guest reproduction:
 // the old wait fired 155 ms after send, before any C output, because the
 // settled 107-column tty wrapped the echoed command at the marker.
const echoOnly='foundry:~# \x1b[6ncd /root/work/c-foundry && python3 tools/check_machine_cache_geometry.py --compiler gcc && echo \r\r\n'+oldMarker+'\r\n';
assert.ok(oldWait.test(echoOnly));
assert.ok(oldWait.test(echoOnly.slice(0,-2)), 'Old wait also accepts a partial final line');
assert.ok(!echoOnly.includes('last=24 rows=300 visits=24 columns=300 visits=24'));
const gcc=stageCommand('gcc','0123456789abcdef0123456789abcdef'),clang=stageCommand('clang','abcdef0123456789abcdef0123456789');
const {begin,end,command}=gcc;
assert.ok(!command.includes(begin)&&!command.includes(end),'complete markers must not appear in command echo');
assert.equal(captureStage({begin,end,transcript:echoOnly}),false);
const stdout=[
 '-O0','int bytes=4 row bytes=16 matrix bytes=96','last=24 rows=300 visits=24 columns=300 visits=24',
 '-O0','int bytes=4 row bytes=16 matrix bytes=96','last=40 rows=316 visits=24 columns=316 visits=24',
 '-O0','int bytes=4 row bytes=16 matrix bytes=96','last=0 rows=276 visits=24 columns=276 visits=24',
 '-O0','int bytes=4 row bytes=16 matrix bytes=96','last=1000 rows=1276 visits=24 columns=1276 visits=24',
 '-O2','int bytes=4 row bytes=16 matrix bytes=96','last=24 rows=300 visits=24 columns=300 visits=24',
 '-O2','int bytes=4 row bytes=16 matrix bytes=96','last=40 rows=316 visits=24 columns=316 visits=24',
 '-O2','int bytes=4 row bytes=16 matrix bytes=96','last=0 rows=276 visits=24 columns=276 visits=24',
 '-O2','int bytes=4 row bytes=16 matrix bytes=96','last=1000 rows=1276 visits=24 columns=1276 visits=24',
 'PASS literal edited source and controlled skipped-row wrong-result rejection',
 'PASS actual row/column sums, visits and sizes at both optimization levels'
];
const framed=(stage,lines=stdout,status=0)=>[stage.begin,...lines,stage.end+status,''].join('\r\n');
const complete=framed(gcc),parse=transcript=>captureStage({begin,end,transcript});
assertCacheStage(parse(echoOnly+'\r\n'+complete));
assert.equal(parse(complete).raw,complete);assert.deepEqual(parse(complete).lines,stdout);
assert.equal(parse(complete.slice(0,-2)),false,'partial end line must not complete');
assert.equal(parse(framed(clang)),false,'other compiler must not satisfy stage');
const stale=stageCommand('gcc','11111111111111111111111111111111');
assert.equal(parse(framed(stale)),false,'earlier invocation must not satisfy stage');
assert.equal(parse(begin+'\r\n'+stdout.join('\r\n')+'\r\n'+end),false,'partial numeric exit must not complete');
assert.throws(()=>assertCacheStage(parse(framed(gcc,[],0))),/every original/);
assert.throws(()=>assertCacheStage(parse(framed(stale)+framed(gcc,[],0))),/every original/,'stale expected outputs cannot satisfy current frame');
assert.throws(()=>assertCacheStage(parse(framed(gcc,stdout.filter(x=>!x.startsWith('last=40'))))),/every original/);
assert.throws(()=>assertCacheStage(parse(framed(gcc,stdout.map(x=>x.replace('rows=300','rows=299'))))),/every original/);
assert.throws(()=>assertCacheStage(parse(framed(gcc,stdout.filter(x=>!x.includes('wrong-result'))))),/completion conditions/);
assert.throws(()=>assertCacheStage(parse(framed(gcc,stdout,1))),/exited nonzero/);
assert.throws(()=>assertCacheStage(parse(begin+'\r\n'+complete)),/Duplicate begin/);
console.log('PASS guest transcript regression: echoed/partial marker, stale compiler/invocation, missing/wrong outputs, nonzero exit and negative-control evidence');

(async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'foundry-cache-evidence-'));
 const file=path.join(tmp,'test-results','cache.json'),report=[];
 try{
  let raw;
  const fakeFrame={
   async waitForFunction(fn,markers){raw=markers.begin+'\r\n'+markers.end+'0\r\n';return {jsonValue:async()=>fn({...markers,transcript:raw}),dispose:async()=>{}};},
   async evaluate(){return raw;}
  };
  await assert.rejects(runCacheGeometry(async()=>{},fakeFrame,report,{file,timeout:10}),/every original/);
  const artifact=JSON.parse(await fs.readFile(file,'utf8'));
  assert.equal(artifact.stages.length,1);assert.equal(artifact.stages[0].compiler,'gcc');
  assert.equal(artifact.stages[0].capture.exitCode,0);assert.equal(artifact.stages[0].transcriptTail,raw);
  assert.match(artifact.stages[0].failure,/every original/);
  console.log('PASS early guest failure records per-compiler escaped diagnostic artifact before any archive restore');
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1});
