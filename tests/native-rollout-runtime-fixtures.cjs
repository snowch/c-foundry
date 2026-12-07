// Controlled header ownership and actual parent request selection; no simulated success.
const assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const tick=()=>new Promise(r=>setTimeout(r,15));
module.exports=async(read,add)=>{
 const w=new JSDOM(read('dist/index.html'),{url:'https://example.test/c-foundry/#/chapter/coordination/2',runScripts:'outside-only'}).window,d=w.document;
 const path='native/examples/coordination-2/queue.h',main='native/examples/coordination-2/main.c',key='c-foundry-linux-source:'+path;
 const files=JSON.parse(read('dist/assets/browser-linux-sources.json')).files,original=files[path],edited=original.replace('WORK_CAP = 4','WORK_CAP = 3');
 const fetchSources=async()=>({ok:true,json:async()=>({format:1,files:{[path]:original,[main]:files[main]}})});
 w.fetch=()=>{throw Error('controlled synchronous source load failure');};
 w.confirm=()=>true;w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};
 for(const file of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','execution','browser-linux'])w.eval(read('dist/'+file+'.js'));
 const c=w.COURSE.chapters.find(c=>c.id==='coordination'),t=c.topics[1];
 d.querySelector('#preview-content').innerHTML=w.authoredLessons.render(c,t);d.querySelector('#preview-view').hidden=false;
 const el=s=>d.querySelector(s),editor=el('#native-pilot-source'),run=el('[data-native-run="current"]');
 const observe=state=>{
  for(const field of ['[data-native-pilot] label','[data-native-status]','[data-native-draft]','[data-native-line]','[data-native-run="current"]','[data-native-result="starter"]','[data-native-result="current"]']){
   const e=el(field);add('native-rollout',state,field,{text:e.textContent.replace(/\s+/g,' ').trim(),hidden:e.hidden,disabled:e.disabled??null});
  }
  add('native-rollout',state,'editor',{disabled:editor.disabled,readOnly:editor.readOnly,selection:editor.value.slice(editor.selectionStart,editor.selectionEnd)});
  add('native-rollout',state,'main draft',w.localStorage.getItem('c-foundry-linux-source:'+main));
 };
 const send=(frame,type,fields={})=>w.dispatchEvent(new w.MessageEvent('message',{source:frame,origin:w.location.origin,data:{channel:'foundry-linux',type,...fields}}));
 try{
  w.dispatchEvent(new w.Event('c-foundry:route'));await tick();
  assert.equal(run.disabled,true);assert.equal(el('[data-native-source-retry]').hidden,false);observe('header-sync-source-failed');
  w.fetch=fetchSources;el('[data-native-source-retry]').click();await tick();
  assert.equal(editor.value,original);assert.equal(editor.value.slice(editor.selectionStart,editor.selectionEnd),'4');observe('header-loaded');
  editor.value=edited;editor.dispatchEvent(new w.Event('input'));assert.equal(w.localStorage.getItem(key),edited);
  assert.equal(w.localStorage.getItem('c-foundry-linux-source:'+main),null);observe('header-draft');
  run.click();const f=el('#linux-terminal iframe');let request;f.contentWindow.postMessage=packet=>{request=packet;};
  send(f.contentWindow,'ready');assert.equal(request.file,'queue.h');assert.equal(request.example,'coordination-2');assert.equal(request.mode,'current');assert.equal(request.source,edited);observe('header-current-request');
  send(f.contentWindow,'error',{id:request.id,message:'controlled header request failure'});await tick();assert.equal(editor.value,edited);assert.equal(run.disabled,false);observe('header-retry');
  el('[data-native-run="starter"]').click();assert.equal(request.file,'queue.h');assert.equal(request.mode,'starter');assert.equal(request.source,null);observe('header-starter-request');
  send(f.contentWindow,'native-result',{id:request.id,result:{status:'cancelled',message:'controlled private cancellation acknowledgement'}});await tick();
  assert.equal(editor.value,edited);assert.equal(w.localStorage.getItem(key),edited);observe('header-cancel-kept');
 }finally{w.close();}
};
