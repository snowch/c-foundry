const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];let workers=0;
  page.on('pageerror',e=>errors.push(e.message));page.on('worker',()=>workers++);
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/course');
  await expect(page.locator('.course-offline-note')).toContainText('Downloaded and ready to use offline');
  await expect(page.locator('.course-offline-note')).toContainText('Browser Linux');
  await expect(page.locator('#hub-count')).toHaveText('0 / 9 parts with all lessons marked complete');
  await page.locator('#course-outline-button').focus();await page.keyboard.press('Enter');await expect(page.locator('#course-outline-title')).toBeFocused();
  const parts=await page.evaluate(()=>COURSE.parts.map((title,i)=>({title,ids:COURSE.chapters.filter(c=>c.part===i).flatMap(c=>c.topics.map(t=>c.id+'/'+t.id))})));
  for(const theme of ['light','dark'])for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   await page.goto(url+'#/course');await expect(page.locator('.lab-open')).toHaveCount(9);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'landing '+width+' '+theme);
   for(let i=0;i<9;i++){
    await page.locator('.lab-open').nth(i).tap();
    await expect(page.locator('#foundry-lab-page h1')).toHaveText(parts[i].title);
    await expect(page.locator('#foundry-lab-page h1')).toBeFocused();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'part '+(i+1)+' '+width+' '+theme);
    assert.deepEqual(await page.locator('.foundry-lab-outline li a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),parts[i].ids.map(id=>'#/chapter/'+id));
    const sequence=page.locator('.part-sequence a');await expect(sequence).toHaveCount(2);
    await expect(sequence.first()).toHaveAttribute('href',i?'#/part/'+i:'#/course');
    await expect(sequence.last()).toHaveAttribute('href',i<8?'#/part/'+(i+2):'#/course');
    await page.goto(url+'#/lab/'+(i+1));await expect(page.locator('#foundry-lab-page h1')).toHaveText(parts[i].title);
    await page.goto(url+'#/course');await expect(page.locator('.lab-open')).toHaveCount(9);
   }
  }
  assert.equal(workers,0,'hub navigation starts no compiler or guest');
  const reading=await context.newPage();
  await page.goto(url+'#/part/1');await reading.goto(url+'#/chapter/first-program/1');
  const draft='// hub draft retained\nint main(void){return 0;}';
  await reading.locator('#editor').fill(draft);await reading.locator('[data-lesson-complete]').check();
  await expect(page.locator('.foundry-lab-intro p').last()).toHaveText('1 / 26 lessons marked complete in this part');
  await expect(page.locator('.lab-primary')).toHaveAttribute('href','#/chapter/first-program/2');
  await page.goto(url+'#/course');await expect(page.locator('.lab-progress').first()).toHaveText('1 / 26 lessons marked complete');
  await reading.locator('[data-lesson-complete]').uncheck();await expect(page.locator('.lab-progress').first()).toHaveText('0 / 26 lessons marked complete');
  await reading.reload();await expect(reading.locator('#editor')).toHaveValue(draft);
  // Offline reloading the cached reading shell, not a claim that the complete
  // compiler/guest download was tested by this specific test.
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(page.locator('.lab-open')).toHaveCount(9);
  await page.locator('.lab-open').last().tap();await expect(page.locator('#foundry-lab-page h1')).toHaveText(parts[8].title);
  await page.reload();await expect(page.locator('.foundry-lab-outline li a')).toHaveCount(parts[8].ids.length);
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS actual landing and all nine parts/aliases at four widths and both themes, touch/focus, links, cross-tab marks, draft preservation and offline shell reload');
 }finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1});
