const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
async function layout(page){
 await page.evaluate(()=>document.fonts.ready);
 await page.evaluate(()=>{const grid=document.querySelector('#course-cards');window.scrollTo(0,scrollY+grid.getBoundingClientRect().top-12)});
 return page.locator('#course-cards').evaluate(grid=>{
  const boxes=[...grid.children].map(c=>c.getBoundingClientRect());
  const links=[...grid.querySelectorAll('.compact-part-link')];
  return {width:innerWidth,height:innerHeight,gridTop:grid.getBoundingClientRect().top,columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,cardWidth:boxes[0].width,heights:boxes.map(b=>b.height),visible:boxes.filter(b=>b.top>=0&&b.bottom<=innerHeight).length,
   overflow:links.some(link=>link.scrollWidth>link.clientWidth+1||link.scrollHeight>link.clientHeight+1),touch:links.every(link=>link.getBoundingClientRect().height>=44)};
 });
}
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];let workers=0;
  page.on('pageerror',e=>errors.push(e.message));page.on('worker',()=>workers++);
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  await page.goto(url+'#/course');
  await expect(page.locator('.course-offline-note')).toContainText('Downloaded and ready to use offline');
  await expect(page.locator('.course-offline-note')).toContainText('App status');
  await expect(page.locator('.course-offline-note a')).toHaveAttribute('href','#/setup');
  await expect(page.locator('#course-start-link')).toHaveAccessibleDescription('Reading marks track progress; practice and machine transfer checks are separate.');
  const startLink=page.locator('#course-start-link');
  await expect(startLink).toBeInViewport();
  assert.ok(await startLink.evaluate(link=>Boolean(link.compareDocumentPosition(document.querySelector('.machine-path-card a')) & Node.DOCUMENT_POSITION_FOLLOWING)));
  await expect(page.getByRole('button',{name:'Browse parts'})).toBeVisible();
  const companions=[
   ['Systems From Scratch','https://snowch.github.io/computer-systems/'],
   ['C Linux Systems Lab','https://snowch.github.io/c-linux-systems-lab/'],
   ['C Network Programming Lab','https://snowch.github.io/c-network-programming-lab/'],
   ['xv6 Lab','https://snowch.github.io/xv6-lab/'],
   ['Introduction to Linux Device Drivers in C','https://snowch.github.io/c-linux-device-driver-lab/'],
  ];
  await expect(page.locator('#hub-count')).toHaveText('0 / 11 parts complete (all readings marked, not mastery)');
  await page.locator('#course-outline-button').focus();await page.keyboard.press('Enter');await expect(page.locator('#course-catalogue h1')).toBeFocused();
  await expect(page).toHaveURL(/#\/course\/contents\/1\/first-program$/);
  await expect(page.locator('.outline-part > summary:visible')).toHaveCount(0);
  await expect(page.locator('.outline-part[open]')).toHaveAttribute('data-outline-part','1');
  await expect(page.locator('.outline-part[open] .outline-chapter[open]')).toHaveAttribute('data-outline-chapter','first-program');
  await expect(page.locator('.outline-part[open] .contents-all-parts')).toBeVisible();
  await page.goBack();
  const parts=await page.evaluate(()=>COURSE.parts.map((title,i)=>({title,ids:COURSE.chapters.filter(c=>c.part===i).flatMap(c=>c.topics.map(t=>c.id+'/'+t.id))})));
  // Independent prerequisite and boundary oracle for the current curriculum.
  // The generic preceding-part rule applies only to Parts 2–8.
  const requirements=[
   'No previous programming experience required.',
   ...Array.from({length:7},(_,i)=>'Assumes the material in Part '+(i+1)),
   'Assumes arrays and unsigned arithmetic from Part 1, alignment from Part 2, and C guarantees from Part 7.',
   'Assumes C arrays, defined arithmetic, compiler and machine-model evidence, and SIMD (Part 9). Establish correctness before timing.',
   'Build on TinyDB checkpoints 1–8 (Parts 5–6), concurrency (Part 8), SIMD (Part 9) and performance experiments (Part 10). Start with the copied-column checkpoint.'
  ];
  assert.deepEqual(parts.slice(8).map(p=>[p.title,p.ids.length,p.ids[0]]),[
   ['SIMD programming in C',15,'simd-lanes/1'],['Performance engineering',13,'perf-method/1'],['Advanced TinyDB',54,'columnar-pipeline/1']
  ]);
  assert.deepEqual(parts[10].ids.filter(id=>id.startsWith('typed-selection/')||id.startsWith('typed-joins/')),['typed-selection/1','typed-selection/2','typed-selection/3','typed-joins/1','typed-joins/2','typed-joins/3','typed-joins/4']);
  assert.deepEqual(parts[10].ids.filter(id=>id.startsWith('typed-transactions/')||id.startsWith('bounded-coordinator/')||id.startsWith('snapshot-workers/')),['typed-transactions/1','typed-transactions/2','typed-transactions/3','bounded-coordinator/1','bounded-coordinator/2','bounded-coordinator/3','snapshot-workers/1','snapshot-workers/2']);
  assert.deepEqual(parts[10].ids.filter(id=>id.startsWith('retained-versions/')||id.startsWith('journal-replay/')||id.startsWith('verified-checkpoint/')),['retained-versions/1','retained-versions/2','retained-versions/3','journal-replay/1','journal-replay/2','journal-replay/3','verified-checkpoint/1','verified-checkpoint/2']);
  assert.deepEqual(parts[10].ids.filter(id=>id.startsWith('service-frames/')||id.startsWith('local-db-service/')),['service-frames/1','service-frames/2','service-frames/3','local-db-service/1','local-db-service/2','local-db-service/3','local-db-service/4']);
  const metrics=[];fs.mkdirSync('test-results',{recursive:true});
  for(const theme of ['light','dark'])for(const width of [320,390,768,820,1280,1440]){
   await page.setViewportSize({width,height:width>=820?1000:900});await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   await page.goto(url+'#/course');await expect(page.locator('.compact-part-link')).toHaveCount(11);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'landing '+width+' '+theme);
   await expect(page.locator('.companion-link')).toHaveCount(companions.length);
   await expect(page.locator('.course-companions')).toContainText('not included in C Foundry’s offline copy or progress');
   for(const [title,href] of companions){
    const link=page.getByRole('link',{name:title,exact:true});
    await expect(link).toHaveAttribute('href',href);
    await expect(link).toHaveAttribute('target','_blank');
    await expect(link).toHaveAttribute('rel','noopener noreferrer');
    await expect(link).toHaveAccessibleDescription(/Suggested after .*Online · new tab/);
   }
   assert.ok(await page.locator('.companion-link').evaluateAll(links=>links.every(link=>link.getBoundingClientRect().height>=44&&link.scrollWidth<=link.clientWidth+1&&link.scrollHeight<=link.clientHeight+1)));
   assert.ok(await page.evaluate(()=>document.querySelector('.course-companions').getBoundingClientRect().top>=document.querySelector('#course-cards').getBoundingClientRect().bottom));
   if([390,820,1440].includes(width))await page.locator('.course-companions').screenshot({path:`test-results/overview-companions-${theme}-${width}.png`});
   const measured=await layout(page);metrics.push({theme,...measured});
   assert.equal(measured.overflow,false,JSON.stringify(measured));assert.equal(measured.touch,true);
   assert.equal(measured.columns,width<600?1:width<1000?2:3,JSON.stringify(measured));
   if(width===820)assert.ok(measured.visible>=6,JSON.stringify(measured));
   if([390,820,1440].includes(width))await page.screenshot({path:`test-results/compact-tiles-${theme}-${width}.png`});
   for(let i=0;i<parts.length;i++){
    const card=page.locator('.compact-part-card').nth(i),link=card.locator('a');await expect(card.locator('a,button,input,select,textarea,[tabindex]')).toHaveCount(1);
    await expect(link).toHaveAccessibleName(`Part ${i+1} ${parts[i].title}`);
    await expect(link).toHaveAccessibleDescription(/lessons.*complete.*reading marks, not mastery/);
    await expect(link).toHaveAttribute('href',`#/course/contents/${i+1}`);
   }
   for(let i=0;i<11;i++){
    const link=page.locator('.compact-part-link').nth(i);
    if(i===0){await link.focus();await expect(link).toBeFocused();await page.keyboard.press('Enter');}
    else await link.locator(i%2?'h3':'.part-scope').tap();
    const selected=page.locator('.outline-part[open]');
    await expect(selected.locator('h3')).toHaveText(parts[i].title);
    await selected.locator('.outline-part-overview').click();
    await expect(page.locator('#foundry-lab-page h1')).toHaveText(parts[i].title);
    await expect(page.locator('#foundry-lab-page h1')).toBeFocused();
    await expect(page.locator('.course-companions')).toBeHidden();
    await expect(page.locator('.foundry-lab-intro')).toContainText(requirements[i]);
    if(i===10){
     const checkpoint=page.locator('.foundry-lab-intro .lab-primary');
     await expect(checkpoint).toHaveAttribute('href','#/capstone/tinydb-checkpoint-nine');
     await expect(checkpoint).toHaveText('Start with checkpoint 9: filter copied columns →');
     await expect(page.getByRole('link',{name:'Start the first reading: Intersect inclusive range masks'})).toHaveAttribute('href','#/chapter/columnar-pipeline/1');
     await expect(page.locator('.foundry-lab-intro')).toContainText('The earlier eight checkpoints remain independent of SIMD.');
     await expect(page.locator('.foundry-lab-intro a[href="#/capstone/tinydb-checkpoint-sixteen"]')).toBeVisible();
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'part '+(i+1)+' '+width+' '+theme);
    assert.deepEqual(await page.locator('.foundry-lab-outline li a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),parts[i].ids.map(id=>'#/chapter/'+id));
    const sequence=page.locator('.part-sequence a');await expect(sequence).toHaveCount(2);
    await expect(sequence.first()).toHaveAttribute('href',i?'#/part/'+i:'#/course');
    await expect(sequence.last()).toHaveAttribute('href',i<parts.length-1?'#/part/'+(i+2):'#/course');
    await page.goto(url+'#/lab/'+(i+1));await expect(page.locator('#foundry-lab-page h1')).toHaveText(parts[i].title);
    await page.goto(url+'#/course');await expect(page.locator('.compact-part-link')).toHaveCount(11);
   }
  }
  fs.writeFileSync('test-results/compact-tiles-layout.json',JSON.stringify(metrics,null,2)+'\n');
  // Intercept the external navigation: verify the native new-tab behavior without requiring internet in CI.
  await context.route(companions[0][1],route=>route.fulfill({contentType:'text/html',body:'<title>Companion destination</title>'}));
  const link=page.getByRole('link',{name:companions[0][0],exact:true});
  await link.focus();
  const popupPromise=context.waitForEvent('page');
  await page.keyboard.press('Enter');
  const popup=await popupPromise;await popup.waitForURL(companions[0][1]);
  assert.equal(await popup.evaluate(()=>window.opener),null);
  await popup.close();await context.unroute(companions[0][1]);
  await expect(page.locator('#hub-count')).toHaveText('0 / 11 parts complete (all readings marked, not mastery)');
  // Reflow at 200% CSS zoom (not a physical device/browser setting).
  await page.setViewportSize({width:1440,height:1000});await page.goto(url+'#/course');
  await page.evaluate(()=>document.documentElement.style.zoom='2');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1),false,'200% CSS zoom page overflow');
  const zoomed=await layout(page);assert.equal(zoomed.overflow,false);assert.ok(zoomed.touch);
  await page.locator('.compact-part-link').first().focus();await expect(page.locator('.compact-part-link').first()).toBeFocused();
  await page.screenshot({path:'test-results/compact-tiles-zoom-200.png'});await page.evaluate(()=>document.documentElement.style.zoom='');
  // Native body click, Back and Forward retain route and heading focus.
  await page.locator('.compact-part-link').first().locator('.part-scope').click();await expect(page.locator('#course-catalogue h1')).toBeFocused();
  await page.goBack();await expect(page.locator('.compact-part-link')).toHaveCount(parts.length);
  await page.goForward();await expect(page.locator('.outline-part[open] h3')).toHaveText(parts[0].title);
  assert.equal(workers,0,'hub navigation starts no compiler or guest');
  const reading=await context.newPage();
  await page.goto(url+'#/part/1');await reading.goto(url+'#/chapter/first-program/1');
  const draft='// hub draft retained\nint main(void){return 0;}';
  await reading.locator('#editor').fill(draft);await reading.locator('[data-lesson-complete]').check();
  await expect(page.locator('.foundry-lab-intro p').last()).toHaveText('1 / 26 lessons marked complete in this part');
  await expect(page.locator('.lab-primary')).toHaveAttribute('href','#/chapter/first-program/2');
  await page.goto(url+'#/course');await expect(page.locator('.lab-progress').first()).toHaveText('1 / 26 complete (reading marks, not mastery)');
  await page.locator('.compact-part-link').first().focus();
  await reading.locator('[data-lesson-complete]').uncheck();await expect(page.locator('.lab-progress').first()).toHaveText('0 / 26 complete (reading marks, not mastery)');
  await expect(page.locator('.compact-part-link').first()).toBeFocused();
  // Every mark is written using the actual completion API in this isolated
  // browser context. Practice completion does not increment reading counts.
  await reading.evaluate(ids=>ids.forEach(id=>lessonCompletion.mark(id,true)),parts[0].ids);
  await expect(page.locator('#hub-count')).toHaveText(`1 / ${parts.length} parts complete (all readings marked, not mastery)`);
  await expect(page.locator('.lab-progress').first()).toHaveText(`${parts[0].ids.length} / ${parts[0].ids.length} complete (reading marks, not mastery)`);
  await page.reload();await expect(page.locator('#hub-count')).toHaveText(`1 / ${parts.length} parts complete (all readings marked, not mastery)`);
  await reading.evaluate(ids=>ids.forEach(id=>lessonCompletion.mark(id,true)),parts.flatMap(p=>p.ids));
  await expect(page.locator('#hub-count')).toHaveText(`${parts.length} / ${parts.length} parts complete (all readings marked, not mastery)`);
  for(let i=0;i<parts.length;i++)await expect(page.locator('.lab-progress').nth(i)).toHaveText(`${parts[i].ids.length} / ${parts[i].ids.length} complete (reading marks, not mastery)`);
  await reading.evaluate(ids=>ids.forEach(id=>lessonCompletion.mark(id,false)),parts.flatMap(p=>p.ids));
  await expect(page.locator('#hub-count')).toHaveText(`0 / ${parts.length} parts complete (all readings marked, not mastery)`);
  await reading.evaluate(()=>{const p=authoredLessons.practices(COURSE.chapters[0])[0];practiceCompletion.mark(p.id,true)});
  await expect(page.locator('.lab-progress').first()).toHaveText('0 / 26 complete (reading marks, not mastery)');
  await reading.reload();await expect(reading.locator('#editor')).toHaveValue(draft);
  // Offline reloading the cached reading shell, not a claim that the complete
  // compiler/guest download was tested by this specific test.
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(page.locator('.compact-part-link')).toHaveCount(11);
  await expect(page.locator('.companion-link')).toHaveCount(5);await expect(page.locator('.course-companions')).toContainText('Online links');
  await page.locator('.compact-part-link').last().tap();await expect(page.locator('.outline-part[open] h3')).toHaveText(parts.at(-1).title);
  await page.locator('.outline-part[open] .outline-part-overview').click();await expect(page.locator('#foundry-lab-page h1')).toHaveText(parts.at(-1).title);
  await page.reload();await expect(page.locator('.foundry-lab-outline li a')).toHaveCount(parts.at(-1).ids.length);
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS actual landing and all eleven parts/aliases at six widths and both themes, compact geometry and accessible names, touch/focus, links, cross-tab marks, draft preservation and offline shell reload');
 }finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1});
