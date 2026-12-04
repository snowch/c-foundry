const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const evidence=process.env.HEADER_EVIDENCE||'test-results/header-status';
const widths=[320,360,390,768,1440],themes=['light','dark'];
const palettes={ready:'rgb(23, 107, 91)',busy:'rgb(23, 92, 211)',neutral:'rgb(82, 97, 107)',unavailable:'rgb(180, 35, 24)',paused:'rgb(148, 98, 0)'};
const symbols={ready:'check',busy:'activity',neutral:'neutral',unavailable:'warning',paused:'pause'};
const shot=async(page,name,selector='header.topbar')=>{
 fs.mkdirSync(evidence,{recursive:true});
 await page.locator(selector).screenshot({path:path.join(evidence,name+'.png')});
};
async function badge(control,status,name){
 const marker=control.locator('.lab-header-badge');
 await expect(marker).toHaveAttribute('data-badge',status,{timeout:120000});
 await expect(control).toHaveAccessibleName(name);
 await expect(marker.locator('svg')).toHaveAttribute('data-symbol',symbols[status]);
 const geometry=await marker.evaluate(el=>{
  const b=el.getBoundingClientRect(),i=el.parentElement.getBoundingClientRect(),s=getComputedStyle(el);
  return {width:b.width,height:b.height,right:b.right-i.right,bottom:b.bottom-i.bottom,color:s.backgroundColor,hidden:el.parentElement.getAttribute('aria-hidden'),focusable:el.querySelector('[tabindex],a,button')!==null};
 });
 assert.deepEqual(geometry,{width:15,height:15,right:5,bottom:3,color:palettes[status],hidden:'true',focusable:false});
}
async function layout(page,width,theme){
 const controls=page.locator('header .site-nav > :is(button,a)');
 const boxes=await controls.evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};}));
 assert.ok(boxes.length>=4);
 for(let i=0;i<boxes.length;i++){
  const a=boxes[i];
  assert.ok(a.width>=44&&a.height>=44&&a.left>=0&&a.right<=width+1,`${width} ${theme}: clipped or small tool ${JSON.stringify(a)}`);
  for(let j=0;j<i;j++){const b=boxes[j];assert.ok(a.left>=b.right-.1||a.right<=b.left+.1||a.top>=b.bottom-.1||a.bottom<=b.top+.1,'Overlapping controls');}
 }
 assert.equal(await page.locator('#code-runner-open').innerText(),'Code runner');
 assert.equal(await page.locator('#app-status-open').innerText(),'Offline');
 assert.equal(await page.locator('#runner-summary').isVisible(),false);
 assert.equal(await page.locator('#app-status-summary').isVisible(),false);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${width} ${theme}: page overflow`);
 const r=await page.locator('#code-runner-open').boundingBox(),n=await page.locator('header.topbar').boundingBox();
 return {runnerWidth:r.width,runnerHeight:r.height,headerHeight:n.height};
}
exports.runHeaderStatus=async function(browser,url,server){
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 // Exercise the real foreground fallback rather than browser-specific native
 // Background Fetch UI. No application status or verified result is mocked.
 await context.addInitScript(()=>{
  if(typeof ServiceWorkerRegistration!=='undefined')Object.defineProperty(ServiceWorkerRegistration.prototype,'backgroundFetch',{configurable:true,value:undefined});
 });
 // One real release file temporarily returns HTTP 503, after earlier files
 // have already been checked. The rest of this server is unchanged.
 const original=server.listeners('request')[0];
 let blockGuest=false,markBlocked;
 const blocked=new Promise(resolve=>{markBlocked=resolve;});
 const handler=(req,res)=>{
  if(blockGuest&&new URL(req.url,url).pathname.endsWith('/linux/runtime/guest-00.bin')){
   res.writeHead(503).end('Temporarily unavailable');markBlocked();return;
  }
  original(req,res);
 };
 server.removeListener('request',original);server.on('request',handler);
 try{
  await page.goto(url+'#/chapter/first-program/1');
  const runner=page.locator('#code-runner-open'),offline=page.locator('#app-status-open'),editor=page.locator('#editor');
  await badge(runner,'neutral','Code runner: not initialised');
  await badge(offline,'neutral',/not downloaded for offline use/i);
  const initial=await layout(page,390,'light');
  await shot(page,'initial-390-light');
  await page.evaluate(()=>{
   window.headerTransitions=[];
   const control=document.getElementById('code-runner-open');
   new MutationObserver(()=>{
    const phase=document.getElementById('runner-summary').textContent;
    window.headerTransitions.push({badge:control.dataset.runnerStatus,phase});
   }).observe(control,{attributes:true,attributeFilter:['data-runner-status']});
  });
  // Escape from the first-use notice does not initialize a worker.
  await page.locator('#run-button').tap();await expect(page.locator('#runner-intro')).toBeVisible();
  await page.keyboard.press('Escape');await expect(editor).not.toHaveJSProperty('readOnly',true);
  await badge(runner,'neutral','Code runner: not initialised');
  // Actual compiler asset loading, keyboard entry, touch action and stable geometry.
  await runner.focus();await expect(runner).toBeFocused();await page.keyboard.press('Enter');
  const panel=page.locator('#code-runner-dialog');
  await expect(panel).toBeVisible();
  assert.equal(await panel.evaluate(e=>e.matches(':modal')),false);
  await expect(runner).toHaveAttribute('aria-expanded','true');
  await expect(panel.locator('[data-memory]')).toHaveText('0.0 MiB');
  await expect(panel.locator('[data-timing]')).toHaveText('No completed run');
  await page.keyboard.press('Escape');await expect(panel).toBeHidden();await expect(runner).toBeFocused();
  await runner.tap();await panel.locator('[data-start]').tap();
  await badge(runner,'busy','Code runner: busy');
  assert.equal(await runner.locator('.lab-header-badge svg').evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.locator('#code-runner-dialog [data-close]').tap();await expect(runner).toBeFocused();
  await shot(page,'initialising-390-light');
  await badge(runner,'ready','Code runner: ready');
  await expect(page.locator('.lab-header-announcement').first()).toHaveText('Code runner: ready');
  assert.deepEqual(await layout(page,390,'light'),initial);
  await shot(page,'ready-390-light');
  // A real normal run returns to warm availability.
  await editor.fill('#include <stdio.h>\nint main(void){puts("badge transition");return 0;}');
  await page.locator('#run-button').tap();
  await expect(page.locator('#engine-status')).toHaveText('Run finished',{timeout:120000});
  await expect(page.locator('#output')).toContainText('badge transition');
  await badge(runner,'ready','Code runner: ready');
  const history=await page.evaluate(()=>window.headerTransitions);assert.ok(history.filter(s=>s.badge==='busy').length>=2);assert.ok(history.filter(s=>s.badge==='ready').length>=2);
  // A learner compile error does not poison the warm compiler.
  await editor.fill('int main(void) { syntax error }');await page.locator('#run-button').tap();
  await expect(page.locator('#run-diagnostics')).toBeVisible({timeout:120000});await expect(page.locator('#run-diagnostics')).toContainText('error:');
  await badge(runner,'ready','Code runner: ready');
  await expect(page.locator('#output')).toContainText('badge transition');
  await shot(page,'learner-error-ready-390-light');
  await shot(page,'learner-error-workbench','.coding-panel');
  // Actual running program cancellation frees the worker, not just the program.
  await editor.fill('int main(void){for(;;){} }');await page.locator('#run-button').tap();
  await expect(page.locator('#engine-status')).toHaveText('Running your program…',{timeout:120000});
  await badge(runner,'busy','Code runner: busy');
  await shot(page,'running-390-light');
  await page.locator('#stop-button').tap();await badge(runner,'neutral','Code runner: not initialised');
  await expect(page.locator('#engine-status')).toContainText('Stopped');
  await expect(page.locator('#output')).toContainText('badge transition');
  assert.deepEqual(await layout(page,390,'light'),initial);await shot(page,'stopped-390-light');
  await shot(page,'stopped-workbench','.coding-panel');
  // Restart genuinely, preserve a ready compiler across route changes, including the unstarted guest.
  await runner.tap();await page.locator('[data-start]').tap();await badge(runner,'ready','Code runner: ready');
  await page.locator('#code-runner-dialog [data-close]').tap();
  for(const route of ['#/course','#/workspace','#/linux','#/chapter/first-program/1']){
   await page.goto(url+route);await badge(runner,'ready','Code runner: ready');
   if(route==='#/linux')await expect(page.locator('#linux-session-status')).toContainText('has not been loaded');
  }
  // Genuine verified current-version offline copy and corrupt-copy repair.
  await offline.tap();await expect(page.locator('#download-update')).toBeVisible({timeout:120000});
  blockGuest=true;
  await page.locator('#download-update').tap();
  await expect(offline.locator('.lab-header-badge')).toHaveAttribute('data-badge','busy');
  // Wait for the real guest part's 503, then disconnect to prevent automatic
  // retries until the paused state and its completed-byte progress are seen.
  let deadline;
  try{await Promise.race([blocked,new Promise((_,reject)=>{deadline=setTimeout(()=>reject(Error('Missing real guest download request')),120000);})]);}
  finally{clearTimeout(deadline);}
  await context.setOffline(true);
  await badge(offline,'paused',/download paused/i);
  await expect(page.locator('#app-status-error')).toContainText('Completed files are kept');
  assert.ok(await page.locator('#asset-progress').evaluate(el=>el.value>0));
  await page.locator('#app-status-close').tap();await shot(page,'offline-paused-390-light');
  blockGuest=false;await context.setOffline(false);

  await badge(offline,'ready',/current offline copy ready/i);
  await expect(page.locator('.lab-header-announcement').last()).toHaveText('App status: Current offline copy ready');
  await shot(page,'offline-ready-390-light');
  await context.setOffline(true);const plane=await context.newPage();
  await plane.goto(url+'#/chapter/first-program/1');
  await badge(plane.locator('#app-status-open'),'ready',/current offline copy ready/i);
  await plane.close();await context.setOffline(false);
  await page.evaluate(async()=>{
   const base=new URL(document.querySelector('meta[name="gpu-base"]').content,location.href),id=document.querySelector('meta[name="gpu-release"]').content;
   const cache=await caches.open('c-foundry:'+base.href+':release-'+id);
   await cache.put(new URL('programs/tinydb.c',base),new Response('corrupt bytes'));
  });
  await offline.tap();await expect(page.locator('#download-update')).toHaveText('Repair offline copy',{timeout:120000});
  await badge(offline,'unavailable',/needs repair/i);
  await page.locator('#app-status-close').tap();await shot(page,'offline-repair-390-light');
  await offline.tap();await page.locator('#download-update').tap();await badge(offline,'ready',/current offline copy ready/i);
  await page.locator('#app-status-close').tap();
  // Exact current head: responsive light/dark header with both real ready states.
  for(const theme of themes)for(const width of widths){
   await page.setViewportSize({width,height:900});if(await page.locator('html').getAttribute('data-theme')!==theme)await page.locator('#theme').tap();
   await badge(runner,'ready','Code runner: ready');await badge(offline,'ready',/current offline copy ready/i);
   await layout(page,width,theme);await shot(page,`after-${width}-${theme}`);
  }
  // 640 CSS pixels is the effective viewport of a 1280 px window at 200% page zoom.
  await page.setViewportSize({width:640,height:900});await layout(page,640,'dark');await shot(page,'effective-200-percent-zoom-dark');
  // The badge itself is not an extra tab stop.
  await runner.focus();await page.keyboard.press('Tab');await expect(offline).toBeFocused();
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(evidence,'runner-transitions.json'),JSON.stringify(await page.evaluate(()=>window.headerTransitions),null,2)+'\n');
  console.log('PASS real runner startup, normal output, compile-error availability, actual running/cancel, restart, route changes; verified offline transfer pause/resume, fresh offline tab, corrupt copy/repair; one-line responsive labels, geometry, keyboard/touch and reduced motion');
 }finally{server.removeListener('request',handler);server.on('request',original);await context.close();}
 // Genuinely fail the compiler's HTTP fetch (not a mock status or successful run), then recover by serving the real asset.
 const broken=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:900}});
 try{
  await broken.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const block=route=>route.fulfill({status:503,body:'Compiler asset unavailable'});
  await broken.route('**/compiler/*.gz',block);
  const p=await broken.newPage();await p.goto(url+'#/chapter/first-program/1');
  await p.locator('#run-button').click();await expect(p.getByRole('alertdialog')).toBeVisible({timeout:120000});
  await p.keyboard.press('Escape');
  await badge(p.locator('#code-runner-open'),'unavailable','Code runner: unavailable');
  await expect(p.locator('#run-warning')).toContainText('compiler files could not be loaded');
  await shot(p,'genuine-runtime-failure-390-light');
  await shot(p,'runtime-failure-workbench','.coding-panel');
  await broken.unroute('**/compiler/*.gz',block);await p.locator('#run-button').click();
  await expect(p.locator('#engine-status')).toHaveText('Run finished',{timeout:120000});
  await badge(p.locator('#code-runner-open'),'ready','Code runner: ready');await shot(p,'recovered-390-light');
  console.log('PASS actual HTTP503 runtime failure, local recovery text, successful real compiler retry');
 }finally{await broken.close();}
 // A real constructor can synchronously reject before onerror exists. The
 // fixture changes only that browser API outcome, never a header status.
 const refused=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:900}});
 try{
  await refused.addInitScript(()=>{
   const NativeWorker=window.Worker;
   window.refuseCompilerWorker=true;
   window.Worker=new Proxy(NativeWorker,{construct(target,args){
    if(window.refuseCompilerWorker&&new URL(args[0],location.href).pathname.endsWith('/compiler/worker.js'))
     throw new DOMException('Browser refused the compiler worker (test fixture)','SecurityError');
    return Reflect.construct(target,args);
   }});
  });
  const assetRequests=[],errors=[];
  await refused.route('**/compiler/*.gz',route=>{assetRequests.push(route.request().url());return route.continue();});
  const p=await refused.newPage();p.on('pageerror',error=>errors.push(error.message));
  await p.goto(url+'#/chapter/first-program/1');
  const runner=p.locator('#code-runner-open'),editor=p.locator('#editor');
  const source='#include <stdio.h>\nint main(void){puts("constructor recovered");return 0;}';
  await editor.fill(source);
  await badge(runner,'neutral','Code runner: not initialised');
  await p.locator('#run-button').click();
  await expect(p.locator('#runner-intro')).toBeVisible();
  await p.locator('#runner-intro [data-back]').click();
  await expect(p.getByRole('alertdialog')).toBeVisible({timeout:120000});await p.keyboard.press('Escape');
  await badge(runner,'unavailable','Code runner: unavailable');
  await expect(p.locator('#run-warning')).toContainText('compiler files could not be loaded');
  await p.locator('#run-diagnostics summary').click();
  await expect(p.locator('#run-diagnostics pre')).toContainText('Browser refused the compiler worker');
  await expect(editor).toHaveValue(source);
  await expect(editor).not.toHaveJSProperty('readOnly',true);await expect(p.locator('#run-button')).toBeEnabled();
  assert.deepEqual(await p.evaluate(()=>({busy:cFoundryRunner.busy,boots:cFoundryRunner.boots})),{busy:false,boots:0});
  assert.deepEqual(assetRequests,[]);
  await shot(p,'constructor-refusal-390-light');
  await shot(p,'constructor-refusal-workbench','.coding-panel');
  // Permit the original constructor and actually load/run the compiler.
  await p.evaluate(()=>window.refuseCompilerWorker=false);await p.locator('#run-button').click();
  await expect(p.locator('#engine-status')).toHaveText('Run finished',{timeout:120000});
  await expect(p.locator('#output')).toContainText('constructor recovered');
  await badge(runner,'ready','Code runner: ready');assert.ok(assetRequests.length>0);
  await shot(p,'constructor-recovered-390-light');
  // The same synchronous rejection is recoverable from explicit Start runner.
  await runner.click();await p.locator('[data-stop]').click();await badge(runner,'neutral','Code runner: not initialised');
  await p.evaluate(()=>window.refuseCompilerWorker=true);await p.locator('[data-start]').click();
  await expect(p.getByRole('alertdialog')).toBeVisible({timeout:120000});await p.keyboard.press('Escape');
  await badge(runner,'unavailable','Code runner: unavailable');
  assert.equal(await p.evaluate(()=>cFoundryRunner.busy),false);
  await expect(p.locator('#output')).toContainText('constructor recovered');
  await p.evaluate(()=>window.refuseCompilerWorker=false);await runner.click();await p.locator('[data-start]').click();
  await badge(runner,'ready','Code runner: ready');await p.locator('#code-runner-dialog [data-close]').click();
  assert.deepEqual(errors,[]);
  console.log('PASS synchronous Worker constructor refusal from first-use Run and explicit Start: real unavailable/recovery path, no stuck action/assets, successful actual worker retries');
 }finally{await refused.close();}
 // A reachable cold source validation error must not claim a warm compiler.
 // Observe actual asset requests and real worker diagnostics, not status mocks.
 const cold=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:900}});
 try{
  await cold.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const assetRequests=[],errors=[];
  await cold.route('**/compiler/*.gz',route=>{assetRequests.push(route.request().url());return route.continue();});
  const p=await cold.newPage();p.on('pageerror',error=>errors.push(error.message));
  await p.goto(url+'#/chapter/first-program/1');
  const runner=p.locator('#code-runner-open'),editor=p.locator('#editor');
  const oversized='/*'+ 'x'.repeat(256*1024) +'*/\nint main(void){return 0;}';
  await editor.fill(oversized);await p.locator('#run-button').click();
  await expect(p.locator('#run-diagnostics')).toContainText('at most 256 KB each',{timeout:120000});
  await expect(p.locator('#run-warning')).toContainText('This attempt failed');
  await badge(runner,'neutral','Code runner: not initialised');
  await expect(p.getByRole('alertdialog')).toBeHidden();
  await expect(p.locator('#run-button')).toBeEnabled();
  assert.deepEqual(assetRequests,[]);
  assert.deepEqual(await p.evaluate(()=>({busy:cFoundryRunner.busy,boots:cFoundryRunner.boots})),{busy:false,boots:1});
  await shot(p,'cold-validation-neutral-390-light');await shot(p,'cold-validation-workbench','.coding-panel');
  await runner.click();await expect(p.locator('[data-start]')).toBeVisible();await p.locator('#code-runner-dialog [data-close]').click();
  // The first ordinary compile error occurs after real toolchain initialization.
  await editor.fill('int main(void) { syntax error }');await p.locator('#run-button').click();
  await expect(p.locator('#run-diagnostics')).toContainText('error:',{timeout:120000});
  await badge(runner,'ready','Code runner: ready');assert.ok(assetRequests.length>0);
  await expect(p.getByRole('alertdialog')).toBeHidden();
  await shot(p,'cold-first-compile-diagnostic-ready-390-light');
  await editor.fill('#include <stdio.h>\nint main(void){puts("cold validation recovered");return 0;}');
  await p.locator('#run-button').click();await expect(p.locator('#engine-status')).toHaveText('Run finished',{timeout:120000});
  await expect(p.locator('#output')).toContainText('cold validation recovered');
  await badge(runner,'ready','Code runner: ready');
  const warmedAssets=assetRequests.length;
  await editor.fill(oversized);await p.locator('#run-button').click();
  await expect(p.locator('#run-diagnostics')).toContainText('at most 256 KB each',{timeout:120000});
  // A warm worker stays ready even for the same ordinary validation rejection.
  await badge(runner,'ready','Code runner: ready');await expect(p.locator('#output')).toContainText('cold validation recovered');
  assert.equal(assetRequests.length,warmedAssets);
  assert.deepEqual(await p.evaluate(()=>({busy:cFoundryRunner.busy,boots:cFoundryRunner.boots})),{busy:false,boots:2});
  assert.deepEqual(errors,[]);
  console.log('PASS actual cold oversized editor source rejects before compiler assets and stays neutral; first real compile diagnostic and warm validation remain ready; valid retry reuses worker');
 }finally{await cold.close();}
 // Real browser page zoom, not only a smaller emulated viewport. Use an
 // isolated Chromium profile; this does not alter a maintainer's browser.
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'c-foundry-header-zoom-'));
 let zoom;
 try{
  zoom=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),viewport:null,args:['--window-size=1440,1000']});
  const p=zoom.pages()[0],settings=await zoom.newPage();
  await p.goto(url+'#/chapter/first-program/1');
  await settings.goto('chrome://settings/appearance');
  await settings.locator('#zoomLevel').selectOption({label:'200%'});
  await p.waitForFunction(()=>devicePixelRatio>=2);
  await p.bringToFront();await settings.close();
  const geometry=await p.evaluate(()=>({width:innerWidth,dpr:devicePixelRatio,scroll:document.documentElement.scrollWidth}));
  assert.deepEqual(geometry,{width:720,dpr:2,scroll:720});
  await p.locator('#code-runner-open').click();await p.locator('[data-start]').click();
  await badge(p.locator('#code-runner-open'),'ready','Code runner: ready');
  await p.locator('#code-runner-dialog [data-close]').click();
  for(const theme of themes){
   if(await p.locator('html').getAttribute('data-theme')!==theme)await p.locator('#theme').click();
   await layout(p,720,theme);
   const cdp=await zoom.newCDPSession(p);
   const {data}=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});
   fs.writeFileSync(path.join(evidence,`actual-200-percent-zoom-${theme}.png`),Buffer.from(data,'base64'));
   await cdp.detach();
  }
  fs.writeFileSync(path.join(evidence,'actual-200-percent-zoom.json'),JSON.stringify(geometry,null,2)+'\n');
  console.log('PASS actual Chromium 200% page zoom: 720 CSS px / DPR 2, both themes, no overflow, non-overlapping 44px targets');
 }finally{await zoom?.close();fs.rmSync(profile,{recursive:true,force:true});}
};
if(require.main===module)(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{await exports.runHeaderStatus(browser,url,server);}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
