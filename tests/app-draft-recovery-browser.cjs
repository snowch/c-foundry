const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright');
const {start} = require('./server.cjs');

const key = 'c-foundry-v1';
const draft = n => `/* draft ${n} */\nint main(void){return ${n};}`;
async function runAppDraftRecovery(browser,url) {
  // Each case uses a disposable browser profile. Fail only the app's draft
  // store; the real reading-state restart adapter must still run.
  for (const scenario of ['refresh-session','blocked-session','blocked-both','blocked-read']) {
   const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:scenario==='blocked-both'?768:390,height:900}});
   const page=await ctx.newPage();
   await page.goto(url+'#/chapter/first-program/1');
   await page.locator('#editor').fill('/* unrelated reading */\nint main(void){return 0;}');
   await page.locator('[data-lesson-complete]').check();
   const independent=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).drafts,key);
   await page.goto(url+'#/lesson/hello');
   await page.locator('#editor').waitFor();
   await page.evaluate(k=>{
    const get=Storage.prototype.getItem,set=Storage.prototype.setItem,remove=Storage.prototype.removeItem;
    window.draftFaults={local:true,session:false,remove:false,read:false};
    Storage.prototype.getItem=function(name){
     if(name===k&&this===localStorage&&draftFaults.read)throw Error('controlled persistent read failure');
     return get.call(this,name);
    };
    Storage.prototype.setItem=function(name,value){
     if(name===k&&((this===localStorage&&draftFaults.local)||(this===sessionStorage&&draftFaults.session)))throw Error('controlled draft write failure');
     return set.call(this,name,value);
    };
    Storage.prototype.removeItem=function(name){
     if(name===k&&this===sessionStorage&&draftFaults.remove)throw Error('controlled session clear failure');
     return remove.call(this,name);
    };
   },key);
   const write=async n=>{
    await page.locator('#editor').fill(draft(n));
    if(!await page.locator('#stdin').isVisible())await page.locator('[data-console=input]').click();
    await page.locator('#stdin').fill('input '+n);
   };
   const stores=()=>page.evaluate(k=>({local:JSON.parse(localStorage.getItem(k)),session:JSON.parse(sessionStorage.getItem(k))?.data||null}),key);
   const save=()=>page.evaluate(()=>{try{cFoundryReadingState.save();return '';}catch(e){return e.message;}});
   await write(1);
   assert.match(await page.locator('#save-state').textContent(),/saved for this tab/);
   assert.equal((await stores()).session.drafts.hello,draft(1));
   // While the first tab has session-only changes, a second tab edits an
   // independent lesson in the durable store. Promotion must retain both.
   const other=await ctx.newPage();
   await other.goto(url+'#/chapter/first-program/1');
   const changedReading='/* other tab edit */\nint main(void){return 0;}';
   await other.locator('#editor').fill(changedReading);
   const otherDrafts=await other.evaluate(k=>JSON.parse(localStorage.getItem(k)).drafts,key);
   await other.close();
   await page.evaluate(f=>Object.assign(draftFaults,f),{local:scenario==='blocked-both',session:!['refresh-session','blocked-read'].includes(scenario),remove:true,read:scenario==='blocked-read'});
   await write(2);
   if (scenario==='refresh-session') {
    assert.match(await page.locator('#save-state').textContent(),/saved for this tab/);
    assert.equal(await save(),'');
    const {local,session}=await stores();
    for(const value of [local,session]){
     assert.equal(value.drafts.hello,draft(2));
     assert.equal(value.inputs.hello,'input 2');
    }
   } else if(scenario==='blocked-read'){
    assert.match(await page.locator('#save-state').textContent(),/saved for this tab/);
    assert.equal(await save(),'');
    // The unreadable persistent store is never overwritten. Re-enable reads
    // but keep write failures until its exact independent edit is checked.
    await page.evaluate(()=>Object.assign(draftFaults,{read:false,local:true}));
    const {local,session}=await stores();
    assert.equal(session.drafts.hello,draft(2));
    assert.deepEqual(local.drafts,otherDrafts);
    await page.evaluate(()=>Object.assign(draftFaults,{local:false,remove:false}));
    assert.equal(await save(),'');
    assert.equal((await stores()).session,null);
   } else {
    assert.match(await page.locator('#save-state').textContent(),/Storage unavailable/);
    assert.equal(await page.locator('#editor-save-warning').isVisible(),true);
    assert.equal(await page.locator('#editor-save-warning').getAttribute('role'),'status');
    // A blocked save must still leave the actual current source exportable.
    await page.locator('#editor-tools summary').focus();
    await page.keyboard.press('Enter');
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download-button').click()]);
    assert.equal(download.suggestedFilename(),'main.c');
    assert.equal(fs.readFileSync(await download.path(),'utf8'),draft(2));
    // Repeated managed save attempts must not replace the in-memory edit
    // with the stale session snapshot, nor produce restart permission.
    for(let i=0;i<2;i++)assert.match(await save(),/could not be saved/);
    assert.equal(await page.locator('#editor').inputValue(),draft(2));
    assert.equal(await page.locator('#stdin').inputValue(),'input 2');
    assert.equal((await stores()).session.drafts.hello,draft(1));
    if(scenario==='blocked-session') {
     const {local}=await stores();
     assert.equal(local.drafts.hello,draft(2));
     assert.equal(local.inputs.hello,'input 2');
    }
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('c-foundry:reading-snapshot')),null);
    await page.evaluate(()=>Object.assign(draftFaults,{local:false,session:false,remove:false}));
    assert.equal(await save(),'');
    assert.equal(await page.locator('#save-state').textContent(),'Saved in this browser.');
    assert.equal((await stores()).session,null);
   }
   // Drop the transient view snapshot: durable source/input, not merely a
   // restored textarea value, must be correct on the ordinary reload.
   await page.evaluate(()=>sessionStorage.removeItem('c-foundry:reading-snapshot'));
   await page.reload();await page.locator('#editor').waitFor();
   assert.equal(await page.locator('#editor').inputValue(),draft(2));
   assert.equal(await page.locator('#stdin').inputValue(),'input 2');
   if(scenario==='refresh-session'){
    assert.equal(await save(),'');
    assert.equal((await stores()).session,null);
   }
   const {local}=await stores();
   for(const id of Object.keys(independent))assert.equal(local.drafts[id],otherDrafts[id]);
   await page.goto(url+'#/chapter/first-program/1');
   assert.equal(await page.locator('#editor').inputValue(),changedReading);
   assert.equal(await page.locator('[data-lesson-complete]').isChecked(),true);
   await ctx.close();
   console.log('PASS same-version restart and independent reading:',scenario);
  }
  // A reload-time session read failure is not an empty session. Create the
  // only current copy through the actual editor before any fault at startup.
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:900}});
  const page=await ctx.newPage();
  try{
   await page.goto(url+'#/chapter/first-program/1');
   await page.locator('#editor').fill('/* original independent reading */\nint main(void){return 0;}');
   await page.locator('[data-lesson-complete]').check();
   await page.goto(url+'#/lesson/hello');
   const write=async n=>{
    await page.locator('#editor').fill(draft(n));
    if(!await page.locator('#stdin').isVisible())await page.locator('[data-console=input]').click();
    await page.locator('#stdin').fill('input '+n);
   };
   await write(10);
   await page.evaluate(k=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(name,value){
     if(name===k&&this===localStorage)throw Error('controlled local write failure');
     return set.call(this,name,value);
    };
   },key);
   await write(20);
   const rawTab=await page.evaluate(k=>sessionStorage.getItem(k),key);
   assert.equal(JSON.parse(rawTab).data.drafts.hello,draft(20));
   assert.equal(JSON.parse(rawTab).data.inputs.hello,'input 20');
   const other=await ctx.newPage();
   await other.goto(url+'#/chapter/first-program/1');
   const otherSource='/* later independent reading */\nint main(void){return 0;}';
   await other.locator('#editor').fill(otherSource);
   const durableRaw=await other.evaluate(k=>localStorage.getItem(k),key);
   assert.equal(JSON.parse(durableRaw).drafts.hello,draft(10));
   await other.close();

   await page.evaluate(()=>sessionStorage.setItem('test:session-read-failure','1'));
   await page.addInitScript(k=>{
    const get=Storage.prototype.getItem,set=Storage.prototype.setItem,remove=Storage.prototype.removeItem;
    window.blockTabRead=get.call(sessionStorage,'test:session-read-failure')==='1';
    window.rawDrafts=()=>({session:get.call(sessionStorage,k),local:get.call(localStorage,k)});
    window.draftWrites=[];
    Storage.prototype.getItem=function(name){
     if(name===k&&this===sessionStorage&&blockTabRead)throw Error('controlled session read failure');
     return get.call(this,name);
    };
    Storage.prototype.setItem=function(name,value){
     if(name===k)draftWrites.push(['set',this===sessionStorage?'session':'local']);
     return set.call(this,name,value);
    };
    Storage.prototype.removeItem=function(name){
     if(name===k)draftWrites.push(['remove',this===sessionStorage?'session':'local']);
     return remove.call(this,name);
    };
   },key);
   await page.reload();await page.locator('#editor').waitFor();
   // Negative control: the former head's route auto-save replaced this
   // exact raw tab record with durable A before any learner edit.
   assert.deepEqual(await page.evaluate(()=>rawDrafts()),{session:rawTab,local:durableRaw});
   assert.deepEqual(await page.evaluate(()=>draftWrites),[]);
   assert.equal(await page.locator('#editor').inputValue(),draft(10));
   assert.equal(await page.locator('#stdin').inputValue(),'input 10');
   assert.match(await page.locator('#save-state').textContent(),/could not be read at startup.*not being saved.*reload/);
   assert.equal(await page.locator('#editor-save-warning').isVisible(),true);
   assert.equal(await page.locator('#editor-save-warning').getAttribute('role'),'status');
   await page.goto(url+'#/lesson/numbers');
   await page.goto(url+'#/lesson/hello');
   const save=()=>page.evaluate(()=>{try{cFoundryReadingState.save();return '';}catch(e){return e.message;}});
   assert.match(await save(),/could not be saved/);
   await write(30);
   // The current page cannot safely merge an incomplete startup even if
   // access recovers. Export new edits, then recover the original tab.
   await page.evaluate(()=>{blockTabRead=false;sessionStorage.removeItem('test:session-read-failure');});
   assert.match(await save(),/could not be saved/);
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('c-foundry:reading-snapshot')),null);
   assert.deepEqual(await page.evaluate(()=>rawDrafts()),{session:rawTab,local:durableRaw});
   assert.deepEqual(await page.evaluate(()=>draftWrites),[]);
   assert.equal(await page.locator('#stdin').inputValue(),'input 30');
   await page.locator('#editor-tools summary').focus();
   await page.keyboard.press('Enter');
   const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download-button').click()]);
   assert.equal(fs.readFileSync(await download.path(),'utf8'),draft(30));

   // Explicit ordinary reload after restored reads, no transient snapshot.
   await page.reload();await page.locator('#editor').waitFor();
   assert.equal(await page.locator('#editor').inputValue(),draft(20));
   assert.equal(await page.locator('#stdin').inputValue(),'input 20');
   assert.equal(await page.locator('#save-state').textContent(),'Saved in this browser.');
   const recovered=await page.evaluate(()=>rawDrafts());
   assert.equal(recovered.session,null);
   const final=JSON.parse(recovered.local);
   assert.equal(final.drafts.hello,draft(20));
   assert.equal(final.inputs.hello,'input 20');
   for(const [id,source] of Object.entries(JSON.parse(durableRaw).drafts))if(id!=='hello')assert.equal(final.drafts[id],source);
   await page.goto(url+'#/chapter/first-program/1');
   assert.equal(await page.locator('#editor').inputValue(),otherSource);
   assert.equal(await page.locator('[data-lesson-complete]').isChecked(),true);
   console.log('PASS unreadable session at startup: untouched raw records, truthful warning, blocked restart, current export and explicit reload recovery');

   // A read failure that starts inside an already initialized page must not
   // overwrite the known tab record either, but can safely retry in-place.
   await page.goto(url+'#/lesson/hello');
   await page.evaluate(k=>{
    const set=Storage.prototype.setItem;
    window.failLocalWrite=true;window.failTabAfterLocalWrite=false;
    Storage.prototype.setItem=function(name,value){
     if(name===k&&this===localStorage&&failLocalWrite)throw Error('controlled local write failure');
     const result=set.call(this,name,value);
     if(name===k&&this===localStorage&&failTabAfterLocalWrite)blockTabRead=true;
     return result;
    };
   },key);
   await write(40);
   const pending=await page.evaluate(()=>rawDrafts());
   assert.equal(JSON.parse(pending.session).data.drafts.hello,draft(40));
   await page.evaluate(()=>{failLocalWrite=false;blockTabRead=true;draftWrites.length=0;});
   await write(50);
   assert.match(await page.locator('#save-state').textContent(),/could not be read.*not being saved.*retry/);
   assert.match(await save(),/could not be saved/);
   assert.deepEqual(await page.evaluate(()=>rawDrafts()),pending);
   assert.deepEqual(await page.evaluate(()=>draftWrites),[]);
   // Now fail reads only after the durable write. The stale but unreadable
   // tab copy is still preserved rather than blindly cleared or replaced.
   await page.evaluate(()=>{blockTabRead=false;failTabAfterLocalWrite=true;});
   assert.match(await save(),/could not be saved/);
   const afterWrite=await page.evaluate(()=>rawDrafts());
   assert.equal(afterWrite.session,pending.session);
   assert.equal(JSON.parse(afterWrite.local).drafts.hello,draft(50));
   assert.equal(JSON.parse(afterWrite.local).inputs.hello,'input 50');
   assert.deepEqual(await page.evaluate(()=>draftWrites),[['set','local']]);
   await page.evaluate(()=>{blockTabRead=false;failTabAfterLocalWrite=false;});
   assert.equal(await save(),'');
   assert.equal(await page.evaluate(()=>rawDrafts().session),null);
   await page.evaluate(()=>sessionStorage.removeItem('c-foundry:reading-snapshot'));
   await page.reload();await page.locator('#editor').waitFor();
   assert.equal(await page.locator('#editor').inputValue(),draft(50));
   assert.equal(await page.locator('#stdin').inputValue(),'input 50');
   console.log('PASS session read failure during editing and after durable write: no destructive session mutation, verified in-place retry');
  }finally{await ctx.close();}

  // Adoption of an active lesson from another tab must update the visible
  // controls before they can be used for Run, Export, or another edit.
  const syncCtx=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:900}});
  const activePage=await syncCtx.newPage();
  try{
   const source=marker=>'#include <stdio.h>\nint main(void){char s[40]; if(scanf("%39s",s)!=1)return 1; printf("'+marker+':%s\\n",s);return 0;}';
   const edit=async(p,marker)=>{
    await p.locator('#editor').fill(source(marker));
    if(!await p.locator('#stdin').isVisible())await p.locator('[data-console=input]').click();
    await p.locator('#stdin').fill(marker.toLowerCase());
   };
   await activePage.goto(url+'#/lesson/hello');await edit(activePage,'A');
   await activePage.evaluate(k=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(name,value){
     if(name===k&&this===localStorage)throw Error('controlled local write failure');
     return set.call(this,name,value);
    };
   },key);
   await activePage.goto(url+'#/lesson/numbers');
   const independent='/* independent session-only edit */\nint main(void){return 0;}';
   await activePage.locator('#editor').fill(independent);
   await activePage.goto(url+'#/lesson/hello');
   const remote=await syncCtx.newPage();
   await remote.goto(url+'#/lesson/hello');await edit(remote,'B');
   const before=await activePage.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
   assert.equal(before.data.drafts.hello,source('A'));
   assert.equal(before.data.inputs.hello,'a');
   assert.equal(before.data.drafts.numbers,independent);
   assert.equal(await activePage.evaluate(()=>sessionStorage.getItem('c-foundry:reading-snapshot')),null);

   // Ordinary reload restores persistence. The old implementation merged B
   // into storage but left A/a in the editor: this assertion failed there.
   await activePage.reload();await activePage.locator('#editor').waitFor();
   assert.equal(await activePage.locator('#editor').inputValue(),source('B'));
   assert.equal(await activePage.locator('#stdin').inputValue(),'b');
   assert.equal(await activePage.locator('#save-state').textContent(),'Saved in this browser.');
   const saved=await activePage.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
   assert.equal(saved.drafts.hello,source('B'));assert.equal(saved.inputs.hello,'b');
   assert.equal(saved.drafts.numbers,independent);
   assert.equal(await activePage.evaluate(k=>sessionStorage.getItem(k),key),null);
   await activePage.locator('#run-button').click();
   const intro=activePage.locator('#runner-intro');
   if(await intro.isVisible())await intro.locator('[data-back]').click();
   await activePage.waitForFunction(()=>!document.querySelector('#editor').readOnly,null,{timeout:120000});
   assert.equal((await activePage.locator('#output').textContent()).trim(),'B:b');
   await activePage.locator('#editor-tools summary').focus();await activePage.keyboard.press('Enter');
   const [dl]=await Promise.all([activePage.waitForEvent('download'),activePage.locator('#download-button').click()]);
   assert.equal(fs.readFileSync(await dl.path(),'utf8'),source('B'));

   // A genuinely unsaved active edit is not replaced by the raw durable
   // source when a later merge adopts another tab's independent input.
   await activePage.evaluate(k=>{
    const set=Storage.prototype.setItem;
    window.blockActiveWrite=true;
    Storage.prototype.setItem=function(name,value){
     if(name===k&&blockActiveWrite)throw Error('controlled active draft write failure');
     return set.call(this,name,value);
    };
   },key);
   await activePage.locator('#editor').fill(source('C'));
   await activePage.locator('#editor').evaluate(el=>{el.focus();el.setSelectionRange(12,15,'forward');});
   assert.match(await activePage.locator('#save-state').textContent(),/Storage unavailable/);
   if(!await remote.locator('#stdin').isVisible())await remote.locator('[data-console=input]').click();
   await remote.locator('#stdin').fill('later');
   await activePage.evaluate(()=>blockActiveWrite=false);
   assert.equal(await activePage.evaluate(()=>{try{cFoundryReadingState.save();return '';}catch(e){return e.message;}}),'');
   assert.equal(await activePage.locator('#editor').inputValue(),source('C'));
   assert.equal(await activePage.locator('#stdin').inputValue(),'later');
   assert.deepEqual(await activePage.locator('#editor').evaluate(el=>[el.selectionStart,el.selectionEnd,el.selectionDirection,el===document.activeElement]),[12,15,'forward',true]);
   assert.match(await activePage.locator('#output-context').textContent(),/earlier code or input/);
   await activePage.evaluate(()=>sessionStorage.removeItem('c-foundry:reading-snapshot'));
   await activePage.reload();await activePage.locator('#editor').waitFor();
   assert.equal(await activePage.locator('#editor').inputValue(),source('C'));
   assert.equal(await activePage.locator('#stdin').inputValue(),'later');
   await activePage.goto(url+'#/lesson/numbers');assert.equal(await activePage.locator('#editor').inputValue(),independent);
   await remote.close();
   console.log('PASS active same-layout adoption: synced editor/input, actual compiler B:b, byte-exact export, unsaved active edit and caret preserved');
  }finally{await syncCtx.close();}
}
module.exports={runAppDraftRecovery};
if(require.main===module)(async()=>{
 const {server,url}=await start({root:'.build/site'});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try {await runAppDraftRecovery(browser,url);}
 finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
