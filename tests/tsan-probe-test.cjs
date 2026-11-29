const assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {command,classify}=require('./tsan-probe.cjs');
const linkFailure='/usr/bin/ld: cannot find libtsan_preinit.o: No such file or directory\n/usr/bin/ld: cannot find -ltsan: No such file or directory\ncollect2: error: ld returned 1 exit status';
const fixture=(compileOutput,compileStatus,runOutput,runStatus)=>`echo __TSAN_PROBE_START__\r\n__TSAN_PROBE_START__\r\n${compileOutput}\r\n__TSAN_COMPILE_EXIT:${compileStatus}__\r\n${runStatus===undefined?'':`${runOutput}\r\n__TSAN_RUN_EXIT:${runStatus}__\r\n`}__TSAN_PROBE_DONE__\r\n`;
const cases=[
 [linkFailure,1,undefined,undefined,'missing-link-support'],
 ['main.c: error: invalid source',1,undefined,undefined,'unexpected-compile-failure'],
 ['',0,'separate=1 whole=2 expected=2',0,'instrumented-success'],
 ['',0,'WARNING: ThreadSanitizer: data race',66,'instrumented-failure'],
 ['',0,'WARNING: ThreadSanitizer: data race',0,'instrumented-failure'],
 ['',0,'program failed',2,'instrumented-failure'],
 ['',0,'FATAL: ThreadSanitizer: unexpected memory mapping',66,'instrumented-failure']
];
for(const [compileOutput,compileStatus,runOutput,runStatus,expected] of cases){
 const result=classify(fixture(compileOutput,compileStatus,runOutput,runStatus));
 assert.equal(result.outcome,expected,JSON.stringify(result));assert.equal(result.compileStatus,compileStatus);assert.equal(result.runStatus,runStatus);
}
assert.equal(classify(fixture('',0)).outcome,'invalid-probe');
assert.equal(classify('echo __TSAN_PROBE_DONE__').outcome,'invalid-probe');
// Exercise the very shell command sent to the guest with isolated compiler/run
// stubs, not merely canned transcripts. The host fixture does not use TSan.
if(process.platform!=='win32'){
 const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'foundry-tsan-probe-'));
 try{
  const stub=path.join(scratch,'gcc');
  fs.writeFileSync(stub,`#!/bin/sh\nprintf '%s\\n' "$STUB_COMPILE_OUTPUT"\nif [ "$STUB_COMPILE_EXIT" -ne 0 ]; then exit "$STUB_COMPILE_EXIT"; fi\ncat > .build/tsan-lost-update <<'RUN'\n#!/bin/sh\nprintf '%s\\n' "$STUB_RUN_OUTPUT"\nexit "$STUB_RUN_EXIT"\nRUN\nchmod +x .build/tsan-lost-update\n`,{mode:0o755});
  for(const [compileOutput,compileStatus,runOutput,runStatus,expected] of cases){
   const result=spawnSync('sh',['-c',command.replace('cd /root/work/c-foundry && ','')],{cwd:scratch,encoding:'utf8',env:{...process.env,PATH:scratch+path.delimiter+process.env.PATH,STUB_COMPILE_OUTPUT:compileOutput,STUB_COMPILE_EXIT:String(compileStatus),STUB_RUN_OUTPUT:runOutput??'',STUB_RUN_EXIT:String(runStatus??0)}});
   assert.equal(result.status,0,result.stderr);assert.equal(classify(result.stdout+result.stderr).outcome,expected,result.stdout+result.stderr);
  }
 }finally{fs.rmSync(scratch,{recursive:true,force:true});}
}
console.log('PASS TSan probe distinguishes known missing linker support, unexpected compile failures, successful runs, detector reports and failed execution (including actual shell stubs)');
