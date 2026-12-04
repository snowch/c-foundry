const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
exports.checkCourseSearch=async function(browser,url){
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),other=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
 try{
  await page.goto(url+'#/chapter/first-program/6');
  const draft='// search must preserve my draft\nint main(void){return 0;}';
  await page.locator('#editor').fill(draft);
  const trigger=page.locator('#course-menu-button'),panel=page.locator('#course-contents'),search=panel.locator('#course-search-input'),clear=panel.locator('#course-search-clear'),results=panel.locator('#course-search-results'),browse=panel.locator('#course-outline-browse'),status=panel.locator('#course-search-status');
  const destinations=()=>results.locator('.course-search-destination').evaluateAll(els=>els.map(e=>e.getAttribute('href')));
  const expectedPointer=['#/chapter/pointers','#/chapter/pointers/3','#/architecture/stride','#/chapter/structured-data/3','#/architecture/layout'].sort();
  const expectedMask=['#/chapter/execution/2','#/architecture/simd','#/chapter/simd-memory','#/chapter/simd-memory/2','#/chapter/simd-selection','#/chapter/simd-selection/1','#/chapter/simd-selection/2'].sort();
  await trigger.focus();await page.keyboard.press('Enter');await expect(search).toBeFocused();
  await expect(search).toHaveAccessibleName('Find a concept or lesson');
  await expect(browse).toBeVisible();await expect(results).toBeHidden();
  await search.fill('Pointer stride');const pointerOrder=await destinations();assert.deepEqual([...pointerOrder].sort(),expectedPointer);await expect(status).toHaveText('5 matches');
  // Duplicate terms must not multiply matching work or change result order.
  await search.fill('pointer stride pointer stride pointer stride');assert.deepEqual(await destinations(),pointerOrder);
  await expect(search).toHaveAttribute('maxlength','120');
  const oversized='pointer stride '.repeat(150);
  await context.grantPermissions(['clipboard-read','clipboard-write']);await page.bringToFront();
  await page.evaluate(text=>navigator.clipboard.writeText(text),oversized);
  await search.focus();await page.keyboard.press('Control+a');await page.keyboard.press('Control+v');
  await expect.poll(async()=>(await search.inputValue()).length).toBe(120);
  await expect(status).toContainText('Search limited to 120 characters');assert.deepEqual(await destinations(),pointerOrder);
  // Programmatically supplied values also obey the same cap.
  await search.evaluate((input,text)=>{input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));},oversized);
  await expect.poll(async()=>(await search.inputValue()).length).toBe(120);assert.deepEqual(await destinations(),pointerOrder);
  await search.fill('one two three four five six seven eight nine ten eleven twelve thirteen');
  await expect(status).toContainText('Use up to 12 different words');await expect(results.locator('li')).toHaveCount(0);
  await search.fill('Pointer stride');
  console.log('PASS literal pointer-stride results');await expect(browse).toBeHidden();await expect(results.locator('li:has(> a.course-search-destination[href="#/architecture/stride"]) .course-search-prep a')).toHaveAttribute('href','#/chapter/pointers/3');
  // Live cross-tab reading marks must not replace the active search/focus.
  await other.goto(url+'#/chapter/pointers/3');await other.locator('[data-lesson-complete]').check();
  await expect(search).toHaveValue('Pointer stride');await expect(search).toBeFocused();assert.deepEqual((await destinations()).sort(),expectedPointer);
  await search.fill('predicate MASK');assert.deepEqual((await destinations()).sort(),expectedMask);
  await search.fill('recovery');for(const href of ['#/chapter/recovery','#/chapter/recovery/5','#/capstone/tinydb-checkpoint-seven'])assert.ok((await destinations()).includes(href),href);
  await search.fill('printF documentation');assert.ok((await destinations()).includes('#/chapter/first-program/6'));
  await search.fill('c');await expect(status).toContainText('Showing 20 of');await expect(results.locator('li')).toHaveCount(20);assert.equal(new Set(await destinations()).size,20);
  await search.fill('no-such-concept-zzzz');await expect(status).toContainText('No matching topics');await expect(results.locator('li')).toHaveCount(0);await page.keyboard.press('Enter');await expect(search).toBeFocused();
  console.log('PASS cross-tab, synonym and no-result checks');await clear.tap();await expect(search).toBeFocused();await expect(search).toHaveValue('');await expect(browse).toBeVisible();await expect(results).toBeHidden();
  for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
   await page.setViewportSize({width,height:800});
   // Toggle from the header only, preserving the current route and draft.
   if(await page.locator('html').getAttribute('data-theme')!==theme)await page.locator('#theme').tap();
   await search.fill('pointer stride');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' '+theme);
   for(const item of [search,clear,results.locator('.course-search-destination').first()]){
    await item.scrollIntoViewIfNeeded();const b=await item.boundingBox();assert.ok(b&&b.width>=44&&b.height>=44&&b.x>=0&&b.x+b.width<=width+1,JSON.stringify(b));
   }
  }
  console.log('PASS responsive concept search');await search.focus();await page.keyboard.press('Enter');await expect(results.locator('.course-search-destination').first()).toBeFocused();
  const target=await results.locator('.course-search-destination').first().getAttribute('href');
  await page.keyboard.press('Enter');await expect(page).toHaveURL(new RegExp(target.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$'));
  await expect(panel).toBeHidden();await expect(trigger).toHaveAttribute('aria-expanded','false');await expect(page.locator('main>section:not([hidden]) h1:visible').first()).toBeFocused();
  await trigger.tap();await expect(search).toHaveValue('');await expect(browse).toBeVisible();
  await search.fill('predicate mask');await page.keyboard.press('Escape');await expect(panel).toBeHidden();await expect(trigger).toBeFocused();
  // Existing release shell is cached by its service worker; this checks local
  // route discovery with origin disabled, not a complete Linux download.
  await page.goto(url+'#/chapter/first-program/6');await expect(page.locator('#editor')).toHaveValue(draft);
  console.log('PASS keyboard route, Escape and draft retrieval');await page.evaluate(()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Service worker not ready')),30000))]));await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(page.locator('#editor')).toHaveValue(draft);
  await trigger.tap();await search.fill('predicate mask');
  await results.locator('.course-search-destination[href="#/chapter/simd-memory/2"]').tap();
  await expect(page).toHaveURL(/#\/chapter\/simd-memory\/2$/);await expect(page.locator('main>section:not([hidden]) h1:visible').first()).toContainText('Predicate masks');
  await expect(page.locator('[data-lesson-complete]')).not.toBeChecked();
  await context.setOffline(false);await page.goto(url+'#/chapter/first-program/6');await expect(page.locator('#editor')).toHaveValue(draft);
  assert.equal(await page.evaluate(()=>cFoundryRunner.boots),0);assert.deepEqual(errors,[]);console.log('PASS actual concept search: curated literal result sets, optional prerequisites, no-match/clear, cross-tab focus, keyboard and touch routes, current cached shell offline and draft/progress preserved, both themes and narrow/desktop layout');
 }finally{await context.close();}
};
if(require.main===module)(async()=>{const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});try{await exports.checkCourseSearch(browser,url);}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
