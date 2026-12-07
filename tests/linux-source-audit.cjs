const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process'),{JSDOM}=require('jsdom');
const baseline='457f453418c67b77088d02d397dda20e6418df21',ledger='docs/course-audit/shared-linux-source.json';
const key=p=>'c-foundry-linux-source:'+p,first='native/examples/threads-1/main.c',second='native/examples/coordination-1/main.c';
const read=(name,old)=>old?execFileSync('git',['show',baseline+':'+name],{encoding:'utf8',maxBuffer:16*1024*1024}):fs.readFileSync(name,'utf8');
async function inventory(old=false,mutation=null){
 const files=JSON.parse(read('dist/assets/browser-linux-sources.json',old));
 const dom=new JSDOM(read('dist/index.html',old),{url:'https://example.test/#/course',runScripts:'outside-only'}),w=dom.window,d=w.document,rows=new Map();
 const $=id=>d.getElementById(id),add=(field,text)=>{assert.ok(!rows.has(field),field);rows.set(field,String(text));};
 w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};w.Worker=class{postMessage(){}terminate(){}};w.TextDecoder=TextDecoder;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
 let confirm=true;w.confirm=message=>{lastDialog=message;return confirm;};let lastDialog='';
 for(const f of ['lessons','course','completion','part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','references','concepts','readings','visuals','execution','browser-linux','app'].filter(name=>!(old&&(name==='part10'||name==='part11'))))w.eval(f==='browser-linux'&&mutation?mutation(read('dist/'+f+'.js',old)):read('dist/'+f+'.js',old));
 const walk=(node,p)=>{
  if(node.nodeType===w.Node.TEXT_NODE){if(node.textContent.trim())add('markup/'+p,node.textContent.trim());return;}
  if(node.nodeType!==w.Node.ELEMENT_NODE)return;
  for(const a of ['id','role','aria-label','title','for','type','accept','hidden','disabled','data-linux-copy','spellcheck','autocorrect','autocapitalize','wrap'])if(node.hasAttribute(a))add('markup/'+p+'@'+a,node.getAttribute(a));
  [...node.childNodes].forEach((n,i)=>walk(n,p+'/'+n.nodeName.toLowerCase()+'['+i+']'));
 };
 walk($('linux-source-tools'),'source');
 const go=(chapter,command)=>{assert.equal(w.browserLinux.show(chapter,command),true);};
 const record=(state)=>{
  for(const id of ['linux-source-status','linux-context','linux-command','linux-return','linux-source-apply','linux-source-export'])add(state+'/'+id,$(id).textContent);
  add(state+'/return destination',$('linux-return').getAttribute('href'));
  add(state+'/selected path',$('linux-source-file').value);
  add(state+'/editor enabled',!$('linux-source-code').disabled);
  add(state+'/apply enabled',!d.querySelector('[data-linux-copy="linux-source-apply"]').disabled);
  add(state+'/retry visible',!!$('linux-source-retry')&&!$('linux-source-retry').hidden);
 };
 const delay=()=>new Promise(r=>setTimeout(r,20));
 const open=async()=>{$('linux-source-tools').open=true;$('linux-source-tools').dispatchEvent(new w.Event('toggle'));await delay();};
 const retry=async()=>{if($('linux-source-retry'))$('linux-source-retry').click();else {$('linux-source-tools').open=false;$('linux-source-tools').dispatchEvent(new w.Event('toggle'));await open();}await delay();};
 const select=path=>{$('linux-source-file').value=path;$('linux-source-file').dispatchEvent(new w.Event('change'));};
 const input=value=>{$('linux-source-code').value=value;$('linux-source-code').dispatchEvent(new w.Event('input'));};
 try{
  let fetchMode='failure';w.fetch=async()=>fetchMode==='failure'?{ok:false}:fetchMode==='invalid'?{ok:true,json:async()=>({format:1,files:null})}:{ok:true,json:async()=>files};
  go('threads','make example EXAMPLE=threads-1');await open();record('fetch failure');
  fetchMode='invalid';await retry();record('invalid index');
  fetchMode='success';await retry();record('retry success');
  assert.equal($('linux-source-file').value,first);
  const original=files.files[first],secondOriginal=files.files[second];
  const tab=new w.KeyboardEvent('keydown',{key:'Tab',cancelable:true,bubbles:true}),shiftTab=new w.KeyboardEvent('keydown',{key:'Tab',shiftKey:true,cancelable:true,bubbles:true});
  $('linux-source-code').dispatchEvent(tab);$('linux-source-code').dispatchEvent(shiftTab);
  add('focus/Tab prevented',tab.defaultPrevented);add('focus/Shift+Tab prevented',shiftTab.defaultPrevented);
  if(!old){assert.equal(tab.defaultPrevented,false,'focus must allow ordinary Tab');assert.equal(shiftTab.defaultPrevented,false,'focus must allow Shift+Tab');}
  input(original+'\n/* stored test draft */\n');record('saved draft');select(second);assert.equal($('linux-source-code').value,secondOriginal);select(first);
  record('restored draft');
  const remove=w.Storage.prototype.removeItem,save=w.Storage.prototype.setItem,get=w.Storage.prototype.getItem;
  w.Storage.prototype.removeItem=function(k){if(k===key(first))throw Error('remove blocked');return remove.call(this,k);};
  $('linux-source-reset').click();record('reset remove failure');add('reset remove failure/dialog',lastDialog);
  if(!old){assert.match($('linux-source-status').textContent,/Could not reset/,'reset failure must be reported');assert.match($('linux-source-code').value,/stored test draft/);}
  w.Storage.prototype.removeItem=remove;confirm=false;$('linux-source-reset').click();record('reset cancelled');add('reset cancelled/dialog',lastDialog);
  confirm=true;$('linux-source-reset').click();record('reset success');assert.equal(w.localStorage.getItem(key(first)),null);assert.equal($('linux-source-code').value,original);
  // Deterministic file-read results. Actual browser tests exercise real FileReader bytes.
  let pendingRead=null,hold=false,readError=false;
  const finish=reader=>{if(readError){reader.onerror();return;}reader.onload();};
  w.FileReader=class{
   readAsText(file){this.result=file.text;hold?pendingRead=this:queueMicrotask(()=>finish(this));}
   readAsArrayBuffer(file){this.result=file.bytes??Buffer.from(file.text,'utf8');hold?pendingRead=this:queueMicrotask(()=>finish(this));}
  };
  const importFile=async(file)=>{
   const el=$('linux-source-import-file');Object.defineProperty(el,'files',{configurable:true,value:[file]});el.dispatchEvent(new w.Event('change'));await delay();
  };
  const imported=original+'\n/* imported test draft */\n';
  w.Storage.prototype.setItem=function(k,v){if(k===key(first))throw Error('write blocked');return save.call(this,k,v);};
  await importFile({name:'test.c',size:imported.length,text:imported});record('import write failure');
  if(!old){assert.match($('linux-source-status').textContent,/session only/,'failed import must disclose session-only storage');assert.equal($('linux-source-code').value,imported);}
  const leave=new w.Event('beforeunload',{cancelable:true});w.dispatchEvent(leave);add('import failure/unload warning',leave.defaultPrevented);assert.equal(leave.defaultPrevented,true);
  try{w.browserLinux.saveForRestart();assert.fail('session-only draft restart must fail');}catch(error){add('import failure/restart warning',error.message);assert.match(error.message,/Download your unsaved/);}
  select(second);assert.equal($('linux-source-code').value,secondOriginal);select(first);record('session-only draft on return');
  assert.equal($('linux-source-code').value,imported);
  w.Storage.prototype.setItem=save;await importFile({name:'test.c',size:imported.length,text:imported});record('import saved');
  await importFile({name:'huge.c',size:1048577,text:'not read'});record('oversize import');
  await importFile({name:'bad.bin',size:1,text:'x'});record('invalid extension');
  await importFile({name:'bad.c',size:1,text:'replacement',bytes:Buffer.from([255])});record('invalid UTF-8');
  select(first);readError=true;await importFile({name:'test.c',size:1,text:'x'});record('read error');readError=false;
  hold=true;await importFile({name:'test.c',size:1,text:'x'});select(second);select(first);hold=false;finish(pendingRead);await delay();record('selection changed while importing');
  if(!old)assert.match($('linux-source-status').textContent,/selection changed/);
  hold=true;await importFile({name:'slow.c',size:1,text:'x'});
  input(imported);hold=false;finish(pendingRead);await delay();record('newer text while importing');
  if(!old){assert.equal($('linux-source-code').value,imported);assert.match($('linux-source-status').textContent,/Draft saved here/);}
  // Read failure: keep saved data, do not claim that original means no prior draft.
  w.Storage.prototype.getItem=function(k){if(k===key(second))throw Error('read blocked');return get.call(this,k);};select(second);record('draft read failure');w.Storage.prototype.getItem=get;
  // Inspect every actual allowed launch, including otherwise unrecognized commands.
  for(const chapter of w.COURSE.chapters)for(const command of w.browserLinux.commands(chapter)){
   go(chapter.id,command);record('launch/'+chapter.id+'/'+command);
  }
  if(!old){
   for(const [chapter,command,path] of [
    ['larger-programs','make project PROJECT=record-store','native/projects/record-store/store.c'],
    ['files-bytes','make project PROJECT=binary-record','native/projects/binary-record/record.c'],
    ['recovery','make project PROJECT=tinydb-recovery','native/projects/tinydb/recovery.c'],
    ['ship','make project PROJECT=tinydb-app','native/projects/tinydb/app.c'],
    ['richer-queries','make project PROJECT=tinydb-column','native/projects/tinydb/column.c'],
    ['columnar-aggregates','make project PROJECT=tinydb-analytics','native/projects/tinydb/analytics.c'],
    ['typed-joins','make project PROJECT=tinydb-operators','native/projects/tinydb/operators.c'],
    ['retained-versions','make project PROJECT=tinydb-versions','native/projects/tinydb/versions.c'],
    ['verified-checkpoint','make project PROJECT=tinydb-journal','native/projects/tinydb/journal.c'],
    ['verified-checkpoint','make project PROJECT=tinydb-journal-owner','native/projects/tinydb/coordinator.c'],
    ['service-frames','make project PROJECT=tinydb-service','native/projects/tinydb/service.c'],
    ['local-db-service','make project PROJECT=tinydb-service','native/projects/tinydb/service.c'],
    ['ship','make debug-lab LAB=tinydb','native/debugging/tinydb/main.c'],
    ['os-loopback','make example EXAMPLE=os-loopback-2 RUN_ONLY=1','native/examples/os-loopback-2/main.c'],
    ['building-libraries','python3 tools/library_lab.py --learner --compiler gcc','native/libraries/tinydb/tinydbkit.c'],
    ...Array.from({length:8},(_,i)=>['building-libraries','make example EXAMPLE=building-libraries-'+(i+1)+' RUN_ONLY=1','native/examples/building-libraries-'+(i+1)+'/main.c']),
    ['threads','make example EXAMPLE=threads-1',first]]){
    go(chapter,command);assert.equal($('linux-source-file').value,path,command+' must select its own source');
   }
  }
  go('threads','make example EXAMPLE=threads-1');$('linux-start').click();
  const guest=d.querySelector('#linux-terminal iframe');
  w.dispatchEvent(new w.MessageEvent('message',{origin:w.location.origin,source:guest.contentWindow,data:{channel:'foundry-linux',type:'submitted',path:'/root/work/c-foundry/'+first}}));
  add('guest submission feedback',$('linux-feedback').textContent);
  return rows;
 }finally{w.close();}
}
const rationale=(field,original,replacement)=>field.startsWith('markup/')?'Review source-editor wording, controls and accessible labels.':field.startsWith('launch/')?'Verify current allowed command, explicit source selection and return context.':field.startsWith('focus/')?'Keyboard access must leave the editor without requiring a pointer.':original===replacement?'Retain observed current-version state.':'Review actual persistence, import, reset, retry and selection feedback.';
async function run(){
 const current=await inventory();
 if(process.argv.includes('--write')){
  const old=await inventory(true),items=[...new Set([...old.keys(),...current.keys()])].map(field=>{
   const original=old.get(field)??null,replacement=current.get(field)??null;
   return{field,original,replacement,decision:original===replacement?'retain':original===null?'add':replacement===null?'remove':'revise',rationale:rationale(field,original,replacement)};
  });
  const data={baseline,scope:'Browser Linux source editor and actual launch contexts, authored DOM, dynamic source selection, browser draft storage, import/reset states, focus and retry. Terminal/archive/app-status surfaces remain separate.',items};
  fs.writeFileSync(ledger,JSON.stringify(data,null,2)+'\n');
 }
 const recorded=JSON.parse(fs.readFileSync(ledger,'utf8'));assert.equal(recorded.baseline,baseline);
 for(const row of recorded.items){assert.equal(row.rationale,rationale(row.field,row.original,row.replacement));assert.equal(row.decision,row.original===row.replacement?'retain':row.original===null?'add':row.replacement===null?'remove':'revise');}
 assert.deepEqual(new Map(recorded.items.filter(r=>r.replacement!==null).map(r=>[r.field,r.replacement])),current);
 if(process.argv.includes('--baseline')||process.argv.includes('--write'))assert.deepEqual(new Map(recorded.items.filter(r=>r.original!==null).map(r=>[r.field,r.original])),await inventory(true));
 for(const [label,mutate,expected] of [
  ['Tab trap',code=>code.replace("  $('linux-source-download').onclick", "  $('linux-source-code').onkeydown=e=>{if(e.key==='Tab')e.preventDefault();};\n  $('linux-source-download').onclick"),'focus must allow ordinary Tab'],
  ['import masks storage failure',code=>code.replace("status(saved?'Imported draft for '+target+' and saved it in this browser. Guest file unchanged.':'Storage unavailable. Imported draft for '+target+' stays in this session only; download it to keep it. Guest file unchanged.');","status('Imported.');"),'failed import must disclose session-only storage'],
  ['reset masks failure',code=>code.replace("catch(_){status('Could not reset the browser draft. Previous editor text kept; guest unchanged.'+(unsavedSources.has(currentSource)?' Download the session-only draft to keep it.':''));return;}","catch(_){}"),'reset failure must be reported'],
  ['recovery project missing its source',code=>code.replace("'tinydb-recovery':'native/projects/tinydb/recovery.c'","'tinydb-recovery':''"),'make project PROJECT=tinydb-recovery must select its own source'],
  ['app project missing its source',code=>code.replace("'tinydb-app':'native/projects/tinydb/app.c'","'tinydb-app':''"),'make project PROJECT=tinydb-app must select its own source'],
  ['column project missing its source',code=>code.replace("'tinydb-column':'native/projects/tinydb/column.c'","'tinydb-column':''"),'make project PROJECT=tinydb-column must select its own source'],
  ['operators project missing its source',code=>code.replace("'tinydb-operators':'native/projects/tinydb/operators.c'","'tinydb-operators':''"),'make project PROJECT=tinydb-operators must select its own source'],
  ['versions project missing its source',code=>code.replace("'tinydb-versions':'native/projects/tinydb/versions.c'","'tinydb-versions':''"),'make project PROJECT=tinydb-versions must select its own source'],
  ['journal project missing its source',code=>code.replace("'tinydb-journal':'native/projects/tinydb/journal.c'","'tinydb-journal':''"),'make project PROJECT=tinydb-journal must select its own source'],
  ['service project missing its source',code=>code.replace("'tinydb-service':'native/projects/tinydb/service.c'","'tinydb-service':''"),'make project PROJECT=tinydb-service must select its own source'],
  ['analytics project missing its source',code=>code.replace("'tinydb-analytics':'native/projects/tinydb/analytics.c'","'tinydb-analytics':''"),'make project PROJECT=tinydb-analytics must select its own source']
 ]){
  await assert.rejects(()=>inventory(false,mutate),e=>e.message.includes(expected),label);
  console.log('PASS Linux editor negative control: '+label);
 }
 console.log('PASS Linux source audit: '+current.size+' current fields; exact baseline, controlled storage/focus/import/reset and actual allowed commands');
}
module.exports=run;if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
