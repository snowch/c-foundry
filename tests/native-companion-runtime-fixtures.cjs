// Actual service lesson renderer + parent handlers, controlled cancellation
// transport only. No successful native execution/result is simulated.
const assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),{webcrypto}=require('node:crypto');
const tick=()=>new Promise(r=>setTimeout(r,20));
module.exports=async(read,add=()=>{})=>{
 const w=new JSDOM(read('dist/index.html'),{url:'https://example.test/c-foundry/#/chapter/local-db-service/1',runScripts:'outside-only'}).window,d=w.document;
 const sourcePath='native/examples/local-db-service-1/main.c',sourceIndex=JSON.parse(read('dist/assets/browser-linux-sources.json')),manifest=JSON.parse(read('dist/assets/native-example-cases.json')),source=sourceIndex.files[sourcePath];
 Object.defineProperty(w.crypto,'subtle',{value:webcrypto.subtle});w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;
 w.fetch=async url=>({ok:true,json:async()=>String(url).includes('native-example-cases')?manifest:sourceIndex});
 w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};
 const timers=[];const real=w.setTimeout.bind(w);w.setTimeout=(fn,delay,...args)=>{if([1050000,540000,420000].includes(delay)){timers.push(delay);return 12345+timers.length;}return real(fn,delay,...args);};
 for(const f of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','native-ne3-routes','native-editor-ne4','native-ne5-routes','native-ne6-routes','native-ne7-routes','native-ne3-ne7-adapter','readings','execution','browser-linux'])w.eval(read('dist/'+f+'.js'));
 const chapter=w.COURSE.chapters.find(c=>c.id==='local-db-service');d.querySelector('#preview-content').innerHTML=w.authoredLessons.render(chapter,chapter.topics[0]);d.querySelector('#preview-view').hidden=false;
 const el=s=>d.querySelector(s),run=el('[data-native-run="current"]'),starter=el('[data-native-run="starter"]'),cancel=el('[data-native-cancel]'),editor=el('textarea#native-pilot-source'),status=el('[data-native-status]');
 const send=(frame,type,fields={})=>w.dispatchEvent(new w.MessageEvent('message',{source:frame,origin:w.location.origin,data:{channel:'foundry-linux',type,...fields}}));
 const observe=state=>{
  for(const [field,e] of [['status',status],['current',run],['starter',starter],['cancel',cancel]])add('native-pilot',state,field,{text:e.textContent,hidden:e.hidden,disabled:e.disabled??null});
  add('native-pilot',state,'editor',{disabled:editor.disabled,readOnly:editor.readOnly,draft:editor.value===source?'original':'edited'});
 };
 try{
  w.dispatchEvent(new w.Event('c-foundry:route'));for(let i=0;i<100&&run.disabled;i++)await tick();assert.equal(run.disabled,false);assert.equal(cancel.hidden,true);observe('companion-ready');
  const changed=source+'\n/* controlled browser draft */\n';editor.value=changed;editor.dispatchEvent(new w.Event('input'));
  run.click();for(let i=0;i<50&&cancel.hidden;i++)await tick();assert.equal(cancel.hidden,false);let f=el('#linux-terminal iframe');assert.ok(f);
  const sent=[];f.contentWindow.postMessage=p=>sent.push(p);
  cancel.click();await tick();assert.equal(run.disabled,false);assert.equal(f,el('#linux-terminal iframe'));assert.equal(editor.value,changed);assert.equal(sent.length,0);observe('companion-cancel-before-submit');
  send(f.contentWindow,'ready');
  run.click();for(let i=0;i<50&&!sent.length;i++)await tick();const current=sent.at(-1);assert.equal(current.type,'native-run');assert.equal(current.source,changed);assert.equal(timers.at(-1),540000);
  send(f.contentWindow,'native-progress',{id:current.id,stage:'companion-original'});assert.match(status.textContent,/No prior compiled/);observe('companion-original');
  cancel.click();assert.equal(sent.at(-1).type,'native-cancel');assert.equal(sent.at(-1).id,current.id);assert.equal(run.disabled,true);assert.equal(cancel.disabled,true);observe('companion-cancelling');
  send(f.contentWindow,'native-progress',{id:current.id,stage:'companion-selected'});assert.match(status.textContent,/Cancelling/);
  send(f.contentWindow,'native-result',{id:'wrong',result:{status:'cancelled',message:'stale controlled only'}});assert.equal(run.disabled,true);
  send(f.contentWindow,'native-result',{id:current.id,result:{id:current.id,status:'cancelled',message:'controlled private cancellation acknowledgement; no program result'}});await tick();
  assert.equal(run.disabled,false);assert.equal(cancel.hidden,true);assert.equal(editor.value,changed);assert.equal(f,el('#linux-terminal iframe'));observe('companion-cancel-kept');
  starter.click();for(let i=0;i<50&&sent.at(-1).type!=='native-run';i++)await tick();const cold=sent.at(-1);assert.equal(cold.mode,'starter');assert.equal(cold.source,null);assert.equal(timers.at(-1),1050000);
  send(f.contentWindow,'native-progress',{id:cold.id,stage:'companion-cold'});assert.match(status.textContent,/several minutes/);observe('companion-cold');
  send(f.contentWindow,'native-progress',{id:cold.id,stage:'companion-part-16'});assert.match(status.textContent,/16 of 16/);observe('companion-progress');
  send(f.contentWindow,'native-progress',{id:cold.id,stage:'companion-reference'});assert.match(status.textContent,/original GCC/);observe('companion-reference');
  cancel.click();send(f.contentWindow,'error',{id:cold.id,message:'Cancellation was requested, but Linux did not confirm the private result. Your draft and mutable workspace are kept; wait for the runner before retrying.'});await tick();
  assert.equal(run.disabled,false);assert.equal(editor.value,changed);assert.equal(f,el('#linux-terminal iframe'));observe('companion-cancel-unconfirmed');
  run.click();for(let i=0;i<50&&sent.at(-1).type!=='native-run';i++)await tick();const warm=sent.at(-1);
  send(f.contentWindow,'native-progress',{id:warm.id,stage:'companion-warm'});assert.match(status.textContent,/Checking reusable course components/);observe('companion-warm');
  send(f.contentWindow,'error',{id:warm.id,message:'controlled only; no guest result'});await tick();
  assert.equal(run.disabled,false);assert.equal(editor.value,changed);assert.equal(f,el('#linux-terminal iframe'));
  // Controlled compiler diagnostic only, no successful guest/program
  // result simulated. Bind the exact submitted source snapshot ourselves.
  const hash=Array.from(new Uint8Array(await webcrypto.subtle.digest('SHA-256',new TextEncoder().encode(changed))),x=>x.toString(16).padStart(2,'0')).join('');
  const capture={exit:1,timedOut:false,cancelled:false,stdoutTruncated:false,stderrTruncated:false,stdout:'',stderr:'controlled compiler diagnostic; not actual guest output'};
  const candidate=id=>{const file={file:'main.c',sourcePath,submittedSourceSha256:hash,executedSourceSha256:hash};return {id,example:'local-db-service-1',mode:'current',compilerName:'gcc',...file,sourceFiles:[file],status:'build-failed',build:capture};};
  const next=async()=>{const before=sent.length;run.click();for(let i=0;i<50&&sent.length===before;i++)await tick();const p=sent.at(-1);assert.equal(p.type,'native-run');return p;};
  let r=await next();cancel.click();const late=candidate(r.id);
  send(f.contentWindow,'native-candidate',{id:r.id,result:late});assert.equal(sent.at(-1).type,'native-decision');assert.equal(sent.at(-1).decision,'reject');
  send(f.contentWindow,'native-result',{id:r.id,result:late});await tick();assert.equal(run.disabled,false);
  assert.match(el('[data-native-result="current"]').textContent,/unaccepted/);assert.match(el('[data-native-result="current"]').textContent,/cancellation was not confirmed/);assert.equal(editor.value,changed);observe('companion-late-unaccepted');
  r=await next();const accepted=candidate(r.id);
  send(f.contentWindow,'native-candidate',{id:r.id,result:accepted});assert.equal(sent.at(-1).type,'native-decision');assert.equal(sent.at(-1).decision,'accept');
  assert.equal(cancel.disabled,true);assert.match(status.textContent,/Accepting the verified/);
  const acceptedPackets=sent.length;send(f.contentWindow,'native-candidate',{id:r.id,result:{...accepted,executedSourceSha256:'0'.repeat(64)}});assert.equal(sent.length,acceptedPackets);
  send(f.contentWindow,'native-progress',{id:r.id,stage:'companion-selected'});assert.match(status.textContent,/Accepting the verified/);observe('companion-accepting');
  const count=sent.length;cancel.onclick();assert.equal(sent.length,count,'Cancel cannot win after atomic parent acceptance');
  send(f.contentWindow,'native-result',{id:r.id,result:accepted});await tick();assert.equal(run.disabled,false);assert.match(el('[data-native-result="current"]').textContent,/Build failed/);assert.equal(editor.value,changed);
  r=await next();const wrong=candidate(r.id);wrong.executedSourceSha256='0'.repeat(64);
  send(f.contentWindow,'native-candidate',{id:r.id,result:wrong});assert.equal(sent.at(-1).decision,'observe');assert.equal(cancel.disabled,false);
  send(f.contentWindow,'native-result',{id:r.id,result:wrong});await tick();assert.match(el('[data-native-result="current"]').textContent,/Unassociated raw response/);observe('companion-candidate-mismatch');
  r=await next();const invalid={...candidate(r.id),id:'0'.repeat(32)};send(f.contentWindow,'native-candidate',{id:r.id,result:invalid});assert.equal(sent.at(-1).decision,'reject');const rejectedPackets=sent.length;send(f.contentWindow,'native-candidate',{id:r.id,result:candidate(r.id)});assert.equal(sent.length,rejectedPackets);send(f.contentWindow,'native-result',{id:r.id,result:candidate(r.id)});await tick();assert.match(el('[data-native-result="current"]').textContent,/without the owning lesson acceptance decision/);observe('companion-candidate-missing');
  r=await next();const originalCandidate=candidate(r.id);
  send(f.contentWindow,'native-candidate',{id:r.id,result:originalCandidate});assert.equal(sent.at(-1).decision,'accept');
  send(f.contentWindow,'native-result',{id:r.id,result:{...originalCandidate,build:{...capture,stderr:'different controlled terminal capture'}}});await tick();
  assert.match(el('[data-native-result="current"]').textContent,/without the owning lesson acceptance decision/);observe('companion-candidate-final-mismatch');
  assert.equal(run.disabled,false);assert.equal(editor.value,changed);assert.equal(f,el('#linux-terminal iframe'));
 }finally{w.close();}
};
if(require.main===module){const fs=require('node:fs');module.exports(p=>fs.readFileSync(p,'utf8')).then(()=>console.log('PASS controlled actual service lesson progress/cancel/watchdog/draft/retained guest; no native success simulated')).catch(e=>{console.error(e);process.exitCode=1;});}
