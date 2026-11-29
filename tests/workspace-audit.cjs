const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process'),{JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb');
const base='502fbefcd1a65d5ab667f509de033694d62d37ab',path='docs/course-audit/shared-workspace.json';
const enc=s=>new TextEncoder().encode(s),tick=()=>new Promise(r=>setTimeout(r,10));
async function inventory({baseline=false,mutation=null}={}){
 const read=path=>{let s=baseline?execFileSync('git',['show',base+':'+path],{encoding:'utf8',maxBuffer:16*1024*1024}):fs.readFileSync(path,'utf8');if(mutation&&mutation[0]===path){assert.ok(s.includes(mutation[1]));s=s.replace(mutation[1],mutation[2]);}return s;},rows={};
 function add(source,field,value,kind='interface'){value=String(value).trim();if(!value)return;const key=JSON.stringify([source,field]);assert.ok(!rows[key],key);rows[key]={source,field,kind,value};}
 const html=read('dist/index.html'),raw=new JSDOM(html),r=raw.window.document;
 function walk(node,field){
  if(node.nodeType===3){add('dist/index.html',field,node.textContent);return;}if(node.nodeType!==1)return;
  for(const a of ['aria-label','aria-labelledby','for','href','title','role','placeholder','maxlength'])if(node.hasAttribute(a))add('dist/index.html',field+'@'+a,node.getAttribute(a),'label/attribute');
  [...node.childNodes].forEach((n,i)=>walk(n,field+'/'+n.nodeName.toLowerCase()+'['+i+']'));
 }
 walk(r.querySelector('#workspace-view'),'#/workspace');raw.window.close();
 const readme=read('README.md').split('\n').find(line=>line.startsWith('`cc` has fixed C17 options.'));assert.ok(readme);add('README.md','workspace limits and recovery',readme,'documentation');
 // All authored runtime message/validation templates, including dynamically
 // interpolated values; arbitrary learner output and host exception text are not authored.
 for(const source of ['dist/workspace.js','dist/command-model.js','dist/compiler/workspace-worker.js']){
  read(source).split('\n').forEach((line,i)=>{if(/(storage\(|log\(|textContent|aria-label|placeholder|confirm\(|prompt\(|throw Error|message:|status\(|returnValue|deadline\(|limits=|const starter=)/.test(line))add(source,'template/line '+(i+1),line,'authored template');});
 }
 async function setup(indexedDB=new IDBFactory(),noStorage=false){
  const dom=new JSDOM(html,{url:'https://example.test/#/workspace',runScripts:'outside-only'}),w=dom.window;w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.Uint8Array=Uint8Array;w.Blob=Blob;w.indexedDB=noStorage?undefined:indexedDB;let worker,blob,deadline,answer=null,allow=true;const prompts=[];
  w.confirm=text=>{prompts.push(text);return allow;};w.prompt=(text,defaultValue)=>{prompts.push(text+' Default: '+defaultValue);return answer;};
  w.URL.createObjectURL=b=>{blob=b;return 'blob:test';};w.URL.revokeObjectURL=()=>{};w.HTMLAnchorElement.prototype.click=function(){};
  const realTimeout=w.setTimeout;w.setTimeout=(fn,ms)=>ms>=5000?(deadline=fn,999):realTimeout(fn,ms);
  w.Worker=class{constructor(){worker=this;}postMessage(data){this.request=data;}terminate(){this.terminated=true;}};
  for(const name of ['command-model','workspace'])w.eval(read('dist/'+name+'.js'));
  await w.commandWorkspace.init();return {dom,w,$:id=>w.document.getElementById('ws-'+id),worker:()=>worker,blob:()=>blob,timeout:()=>deadline(),prompts,answer:v=>answer=v,allow:v=>allow=v};
 }
 const settle=()=>tick();
 async function run(u,text){u.$('command').value=text;u.$('form').dispatchEvent(new u.w.Event('submit',{cancelable:true}));await settle();}
 async function done(u,files,exitCode=0,built){await u.worker().onmessage({data:{type:'done',files,exitCode,built}});await settle();}
 function snap(u,label,fields=['status','storage','prompt','binary']){
  for(const id of fields)add('dist/workspace.js','state/'+label+'/'+id,u.$(id).textContent,'actual handler state');
  add('dist/workspace.js','state/'+label+'/command name',u.$('command').getAttribute('aria-label'),'actual handler state');
  add('dist/workspace.js','state/'+label+'/placeholder',u.$('command').placeholder,'actual handler state');
 }
 const db=new IDBFactory(),u=await setup(db);
 snap(u,'initial',['status','storage','files','output','prompt']);await run(u,'help');snap(u,'help',['output']);
 await run(u,'files');snap(u,'files command',['output']);
 u.$('files').querySelector('button').click();snap(u,'selected text',['filename','binary']);add('dist/workspace.js','state/selected text/source',u.$('text').value,'actual handler state');
 u.$('text').value='// unsaved workspace draft\nint main(void){return 0;}';u.$('text').dispatchEvent(new u.w.Event('input'));
 snap(u,'dirty');try{u.w.commandWorkspace.saveForRestart();}catch(e){add('dist/workspace.js','state/restart blocked',e.message,'actual handler state');}u.$('download').click();add('dist/workspace.js','state/dirty download/exact bytes',await u.blob().text(),'actual exported bytes');
 await run(u,'files');snap(u,'blocked command');
 try{await u.w.commandWorkspace.acceptSource('other');}catch(e){add('dist/workspace.js','state/blocked lesson transfer',e.message,'actual handler state');}
 await u.$('save').onclick();snap(u,'saved edit');
 u.answer('notes.txt');await u.$('new').onclick();snap(u,'new text file',['status','files','filename']);u.answer('notes.txt');await u.$('new').onclick();snap(u,'duplicate new');
 u.allow(false);await u.$('delete').onclick();u.allow(true);
 await u.w.commandWorkspace.acceptSource('int main(void){return 0;}');await u.w.commandWorkspace.acceptSource('int main(void){return 1;}');snap(u,'lesson copy',['files','status']);
 const source=enc('text'),imported={name:'notes.txt',size:source.length,arrayBuffer:async()=>source.buffer};await u.$('import').onchange({target:{files:[imported],value:'fixture'}});snap(u,'import duplicate',['files','status']);
 await u.$('import').onchange({target:{files:[{name:'oversized.txt',size:2*1024*1024+1}],value:'fixture'}});snap(u,'import limit');
 await u.$('import').onchange({target:{files:[{name:'',size:0}],value:'fixture'}});snap(u,'import name');
 u.w.fetch=async()=>({ok:false});await u.$('source').onclick();snap(u,'source unavailable');
 u.w.fetch=async()=>({ok:true,arrayBuffer:async()=>enc('int main(void){return 0;}').buffer});await u.$('source').onclick();snap(u,'source supplied',['status','filename','files']);add('dist/workspace.js','state/source supplied/command',u.$('command').value,'actual handler state');
 await run(u,'cc');snap(u,'invalid compile',['status','output']);await run(u,'cc "hello.c');snap(u,'unfinished quote',['status']);
 await run(u,'cc hello.c -o hello');snap(u,'preparing');
 for(const stage of ['loading','compiling','running']){await u.worker().onmessage({data:{type:'stage',stage}});snap(u,stage);}
 const built=[...u.worker().request.files,{name:'hello',data:new Uint8Array([0,97,115,109,1,0,0,0])},{name:'people.db',data:enc('fixture')}];await done(u,built,0,'hello');snap(u,'built',['status','storage','files']);
 const program=[...u.$('files').querySelectorAll('button')].find(b=>b.textContent.startsWith('hello ·'));program.click();snap(u,'wasm selected',['binary','filename']);
 const file=[...u.$('files').querySelectorAll('button')].find(b=>b.textContent.startsWith('people.db'));file.click();snap(u,'binary selected',['binary','filename']);
 await run(u,'./hello');await done(u,built,7);snap(u,'normal nonzero');
 await run(u,'./hello');await done(u,[...built,{name:'hello',data:enc('duplicate')}]);snap(u,'rejected files',['status','files','output']);
 await run(u,'./hello');await u.worker().onmessage({data:{type:'error',message:'fixture runtime error'}});snap(u,'worker error',['status','output']);
 await run(u,'./hello');await u.worker().onmessage({data:{type:'cancelled',message:'fixture cancellation'}});snap(u,'cancelled');
 await run(u,'./hello');u.$('stop').click();snap(u,'stopped');
 await run(u,'./hello');u.timeout();snap(u,'deadline');
 await run(u,'./hello');u.worker().onerror();snap(u,'worker failed');
 await run(u,'tinydb people.db');await done(u,built);snap(u,'tinydb session',['status','storage','prompt','output']);
 await run(u,':exit');snap(u,'exit session');
 // Storage state and actual cross-tab revision collision.
 const other=await setup(db);await u.w.commandWorkspace.acceptSource('int main(void){return 2;}');await other.w.commandWorkspace.acceptSource('int main(void){return 3;}');snap(other,'cross-tab conflict');await other.$('reload').onclick();snap(other,'reload');
 const offline=await setup(undefined,true);snap(offline,'storage unavailable',['status','storage','files']);
 offline.$('files').querySelector('button').click();offline.$('text').value='session change';offline.$('text').dispatchEvent(new offline.w.Event('input'));await offline.$('save').onclick();snap(offline,'session save');
 const quotaFactory=new IDBFactory();let quotaDB;const quotaStore={open(...args){const req=quotaFactory.open(...args);req.addEventListener('success',()=>quotaDB=req.result);return req;}};
 const quota=await setup(quotaStore);quotaDB.transaction=()=>{throw Error('fixture quota');};await quota.w.commandWorkspace.acceptSource('retained');snap(quota,'quota');
 const delayedFactory=new IDBFactory();let delayedDB;const delayedStore={open(...args){const req=delayedFactory.open(...args);req.addEventListener('success',()=>delayedDB=req.result);return req;}};
 const delayed=await setup(delayedStore),transaction=delayedDB.transaction.bind(delayedDB);let finish;
 delayedDB.transaction=(...args)=>{const tx=transaction(...args);if(args[1]==='readwrite')Object.defineProperty(tx,'oncomplete',{configurable:true,set(handler){tx.addEventListener('complete',e=>{finish=()=>handler.call(tx,e);});}});return tx;};
 delayed.$('files').querySelector('button').click();delayed.$('text').value='draft A';delayed.$('text').dispatchEvent(new delayed.w.Event('input'));const pending=delayed.$('save').onclick();for(let i=0;i<100&&!finish;i++)await tick();assert.equal(typeof finish,'function');
 snap(delayed,'saving in flight');add('dist/workspace.js','state/saving in flight/editor disabled',delayed.$('text').disabled,'actual handler state');
 delayed.$('text').value='draft B';delayed.$('text').dispatchEvent(new delayed.w.Event('input'));delayedDB.transaction=transaction;finish();await pending;
 snap(delayed,'newer input after save');delayed.$('download').click();add('dist/workspace.js','state/newer input after save/exported bytes',await delayed.blob().text(),'actual exported bytes');
 let guard='allowed';try{delayed.w.commandWorkspace.saveForRestart();}catch(e){guard=e.message;}add('dist/workspace.js','state/newer input after save/restart guard',guard,'actual handler state');delayed.dom.window.close();
 for(const [i,text] of [...u.prompts,...other.prompts].entries())add('dist/workspace.js','prompt/'+i,text,'actual confirmation/prompt');
 for(const x of [u,other,offline,quota])x.dom.window.close();
 return rows;
}
const disposition=(a,b)=>a===b?'retain':a===null?'add':b===null?'remove':'revise';
function rationale(row){
 if(row.source==='README.md')return 'Align actual command grammar, binary/text limits, separate persistence and unsaved download with the learner route.';
 if(row.field.includes('dirty download'))return 'Export exact current unsaved editor bytes without committing or overwriting the saved workspace.';
 if(row.source==='dist/command-model.js'||row.source==='dist/compiler/workspace-worker.js')return 'Preserve command grammar, actual limits, explicit errors and preceding accepted file state; no claim of Unix shell or native execution.';
 if(row.field.includes('storage')||row.field.includes('conflict')||row.field.includes('reload')||row.field.includes('quota')||row.field.includes('session save'))return 'Distinguish current session files and durable browser storage, prevent silent replacement and require explicit recovery.';
 if(row.field.includes('rejected files'))return 'A completed worker response with invalid files must report failure and retain earlier accepted files.';
 return 'Review actual authored workspace guidance, file/command state, distinct TinyDB session and accessible controls; user program output is not authored guidance.';
}
function validate(ledger,expected){
 assert.equal(ledger.baseline,base);const actual={},seen=new Set();
 for(const row of ledger.items){const key=JSON.stringify([row.source,row.field]);assert.ok(!seen.has(key),'duplicate '+key);seen.add(key);assert.ok(row.original!==null||row.replacement!==null);assert.equal(row.disposition,disposition(row.original,row.replacement),'decision '+key);assert.equal(row.rationale,rationale(row),'rationale '+key);if(row.replacement!==null)actual[key]={source:row.source,field:row.field,kind:row.kind,value:row.replacement};}
 assert.deepEqual(actual,expected,'workspace ledger changed');
}
(async()=>{
 const current=await inventory();
 if(process.argv.includes('--write')){
  const old=await inventory({baseline:true}),items=[];for(const k of new Set([...Object.keys(old),...Object.keys(current)])){const row=current[k]||old[k],original=old[k]?.value??null,replacement=current[k]?.value??null;items.push({...row,value:undefined,original,replacement,disposition:disposition(original,replacement),rationale:rationale(row)});}
  fs.writeFileSync(path,JSON.stringify({issue:13,baseline:base,scope:'Actual workspace route static labels, authored source templates and actual handlers driven by deterministic worker/storage fixtures; real compiler/browser behavior separately tested. Arbitrary learner output not independently authored.',items},null,2)+'\n');
 }else{
  const ledger=JSON.parse(fs.readFileSync(path));validate(ledger,current);
  if(process.argv.includes('--baseline')){const old=await inventory({baseline:true}),actual={};for(const row of ledger.items)if(row.original!==null)actual[JSON.stringify([row.source,row.field])]={source:row.source,field:row.field,kind:row.kind,value:row.original};assert.deepEqual(actual,old);}
  for(const mutation of [['dist/index.html','A new workspace starts','Unreviewed workspace introduction'],['dist/workspace.js','File updated and saved in this browser.','Unreviewed save feedback'],['dist/workspace.js','Command finished, but its files could not be accepted.','Unreviewed result feedback'],['dist/compiler/workspace-worker.js','Output limit reached','Unreviewed compiler feedback']])assert.notDeepEqual(await inventory({mutation}),current);
  const index=ledger.items.findIndex(r=>r.disposition==='revise');assert.ok(index>=0);
  for(const [key,value,re] of [['disposition','unreviewed',/decision/],['rationale','placeholder',/rationale/]]){const bad=structuredClone(ledger);bad.items[index][key]=value;assert.throws(()=>validate(bad,current),re);}
  const bad=structuredClone(ledger);bad.items.push(bad.items[index]);assert.throws(()=>validate(bad,current),/duplicate/);
 }
 console.log('PASS workspace actual route and handler states/templates: '+Object.keys(current).length+' current fields');
})().catch(e=>{console.error(e);process.exitCode=1});
