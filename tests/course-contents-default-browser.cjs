const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const bare='#/course/contents',first=bare+'/1/first-program',all=bare+'?view=parts';
async function expectFirstContents(page,url){
 const view=page.locator('#course-catalogue'),part=view.locator('.outline-part[open]');
 await expect(page).toHaveURL(url+first);
 await expect(view.getByRole('heading',{name:'Course contents',level:1})).toBeVisible();
 await expect(part).toHaveCount(1);await expect(part).toHaveAttribute('data-outline-part','1');
 const chapter=part.locator('.outline-chapter[open]');
 await expect(chapter).toHaveCount(1);await expect(chapter).toHaveAttribute('data-outline-chapter','first-program');
 await expect(chapter.getByRole('link',{name:/Lesson 1: Run your first C program/})).toBeVisible();
 await expect(view.locator('[aria-current=page], .outline-part-location:visible')).toHaveCount(0);
 await expect(view.locator('#course-row-progress')).toContainText('Part 1 progress:');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 const detail=await part.locator('.outline-detail-heading').boundingBox();
 const lastPart=await view.locator('.outline-part:last-child > summary').boundingBox();
 if(page.viewportSize().width>680){
  assert.ok(lastPart && detail.x>=lastPart.x+lastPart.width-1,'Part 1 chapters beside the index');
  await expect(view.locator('.outline-part > summary:visible')).toHaveCount(11);
 }else{
  assert.equal(lastPart,null);await expect(part.locator('.contents-all-parts')).toBeVisible();
 }
}
(async()=>{
 const {server,url}=await start({root:process.env.SITE_ROOT||'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const errors=[];fs.mkdirSync('test-results',{recursive:true});
  for(const theme of ['light','dark'])for(const width of [390,768,820,1440]){
   const context=await browser.newContext({viewport:{width,height:1000},hasTouch:true,colorScheme:theme});
   const page=await context.newPage();let workers=0;
   page.on('pageerror',error=>errors.push(error.message));page.on('worker',()=>workers++);
   await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
   // New page, no prior route or saved lesson: the bare URL opens the first chapter.
   await page.goto(url+bare);await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   await expectFirstContents(page,url);
   await expect(page.locator('.contents-resume')).toHaveAttribute('href','#/chapter/first-program/1');
   assert.equal(await page.evaluate(()=>localStorage.getItem('c-foundry:hub:last-lesson')),null);
   await page.reload();await expectFirstContents(page,url);
   // The direct canonical entry and Browse parts are one history entry each.
   await page.goto(url+'#/course');
   const browse=page.getByRole('button',{name:'Browse parts'});
   await page.goto(url+bare);await expectFirstContents(page,url);
   await page.goBack();await expect(browse).toBeVisible();
   if(width<681)await browse.tap();
   else {await browse.focus();await page.keyboard.press('Enter');}
   await expectFirstContents(page,url);await expect(page.locator('#course-catalogue h1')).toBeFocused();
   await page.screenshot({path:`test-results/default-contents-${theme}-${width}.png`});
   await page.goBack();await expect(browse).toBeVisible();
   await page.goForward();await expectFirstContents(page,url);
   const part=page.locator('.outline-part[open]'),summary=part.locator(':scope > summary');
   const firstSummary=page.locator('[data-outline-part="1"] > summary');
   if(width<681)await part.locator('.contents-all-parts').tap();
   else {await summary.focus();await page.keyboard.press('Space');}
   await expect(page).toHaveURL(url+all);await expect(part).toHaveCount(0);
   await expect(firstSummary).toBeFocused();
   await page.reload();await expect(part).toHaveCount(0);
   await page.goBack();await expectFirstContents(page,url);
   await page.goForward();await expect(page).toHaveURL(url+all);await expect(part).toHaveCount(0);
   // Reopening an explicit Part 1, unlike a new bare visit, need not expand a chapter.
   await firstSummary.tap();await expect(page).toHaveURL(url+bare+'/1');
   await expect(part.locator('.outline-chapter[open]')).toHaveCount(0);
   await page.goto(url+bare+'/3/searching');
   await expect(part).toHaveAttribute('data-outline-part','3');
   await expect(part.locator('.outline-chapter[open]')).toHaveAttribute('data-outline-chapter','searching');
   assert.equal(await page.evaluate(()=>localStorage.getItem('c-foundry:hub:last-lesson')),null);
   assert.equal(workers,0,'browsing starts no compiler or guest worker');
   if(theme==='light'&&width===820){
    await page.evaluate(()=>navigator.serviceWorker.ready);
    await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
    await context.setOffline(true);
    const offline=await context.newPage();offline.on('pageerror',error=>errors.push(error.message));
    await offline.goto(url+bare);await expectFirstContents(offline,url);
    await expect(offline.locator('.contents-resume')).toHaveAttribute('href','#/chapter/first-program/1');
    assert.equal(await offline.evaluate(()=>localStorage.getItem('c-foundry:hub:last-lesson')),null);
   }
   await context.close();
  }
  // A real unrelated lesson (both unfinished and marked), its draft and
  // reading mark are independent of the default catalogue disclosure.
  const context=await browser.newContext({viewport:{width:820,height:1000},hasTouch:true}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/chapter/perf-method/1');
  const draft='// course contents default retains this draft\nint main(void){return 0;}';
  await page.locator('#editor').fill(draft);
  await page.goto(url+bare);await expectFirstContents(page,url);
  await expect(page.locator('.contents-resume')).toHaveAttribute('href','#/chapter/perf-method/1');
  await page.goto(url+'#/chapter/perf-method/1');await expect(page.locator('#editor')).toHaveValue(draft);
  await page.locator('[data-lesson-complete]').check();
  const remembered=await page.evaluate(()=>localStorage.getItem('c-foundry:hub:last-lesson'));
  assert.equal(remembered,'perf-method/1');
  await page.goto(url+'#/course');
  const resume=await page.locator('#course-start-link').getAttribute('href');
  assert.equal(resume,'#/chapter/perf-method/2');
  await page.getByRole('button',{name:'Browse parts'}).tap();await expectFirstContents(page,url);
  await expect(page.locator('.contents-resume')).toHaveAttribute('href',resume);
  await page.goto(url+bare);await expectFirstContents(page,url);
  await expect(page.locator('.contents-resume')).toHaveAttribute('href',resume);
  assert.equal(await page.evaluate(()=>localStorage.getItem('c-foundry:hub:last-lesson')),remembered);
  assert.equal(await page.evaluate(()=>lessonCompletion.isDone('perf-method/1')),true);
  await page.goto(url+'#/chapter/perf-method/1');await expect(page.locator('#editor')).toHaveValue(draft);
  // The reading drawer's deliberately collapsed state is still shareable.
  await page.getByRole('button',{name:'Course contents'}).tap();
  const panel=page.locator('#course-contents'),full=panel.getByRole('link',{name:'Open full course contents'});
  await expect(full).toHaveAttribute('href',bare+'/10/perf-method');
  await panel.locator('.outline-part[open] > summary').tap();
  await expect(full).toHaveAttribute('href',all);
  await full.click();await expect(page).toHaveURL(url+all);await expect(panel.locator('.outline-part[open]')).toHaveCount(0);
  await page.goBack();await expect(page.locator('#editor')).toHaveValue(draft);
  // Fresh navigation in a new offline page uses the cached app shell.
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);
  const offline=await context.newPage();offline.on('pageerror',error=>errors.push(error.message));
  await offline.goto(url+bare);await expectFirstContents(offline,url);
  await expect(offline.locator('.contents-resume')).toHaveAttribute('href',resume);
  await offline.reload();await expectFirstContents(offline,url);
  assert.equal(await offline.evaluate(()=>localStorage.getItem('c-foundry:hub:last-lesson')),remembered);
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS fresh direct and Browse parts default Part 1 Chapter 1 at 390/768/820/1440 in both themes; intentional all-parts, explicit part/chapter, history, focus, reading draft/mark/resume, lesson drawer, fresh offline shell');
 }finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1});
