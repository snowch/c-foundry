// Actual HTTP metadata and service-worker save/removal, keyboard focus and confirmation lifecycle.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium,expect} = require('playwright/test');
const {start} = require('./server.cjs');
const root=path.resolve('.build/site');
const modes=process.argv.slice(2);
const wants=mode=>!modes.length||modes.includes(mode);

(async()=>{
  const bytes=await fs.readFile(path.join(root,'release.json')),release=JSON.parse(bytes);
  const {server,url}=await start({root});
  const original=server.listeners('request')[0];
  server.removeListener('request',original);
  let hold=null,checks=0;
  // Gate actual origin responses, rather than setting application state or faking
  // an offline badge. Initial and post-open checks settle before arming this gate.
  server.on('request',(request,response)=>{
    const target=new URL(request.url,url);
    if(target.pathname.endsWith('/release.json')&&target.searchParams.has('check')){
      checks++;
      if(hold){
        const current=hold;
        current.hit();
        current.response.then(()=>{
          if(!response.destroyed&&!response.writableEnded)
            response.writeHead(200,{'Content-Type':'application/json','Content-Length':bytes.length,'Cache-Control':'no-cache'}).end(bytes);
        });
        return;
      }
    }
    original(request,response);
  });
  const delay=()=>{
    assert.equal(hold,null);
    let hit,releaseResponse;
    const received=new Promise(resolve=>hit=resolve);
    const response=new Promise(resolve=>releaseResponse=resolve);
    const before=checks;
    hold={hit,response};
    return {received,before,release(){hold=null;releaseResponse();}};
  };
  let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(require('node:fs').existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
    const context=await browser.newContext({viewport:{width:320,height:844}});
    // Run the actual foreground transfer if the browser also has optional native Background Fetch.
    await context.addInitScript(()=>{
      if(typeof ServiceWorkerRegistration!=='undefined')
        Object.defineProperty(ServiceWorkerRegistration.prototype,'backgroundFetch',{configurable:true,value:undefined});
    });
    const page=await context.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(url+'#/chapter/first-program/1');
    await page.locator('#editor').waitFor();
    const opener=page.locator('#app-status-open'),dialog=page.locator('#app-status-dialog');
    const summary=page.locator('#app-status-details > summary'),check=page.locator('#check-update');
    const close=page.locator('#app-status-close'),badge=opener.locator('.lab-header-badge');
    const details=page.locator('#app-status-details');
    const key=async(locator,button='Enter')=>{await locator.focus();await page.keyboard.press(button);};
    const open=async()=>{
      await expect(opener).toBeEnabled();await key(opener);await expect(dialog).toBeVisible();
      if(!await details.evaluate(el=>el.open))await key(summary);
      await expect(check).toBeEnabled({timeout:60000});
      await expect(page.locator('#release-detail')).toContainText(release.commit.slice(0,7));
    };
    const theme=async(name)=>{
      const root=page.locator('html');
      if(await root.getAttribute('data-theme')!==name)await page.locator('#theme').click();
      await expect(root).toHaveAttribute('data-theme',name);
    };
    const setDelay=async()=>{
      const gate=delay(),timeout=setTimeout(()=>gate.release(),7000);
      try{
        await key(check);await Promise.race([gate.received,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Metadata request never reached origin')),5000))]);
        await expect(check).toBeDisabled(); // Native or ARIA disabled action while actual request is pending.
      }catch(e){clearTimeout(timeout);gate.release();throw e;}
      return {...gate,release(){clearTimeout(timeout);gate.release();}};
    };
    const focusId=()=>page.evaluate(()=>document.activeElement?.id||document.activeElement?.tagName);
    const inModal=()=>page.evaluate(()=>document.querySelector('#app-status-dialog').contains(document.activeElement));
    if(wants('--check')){
      for(const [width,name] of [[320,'light'],[390,'dark']]){
        await page.setViewportSize({width,height:844});await theme(name);await open();
        const notice=page.locator('.lab-header-announcement').filter({hasText:/App status:/});
        const announcements=await notice.allTextContents();
        const gate=await setDelay();
        try{
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          assert.equal(await inModal(),true,'Ordinary delayed Check must keep keyboard focus inside the modal; actual '+await focusId());
          await expect(check).toBeFocused();
          await page.keyboard.press('Enter');await page.keyboard.press('Space');
          assert.equal(checks,gate.before+1,'Repeated activation cannot start another check');
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        }finally{gate.release();}
        await expect(check).toBeEnabled();await expect(check).toBeFocused();
        assert.deepEqual(await notice.allTextContents(),announcements,'An ordinary metadata check must not invent an offline-readiness announcement');
        await expect(badge).toHaveAttribute('data-badge','neutral');

        // If the learner moves during an in-flight check, completion must not
        // send focus back to Check or a status action.
        const moved=await setDelay();
        try{
          await page.keyboard.press('Shift+Tab');await expect(summary).toBeFocused();
        }finally{moved.release();}
        await expect(check).toBeEnabled();await expect(summary).toBeFocused();
        const closing=await setDelay();
        try{
          await page.keyboard.press('Escape');await expect(dialog).toBeHidden();await expect(opener).toBeFocused();
          await page.locator('#editor').focus();await expect(page.locator('#editor')).toBeFocused();
        }finally{closing.release();}
        await expect(page.locator('#version-status')).toContainText('Up to date');
        await expect(page.locator('#editor')).toBeFocused();
        console.log('PASS real delayed Check and completion, deliberate focus move, Escape and no stale focus/announcement',width,name);
      }
      // Actual native dialog.close() dispatches its close event later. Force
      // that ordering, independently of timing between two keyboard gestures.
      // Ordinary keyboard close and return-to-opener are still asserted above.
      await open();
      const focusRace=await page.evaluate(async()=>{
        const modal=document.getElementById('app-status-dialog'),editor=document.getElementById('editor');
        const closed=new Promise(resolve=>modal.addEventListener('close',resolve,{once:true}));
        modal.close();
        editor.focus();
        const deliberate=document.activeElement.id;
        await closed;
        await new Promise(resolve=>requestAnimationFrame(resolve));
        return {deliberate,afterClose:document.activeElement.id};
      });
      assert.deepEqual(focusRace,{deliberate:'editor',afterClose:'editor'});
      await expect(dialog).toBeHidden();
      await expect(page.locator('#editor')).toBeFocused();
      console.log('PASS deferred native close event preserves intentional external editor focus');
    }
    if(wants('--confirmation')){
      await page.setViewportSize({width:390,height:844});await theme('dark');
      const editor=page.locator('#editor'),prediction=page.locator('#course-prediction'),mark=page.locator('[data-lesson-complete]');
      const draft='#include <stdio.h>\nint main(void){puts("keep G2 draft");return 0;}\n';
      await editor.fill(draft);await prediction.fill('Keep G2 prediction');await mark.check();
      await open();
      const save=page.locator('#download-update');
      await expect(save).toHaveText('Save offline copy');await key(save);
      await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});
      await expect(badge).toHaveAttribute('data-badge','ready',{timeout:120000});
      if(!await details.evaluate(el=>el.open))await key(summary);
      const remove=page.locator('#remove-offline'),confirmation=page.locator('#remove-confirmation');
      const keep=page.locator('#cancel-remove'),confirm=page.locator('#confirm-remove');
      const prompt=async()=>{
        await expect(remove).toBeVisible();await expect(remove).toBeEnabled();await key(remove);
        await expect(confirmation).toBeVisible();await expect(keep).toBeFocused();
      };
      const cache=()=>page.evaluate(async()=>{const base=new URL(document.querySelector('meta[name=gpu-base]').content,location.href);return (await caches.keys()).filter(name=>name.startsWith('c-foundry:'+base.href+':'));});
      assert.ok((await cache()).some(name=>name.endsWith('release-'+release.id)),'Actual saved release cache exists');
      await prompt();
      await page.keyboard.press('Escape');await expect(dialog).toBeHidden();await expect(opener).toBeFocused();
      await open();await expect(confirmation).toBeHidden();await expect(confirm).toBeHidden();
      await expect(badge).toHaveAttribute('data-badge','ready',{timeout:120000});
      console.log('PASS closing with Escape and reopening cannot revive a destructive confirmation');

      await prompt();await key(keep);await expect(confirmation).toBeHidden();await expect(remove).toBeFocused();
      await prompt();await key(summary);await expect(details).not.toHaveAttribute('open','');await key(summary);
      await expect(confirmation).toBeHidden();
      await prompt();await key(close);await expect(dialog).toBeHidden();await expect(opener).toBeFocused();
      await open();await expect(confirmation).toBeHidden();await expect(badge).toHaveAttribute('data-badge','ready',{timeout:120000});
      assert.ok((await cache()).some(name=>name.endsWith('release-'+release.id)),'Only closing/cancelling must not remove offline files');
      console.log('PASS Keep, details dismissal, Close and reopen require new deliberate Remove');

      // The browser must actually remove the saved release and preserve learner
      // data, not merely flip the confirmation or badge presentation.
      await prompt();await key(confirm);
      await expect(page.locator('#app-status-error')).toContainText('Downloaded files removed',{timeout:60000});
      await expect(confirmation).toBeHidden();await expect(remove).toBeHidden();
      await expect(badge).toHaveAttribute('data-badge','neutral',{timeout:60000});
      assert.equal(await inModal(),true,'Confirmed removal keeps focus within the remaining actions');
      await expect.poll(async()=>!(await cache()).some(name=>name.endsWith('release-'+release.id))).toBe(true);
      await key(close);await expect(opener).toBeFocused();
      await page.reload();await expect(editor).toHaveValue(draft);await expect(prediction).toHaveValue('Keep G2 prediction');
      await expect(mark).toBeChecked();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
      await expect(badge).toHaveAttribute('data-badge','neutral');
      await open();await expect(remove).toBeHidden();await expect(confirmation).toBeHidden();await key(close);
      console.log('PASS actual deliberate Remove deletes the release, retains learner draft/prediction/mark/theme, and leaves no confirmation');
    }
    assert.deepEqual(errors,[]);
    await context.close();
  }finally{hold?.hit();if(hold){hold=null;}await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
