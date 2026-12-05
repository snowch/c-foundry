const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'#/chapter/first-program/6');
  const draft='// index must preserve this draft\nint main(void){return 0;}';
  await page.locator('#editor').fill(draft);
  const trigger=page.locator('#course-menu-button'),panel=page.locator('#course-contents'),search=panel.locator('#contents-search'),clear=panel.locator('#contents-search-clear'),results=panel.locator('#contents-results'),primary=results.locator('.contents-result'),browse=panel.locator('.course-part-list'),status=panel.locator('#contents-search-status');
  const destinations=()=>primary.evaluateAll(els=>els.map(e=>e.getAttribute('href')));
  const expectedPointer=['#/chapter/pointers','#/chapter/pointers/3','#/architecture/stride','#/chapter/structured-data/3','#/architecture/layout'].sort();
  const expectedMask=['#/chapter/execution/2','#/architecture/simd','#/chapter/simd-memory','#/chapter/simd-memory/2','#/chapter/simd-selection','#/chapter/simd-selection/1','#/chapter/simd-selection/2'].sort();
  await trigger.focus();await page.keyboard.press('Enter');await expect(search).toBeFocused();
  await expect(search).toHaveAccessibleName('Search concepts or lesson titles');
  await expect(page.locator('#contents-search')).toHaveCount(1);
  await expect(browse).toBeVisible();await expect(results).toBeHidden();
  await search.fill('Pointer stride');const pointerOrder=await destinations();assert.deepEqual([...pointerOrder].sort(),expectedPointer);await expect(status).toHaveText('5 matches');
  await expect(results.locator('.contents-result-row:has(a.contents-result[href="#/architecture/stride"]) .contents-result-review a')).toHaveAttribute('href','#/chapter/pointers/3');
  await search.fill('pointer stride pointer stride pointer stride');assert.deepEqual(await destinations(),pointerOrder);
  await expect(search).toHaveAttribute('maxlength','120');
  const oversized='pointer stride '.repeat(150);
  await context.grantPermissions(['clipboard-read','clipboard-write']);await page.bringToFront();
  await page.evaluate(text=>navigator.clipboard.writeText(text),oversized);
  await search.focus();await page.keyboard.press('Control+a');await page.keyboard.press('Control+v');
  await expect.poll(async()=>(await search.inputValue()).length).toBe(120);
  await expect(status).toContainText('Search limited to 120 characters');assert.deepEqual(await destinations(),pointerOrder);
  await search.evaluate((input,text)=>{input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));},oversized);
  await expect.poll(async()=>(await search.inputValue()).length).toBe(120);assert.deepEqual(await destinations(),pointerOrder);
  await search.fill('one two three four five six seven eight nine ten eleven twelve thirteen');
  await expect(status).toContainText('Use up to 12 different words');await expect(primary).toHaveCount(0);
  await search.fill('Pointer stride');
  await other.goto(url+'#/chapter/pointers/3');await other.locator('[data-lesson-complete]').check();
  await expect(search).toHaveValue('Pointer stride');await expect(search).toBeFocused();assert.deepEqual(await destinations(),pointerOrder);
  await search.fill('predicate MASK');assert.deepEqual((await destinations()).sort(),expectedMask);
  await search.fill('recovery');for(const href of ['#/chapter/recovery','#/chapter/recovery/5','#/capstone/tinydb-checkpoint-seven'])assert.ok((await destinations()).includes(href),href);
  await expect(results.locator('.contents-result-row:has(a.contents-result[href="#/capstone/tinydb-checkpoint-seven"]) .contents-result-review a[href="#/chapter/recovery/4"]')).toBeVisible();
  await search.fill('printF documentation');for(const href of ['#/chapter/first-program/6','#/manual/printf.3'])assert.ok((await destinations()).includes(href),href);
  await expect(results.locator('.contents-result-row:has(a.contents-result[href="#/manual/printf.3"]) .contents-result-review a')).toHaveAttribute('href','#/chapter/first-program/6');
  for(const [query,href,review] of [
    ['mmap munmap','#/chapter/os-mapping/1','#/chapter/os-fd-io/2'],
    ['framing byte decoder','#/chapter/os-ipc/1','#/chapter/os-fd-io/2'],
    ['compiler ISA ABI','#/chapter/simd-compiler/3','#/chapter/simd-compiler/1'],
    ['popcount live mask','#/chapter/simd-selection/3','#/chapter/simd-selection/1'],
    ['shuffle scatter collision','#/chapter/simd-selection/4','#/chapter/simd-selection/2'],
    ['AVX512F masked tail','#/chapter/simd-dispatch/4','#/chapter/simd-memory/2'],
    ['scalable vector length SVE','#/chapter/simd-dispatch/5','#/chapter/simd-dispatch/2'],
    ['LTO','#/chapter/perf-compiler/2','#/chapter/perf-compiler/1'],
    ['working set prefetch','#/chapter/perf-locality/2','#/chapter/perf-locality/1'],
    ['flame graph','#/chapter/perf-counters/2','#/chapter/perf-counters/1'],
    ['learner owned TinyDB benchmark','#/chapter/typed-joins/4','#/capstone/tinydb-checkpoint-eleven'],
    ['poll readiness','#/chapter/os-readiness/1','#/chapter/os-fd-io/2'],
    ['socketpair shutdown','#/chapter/os-ipc/2','#/chapter/os-readiness/2'],
    ['loopback listener','#/chapter/os-loopback/1','#/chapter/os-ipc/2'],
    ['column range composition','#/chapter/columnar-pipeline/1','#/chapter/simd-selection/1'],
    ['aggregate row oracle','#/capstone/tinydb-checkpoint-ten','#/capstone/tinydb-checkpoint-nine'],
    ['typed join equality','#/chapter/typed-joins/1','#/chapter/typed-selection/1'],
    ['staged rollback','#/chapter/typed-transactions/2','#/chapter/typed-transactions/1'],
    ['single writer tickets','#/chapter/bounded-coordinator/3','#/chapter/bounded-coordinator/1'],
    ['snapshot worker split','#/chapter/snapshot-workers/1','#/chapter/bounded-coordinator/3'],
    ['reclamation horizon','#/chapter/retained-versions/2','#/chapter/snapshot-workers/1'],
    ['verified journal replay','#/chapter/journal-replay/2','#/chapter/recovery/4'],
    ['stream frame length','#/chapter/service-frames/2','#/chapter/os-ipc/2'],
    ['commit reply delivery','#/chapter/local-db-service/4','#/chapter/journal-replay/2'],
    ['local TinyDB service stream framing','#/capstone/tinydb-checkpoint-sixteen','#/capstone/tinydb-checkpoint-fifteen']
  ]){
    await search.fill(query);
    const row=results.locator('.contents-result-row:has(a.contents-result[href="'+href+'"])');
    await expect(row).toBeVisible();await expect(row.locator('.contents-result-review a[href="'+review+'"]')).toBeVisible();
  }
  console.log('PASS current cumulative E2/E3/F1-F5 concept destinations and optional prior reading/project links in the same index');
  // The same owner index discovers the new graded transfer siblings, not a
  // separate assessment catalogue. Exact titles rank above broader matches.
  for(const [title,id] of [
   ['Detach one matching list node','list-extract'],
   ['Move one item between bounded rings','queue-move'],
   ['Find a key past a tombstone','probe-lookup'],
   ['Choose the next active task','task-choice'],
   ['Publish a canonical prerequisite order','ready-order']
  ]){
   await search.fill(title);await expect(primary.first()).toHaveAttribute('href','#/lesson/'+id);
   await expect(primary.first()).toContainText('Practice');
  }
  await search.fill('c');await expect(status).toContainText('Showing 20 of');await expect(primary).toHaveCount(20);assert.equal(new Set(await destinations()).size,20);
  await search.fill('<literal unknown marker>');await expect(status).toContainText('No matching topics');await expect(results.locator('literal')).toHaveCount(0);
  await search.fill('no-such-concept-zzzz');await expect(status).toContainText('No matching topics');await expect(primary).toHaveCount(0);await page.keyboard.press('Enter');await expect(search).toBeFocused();
  await clear.tap();await expect(search).toBeFocused();await expect(search).toHaveValue('');await expect(browse).toBeVisible();await expect(results).toBeHidden();
  await search.fill('pointer stride');await page.keyboard.press('Escape');await expect(panel).toBeHidden();await expect(trigger).toBeFocused();
  await trigger.tap();await expect(panel).toBeVisible();await expect(search).not.toBeFocused();await search.fill('pointer stride');
  console.log('PASS exact local concept destinations/prerequisites, keyboard/touch focus, real paste/programmatic length, dedup/terms/results bounds and cross-tab marks');
  // Preserve the owner's full shareable index route, its current part/chapter, and a single moved search surface.
  const full=panel.getByRole('link',{name:'Open full course contents'});
  const indexHref=await full.getAttribute('href');assert.equal(new URLSearchParams(indexHref.split('?')[1]).get('q'),'pointer stride');
  assert.match(indexHref,/^#\/course\/contents\/1\/first-program\?/);
  await full.click();await expect(page.locator('#course-catalogue')).toBeVisible();await expect(page.locator('#contents-search')).toHaveCount(1);
  await expect(search).toHaveValue('pointer stride');assert.deepEqual(await destinations(),pointerOrder);
  const indexUrl=page.url();
  await search.focus();await page.keyboard.press('Enter');await expect(primary.first()).toBeFocused();
  const target=await primary.first().getAttribute('href');await page.keyboard.press('Enter');await expect(page).toHaveURL(new RegExp(target+'$'));
  await expect(page.locator('main>section:not([hidden]) h1:visible').first()).toBeFocused();
  await page.goBack();await expect(page).toHaveURL(indexUrl);await expect(search).toHaveValue('pointer stride');assert.deepEqual(await destinations(),pointerOrder);
  await page.reload();await expect(search).toHaveValue('pointer stride');assert.deepEqual(await destinations(),pointerOrder);
  await page.goto(url+'#/course/contents/1/first-program?'+new URLSearchParams({q:oversized}));
  await expect.poll(async()=>(await search.inputValue()).length).toBe(120);
  assert.equal(new URLSearchParams(page.url().split('?')[1]).get('q').length,120);assert.deepEqual(await destinations(),pointerOrder);
  await clear.tap();await expect(browse).toBeVisible();await expect(search).toBeFocused();assert.equal(page.url().includes('?q='),false);
  await expect(panel.locator('[data-outline-part="1"]')).toHaveAttribute('open','');
  await expect(panel.locator('[data-outline-chapter="first-program"]')).toHaveAttribute('open','');
  await search.fill('pointer stride');
  await results.locator('.contents-result-row:has(a.contents-result[href="#/architecture/stride"]) .contents-result-review a').click();
  await expect(page).toHaveURL(/#\/chapter\/pointers\/3$/);await expect(page.locator('[data-lesson-complete]')).toBeChecked();
  await page.goBack();await expect(search).toHaveValue('pointer stride');
  await results.locator('.contents-result[href="#/architecture/stride"]').click();
  await expect(page).toHaveURL(/#\/architecture\/stride$/);
  await expect(page.locator('main>section:not([hidden]) h1:visible').first()).toBeFocused();
  await page.goBack();await expect(search).toHaveValue('pointer stride');
  await search.fill('recovery');
  await results.locator('.contents-result[href="#/capstone/tinydb-checkpoint-seven"]').click();
  await expect(page).toHaveURL(/#\/capstone\/tinydb-checkpoint-seven$/);
  await expect(page.locator('#tinydb-checkpoint-seven')).toBeFocused();
  await page.goBack();await expect(search).toHaveValue('recovery');await search.fill('pointer stride');
  for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
   await page.setViewportSize({width,height:860});if(await page.locator('html').getAttribute('data-theme')!==theme)await page.locator('#theme').tap();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' '+theme);
   for(const item of [search,clear,primary.first()]){
    await item.scrollIntoViewIfNeeded();const b=await item.boundingBox();assert.ok(b&&b.width>=44&&b.height>=44&&b.x>=0&&b.x+b.width<=width+1,JSON.stringify(b));
   }
  }
  console.log('PASS shareable owner catalogue query, Back/reload, restored URL clamp, Enter/result heading focus, optional link and responsive controls');
  await search.fill('printf documentation');await primary.filter({hasText:'printf(3)'}).click();await expect(page).toHaveURL(/#\/manual\/printf\.3$/);await expect(page.locator('main>section:not([hidden]) h1:visible').first()).toHaveText('printf(3)');
  await page.goto(url+'#/chapter/first-program/6');await expect(page.locator('#editor')).toHaveValue(draft);await expect(page.locator('[data-lesson-complete]')).not.toBeChecked();
  await page.goto(url+'#/course/contents/1/first-program?'+new URLSearchParams({q:'predicate mask'}));
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});
  await page.locator('#app-status-close').click();await context.setOffline(true);await page.reload();
  await expect(search).toHaveValue('predicate mask');assert.deepEqual((await destinations()).sort(),expectedMask);
  await results.locator('.contents-result[href="#/chapter/simd-memory/2"]').tap();
  await expect(page).toHaveURL(/#\/chapter\/simd-memory\/2$/);await expect(page.locator('main>section:not([hidden]) h1:visible').first()).toContainText('Predicate masks');
  await expect(page.locator('[data-lesson-complete]')).not.toBeChecked();
  await page.goto(url+'#/chapter/first-program/6');await expect(page.locator('#editor')).toHaveValue(draft);
  assert.equal(await page.evaluate(()=>cFoundryRunner.boots),0);assert.deepEqual(errors,[]);
  console.log('PASS actual current downloaded offline owner index and shareable routes, draft/mark preservation, no compiler initialisation');
  await context.close();
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
