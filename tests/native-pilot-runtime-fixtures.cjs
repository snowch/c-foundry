// Actual lesson renderer and parent handlers with controlled transport failures.
// No successful native execution is simulated or claimed here; actual guest and
// host compiler tests have independent entry points.
const assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const tick=()=>new Promise(r=>setTimeout(r,15));
module.exports=async(read,add)=>{
 const w=new JSDOM(read('dist/index.html'),{url:'https://example.test/c-foundry/#/chapter/files-bytes/1',runScripts:'outside-only'}).window,d=w.document;
 const path='native/examples/files-bytes-1/main.c',key='c-foundry-linux-source:'+path;
 const source=JSON.parse(read('dist/assets/browser-linux-sources.json')).files[path];
 let loaded=false,allowStop=true,parentDeadline;
 const realTimeout=w.setTimeout.bind(w);
 w.setTimeout=(callback,delay,...args)=>{if(delay===420000){parentDeadline=callback;return 98765;}return realTimeout(callback,delay,...args);};
 w.fetch=async()=>loaded?{ok:true,json:async()=>({format:1,files:{[path]:source}})}:{ok:false};
 w.confirm=()=>allowStop;w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};
 for(const file of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','execution','browser-linux'])w.eval(read('dist/'+file+'.js'));
 const c=w.COURSE.chapters.find(c=>c.id==='files-bytes'),t=c.topics[0];
 d.querySelector('#preview-content').innerHTML=w.authoredLessons.render(c,t);d.querySelector('#preview-view').hidden=false;
 const el=s=>d.querySelector(s),editor=el('#native-pilot-source'),run=el('[data-native-run="current"]'),retry=el('[data-native-source-retry]'),observe=state=>{
  for(const field of ['[data-native-status]','[data-native-draft]','[data-native-line]','[data-native-run="current"]','[data-native-run="starter"]','[data-native-source-retry]','[data-native-result="starter"]','[data-native-result="current"]','[data-native-call-diagnostic]']){
   const e=el(field);add('native-pilot',state,field,{text:e.textContent.replace(/\s+/g,' ').trim(),hidden:e.hidden,disabled:e.disabled??null});
  }
  add('native-pilot',state,'editor',{disabled:editor.disabled,readOnly:editor.readOnly,selection:editor.value.slice(editor.selectionStart,editor.selectionEnd)});
  add('native-pilot',state,'frame',el('#linux-terminal iframe')?.getAttribute('src')??null);
 };
 const send=(frame,type,fields={})=>w.dispatchEvent(new w.MessageEvent('message',{source:frame,origin:w.location.origin,data:{channel:'foundry-linux',type,...fields}}));
 const input=text=>{editor.value=text;editor.dispatchEvent(new w.Event('input'));};
 try{
  w.dispatchEvent(new w.Event('c-foundry:route'));await tick();observe('source-load-failed');assert.equal(retry.hidden,false);assert.equal(run.disabled,true);
  loaded=true;retry.click();await tick();observe('source-retry-ready');assert.equal(run.disabled,false);assert.equal(editor.value,source);
  const changed=source.replace('fseek(file, 0, SEEK_SET)','fseek(file, -1, SEEK_SET)');input(changed);observe('draft-saved');assert.equal(w.localStorage.getItem(key),changed);
  const save=w.Storage.prototype.setItem;w.Storage.prototype.setItem=()=>{throw Error('denied')};
  input(changed+'\n/* session draft */\n');observe('session-draft');assert.throws(()=>w.browserLinux.saveForRestart(),/Download your unsaved/);
  w.Storage.prototype.setItem=save;input(changed);assert.doesNotThrow(()=>w.browserLinux.saveForRestart());
  run.click();observe('preparing');let f=el('#linux-terminal iframe');assert.ok(f);assert.ok(f.src.endsWith('#lesson'));assert.equal(run.disabled,true);
  send(f.contentWindow,'error',{message:'controlled boot failure'});await tick();observe('boot-failed');assert.equal(run.disabled,false);
  run.click();observe('retry-boot');const old=f;f=el('#linux-terminal iframe');assert.notEqual(old,f);
  let request;f.contentWindow.postMessage=packet=>{request=packet;};
  send(f.contentWindow,'ready');assert.equal(request.type,'native-run');assert.equal(request.file,'main.c');assert.equal(request.mode,'current');assert.equal(request.source,changed);observe('request-sent');
  send(f.contentWindow,'native-progress',{id:'wrong',stage:'running'});assert.notEqual(el('[data-native-status]').textContent,'Running the native program…');observe('stale-progress-rejected');
  send(f.contentWindow,'native-progress',{id:request.id,stage:'building'});observe('building');
  send(f.contentWindow,'native-progress',{id:request.id,stage:'running'});observe('running');
  // The shared browser source owner remains editable from the separate Linux
  // source surface; a run result must not overwrite a later draft.
  w.browserLinux.show('files-bytes','make example EXAMPLE=files-bytes-1 RUN_ONLY=1');
  const latest=changed+'\n/* later Linux editor draft */\n',linuxEditor=el('#linux-source-code');
  linuxEditor.value=latest;linuxEditor.dispatchEvent(new w.Event('input'));
  assert.equal(w.localStorage.getItem(key),latest);
  send(f.contentWindow,'native-result',{id:request.id,result:{status:'ran'}});await tick();observe('invalid-result-rejected');assert.match(el('[data-native-status]').textContent,/invalid result/);
  assert.equal(run.disabled,false);assert.equal(editor.value,latest);observe('shared-draft-after-run');
  run.click();const unresponsive=request.id;assert.equal(typeof parentDeadline,'function');
  parentDeadline();await tick();observe('parent-watchdog-retry');assert.equal(run.disabled,false);assert.equal(el('#linux-terminal iframe'),f);
  assert.equal(request.type,'native-abandon');assert.equal(request.id,unresponsive);
  run.click();const lost=request.id;
  send(f.contentWindow,'native-progress',{id:lost,stage:'cancelling'});observe('private-cancelling');
  send(f.contentWindow,'error',{id:lost,message:'Linux did not confirm the private run. Its result is unavailable; your draft and mutable workspace are kept. Retry Run.'});
  await tick();observe('unconfirmed-retry-ready');assert.equal(run.disabled,false);assert.equal(el('#linux-terminal iframe'),f);
  run.click();assert.notEqual(request.id,lost);
  send(f.contentWindow,'native-result',{id:lost,result:{status:'cancelled',message:'late abandoned acknowledgement'}});
  assert.equal(run.disabled,true);observe('stale-result-ignored');
  const contradictory={exit:1,timedOut:true,stdoutTruncated:false,stderrTruncated:false,stdout:'',stderr:''};
  send(f.contentWindow,'native-result',{id:request.id,result:{status:'build-failed',build:contradictory}});
  await tick();observe('contradictory-build-rejected');assert.match(el('[data-native-status]').textContent,/invalid result/);
  run.click();
  send(f.contentWindow,'native-result',{id:request.id,result:{status:'run-timeout',build:{...contradictory,exit:0,timedOut:false},run:contradictory}});
  await tick();observe('contradictory-run-rejected');assert.match(el('[data-native-status]').textContent,/invalid result/);
  run.click();send(f.contentWindow,'native-result',{id:request.id,result:{status:'cancelled',message:'controlled private cancellation acknowledgement'}});
  await tick();observe('cancelled-retry-ready');assert.equal(run.disabled,false);assert.equal(el('#linux-terminal iframe'),f);
  el('[data-native-run="starter"]').click();assert.equal(request.mode,'starter');assert.equal(request.source,null);
  const capture={exit:1,timedOut:false,stdout:'',stderr:'controlled compiler error',stdoutTruncated:false,stderrTruncated:false};
  send(f.contentWindow,'native-result',{id:request.id,result:{status:'build-failed',build:capture}});await tick();observe('compiler-failed');assert.match(el('[data-native-result="starter"]').textContent,/Program did not run/);
  // Request still active until confirmation; stopping explicitly ends the guest.
  run.click();allowStop=false;el('#linux-stop').click();observe('stop-kept');assert.equal(run.disabled,true);
  allowStop=true;el('#linux-stop').click();await tick();observe('stop-ended');assert.equal(run.disabled,false);
  assert.equal(editor.value,latest);
 }finally{w.close();}
};
