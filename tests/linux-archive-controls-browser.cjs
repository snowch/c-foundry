const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs');
const root=path.resolve(process.env.FOUNDRY_STATIC_SITE||'.build/site');
const runtime=path.resolve(process.env.FOUNDRY_V86_MODULE||path.join(root,'linux/runtime/libv86.mjs'));
(async()=>{
 const {server,url}=await start({root});
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:320,height:900},hasTouch:true,serviceWorkers:'block'});
  const requests=[];
  await context.route('**/*',async route=>{
   const target=route.request().url();
   if(!target.startsWith(url))return route.abort();
   if(target.includes('/linux/runtime/')){
    const name=target.split('/').at(-1);requests.push(name);
    if(name==='libv86.mjs')return route.fulfill({path:runtime,contentType:'application/javascript'});
    if(name==='parts.json')return route.fulfill({status:503,body:'Controlled unavailable Linux manifest'});
    throw Error('Unexpected guest runtime request: '+name);
   }
   return route.continue();
  });
  const page=await context.newPage();
  await page.goto(url+'#/linux');
  await page.locator('.linux-backup details > summary').click();
  for(const theme of ['light','dark'])for(const width of [320,390,952,1440]){
   await page.setViewportSize({width,height:900});
   await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   const result=await page.evaluate(()=>{
    const lum=rgb=>{const c=rgb.match(/\d+/g).slice(0,3).map(Number).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
    const commands=['linux-setup','linux-command','linux-save','linux-restore'].map(id=>{
     const el=document.getElementById(id),style=getComputedStyle(el),a=lum(style.color),b=lum(style.backgroundColor);
     return {id,color:style.color,background:style.backgroundColor,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),width:el.clientWidth,scroll:el.scrollWidth};
    });
    return {commands,overflow:document.documentElement.scrollWidth>innerWidth};
   });
   assert.equal(result.overflow,false,width+' '+theme+' body overflow');
   for(const command of result.commands){
    assert.ok(command.contrast>=4.5,width+' '+theme+' '+JSON.stringify(command));
    assert.ok(command.width>0&&command.scroll<=command.width,width+' '+theme+' '+JSON.stringify(command));
   }
   console.log('PASS '+width+' '+theme+' commands '+result.commands.map(c=>c.id+' '+c.contrast.toFixed(2)+':1').join(', '));
  }
  // Explicit cancellation on the actual route: no guest start, draft storage
  // untouched. The accepted real guest test separately checks live bytes.
  const draftKey='c-foundry-linux-source:native/examples/threads-1/main.c';
  await page.evaluate(key=>localStorage.setItem(key,'draft before cancelled restore'),draftKey);
  page.once('dialog',dialog=>dialog.dismiss());
  await page.locator('[data-linux-copy="linux-restore"]').click();
  await expect(page.locator('#linux-feedback')).toHaveText('Restore cancelled. Current guest work and browser drafts unchanged.');
  assert.equal(await page.locator('#linux-terminal iframe').count(),0);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),draftKey),'draft before cancelled restore');

  // Use the actual iframe and terminal module but stop before constructing
  // V86. This verifies the real boot-failure UI, not guest execution.
  await page.setViewportSize({width:320,height:350});
  await page.locator('#linux-start').press('Enter');
  const iframe=page.locator('#linux-terminal iframe');
  const frame=await iframe.elementHandle().then(el=>el.contentFrame());
  await expect(frame.locator('#status')).toHaveText(/Could not start Linux. Linux manifest is missing/);
  await expect(frame.locator('#retry')).toBeVisible();
  await expect(iframe).toBeFocused();
  assert.deepEqual(requests.sort(),['libv86.mjs','parts.json']);

  await page.locator('#linux-fullscreen').press('Enter');
  const exit=page.locator('#linux-exit-expanded');
  await expect(exit).toBeFocused();
  await exit.press('Shift+Tab');
  const summary=frame.getByText('Upload and save files',{exact:true});
  await expect(summary).toBeFocused();
  const reachable=await frame.evaluate(()=>{
   const b=document.body,r=document.querySelector('details summary').getBoundingClientRect();
   return {overflow:getComputedStyle(b).overflowY,scroll:document.scrollingElement.scrollTop,scrollHeight:b.scrollHeight,height:b.clientHeight,top:r.top,bottom:r.bottom};
  });
  assert.equal(reachable.overflow,'auto');
  assert.ok(reachable.scrollHeight>reachable.height&&reachable.scroll>0,JSON.stringify(reachable));
  assert.ok(reachable.top>=0&&reachable.bottom<=reachable.height,JSON.stringify(reachable));
  await summary.press('Tab');
  await expect(exit).toBeFocused();
  await exit.press('Shift+Tab');
  await expect(summary).toBeFocused();
  await summary.press('Escape');
  await expect(page.locator('#linux-fullscreen')).toBeFocused();
  assert.equal(await page.locator('#linux-fullscreen').getAttribute('aria-expanded'),'false');

  // A completion from the old iframe cannot update a later session.
  await page.evaluate(()=>{window.oldTerminal=document.querySelector('#linux-terminal iframe').contentWindow;});
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#linux-stop').press('Enter');
  await expect(page.locator('#linux-start')).toBeFocused();
  assert.equal(await iframe.count(),0);
  await page.evaluate(()=>window.dispatchEvent(new MessageEvent('message',{origin:location.origin,source:window.oldTerminal,data:{channel:'foundry-linux',type:'archive-status',message:'Old download requested'}})));
  await expect(page.locator('#linux-feedback')).toHaveText(/Linux session ended/);
  console.log('PASS actual blocked-manifest iframe: keyboard Start focus, short expanded scroll/reachable end, cross-frame Tab/Shift+Tab/Escape, Stop focus, cancel and stale old completion ignored');
  await context.close();
 }finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
