const assert=require('node:assert/strict');
const path=require('node:path');
const {expect}=require('playwright/test');

async function checkRecoveryFocus(browser){
 const context=await browser.newContext({viewport:{width:390,height:820},hasTouch:true});
 try{
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<button id="origin">Run code</button><button id="other">Other dialog</button><dialog id="outer"><h2>Other dialog</h2><button id="outer-close">Close</button></dialog>');
  await page.addStyleTag({path:path.resolve('dist/runtime-recovery.css')});
  await page.addScriptTag({path:path.resolve('dist/runtime-recovery.js')});
  await page.evaluate(()=>{
   window.calls=0;
   window.recovery=mountRuntimeRecovery({save:()=>{
    ++window.calls;
    return new Promise((resolve,reject)=>{window.finishSave=resolve;window.failSave=reject;});
   },runLabel:'Run code'});
   document.querySelector('#origin').onclick=()=>recovery.open();
   document.querySelector('#other').onclick=()=>document.querySelector('#outer').showModal();
   document.querySelector('#outer-close').onclick=()=>document.querySelector('#outer').close();
  });
  const dialog=page.getByRole('alertdialog',{name:'Code runner files could not be loaded'}),
        title=dialog.getByRole('heading'),
        reload=dialog.getByRole('button',{name:'Reload lesson'}),
        stay=dialog.getByRole('button',{name:'Stay on lesson'}),
        status=dialog.getByRole('status');
  await page.locator('#origin').focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await expect(title).toBeFocused();
  await page.keyboard.press('Shift+Tab');await expect(stay).toBeFocused();
  await page.keyboard.press('Tab');await expect(reload).toBeFocused();
  // A real click starts a controlled async save; keyboard focus must remain
  // on a usable action while the reload button is disabled.
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('button',{name:'Saving work…'})).toBeDisabled();
  await expect(stay).toBeFocused();
  await expect(status).toHaveText('Saving work before reload…');
  await page.evaluate(()=>failSave(new Error('blocked storage')));
  await expect(dialog.getByRole('alert')).toContainText('Reload cancelled: blocked storage');
  await expect(reload).toBeEnabled();
  await expect(status).toHaveText('');
  assert.equal(await page.evaluate(()=>calls),1);
  // Close during a second save, then complete the old save. It must not
  // navigate, reopen, overwrite a new dialog, or claim reload success.
  await reload.click();
  await expect(status).toHaveText('Saving work before reload…');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();await expect(page.locator('#origin')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await expect(status).toHaveText('Waiting for the previous save to finish…');
  await expect(dialog.getByRole('button',{name:'Saving work…'})).toBeDisabled();
  await page.evaluate(()=>finishSave());
  await expect(dialog).toBeVisible();
  await expect(status).toHaveText('');
  await expect(reload).toBeEnabled();
  assert.equal(await page.evaluate(()=>calls),2);
  assert.equal(await page.evaluate(()=>location.href),'about:blank');
  await stay.click();await expect(dialog).toBeHidden();
  // A pending recovery cannot displace another modal, but opens on its close.
  await page.locator('#other').click();
  await page.evaluate(()=>recovery.reload());
  assert.equal(await page.evaluate(()=>calls),2);
  await expect(page.locator('#outer')).toBeVisible();
  await expect(dialog).toBeHidden();
  await page.locator('#outer-close').click();
  await expect(dialog).toBeVisible();
  await expect(title).toBeFocused();
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:820});
   await page.emulateMedia({colorScheme:theme});
   const bounds=await dialog.boundingBox();assert.ok(bounds&&bounds.x>=0&&bounds.x+bounds.width<=width+1);
   await expect(reload).toBeVisible();await expect(stay).toBeVisible();
  }
  await stay.tap();await expect(dialog).toBeHidden();
  assert.deepEqual(errors,[]);
  console.log('PASS runtime recovery: accessible pending save, veto, Escape/stale save, queued modal, responsive controls');
 }finally{await context.close();}
}
module.exports={checkRecoveryFocus};
if(require.main===module)(async()=>{
 const {chromium}=require('playwright'),fs=require('node:fs');
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{await checkRecoveryFocus(browser);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
