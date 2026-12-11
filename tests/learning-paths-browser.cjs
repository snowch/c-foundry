// Independent route and title inventory for the accepted architecture and TinyDB path.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const machine=[
 ['build','larger-programs/1','Separate compilation'],['width','values/5','Integer width'],
 ['pointer','pointers/1','Pointer: address'],['stride','pointers/3','Array: element index'],['layout','structured-data/3','Struct layout'],['call','functions/2','Function calls'],
 ['branch','control-flow/1','Branch: compare'],['loop','control-flow/3','Loop control'],['predictor','control-flow/4','Branch prediction'],['pipeline','execution/5','out-of-order execution'],['simd','execution/2','SIMD: compare'],
 ['locality','execution/1','Cache lines'],['cache-geometry','structured-data/3','Cache geometry'],['virtual','allocation/1','Virtual addresses'],['tlb','allocation/1','TLB'],['coherence','atomics/1','false sharing']
];
const multicore=[['threads/1','SMT','contexts'],['coordination/2','NUMA','placement'],['atomics/2','Store buffers','buffers']];
const checkpoints=[
 ['one','Checkpoint 1: build your owned table'],['two','Checkpoint 2: parse and execute two statements'],
 ['three','Checkpoint 3: save and load portable rows'],['four','Checkpoint 4: organize packed pages'],
 ['five','Checkpoint 5: find rows by key'],['six','Checkpoint 6: choose a row access path'],
 ['seven','Checkpoint 7: replay complete transactions'],['eight','Checkpoint 8: assemble your application'],['nine','Checkpoint 9: filter copied columns'],['ten','Checkpoint 10: compose a column range and aggregates'],['eleven','Checkpoint 11: typed selection and joins'],['twelve','Checkpoint 12: stage typed transactions and owned snapshots'],['thirteen','Checkpoint 13: bounded POSIX owner and joined analytics'],['fourteen','Checkpoint 14: retain complete generations'],['fifteen','Checkpoint 15: stage complete journal and verify checkpoint'],['sixteen','Checkpoint 16: bounded local framed service']
];
(async()=>{
 const {server,url}=await start({root:process.env.SITE_ROOT||'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
  const page=await context.newPage(),other=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));other.on('pageerror',e=>errors.push(e.message));
  const go=async hash=>{await page.goto(url+hash);await expect(page.locator(hash.startsWith('#/course/contents')?'#course-catalogue .contents-title':'#course-breadcrumbs')).toBeVisible();};
  const drawer=page.locator('#course-contents'),button=page.locator('#course-menu-button'),arch=drawer.locator('[data-learning-path="architecture"]'),db=drawer.locator('[data-learning-path="tinydb"]');
  const open=async()=>{if(await drawer.isHidden())await button.click();await expect(drawer).toBeVisible();};
  const expand=async detail=>{if(!await detail.evaluate(d=>d.open))await detail.locator(':scope > summary').click();};
  await go('#/course');
  const map=page.locator('.course-outline .learning-paths');await expect(map).toBeVisible();
  const mapArch=map.locator('[data-learning-path="architecture"]'),mapDb=map.locator('[data-learning-path="tinydb"]');await expect(mapArch.locator('summary').first()).toContainText('Computer architecture');
  assert.deepEqual(await mapArch.locator('[data-path-destination]').evaluateAll(a=>a.map(x=>x.getAttribute('href'))),['#/architecture',...machine.map(([id])=>'#/architecture/'+id),'#/architecture/multicore',...multicore.map(([, ,id])=>'#/architecture/multicore/'+id)]);
  assert.equal(await map.locator('[data-learning-path="tinydb"] [data-path-destination]').count(),17);
  await open();
  assert.deepEqual(await arch.locator('[data-path-destination]').evaluateAll(a=>a.map(x=>x.getAttribute('href'))),['#/architecture',...machine.map(([id])=>'#/architecture/'+id),'#/architecture/multicore',...multicore.map(([, ,id])=>'#/architecture/multicore/'+id)]);
  assert.deepEqual(await db.locator('[data-path-destination]').evaluateAll(a=>a.map(x=>x.getAttribute('href'))),['#/capstone',...checkpoints.map(([id])=>'#/capstone/tinydb-checkpoint-'+id)]);
  assert.deepEqual(await drawer.locator('[data-outline-part="9"] [data-outline-chapter]').evaluateAll(a=>a.map(x=>x.dataset.outlineChapter)),['simd-lanes','simd-compiler','simd-memory','simd-reductions','simd-layout','simd-selection','simd-dispatch']);
  assert.deepEqual(await page.evaluate(()=>Object.keys(cMachine.slices).sort()),machine.map(([id])=>id).sort());
  assert.deepEqual(await page.evaluate(()=>Object.values(cMulticore.specs).map(s=>s.anchor).sort()),multicore.map(([anchor])=>anchor).sort());
  for(const [id,anchor,title] of machine){
   const link=arch.locator('a[data-path-destination][href="#/architecture/'+id+'"]');
   await expect(link).toContainText(title);
   await expect(link.locator('..').locator('a[href="#/chapter/'+anchor+'"]')).toHaveCount(1);
  }
  for(const [anchor,title,id] of multicore){
   const link=arch.locator('[data-path-destination][href="#/architecture/multicore/'+id+'"]');
   await expect(link).toContainText(title);
   await expect(link.locator('..').locator('a[href="#/chapter/'+anchor+'"]')).toHaveCount(1);
  }
  for(const [id,heading] of checkpoints)await expect(db.locator('a[href="#/capstone/tinydb-checkpoint-'+id+'"]')).toHaveText(heading);
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   await expand(mapArch);await expand(mapArch.locator('[data-path-group="memory"]'));await expand(mapDb);
   const mapLink=mapArch.locator('[data-path-destination][href="#/architecture/tlb"]');
   await expect(mapLink).toBeVisible();assert.ok((await mapLink.boundingBox()).height>=44);
   await expect(mapDb.locator('[href="#/capstone/tinydb-checkpoint-eight"]')).toBeVisible();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await open();const summary=arch.locator(':scope > summary');
   if(await arch.evaluate(e=>e.open))await summary.click();
   await summary.focus();await page.keyboard.press('Enter');await expect(arch).toHaveAttribute('open','');
   const group=arch.locator('[data-path-group="execution"]');await expand(group);
   const link=group.locator('[href="#/architecture/pipeline"]');await expect(link).toBeVisible();
   assert.ok((await link.boundingBox()).height>=44);assert.ok((await summary.boundingBox()).height>=44);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.keyboard.press('Escape');await expect(drawer).toBeHidden();await expect(button).toBeFocused();
   await button.tap();await expect(drawer).toBeVisible();
   await expand(db);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.keyboard.press('Escape');
  }
  console.log('PASS map and Contents inventory, responsive disclosures and 44px targets');
  await open();await expand(arch);await expand(arch.locator('[data-path-group="execution"]'));
  await arch.locator('[data-path-destination][href="#/architecture/predictor"]').click();
  await expect(page).toHaveURL(/#\/architecture\/predictor$/);await expect(drawer).toBeHidden();
  await expect(page.locator('#preview-content [data-machine-model="predictor"]')).toBeVisible();
  await open();await expand(db);await db.locator('[href="#/capstone/tinydb-checkpoint-five"]').click();
  await expect(page).toHaveURL(/#\/capstone\/tinydb-checkpoint-five$/);await expect(drawer).toBeHidden();
  await expect(page.locator('#tinydb-checkpoint-five')).toBeFocused();
  // Every named standalone destination actually renders, and selected route opens
  // the proper disclosure with a single current path link, not a second reading.
  for(const [id] of machine){
   await go('#/architecture/'+id);await expect(page.locator('#preview-content h1')).toBeVisible();
   await expect(page.locator('#preview-content [data-machine-model="'+id+'"]')).toBeVisible();
   await open();await expect(arch).toHaveAttribute('open','');
   const link=arch.locator('[href="#/architecture/'+id+'"][data-path-destination]');await expect(link).toBeVisible();await expect(link).toHaveAttribute('aria-current','page');
   assert.ok((await link.textContent()).startsWith(await page.locator('#preview-content h1').textContent()),id+' title drift');
   assert.equal(await drawer.locator('a[aria-current="page"]').count(),1);await page.keyboard.press('Escape');
  }
  await go('#/architecture');await open();const intro=arch.locator('[data-path-destination][href="#/architecture"]');await expect(intro).toHaveText(await page.locator('#preview-content h1').textContent());await expect(intro).toHaveAttribute('aria-current','page');await page.keyboard.press('Escape');
  await go('#/architecture/multicore');await expect(page.locator('#preview-content [data-multicore]')).toHaveCount(3);
  await open();await expect(arch.locator('[data-path-destination][href="#/architecture/multicore"]')).toHaveText(await page.locator('#preview-content h1').textContent());await page.keyboard.press('Escape');
  for(const [id,anchor,title] of machine){
   await go('#/chapter/'+anchor);
   // Chapters 1-2 link to the machine path; later chapters embed the model.
   if(/^(first-program|values)\//.test(anchor)){
    await expect(page.locator('#preview-content [data-machine-model]')).toHaveCount(0);
    await expect(page.locator('#preview-content .machine-optional-link a[href="#/architecture/'+id+'"]')).toBeVisible();
   }else await expect(page.locator('#preview-content [data-machine-model="'+id+'"]')).toBeVisible();
   await open();const chapter=drawer.locator('[data-outline-chapter="'+anchor.split('/')[0]+'"]');
   await expect(chapter.locator('.chapter-model-links a[href="#/architecture/'+id+'"]')).toContainText(title);
   await page.keyboard.press('Escape');
  }
  for(const [anchor,title] of multicore){
   await go('#/chapter/'+anchor);await expect(page.locator('#preview-content [data-multicore]')).toBeVisible();
   await open();await expect(drawer.locator('[data-outline-chapter="'+anchor.split('/')[0]+'"] .chapter-model-links a').filter({hasText:title})).toBeVisible();await page.keyboard.press('Escape');
  }
  for(const [id,title] of checkpoints){
   await go('#/capstone/tinydb-checkpoint-'+id);const h=page.locator('#tinydb-checkpoint-'+id);
   await expect(h).toBeVisible();await expect(h).toBeFocused();await expect(h).toHaveText(title);
   assert.ok((await h.boundingBox()).y>=0&&(await h.boundingBox()).y<900);
   await open();await expect(db).toHaveAttribute('open','');
   await expect(db.locator('[href="#/capstone/tinydb-checkpoint-'+id+'"]')).toHaveAttribute('aria-current','page');
   assert.equal(await drawer.locator('a[aria-current="page"]').count(),1);await page.keyboard.press('Escape');
  }
  console.log('PASS actual named routes, embedded C links and exact checkpoint focus');
  // Owner's actual full Contents → architecture journey. Every chapter link
  // identifies its reading first and opens the exact linked model, not an
  // unrelated collection. The canonical return is independent of history.
  const models=[...machine.map(([id,anchor,title])=>({id,anchor,title,href:'#/architecture/'+id,model:'[data-machine-model="'+id+'"]'})),...multicore.map(([anchor,title,id])=>({id,anchor,title,href:'#/architecture/multicore/'+id,model:'[data-multicore="'+id+'"]'}))];
  const chapterContext=async anchor=>page.evaluate(anchor=>{
   const [chapterId,topicId]=anchor.split('/'),chapter=COURSE.chapters.find(c=>c.id===chapterId),topic=chapter.topics.find(t=>t.id===topicId);
   return {chapter:'Chapter '+chapter.number+': '+chapter.title,lesson:'Lesson '+(chapter.topics.indexOf(topic)+1)+': '+topic.title,contents:'#/course/contents/'+(chapter.part+1)+'/'+chapterId,chapterId};
  },anchor);
  const marks=await page.evaluate(()=>({reading:lessonCompletion.total(),practice:practiceCompletion.total()}));
  const journey=async (entry,method='click',checkModel=true)=>{
   const c=await chapterContext(entry.anchor);
   await go(c.contents);
   const chapter=page.locator('[data-outline-chapter="'+c.chapterId+'"][open]'),group=chapter.locator('.chapter-model-links'),link=group.locator('a[href="'+entry.href+'"]');
   await expect(group).toContainText('Related computer architecture explorations');
   await expect(group).toContainText('not another numbered C lesson');
   await expect(link).toContainText(c.lesson.replace('Lesson','lesson'));
   await expect(link).toContainText(entry.title);
   assert.ok((await link.boundingBox()).height>=44);
   const why=await link.locator('small').last().textContent();
   assert.ok(why.length>20&&!why.includes('undefined'));
   if(method==='keyboard'){await link.focus();await page.keyboard.press('Enter');}else if(method==='tap')await link.tap();else await link.click();
   await expect(page).toHaveURL(url+entry.href);
   const h=page.locator('#preview-content h1'),ctx=page.locator('#preview-content > div > .machine-course-context,#preview-content > .machine-course-context');
   await expect(h).toBeFocused();await expect(ctx).toContainText(c.chapter);await expect(ctx).toContainText(c.lesson);await expect(ctx).toContainText(why);
   await expect(ctx.locator('a[href="#/chapter/'+entry.anchor+'"]')).toHaveCount(1);
   const back=ctx.getByRole('link',{name:'Return to chapter contents'});await expect(back).toHaveAttribute('href',c.contents);
   await expect(page.locator('#preview-content '+entry.model)).toBeVisible();
   if(checkModel){
    const next=page.locator('#preview-content '+entry.model+' [data-machine-move="1"],#preview-content '+entry.model+' [data-mc-move="1"]');
    await next.click();await expect(page.locator('#preview-content '+entry.model)).toHaveAttribute(entry.href.includes('/multicore/')?'data-mc-step':'data-step','1');
   }
   await back.click();await expect(page).toHaveURL(url+c.contents);await expect(chapter).toHaveAttribute('open','');
  };
  for(const entry of models)await journey(entry);
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   await journey(models.find(e=>e.id==='branch'),theme==='light'?'keyboard':'tap',false);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.goBack();await expect(page.locator('#preview-content h1')).toBeInViewport();await expect(page.getByRole('link',{name:'Return to chapter contents'})).toBeInViewport();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.reload();await expect(page.getByRole('link',{name:'Return to chapter contents'})).toHaveAttribute('href','#/course/contents/1/control-flow');
   await page.goForward();await expect(page.locator('[data-outline-chapter="control-flow"]')).toHaveAttribute('open','');
  }
  await page.setViewportSize({width:1440,height:409});
  await go('#/architecture/branch');await expect(page.locator('#preview-content h1')).toBeInViewport();
  await expect(page.getByRole('link',{name:'Return to chapter contents'})).toBeInViewport();
  await expect(page.locator('.machine-path-index')).not.toHaveAttribute('open','');
  await page.locator('.machine-path-index summary').focus();await page.keyboard.press('Enter');await expect(page.locator('.machine-path-index nav a[href="#/architecture/loop"]')).toBeVisible();
  assert.deepEqual(await page.evaluate(()=>({reading:lessonCompletion.total(),practice:practiceCompletion.total()})),marks);
  await page.setViewportSize({width:390,height:900});
  console.log('PASS all 19 chapter links into named model + real state step + canonical return, 8 theme/width journeys, history/reload, desktop short-height orientation and independent marks');

  await go('#/capstone/not-a-checkpoint');await expect(page.locator('#preview-content h1')).toHaveText('Page not found');
  // A model link is not a completion mark; a real reading mark updates once.
  await go('#/chapter/pointers/1');await open();await expand(arch);
  const group=arch.locator('[data-path-group="fundamentals"]');await expand(group);await group.locator('summary').focus();
  const before=await page.evaluate(()=>({reading:lessonCompletion.total(),practice:practiceCompletion.total()}));
  assert.equal(before.reading.available,320);assert.equal(before.practice.available,88);
  await other.goto(url+'#/chapter/pointers/1');await other.locator('[data-lesson-complete]').check();
  await expect.poll(()=>page.evaluate(()=>lessonCompletion.total().done)).toBe(before.reading.done+1);
  await expect(group).toHaveAttribute('open','');await expect(group.locator('summary')).toBeFocused();
  assert.equal(await page.evaluate(()=>lessonCompletion.total().available),320);
  assert.equal(await page.evaluate(()=>practiceCompletion.total().done),before.practice.done);
  await page.keyboard.press('Escape');
  console.log('PASS independent completion and cross-tab disclosure/focus retention');
  await go('#/course');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(map).toBeVisible();
  await journey(models.find(e=>e.id==='predictor'),'tap');
  await journey(models.find(e=>e.id==='placement'),'tap');
  await go('#/capstone/tinydb-checkpoint-nine');await expect(page.locator('#tinydb-checkpoint-nine')).toBeFocused();
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS named learning paths: 21 standalone architecture routes, 19 embedded model links, 16 exact checkpoint routes, 7 SIMD chapters, responsive disclosure/keyboard/touch, independent marks and current offline');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
