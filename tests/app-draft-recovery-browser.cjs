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
}
module.exports={runAppDraftRecovery};
if(require.main===module)(async()=>{
 const {server,url}=await start({root:'.build/site'});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try {await runAppDraftRecovery(browser,url);}
 finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
