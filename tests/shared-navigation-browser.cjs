const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/chapter/first-program/6');
  const draft='// retained navigation draft\nint main(void){return 0;}';
  await page.locator('#editor').fill(draft);
  const button=page.locator('#course-menu-button'),panel=page.locator('#course-contents'),select=page.locator('#outline-part'),progress=page.locator('#course-row-progress');
  await expect(progress).toHaveText('Part 1 progress: 0 / 26 lessons marked complete');
  await expect(progress).toHaveAttribute('role','status');
  const c=await page.evaluate(()=>{const cs=COURSE.chapters.filter(c=>c.part===1);const c=cs.find((c,i)=>i>0&&authoredLessons.practices(c).length);return {id:c.id,topic:c.topics[0].id,practice:authoredLessons.practices(c)[0]};});
  const href='#/chapter/'+c.id+'/'+c.topic,chapter=panel.locator('[data-outline-chapter="'+c.id+'"]'),reading=panel.locator('a[href="'+href+'"]'),practice=panel.locator('a[href="'+c.practice.href+'"]'),workspaces=panel.locator('.outline-workspaces');
  await button.tap();await select.selectOption('1');await expect(select).toBeFocused();await expect(panel.locator('.outline-toolbar a')).toHaveAttribute('href','#/part/2');
  await chapter.locator('summary').click();await workspaces.locator('summary').click();
  await reading.focus();await expect(reading).toBeFocused();
  await other.goto(url+href);await other.locator('[data-lesson-complete]').check();
  await expect(reading).toHaveAttribute('data-completed','true');await expect(reading).toHaveAccessibleName(/marked complete/);
  await expect(chapter).toHaveAttribute('open','');await expect(workspaces).toHaveAttribute('open','');await expect(reading).toBeFocused();
  await expect(progress).toHaveText('Part 1 progress: 0 / 26 lessons marked complete');
  await expect(chapter.locator('summary small')).toContainText('1 of ');
  await practice.focus();await other.goto(url+c.practice.href);
  const mark=other.locator(c.practice.project?'[data-project-complete]':'#practice-complete');await mark.check();
  await expect(practice).toHaveAttribute('data-completed','true');await expect(practice).toHaveAccessibleName(/marked complete/);await expect(practice).toBeFocused();
  await expect(chapter).toHaveAttribute('open','');await expect(workspaces).toHaveAttribute('open','');
  await chapter.locator('summary').click();await select.focus();
  await other.goto(url+href);await other.locator('[data-lesson-complete]').uncheck();
  await expect(reading).toHaveAttribute('data-completed','false');await expect(panel.locator('.outline-chapter[open]')).toHaveCount(0);await expect(select).toBeFocused();
  for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   await expect(button).toHaveAttribute('aria-expanded','true');await expect(select).toHaveValue('1');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const box=await button.boundingBox();assert.ok(box.height>=44);
  }
  await page.keyboard.press('Escape');await expect(panel).toBeHidden();await expect(button).toBeFocused();
  await button.click();await select.selectOption('0');const original=panel.locator('a[href="#/chapter/first-program/6"]');
  await expect(original).toHaveAttribute('aria-current','page');await original.click();await expect(panel).toBeHidden();await expect(page.locator('main>section:not([hidden]) h1').first()).toBeFocused();
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);await page.reload();await expect(page.locator('#editor')).toHaveValue(draft);
  await button.click();await select.selectOption('1');await expect(practice).toHaveAttribute('data-completed','true');
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual cross-tab reading/practice marks preserve browse, disclosure and keyboard focus; responsive controls, independent counts and offline draft');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
