// Focused real-browser test. Run against a separately built source-only fixture
// with P12_SITE or normal .build/site; no guest boot or simulator invocation.
const { chromium, expect } = require('playwright/test');
const assert=require('node:assert/strict'),fs=require('node:fs');
const {start}=require('./server.cjs');
(async()=>{
 const {server,url}=await start({root:process.env.P12_SITE||'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try {
 const c=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,acceptDownloads:true});
 await c.addInitScript(()=>{try{localStorage.setItem('c-foundry:runner-intro:1','1')}catch{};if(typeof ServiceWorkerRegistration!=='undefined')Object.defineProperty(ServiceWorkerRegistration.prototype,'backgroundFetch',{configurable:true,value:undefined})});
 const errors=[]; c.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
 const home=await c.newPage();await home.goto(url+'#/course');
 const link=home.getByRole('link',{name:'Open optional Part 12 (new tab)'});
 await expect(link).toBeVisible(); await expect(link).toHaveAttribute('target','_blank');
 const launch=c.waitForEvent('page');await link.focus();await link.press('Enter');const p=await launch;
 await p.waitForLoadState('load');await expect(p.getByRole('heading',{name:'CPU/GPU computing and TinyDB',exact:true})).toBeVisible();assert.ok(p.url().includes('/part12.html'));
 await expect(p.locator('#theme')).toBeEnabled();
 for(const width of [320,390,820,1440]) {
   await p.setViewportSize({width,height:844});
   for(const theme of ['light','dark']){
     if(await p.evaluate(()=>document.documentElement.dataset.theme)!==theme)await p.locator('#theme').click();
     assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),theme);
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width+' '+theme);
   }
 }
 console.log('PASS actual root document navigate, light/dark 320/390/820/1440');
 const editors=p.locator('.part12-editor');assert.equal(await editors.count(),4);
 const vector=editors.nth(0);const original=await vector.locator('textarea').inputValue();const edit=original.replace('n = 5','n = 3')+'/* UTF-8 π */\n';
 await vector.locator('textarea').fill(edit);
 const dl=p.waitForEvent('download');await vector.getByRole('button',{name:'Download current C'}).focus();await p.keyboard.press('Enter');
 const d=await dl, downloaded=await d.path();assert.equal(fs.readFileSync(downloaded,'utf8'),edit);
 assert.equal(d.suggestedFilename(),'gpu-vector.c');
 await p.reload();await expect(vector.locator('textarea')).toHaveValue(edit);console.log('PASS current exact UTF-8 download and tab reload draft');
 const wp=c.waitForEvent('page');await vector.getByRole('link',{name:'Command workspace (new tab)'}).click();const work=await wp;await work.waitForLoadState('load');
 await expect(work.getByRole('heading',{name:'Command workspace',exact:true})).toBeVisible();
 await work.locator('#ws-import').setInputFiles({name:'gpu-vector.c',mimeType:'text/plain',buffer:fs.readFileSync(downloaded)});
 await expect(work.locator('#ws-files')).toContainText('gpu-vector.c');
 await work.locator('#ws-command').fill('cc gpu-vector.c -o gpu-vector');await work.locator('#ws-run').click();await expect(work.locator('#ws-status')).toContainText('Built gpu-vector',{timeout:120000});
 await work.locator('#ws-command').fill('./gpu-vector');await work.locator('#ws-run').click();await expect(work.locator('#ws-status')).toContainText('Exited with status 0',{timeout:120000});
 await expect(work.locator('#ws-output')).toContainText('vector: 6 10 8');await expect(work.locator('#ws-output')).toContainText('count=3 sum=24');
 console.log('PASS actual exported edited vector compiled and executed in real C/Wasm workspace');
 async function workspaceRun(page,command,status){
   await page.locator('#ws-command').fill(command);await page.locator('#ws-run').click();
   await expect(page.locator('#ws-status')).toContainText(status,{timeout:120000});
 }
 for(const [name,change,expected] of [
   ['gpu-filter.c',source=>source.replace('lo = 80, hi = 90','lo = 79, hi = 85'),'count=4 sum=324 min=79 max=85 present=1'],
   ['gpu-groups.c',source=>source.replace('90, 20, 90','90, 88, 90'),'count=7 sum=613 min=80 max=100 present=1'],
   ['gpu-join.c',source=>source.replace('20,0,90,100','88,0,90,100'),'pairs=10'],
 ]){
   const box=p.locator('[data-filename="'+name+'"]'),src=box.locator('textarea');
   const draft=change(await src.inputValue());await src.fill(draft);
   const promise=p.waitForEvent('download');await box.locator('[data-export]').click();
   const data=fs.readFileSync(await(await promise).path());assert.equal(data.toString('utf8'),draft);
   await work.locator('#ws-import').setInputFiles({name,mimeType:'text/plain',buffer:data});
   await expect(work.locator('#ws-files')).toContainText(name);
   const exe=name.slice(0,-2);
   await workspaceRun(work,'cc '+name+' -o '+exe,'Built '+exe);
   await workspaceRun(work,'./'+exe,'Exited with status 0');
   await expect(work.locator('#ws-output')).toContainText(expected);
 }
 console.log('PASS all four actual downloaded edited C workbooks imported, locally compiled and independently checked');

 await home.goto(url+'#/course/contents');
 // Compare the actual core title search independently against the 312
 // ready C readings, including a wide query. Optional entries never enter it.
 async function verifyCoreSearch(query,optionalCount) {
   await home.locator('#contents-search').fill(query);
   await expect(home.locator('#contents-search')).toBeFocused();
   const expected=await home.evaluate(q=>COURSE.parts.flatMap((_,part)=>COURSE.chapters.filter(c=>c.part===part&&c.status==='ready').flatMap(c=>c.topics.filter(t=>t.title.toLowerCase().includes(q.toLowerCase())).map(t=>[t.title,'#/chapter/'+c.id+'/'+t.id]))),query);
   const actual=await home.locator('#contents-results > a').evaluateAll(links=>links.map(a=>[a.querySelector('span').textContent,a.getAttribute('href')]));
   assert.deepEqual(actual,expected);
   await expect(home.locator('#contents-results > [role=status]')).toHaveText(expected.length+' matching lessons');
   await expect(home.locator('#contents-results a[data-part12-link]')).toHaveCount(optionalCount);
   if(optionalCount)await expect(home.getByRole('region',{name:'Optional GPU search results'}).getByRole('status')).toHaveText(optionalCount+' matching optional GPU subjects');
 }
 await verifyCoreSearch('pointer',0);await verifyCoreSearch('join',0);await verifyCoreSearch('c',0);
 await verifyCoreSearch('GPU',7);await verifyCoreSearch('no-such-topic-zzzz',0);
 // All seven actual displayed names must be discoverable as pasted titles,
 // including plain "Grouped aggregation" and an unprefixed equijoin title.
 for(const [anchor,title] of [
   ['','Optional Part 12: CPU/GPU computing and TinyDB'],
   ['execution','CPU scalar, SIMD and GPU'],
   ['transfer','Data transfer, fixed-width buffers and bounds'],
   ['filter','Filter and reduction on owned columns'],
   ['group','Grouped aggregation'],
   ['join','Match all equal pairs'],
   ['evidence','External simulator evidence and WebGPU/WGSL limits'],
 ]){
   await verifyCoreSearch(title,1);
   const subject=home.locator('#contents-results a[data-part12-link]');
   await expect(subject.locator('span')).toHaveText(title);
   const destination=new URL(await subject.getAttribute('href'));
   assert.equal(destination.hash,anchor?'#'+anchor:'');
   assert.equal(destination.pathname,new URL('part12.html',url).pathname);
   assert.equal(destination.searchParams.get('gpu-release'),await home.locator('meta[name="gpu-release"]').getAttribute('content'));
 }
 await verifyCoreSearch('aggregation',0);await verifyCoreSearch('equal pairs',0);
 console.log('PASS all seven exact displayed optional titles, core independently unchanged and ordinary title fragments not broadened');
 await verifyCoreSearch('gpu'+' '.repeat(125)+'join',0);
 await verifyCoreSearch('gpu '.repeat(13).trim(),0);
 await verifyCoreSearch('gpgpu-sim cuda',2);
 // A shared owner URL restores the precise query independently of the new
 // optional document. The target is a release-pinned, same-origin new tab.
 assert.equal(new URLSearchParams(new URL(home.url()).hash.split('?')[1]).get('q'),'gpgpu-sim cuda');
 await home.reload();await expect(home.locator('#contents-search')).toHaveValue('gpgpu-sim cuda');
 const result=home.locator('#contents-results a[data-part12-link]').filter({hasText:'Optional Part 12: CPU/GPU computing and TinyDB'});await expect(result).toHaveCount(1);await expect(result).toBeVisible();await expect(result).toHaveAttribute('target','_blank');
 const release=await home.locator('meta[name="gpu-release"]').getAttribute('content');
 const rootDestination=new URL(await result.getAttribute('href'));
 assert.equal(rootDestination.pathname,new URL('part12.html',url).pathname);
 assert.equal(rootDestination.searchParams.get('gpu-release'),release);
 assert.equal(rootDestination.hash,'');
 await expect(result).toHaveAttribute('rel','noopener noreferrer');
 const ownerUrl=home.url(),rootOpening=c.waitForEvent('page');await result.focus();await result.press('Enter');const rootPage=await rootOpening;await rootPage.waitForLoadState('load');
 await expect(rootPage.getByRole('heading',{name:'CPU/GPU computing and TinyDB',exact:true})).toBeVisible();assert.equal(home.url(),ownerUrl);await rootPage.close();
 console.log('PASS unchanged title-only core search, separate bounded optional search counts, restored q route and root popup preserves owner');
 const coreMarks=await home.evaluate(()=>({reading:lessonCompletion.total(),practice:practiceCompletion.total()}));
 const subjects=[
   ['heterogeneous computing','execution','CPU scalar, SIMD and GPU'],
   ['GPU transfer layout','transfer','Data transfer, fixed-width buffers and bounds'],
   ['GPU filter reduction','filter','Filter and reduction on owned columns'],
   ['GPU grouped aggregation','group','Grouped aggregation'],
   ['GPU join','join','Match all equal pairs'],
   ['WebGPU','evidence','External simulator evidence and WebGPU/WGSL limits'],
   ['WGSL','evidence','External simulator evidence and WebGPU/WGSL limits'],
 ];
 async function openSubject(page,query,anchor,title,method='keyboard'){
   await page.locator('#contents-search').fill(query);
   const subject=page.locator('#contents-results a[data-part12-link]').filter({hasText:title});
   await expect(subject).toHaveCount(1);await expect(subject).toBeVisible();
   await expect(subject).toHaveAttribute('target','_blank');await expect(subject).toHaveAttribute('rel','noopener noreferrer');
   const destination=new URL(await subject.getAttribute('href'));
   assert.equal(destination.pathname,new URL('part12.html',url).pathname);
   assert.equal(destination.searchParams.get('gpu-release'),release);
   assert.equal(destination.hash,'#'+anchor);
   if(anchor==='evidence')await expect(subject).toContainText('WebGPU/WGSL not verified');
   const oldOwner=page.url();
   const newTab=c.waitForEvent('page');
   if(method==='touch')await subject.tap();else {await subject.focus();await subject.press('Enter');}
   const chapter=await newTab;await chapter.waitForLoadState('load');
   await expect(chapter).toHaveURL(new RegExp('/part12\\.html#'+anchor+'$'));
   const heading=chapter.locator('#'+anchor+' > h2');
   await expect(heading).toHaveText(title);await expect(heading).toBeInViewport();
   assert.equal(page.url(),oldOwner);
   return chapter;
 }
 for(const [i,[query,anchor,title]] of subjects.entries()){
   const chapter=await openSubject(home,query,anchor,title,i===3?'touch':'keyboard');
   await chapter.close();
 }
 assert.deepEqual(await home.evaluate(()=>({reading:lessonCompletion.total(),practice:practiceCompletion.total()})),coreMarks);
 console.log('PASS actual seven optional subject queries, exact release-pinned chapter anchors, keyboard/touch new tabs and unsupported WebGPU/WGSL label');
 assert.ok(await home.locator('.contents-cover').innerText().then(t=>t.includes('11 parts')&&t.includes('78 chapters')&&t.includes('312 lessons')));
 console.log('PASS optional GPU search and unchanged 11 core parts/78 chapters/312 readings');
 await p.locator('#app-status-open').click();await expect(p.locator('#download-update')).toBeVisible({timeout:120000});await p.locator('#download-update').click();await expect(p.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});await p.locator('#app-status-close').click();
 await c.setOffline(true);const q=await c.newPage();await q.goto(url+'#/course/contents');
 for(const [query,anchor,title] of subjects.filter(x=>x[1]!=='filter')){
   const chapter=await openSubject(q,query,anchor,title);await chapter.close();
 }
 const offlineTitle=await openSubject(q,'Grouped aggregation','group','Grouped aggregation');await offlineTitle.close();
 const offline=await openSubject(q,'GPU filter reduction','filter','Filter and reduction on owned columns');await expect(offline.getByRole('heading',{name:'CPU/GPU computing and TinyDB',exact:true})).toBeVisible();await expect(offline.locator('.part12-editor')).toHaveCount(4);
 await expect(offline.locator('#theme')).toBeEnabled();
 const offEdit=offline.locator('#gpu-filter-code');await expect(offEdit).toContainText('#include');
 const off=(await offEdit.inputValue()).replace('30, 10, 50, 20, 40, 60, 70, 80, 90','30, 10, 50, 20, 40, 60, 70, 80, 90, 100, 110, 120, 130').replace('90, 20, 90, 0, 100, 80, 79, 85, 80','90, 20, 90, 0, 100, 80, 79, 85, 80, 0, 0, 0, 88');
 await offEdit.fill(off);const dd=offline.waitForEvent('download');await offline.locator('[data-filename="gpu-filter.c"] [data-export]').click();assert.equal(fs.readFileSync(await(await dd).path(),'utf8'),off);
 console.log('PASS verified saved course fixture: fresh offline subject searches, exact chapter anchor links and edited 13-row source export');
 const offBytes=fs.readFileSync(await(await dd).path());
 const newWorkspace=c.waitForEvent('page');await offline.locator('[data-filename="gpu-filter.c"] [data-course-route="/workspace"]').click();const offWork=await newWorkspace;await expect(offWork.getByRole('heading',{name:'Command workspace',exact:true})).toBeVisible();
 await offWork.locator('#ws-import').setInputFiles({name:'p12-offline-filter.c',mimeType:'text/plain',buffer:offBytes});
 await expect(offWork.locator('#ws-files')).toContainText('p12-offline-filter.c');
 await workspaceRun(offWork,'cc p12-offline-filter.c -o p12-offline-filter','Built p12-offline-filter');
 await workspaceRun(offWork,'./p12-offline-filter','Exited with status 0');
 await expect(offWork.locator('#ws-output')).toContainText('IDs: 30 50 60 80 90 130\nmasks: 5 10 1 1\ncount=6 sum=513 min=80 max=90 present=1');
 assert.equal(await offWork.evaluate(()=>navigator.onLine),false);
 console.log('PASS fresh offline workspace actual edited 13-row C filter build/run including fourth live batch after verified course save');

 assert.deepEqual(errors,[]);console.log('PASS no page script errors');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
