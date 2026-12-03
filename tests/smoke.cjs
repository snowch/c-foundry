const {Worker}=require('node:worker_threads');const vm=require('node:vm');const fs=require('node:fs');const assert=require('node:assert/strict');
const sandbox={document:{addEventListener(){}}};sandbox.window=sandbox;vm.createContext(sandbox);for(const file of ['lessons','course','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings'])vm.runInContext(fs.readFileSync('dist/'+file+'.js','utf8'),sandbox);
let worker=new Worker(require('node:path').resolve('tests/worker-shim.cjs'));
function run(data){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{worker.terminate();reject(new Error('Timeout'));},60000);function handler(result){if(result.type==='done'||result.type==='error'){clearTimeout(timer);worker.off('message',handler);resolve(result);}}worker.on('message',handler);worker.postMessage(data);});}
(async()=>{try{
for(const lesson of sandbox.LESSONS){const r=await run({code:lesson.solution,files:lesson.files,tests:lesson.tests});assert.equal(r.type,'done',JSON.stringify(r));assert.equal(r.diagnostics,'',lesson.id+' should compile without diagnostics');assert.ok(r.results.every(t=>t.pass),JSON.stringify(r));console.log('PASS '+lesson.title+' ('+r.results.length+' cases)');}
const helpLesson=sandbox.LESSONS.find(l=>l.id==='example-first-program-6');
for(const [message,expected] of [['C\\n','C\ncount=2'],['100%%\\n','100%\ncount=5']]){const result=await run({code:helpLesson.code.replace('Hi!\\n',message)});assert.equal(result.type,'done',JSON.stringify(result));assert.equal(result.diagnostics,'');assert.equal(result.results[0].actual,expected);}
console.log('PASS documentation predictions: newline, literal percent, and printf return counts');
const fractions=sandbox.LESSONS.find(l=>l.id==='example-values-1');
const exactHalf=await run({code:fractions.code.replace('double tenth = 0.1;', 'double tenth = 0.5;')});
assert.equal(exactHalf.type,'done',JSON.stringify(exactHalf));assert.equal(exactHalf.diagnostics,'');assert.equal(exactHalf.results[0].actual,'7 2.5 A 1\nrounded: 0.5\nmore digits: 0.50000000000000000');
console.log('PASS binary floating-point: decimal tenth exposes approximation while one half is exact');
let r=await run({code:'#warning \"visible warning regression\"\nint main(void){return 0;}'});assert.equal(r.type,'done');assert.match(r.diagnostics,/warning:.*visible warning regression/);console.log('PASS learner compiler warnings remain visible');
r=await run({code:'#include <stdio.h>\nint main(void){ printf("broken") return 0; }'});assert.equal(r.type,'error');assert.match(r.diagnostics,/error:/);console.log('PASS compiler diagnostics');
r=await run({code:'#include <stdio.h>\nint main(void){puts("custom code works");return 0;}'});assert.equal(r.type,'done');assert.equal(r.results[0].actual,'custom code works');console.log('PASS arbitrary C after compile failure');
r=await run({code:'int main(void){return 7;}'});assert.equal(r.type,'error');console.log('PASS nonzero exit status');
r=await run({code:sandbox.LESSONS[1].code,tests:sandbox.LESSONS[1].tests});assert.equal(r.type,'done');assert.ok(r.results.some(t=>!t.pass));console.log('PASS incorrect solution is rejected');
const parseExample=sandbox.LESSONS.find(l=>l.id==='example-arrays-strings-4');
for(const text of ['42x','','999999999999999999999999999999']){const code=parseExample.code.replace('char text[] = \"42\";', 'char text[] = '+JSON.stringify(text)+';');const result=await run({code});assert.equal(result.type,'done');assert.equal(result.results[0].actual,'same=1 copy=Ada\ninvalid integer');console.log('PASS checked string parsing rejects '+JSON.stringify(text));}
for(const id of ['numbers','guess','functions','textstats','grow','records','arithmetic']){const lesson=sandbox.LESSONS.find(l=>l.id===id);const result=await run({code:lesson.code,tests:lesson.tests});assert.ok(result.type==='error'||result.results.some(t=>!t.pass),'Unfinished '+id+' must fail a check');console.log('PASS unfinished '+id+' is rejected');}
await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('No running stage')),60000);worker.on('message',function handler(r){if(r.type==='stage'&&r.stage==='running'){worker.off('message',handler);clearTimeout(timer);setTimeout(async()=>{await worker.terminate();console.log('PASS infinite program can be terminated');resolve();},200);}});worker.postMessage({code:'int main(void){volatile int x=0;while(1){x=1;}}'});});
}catch(e){console.error(e);process.exitCode=1;}finally{await worker.terminate();}})();
