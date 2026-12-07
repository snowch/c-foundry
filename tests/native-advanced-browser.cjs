// Actual Chromium source-only all43 route, anchor, draft, download and saved
// offline checks. No guest result or startup is simulated.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),cases=require('./native-advanced-cases.cjs');
for(const module of ['native-ne3-routes.js','native-ne5-routes.js','native-ne6-routes.js','native-ne7-routes.js'])require('../dist/'+module);
const data={3:globalThis.nativeNE3Routes.routes,4:require('../dist/native-editor-ne4.js'),5:globalThis.nativeNE5Routes.routes,6:globalThis.nativeNE6Routes.routes,7:globalThis.nativeNE7Routes.routes};
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  // Network fault controls are intentionally independent of the real
  // offline context: a controlling service worker could otherwise satisfy
  // a retry from saved assets and mask a deliberately wrong response.
  const control=await browser.newContext({viewport:{width:390,height:850},hasTouch:true,serviceWorkers:'block'}),controlPage=await control.newPage();
  const controlPanel=controlPage.locator('[data-native-pilot]'),controlRun=controlPanel.locator('[data-native-run="current"]'),controlRetry=controlPanel.locator('[data-native-source-retry]');
  let aborts=0,mismatches=0,valid=0;
  await controlPage.route('**/assets/native-example-cases.json',r=>{aborts++;return r.abort();});
  await controlPage.goto(url+'#/chapter/'+cases[0].route);
  await expect(controlRetry).toBeVisible();await expect(controlRun).toBeDisabled();assert.equal(aborts,1);
  await controlPage.unroute('**/assets/native-example-cases.json');
  const wrong=JSON.parse(fs.readFileSync('native/examples/tests.json'));wrong[cases[0].id][0].flags=['-lm'];
  await controlPage.route('**/assets/native-example-cases.json',r=>{mismatches++;return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(wrong)});});
  await controlRetry.click();await expect(controlRetry).toBeVisible();await expect(controlRun).toBeDisabled();
  await expect(controlPanel.locator('[data-native-status]')).toContainText('manifest differs');assert.equal(mismatches,1);
  await controlPage.unroute('**/assets/native-example-cases.json');
  await controlPage.route('**/assets/native-example-cases.json',r=>{valid++;return r.continue();});
  await controlRetry.click();await expect(controlRun).toBeEnabled({timeout:30000});assert.equal(valid,1);
  await expect(controlPage.locator('#linux-terminal iframe')).toHaveCount(0);await control.close();
  console.log('PASS independently intercepted actual manifest abort, wrong flags and valid retry with service workers blocked; no guest');
  // Separate real, service-worker-enabled context for genuine saved offline.
  const context=await browser.newContext({viewport:{width:390,height:850},hasTouch:true,acceptDownloads:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const panel=page.locator('[data-native-pilot]'),editor=panel.locator('textarea'),run=panel.locator('[data-native-run="current"]'),step=panel.locator('[data-native-step]');
  const drafts=new Map();let anchors=0;
  for(const c of cases){
   const path='native/examples/'+c.id+'/'+c.file,original=fs.readFileSync(path,'utf8'),d=data[c.pkg][c.id];
   await page.goto(url+'#/chapter/'+c.route);await expect(editor).toHaveValue(original);await expect(run).toBeEnabled();await expect(panel.locator('label[for="native-pilot-source"]')).toHaveText('Editable '+c.file);
   await expect(panel.locator('[data-native-step]')).toBeEnabled();
   for(const [variant,entries] of [['primary',d.edits],['separate',d.separate||[]]])for(const [i,e] of entries.entries()){
    await step.selectOption(variant+':'+i);await panel.locator('[data-native-locate]').click();
    const expected=c.pkg===4?e.selection:e.anchor;
    assert.equal(await editor.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),expected,c.route+' '+variant+' '+i);
    assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'native-pilot-source');anchors++;
   }
   await expect(panel.locator('[data-native-line]')).toContainText('Focus the source editor');
   for(const width of [320,390,768,820,1440]){
    await page.setViewportSize({width,height:850});
    assert.ok(await panel.evaluate(el=>el.getBoundingClientRect().width<=innerWidth),c.route+' width '+width);
    assert.ok(await run.evaluate(el=>el.getBoundingClientRect().height>=44));assert.ok(await step.evaluate(el=>el.getBoundingClientRect().height>=44));
   }
   await page.setViewportSize({width:390,height:850});
   let changed=original;for(const e of c.variants[1].edits)changed=changed.replace(e.from,e.to);
   await editor.fill(changed);await expect(panel.locator('[data-native-draft]')).toContainText('Draft saved');
   const dl=page.waitForEvent('download');await panel.locator('[data-native-download]').click();const actual=await dl;
   assert.equal(actual.suggestedFilename(),path.replaceAll('/','__'));assert.equal(fs.readFileSync(await actual.path(),'utf8'),changed);
   assert.equal(await page.evaluate(async p=>(await browserLinux.pilotSource(p)).draft,path),changed);
   drafts.set(path,changed);
   if(c.pkg>=6){await expect(panel.getByRole('link',{name:'Actual learner checkpoint'})).toHaveCount(1);await expect(panel).toContainText(d.learnerFile);}
   await expect(page.locator('#linux-terminal iframe')).toHaveCount(0);
   console.log('PASS actual source-only NE'+c.pkg+' '+c.route+' verified registry, manual anchors, shared draft/download and viewport controls');
  }
  assert.equal(anchors,54);
  const enrolled=await page.evaluate(()=>{
   const ids=[];for(const chapter of COURSE.chapters)for(const topic of chapter.topics){if(chapter.status==='ready'&&authoredLessons.render(chapter,topic).includes('data-native-pilot='))ids.push(chapter.id+'/'+topic.id);}return ids.sort();
  });
  const prior=['files-bytes/1','typed-transactions/2','reliability/1',...require('./native-rollout-cases.json').map(c=>c.route),...require('./native-ne2-cases.json').map(c=>c.route)];
  assert.deepEqual(enrolled,[...prior,...cases.map(c=>c.route)].sort());
  for(const route of ['multi-client/2','isolation/2','isolation/3','files-bytes/7','ship/8'])assert.ok(!enrolled.includes(route));
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:180000});await page.locator('#app-status-close').click();
  await context.setOffline(true);await page.reload();
  for(const c of cases){await page.goto(url+'#/chapter/'+c.route);await expect(editor).toHaveValue(drafts.get('native/examples/'+c.id+'/'+c.file));await expect(run).toBeEnabled({timeout:30000});await expect(page.locator('#linux-terminal iframe')).toHaveCount(0);}
  assert.deepEqual(errors,[]);console.log('PASS exact63 enrollment, all43 fresh saved offline source/manifest/drafts and54 manual anchors; no guest execution');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
