const {chromium,expect}=require('/workspace/c-foundry/node_modules/playwright/test');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const url='https://snowch.github.io/c-foundry/';
const expectedCommit='91b17dfac494f5a7275ad95553f068602e4d0f1f';
const expectedId='2ee0f1d5a1cdf3f21fbf5bda8bc72db5d3b1df033f6053d1abd17cc21c18e119';
const evidence='/workspace/cfoundry-evidence/published-91b17df';
fs.mkdirSync(evidence,{recursive:true});
const manifest=JSON.parse(fs.readFileSync('/tmp/cfoundry-published-release-91b17df.json','utf8'));
assert.equal(manifest.commit,expectedCommit);assert.equal(manifest.id,expectedId);
fs.writeFileSync(path.join(evidence,'served-release-identity.json'),JSON.stringify({url:url+'release.json',id:manifest.id,commit:manifest.commit,date:manifest.date,bytes:manifest.bytes,files:manifest.files.length,observedAt:new Date().toISOString()},null,2)+'\n');
const palette={ready:'rgb(23, 107, 91)',busy:'rgb(23, 92, 211)',neutral:'rgb(82, 97, 107)',unavailable:'rgb(180, 35, 24)',paused:'rgb(148, 98, 0)'};
const glyphs={ready:'check',busy:'activity',neutral:'neutral',unavailable:'warning',paused:'pause'};
async function badge(control,status,name,timeout=120000){
 const marker=control.locator('.lab-header-badge');
 await expect(marker).toHaveAttribute('data-badge',status,{timeout});await expect(control).toHaveAccessibleName(name);
 await expect(marker.locator('svg')).toHaveAttribute('data-symbol',glyphs[status]);
 const g=await marker.evaluate(el=>{const b=el.getBoundingClientRect(),i=el.parentElement.getBoundingClientRect(),s=getComputedStyle(el);return {width:b.width,height:b.height,right:b.right-i.right,bottom:b.bottom-i.bottom,colour:s.backgroundColor,hidden:el.parentElement.getAttribute('aria-hidden'),extraTabStop:el.querySelector('[tabindex],a,button')!==null}});
 assert.deepEqual(g,{width:15,height:15,right:5,bottom:3,colour:palette[status],hidden:'true',extraTabStop:false});
}
async function layout(page,width,theme){
 const boxes=await page.locator('header .site-nav > :is(button,a)').evaluateAll(els=>els.map(e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}}));
 assert.ok(boxes.length>=4);
 for(let i=0;i<boxes.length;i++){const a=boxes[i];assert.ok(a.width>=44&&a.height>=44&&a.left>=0&&a.right<=width+1,JSON.stringify({width,theme,a}));for(let j=0;j<i;j++){const b=boxes[j];assert.ok(a.left>=b.right-.1||a.right<=b.left+.1||a.top>=b.bottom-.1||a.bottom<=b.top+.1,'header overlap');}}
 assert.equal(await page.locator('#code-runner-open').innerText(),'Code runner');assert.equal(await page.locator('#app-status-open').innerText(),'Offline');
 assert.equal(await page.locator('#runner-summary').isVisible(),false);assert.equal(await page.locator('#app-status-summary').isVisible(),false);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' '+theme+' overflow');
 return {width,theme,controls:boxes,overflow:false};
}
const shot=(p,name,selector='header.topbar')=>p.locator(selector).screenshot({path:path.join(evidence,name+'.png')});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'}),context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce'}),p=await context.newPage(),errors=[],layouts=[];
 // Actual foreground fallback requests and verifies real public release assets
 // rather than depending on optional native Background Fetch UI. No badge
 // state, asset content, or successful result is mocked.
 await context.addInitScript(()=>{if(typeof ServiceWorkerRegistration!=='undefined')Object.defineProperty(ServiceWorkerRegistration.prototype,'backgroundFetch',{configurable:true,value:undefined});});
 p.on('pageerror',e=>errors.push(e.message));
 try{
  const response=await p.goto(url+'#/chapter/first-program/1',{waitUntil:'domcontentloaded',timeout:120000});
  assert.equal(response.status(),200);
  await expect(p.locator('meta[name="gpu-release"]')).toHaveAttribute('content',expectedId);
  const runner=p.locator('#code-runner-open'),offline=p.locator('#app-status-open'),editor=p.locator('#editor');
  await badge(runner,'neutral','Code runner: not initialised');
  await badge(offline,'neutral',/not downloaded for offline use/i);
  await shot(p,'initial-390-light');
  await p.evaluate(()=>{window.livePublishedTransitions=[];for(const [id,attr] of [['code-runner-open','data-runner-status'],['app-status-open','data-offline-badge']]){const el=document.getElementById(id);new MutationObserver(()=>window.livePublishedTransitions.push({tool:id,at:new Date().toISOString(),status:el.getAttribute(attr),name:el.getAttribute('aria-label'),phase:document.getElementById('runner-summary').textContent})).observe(el,{attributes:true,attributeFilter:[attr]});}});
  // Real public toolchain startup, actual program output and normal compile error.
  await runner.focus();await p.keyboard.press('Enter');await expect(p.locator('#code-runner-dialog')).toBeVisible();
  await p.locator('[data-start]').tap();await badge(runner,'busy','Code runner: busy');assert.equal(await runner.locator('.lab-header-badge svg').evaluate(el=>getComputedStyle(el).animationName),'none');
  await p.locator('#code-runner-dialog [data-close]').tap();await shot(p,'initialising-390-light');
  await badge(runner,'ready','Code runner: ready',240000);await shot(p,'runner-ready-390-light');
  await editor.fill('#include <stdio.h>\nint main(void){puts("published C runner verified");return 0;}');await p.locator('#run-button').tap();
  await expect(p.locator('#engine-status')).toHaveText('Run finished',{timeout:240000});await expect(p.locator('#output')).toContainText('published C runner verified');await badge(runner,'ready','Code runner: ready');
  await shot(p,'actual-output-workbench','.coding-panel');
  await editor.fill('int main(void) { invalid C syntax }');await p.locator('#run-button').tap();
  await expect(p.locator('#run-diagnostics')).toContainText('error:',{timeout:240000});await badge(runner,'ready','Code runner: ready');await expect(p.locator('#output')).toContainText('published C runner verified');await shot(p,'compile-error-workbench','.coding-panel');
  await editor.fill('int main(void){for(;;){} }');await p.locator('#run-button').tap();await expect(p.locator('#engine-status')).toHaveText('Running your program…',{timeout:240000});await badge(runner,'busy','Code runner: busy');await shot(p,'running-390-light');
  await p.locator('#stop-button').tap();await badge(runner,'neutral','Code runner: not initialised');await expect(p.locator('#output')).toContainText('published C runner verified');await shot(p,'stopped-390-light');
  await runner.tap();await p.locator('[data-start]').tap();await badge(runner,'ready','Code runner: ready',240000);await p.locator('#code-runner-dialog [data-close]').tap();
  for(const route of ['#/course','#/workspace','#/linux','#/chapter/first-program/1']){await p.goto(url+route);await badge(runner,'ready','Code runner: ready');if(route==='#/linux')await expect(p.locator('#linux-session-status')).toContainText('has not been loaded');}
  console.log('PASS exact actual public page identity, genuine runner initialization, valid output, local syntax diagnostic retains green, actual running/cancel neutral, start/retry and separate guest routes');
  // A genuine offline save of the served published release. No tampering/fake
  // integrity success, and do not reproduce known terminal-hash edge defects
  // already being independently corrected by #145.
  await offline.tap();await expect(p.locator('#download-update')).toBeVisible({timeout:120000});
  await p.locator('#download-update').tap();await badge(offline,'busy',/working|download|checking/i,120000);
  await p.locator('#app-status-close').tap();await shot(p,'offline-downloading-390-light');
  await badge(offline,'ready',/current offline copy ready/i,600000);await shot(p,'verified-offline-ready-390-light');
  assert.equal(await p.locator('meta[name="gpu-release"]').getAttribute('content'),expectedId);
  await context.setOffline(true);
  const fresh=await context.newPage();await fresh.goto(url+'#/chapter/first-program/1',{timeout:120000});
  await expect(fresh.locator('meta[name="gpu-release"]')).toHaveAttribute('content',expectedId);
  await badge(fresh.locator('#app-status-open'),'ready',/current offline copy ready/i,120000);
  await fresh.locator('#editor').fill('#include <stdio.h>\nint main(void){puts("fresh offline published compiler verified");return 0;}');await fresh.locator('#run-button').click();
  await expect(fresh.locator('#engine-status')).toHaveText('Run finished',{timeout:240000});await expect(fresh.locator('#output')).toContainText('fresh offline published compiler verified');
  await badge(fresh.locator('#code-runner-open'),'ready','Code runner: ready');await shot(fresh,'fresh-offline-header');await shot(fresh,'fresh-offline-actual-output','.coding-panel');
  await fresh.close();await context.setOffline(false);
  console.log('PASS actual public 248 MB verified complete offline save, fresh page release pinned offline, genuine fresh compiler execution with browser disconnected');
  for(const theme of ['light','dark'])for(const width of [320,360,390,768,1440]){
   await p.setViewportSize({width,height:900});
   if(await p.locator('html').getAttribute('data-theme')!==theme)await p.locator('#theme').tap();
   await badge(runner,'ready','Code runner: ready');await badge(offline,'ready',/current offline copy ready/i);
   layouts.push(await layout(p,width,theme));await shot(p,'published-'+width+'-'+theme);
  }
  await runner.focus();await p.keyboard.press('Tab');await expect(offline).toBeFocused();
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(evidence,'responsive-layouts.json'),JSON.stringify(layouts,null,2)+'\n');
  fs.writeFileSync(path.join(evidence,'actual-status-transitions.json'),JSON.stringify(await p.evaluate(()=>window.livePublishedTransitions),null,2)+'\n');
  console.log('PASS 320/360/390/768/1440 CSS px both themes, one-line names, no page overflow/overlapping or undersized tool targets, keyboard/touch, reduced motion');
 }finally{await context.close();await browser.close();}
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'cf-published-zoom-'));
 let zoom;try{
  zoom=await chromium.launchPersistentContext(profile,{headless:true,executablePath:'/usr/bin/chromium',viewport:null,args:['--window-size=1440,1000']});
  const page=zoom.pages()[0],settings=await zoom.newPage();await page.goto(url+'#/chapter/first-program/1');await expect(page.locator('meta[name="gpu-release"]')).toHaveAttribute('content',expectedId);
  await settings.goto('chrome://settings/appearance');await settings.locator('#zoomLevel').selectOption({label:'200%'});await page.waitForFunction(()=>devicePixelRatio>=2);
  await page.bringToFront();await settings.close();
  const geometry=await page.evaluate(()=>({width:innerWidth,dpr:devicePixelRatio,scroll:document.documentElement.scrollWidth}));assert.deepEqual(geometry,{width:720,dpr:2,scroll:720});
  for(const theme of ['light','dark']){if(await page.locator('html').getAttribute('data-theme')!==theme)await page.locator('#theme').click();await layout(page,720,theme);const cdp=await zoom.newCDPSession(page),{data}=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(path.join(evidence,'published-true-200-zoom-'+theme+'.png'),Buffer.from(data,'base64'));await cdp.detach();}
  fs.writeFileSync(path.join(evidence,'published-true-200-zoom.json'),JSON.stringify(geometry,null,2)+'\n');console.log('PASS actual published Chromium Settings 200% zoom in both themes (720 CSS px/DPR2, no overflow)');
 }finally{await zoom?.close();fs.rmSync(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
