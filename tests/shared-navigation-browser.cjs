const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {server,url}=await start({root:process.env.SITE_ROOT||'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:820,height:900},hasTouch:true}),page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/course/contents/3/searching');
  const contentsView=page.locator('#course-catalogue'), selected=contentsView.locator('.outline-part[open]');
  await expect(selected.locator('h3')).toHaveText('Learn to reason about algorithms');
  const sorting=selected.locator('[data-outline-chapter="sorting"]');
  await sorting.locator('summary').focus();await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/contents\/3\/sorting$/);
  await expect(selected.locator('.outline-chapter[open]')).toHaveCount(1);
  await sorting.locator('li a').first().click();await page.goBack();
  await expect(sorting).toHaveAttribute('open','');
  await page.reload();await expect(sorting.locator('li a').first()).toBeVisible();
  const search=contentsView.getByRole('searchbox');
  await search.fill('pointer');
  await expect(contentsView.locator('#contents-results a').first()).toContainText(/pointer/i);
  const result=contentsView.locator('#contents-results a').first();
  await result.click();
  await page.goBack();await expect(search).toHaveValue('pointer');await expect(result).toBeVisible();
  await page.reload();await expect(search).toHaveValue('pointer');await expect(result).toBeVisible();
  await search.fill('');await expect(sorting.locator('li a').first()).toBeVisible();
  await sorting.locator('summary').click();await expect(selected.locator('.outline-chapter[open]')).toHaveCount(0);
  await selected.locator(':scope > summary').click();
  await expect(page).toHaveURL(/#\/course\/contents\?view=parts$/);await expect(selected).toHaveCount(0);
  await page.reload();await expect(selected).toHaveCount(0);
  await page.goBack();await expect(selected).toHaveAttribute('data-outline-part','3');
  await page.goForward();await expect(selected).toHaveCount(0);
  // A search on the explicit all-parts state keeps that state on clear/reload.
  await search.fill('pointer');
  await expect(page).toHaveURL(/contents\?view=parts&q=pointer$/);
  await page.reload();await expect(search).toHaveValue('pointer');await expect(selected).toHaveCount(0);
  await search.fill('');
  await expect(search).toBeFocused();await expect(page).toHaveURL(/contents\?view=parts$/);
  await expect(selected).toHaveCount(0);
  // A bare entry with a shared query restores the default disclosure on clear.
  await page.goto(url+'#/course/contents?q=pointer');
  await expect(page).toHaveURL(/contents\/1\/first-program\?q=pointer$/);
  await expect(search).toHaveValue('pointer');await expect(result).toBeVisible();
  await search.fill('');
  await expect(page).toHaveURL(/contents\/1\/first-program$/);
  await expect(selected.locator('.outline-chapter[open]')).toHaveAttribute('data-outline-chapter','first-program');
  for(const invalid of ['/99','/3/first-program','/3/searching/extra']) {
   await page.goto(url+'#/course/contents'+invalid);
   await expect(page.getByRole('heading',{level:1,name:'Contents location not found'})).toBeVisible();
   await page.getByRole('link',{name:'Browse all parts'}).click();await expect(selected).toHaveCount(0);
  }
  await contentsView.locator('[data-outline-part="3"] > summary').click();
  await page.setViewportSize({width:390,height:900});
  await selected.locator('.contents-all-parts').click();
  await expect(page).toHaveURL(/contents\?view=parts$/);
  await expect(contentsView.locator('.outline-part > summary:visible')).toHaveCount(11);
  await expect(contentsView.locator('[data-outline-part="3"] > summary')).toBeFocused();
  await contentsView.locator('[data-outline-part="2"] > summary').click();
  await expect(selected.locator('h3')).toHaveText('Understand memory and practical C');
  await expect(selected.locator('.contents-all-parts')).toBeFocused();
  await page.setViewportSize({width:952,height:409});
  await page.goto(url+'#/chapter/first-program/1');
  const locationBar=page.locator('.course-location');
  const firstHeading=page.getByRole('heading',{level:1,name:'Run your first C program'});
  await expect(firstHeading).toBeInViewport();
  await expect(locationBar).not.toContainText('Run your first C program');
  await expect(page.locator('[data-code-task] + .jump-to-code')).toBeVisible();
  // Try a change now always follows the editor, so every lesson task gets the jump link.
  await page.goto(url+'#/chapter/values/4');
  await expect(page.locator('#editor')).toBeVisible();
  await expect(page.locator('.jump-to-code')).toHaveCount(1);
  await expect(page.locator('[data-code-task] + .jump-to-code')).toBeVisible();
  await page.setViewportSize({width:820,height:900});
  await page.goto(url+'#/chapter/first-program/6');
  const draft='// retained navigation draft\nint main(void){return 0;}';
  await expect(locationBar.getByRole('button')).toHaveCount(1);
  await expect(locationBar.getByRole('button',{name:'Course contents'})).toBeVisible();
  await expect(locationBar).not.toContainText('Finding and reading C documentation');
  await expect(locationBar.locator('[aria-current="page"]')).toHaveText('Lesson 6 of 6');
  const jump=page.getByRole('button',{name:'Jump to code'});
  await jump.focus();await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/chapter\/first-program\/6$/);
  await expect(page.locator('#editor')).toBeFocused();
  await page.locator('#editor').fill(draft);
  const button=page.locator('#course-menu-button'),panel=page.locator('#course-contents'),part2=panel.locator('[data-outline-part="2"]'),part2Summary=part2.locator(':scope > summary'),progress=page.locator('#course-row-progress');
  // Owner's wide-screen case: Part 10 reading stays open while browsing
  // Part 1. Progress follows browsing, while resume/open page stays Part 10.
  const ownerContext=await browser.newContext({viewport:{width:1440,height:900},hasTouch:true}),owner=await ownerContext.newPage();
  await owner.goto(url+'#/chapter/perf-method/1');
  const ownerPanel=owner.locator('#course-contents'),ownerProgress=ownerPanel.locator('#course-row-progress');
  await owner.locator('#course-menu-button').click();
  await expect(ownerProgress).toHaveText('Part 10 progress: 0 / 13 lessons marked complete');
  const resumeHref=await ownerPanel.locator('.contents-resume').getAttribute('href');
  await ownerPanel.locator('[data-outline-part="1"] > summary').click();
  await expect(ownerPanel.locator('[data-outline-part="1"] .contents-kicker').first()).toHaveText('Browsing Part 1 of 11');
  await expect(ownerProgress).toHaveText('Part 1 progress: 0 / 26 lessons marked complete');
  await expect(ownerPanel.locator('[data-outline-part="10"] .outline-part-location')).toHaveText('Your open lesson');
  await expect(ownerPanel.locator('[data-outline-part="10"] .outline-part-location')).toBeVisible();
  await expect(ownerPanel.locator('.contents-resume')).toHaveAttribute('href',resumeHref);
  await expect(owner).toHaveURL(/#\/chapter\/perf-method\/1$/);
  await ownerPanel.getByRole('link',{name:'Open full course contents'}).click();
  await expect(owner).toHaveURL(/#\/course\/contents\/1$/);
  await expect(ownerProgress).toHaveText('Part 1 progress: 0 / 26 lessons marked complete');
  await expect(ownerPanel.locator('.outline-part-location:visible')).toHaveCount(0);
  await expect(ownerPanel.locator('.contents-resume')).toHaveAttribute('href',resumeHref);
  await ownerContext.close();
  await expect(progress).toHaveText('Part 1 progress: 0 / 26 lessons marked complete');
  await expect(progress).toHaveAttribute('role','status');
  const c=await page.evaluate(()=>{const cs=COURSE.chapters.filter(c=>c.part===1);const c=cs.find((c,i)=>i>0&&authoredLessons.practices(c).length);return {id:c.id,topic:c.topics[0].id,practice:authoredLessons.practices(c)[0]};});
  const href='#/chapter/'+c.id+'/'+c.topic,chapter=panel.locator('[data-outline-chapter="'+c.id+'"]'),reading=chapter.locator('.outline-chapter-body > ol > li > a[href="'+href+'"]'),practice=chapter.locator('.outline-chapter-body > ol > li > a[href="'+c.practice.href+'"]'),workspaces=panel.locator('.outline-workspaces');
  await button.tap();
  await expect(page.getByRole('heading',{level:1})).toHaveCount(1);
  const fullLink=panel.getByRole('link',{name:'Open full course contents'});
  await expect(fullLink).toHaveAttribute('href','#/course/contents/1/first-program');
  await part2Summary.click();await chapter.locator('summary').click();
  await expect(fullLink).toHaveAttribute('href','#/course/contents/2/'+c.id);
  await fullLink.click();await expect(selected).toHaveAttribute('data-outline-part','2');
  await expect(selected.locator('.outline-chapter[open]')).toHaveAttribute('data-outline-chapter',c.id);
  await expect(fullLink).toHaveCount(0);
  await page.goBack();await expect(page.locator('#editor')).toHaveValue(draft);await button.tap();
  const rows=panel.locator('.outline-part'),part1=rows.first(),part1Summary=part1.locator(':scope > summary');
  const expected=await page.evaluate(()=>COURSE.parts.map((title,i)=>({title,chapters:COURSE.chapters.filter(c=>c.part===i&&c.status==='ready').map(c=>({id:c.id,title:c.title,number:c.number,lessons:c.topics.map((t,j)=>({href:'#/chapter/'+c.id+'/'+t.id,title:t.title,number:j+1})),practices:authoredLessons.practices(c)}))})));
  await expect(rows).toHaveCount(expected.length);
  assert.equal(await panel.locator('select').count(),0);
  assert.equal(await panel.locator('summary a,summary button,summary input,summary select').count(),0);
  assert.equal(await panel.evaluate(el=>{const ids=[...el.querySelectorAll('[id]')].map(n=>n.id);return new Set(ids).size===ids.length}),true);
  for(const [i,p] of expected.entries()){
   const part=rows.nth(i);
   await expect(part.locator(':scope > summary')).toHaveAccessibleName(new RegExp('Part '+(i+1)+'.*'+p.title));
   await expect(part.locator('.outline-part-title small')).toHaveText('0 / '+p.chapters.reduce((n,c)=>n+c.lessons.length,0)+' lessons marked complete');
   await expect(part.locator('.outline-part-overview')).toHaveAttribute('href','#/part/'+(i+1));
   assert.deepEqual(await part.locator('.outline-chapter').evaluateAll(nodes=>nodes.map(n=>n.dataset.outlineChapter)),p.chapters.map(c=>c.id));
   for(const c of p.chapters){
    const chapter=part.locator('[data-outline-chapter="'+c.id+'"]');
    await expect(chapter.locator('.outline-chapter-overview')).toHaveAttribute('href','#/chapter/'+c.id);
    assert.deepEqual(await chapter.locator('li>a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),[...c.lessons,...c.practices].map(l=>l.href));
   }
  }
  await expect(part1).toHaveAttribute('open','');
  await expect(part1.locator('.outline-chapter[open]')).toHaveAttribute('data-outline-chapter','first-program');
  await part1Summary.focus();await page.keyboard.press('Space');await expect(panel.locator('.outline-part[open]')).toHaveCount(0);
  await page.keyboard.press('Tab');await expect(part2Summary).toBeFocused();
  await button.click();await button.click();await expect(panel.locator('.outline-part[open]')).toHaveCount(0);
  await part2Summary.focus();await page.keyboard.press('Enter');await expect(part2).toHaveAttribute('open','');
  await page.keyboard.press('Space');await expect(panel.locator('.outline-part[open]')).toHaveCount(0);
  await part2Summary.tap();
  await expect(part1Summary).toHaveAttribute('aria-current','location');
  await expect(page.getByRole('heading',{level:1})).toHaveText('Finding and reading C documentation');
  await expect(part2.locator('.contents-kicker').first()).toContainText('Part 2');
  await expect(part2Summary).toBeFocused();await expect(part2.locator('.outline-part-overview')).toHaveAttribute('href','#/part/2');
  await chapter.locator('summary').click();await workspaces.locator('summary').click();
  await expect(reading).toHaveCount(1);await expect(practice).toHaveCount(1);
  await reading.focus();await expect(reading).toBeFocused();
  await other.goto(url+href);await other.locator('[data-lesson-complete]').check();
  await expect(reading).toHaveAttribute('data-completed','true');await expect(reading).toHaveAccessibleName(/marked complete/);
  await expect(chapter).toHaveAttribute('open','');await expect(workspaces).toHaveAttribute('open','');await expect(reading).toBeFocused();
  await expect(progress).toHaveText('Part 2 progress: 1 / 27 lessons marked complete');
  await expect(chapter.locator('summary small')).toContainText('1 of ');await expect(part2.locator('.outline-part-title small')).toHaveText('1 / 27 lessons marked complete');
  await practice.focus();await other.goto(url+c.practice.href);
  const mark=other.locator(c.practice.project?'[data-project-complete]':'#practice-complete');await mark.check();
  await expect(practice).toHaveAttribute('data-completed','true');await expect(practice).toHaveAccessibleName(/marked complete/);await expect(practice).toBeFocused();
  await expect(chapter).toHaveAttribute('open','');await expect(workspaces).toHaveAttribute('open','');
  await chapter.locator('summary').click();await part2Summary.focus();
  await other.goto(url+href);await other.locator('[data-lesson-complete]').uncheck();
  await expect(reading).toHaveAttribute('data-completed','false');await expect(part2.locator('.outline-chapter[open]')).toHaveCount(0);await expect(part2Summary).toBeFocused();
  await page.keyboard.press('Space');await expect(panel.locator('.outline-part[open]')).toHaveCount(0);
  await other.locator('[data-lesson-complete]').check();await expect(reading).toHaveAttribute('data-completed','true');await expect(panel.locator('.outline-part[open]')).toHaveCount(0);await expect(part2Summary).toBeFocused();
  await button.click();await button.click();await expect(panel.locator('.outline-part[open]')).toHaveCount(0);
  await part2Summary.focus();await page.keyboard.press('Enter');await expect(part2).toHaveAttribute('open','');await expect(part2.locator('.outline-chapter[open]')).toHaveCount(0);
  await other.locator('[data-lesson-complete]').uncheck();await expect(reading).toHaveAttribute('data-completed','false');
  for(const theme of ['light','dark'])for(const width of [320,390,768,820,1280,1440]){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   await expect(button).toHaveAttribute('aria-expanded','true');await expect(part2).toHaveAttribute('open','');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const lastPart=await rows.last().locator(':scope > summary').boundingBox();
   const detail=await part2.locator('.outline-detail-heading').boundingBox();
   if(width>680)assert.ok(detail.x>=lastPart.x+lastPart.width-1,'Chapters sit beside the part index');
   else {assert.equal(lastPart,null);await expect(part2.locator('.contents-all-parts')).toBeVisible();}
   const box=await button.boundingBox();assert.ok(box.height>=44);
   for(const row of await panel.locator('.outline-part > summary:visible,.outline-part[open] .outline-chapter > summary').all()){
    const b=await row.boundingBox();assert.ok(b&&b.height>=44);
    assert.equal(await row.evaluate(el=>el.scrollWidth>el.clientWidth),false);
   }
  }
  // At 1280 CSS px, a 640px viewport is the layout-equivalent of
  // 200% browser zoom. This is not physical tablet or OS font-size testing.
  await page.setViewportSize({width:640,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.keyboard.press('Escape');await expect(panel).toBeHidden();await expect(button).toBeFocused();
  await page.setViewportSize({width:820,height:900});
  await button.click();await panel.locator('[data-outline-part="1"] > summary').click();const original=panel.locator('a[href="#/chapter/first-program/6"]');
  await expect(original).toHaveAttribute('aria-current','page');await original.click();await expect(panel).toBeHidden();await expect(page.locator('main>section:not([hidden]) h1').first()).toBeFocused();
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});await context.setOffline(true);await page.reload();await expect(page.locator('#editor')).toHaveValue(draft);
  await button.click();await part2Summary.click();await expect(practice).toHaveAttribute('data-completed','true');
  await page.goto(url+'#/course');await expect(jump).toHaveCount(0);await button.click();
  await expect(panel.locator('.outline-part[open]')).toHaveCount(0);
  await expect(page.locator('#course-breadcrumbs')).toHaveText('Course overview');
  await expect(panel.locator('[aria-current=page]')).toHaveCount(0);
  const all=await page.evaluate(()=>COURSE.chapters.filter(c=>c.status==='ready').flatMap(c=>c.topics.map(t=>c.id+'/'+t.id)));
  await page.evaluate(ids=>ids.forEach(id=>localStorage.setItem('c-foundry:lesson-done:v1:'+id,'true')),all);
  await page.reload();await button.click();
  await expect(progress).toHaveText('Course progress: '+all.length+' / '+all.length+' lessons marked complete');
  for(const [i,p] of expected.entries()){
   const count=p.chapters.reduce((n,c)=>n+c.lessons.length,0);
   await expect(rows.nth(i).locator('.outline-part-title small')).toHaveText(count+' / '+count+' lessons marked complete');
  }
  await expect(practice).toHaveAttribute('data-completed','true');
  // Browse to real overview destinations without duplicating links in summaries.
  await part2Summary.click();await part2.locator('.outline-part-overview').click();
  await expect(page).toHaveURL(/#\/part\/2$/);await expect(panel).toBeHidden();
  await button.click();await expect(part2).toHaveAttribute('open','');
  await expect(part2.locator('.outline-part-overview')).toHaveAttribute('aria-current','page');
  await chapter.locator(':scope > summary').click();await chapter.locator('.outline-chapter-overview').click();
  await expect(page).toHaveURL(new RegExp('#/chapter/'+c.id+'$'));await button.click();
  await expect(chapter).toHaveAttribute('open','');await expect(chapter.locator('.outline-chapter-overview')).toHaveAttribute('aria-current','page');
  await page.goBack();await expect(page).toHaveURL(/#\/part\/2$/);await button.click();await expect(part2).toHaveAttribute('open','');
  await page.goForward();await expect(page).toHaveURL(new RegExp('#/chapter/'+c.id+'$'));await button.click();await expect(chapter).toHaveAttribute('open','');
  await page.goto(url+'#/lab/2');await button.click();await expect(part2).toHaveAttribute('open','');
  assert.deepEqual(errors,[]);await context.close();console.log('PASS actual cross-tab reading/practice marks preserve browse, disclosure and keyboard focus; responsive controls, independent counts and offline draft');
  await require('./header-status-browser.cjs').runHeaderStatus(browser,url,server);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
