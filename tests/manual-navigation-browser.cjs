const {chromium}=require('playwright'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
async function checkCodeSpacing(block){
 const metrics=await block.evaluate(pre=>{
  function lineY(text){
   const walker=document.createTreeWalker(pre,NodeFilter.SHOW_TEXT);let node;
   while(node=walker.nextNode()){
    const index=node.data.indexOf(text);if(index<0)continue;
    const range=document.createRange();range.setStart(node,index);range.setEnd(node,index+1);return range.getBoundingClientRect().y;
   }
   throw new Error('Missing example line: '+text);
  }
  return {br:pre.querySelectorAll('br').length,lineHeight:parseFloat(getComputedStyle(pre).lineHeight),gap:lineY('va_list ap;')-lineY('char *p = NULL;')};
 });
 assert.equal(metrics.br,0);assert.ok(Math.abs(metrics.gap-metrics.lineHeight)<1,JSON.stringify(metrics));
}
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'#/chapter/first-program/1');const starter=await page.locator('#editor').inputValue(),draft=starter+'\n// retain draft while using manual';
  await page.locator('#editor').fill(draft);
  const manual=page.getByRole('link',{name:'Man (3): C library manual pages'});
  for(const width of [320,390,768,1280])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});if(await page.locator('html').getAttribute('data-theme')!==theme)await page.locator('#theme').click();
   const box=await manual.boundingBox();assert.ok(box.height>=44&&box.width>=44);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await manual.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#manual-section-filter').inputValue(),'3');
   assert.equal(await page.locator('#manual-count').textContent(),'81 entries');
   await page.locator('#manual-search').fill('printf(3)');assert.equal(await page.locator('#manual-count').textContent(),'1 entry');
   await page.locator('#manual-index li:not([hidden]) a').tap();assert.match(await page.locator('.manual-reader h1').textContent(),/printf\(3\)/);
   const code=page.locator('.manual-reader pre').filter({hasText:'Determine required size'});await checkCodeSpacing(code);
   if(width===390){fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/manual-header-'+theme+'.png'});await code.screenshot({path:'test-results/manual-printf-code-'+theme+'.png'});}
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.goBack();assert.equal(await page.locator('#manual-section-filter').inputValue(),'3');assert.equal(await page.locator('#manual-search').inputValue(),'printf(3)');assert.equal(await page.locator('#manual-count').textContent(),'1 entry');
   await page.goBack();assert.equal(await page.locator('#editor').inputValue(),draft);
  }
  await manual.tap();await page.locator('#manual-section-filter').selectOption('2');assert.equal(await page.locator('#manual-count').textContent(),'12 entries');
  await page.locator('#manual-search').fill('man 2 open');assert.equal(await page.locator('#manual-index li:not([hidden]) a').textContent(),'open(2)');
  await page.locator('#manual-search').fill('not-included');assert.match(await page.locator('#manual-count').textContent(),/No included entries match/);
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();assert.equal(await page.locator('#manual-section-filter').inputValue(),'2');assert.equal(await page.locator('#manual-search').inputValue(),'not-included');assert.match(await page.locator('#manual-count').textContent(),/No included entries match/);
  await page.locator('#manual-section-filter').selectOption('3');
  await page.locator('#manual-search').fill('fgets(3)');await page.locator('#manual-index li:not([hidden]) a').click();assert.match(await page.locator('.manual-reader').innerText(),/RETURN VALUE/);
  await page.goto(url+'#/chapter/first-program/1');assert.equal(await page.locator('#editor').inputValue(),draft);assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
  await page.locator('[data-lesson-complete]').check();
  await manual.tap();await page.locator('#manual-section-filter').selectOption('2');await page.locator('#manual-search').fill('man 2 open');await page.locator('#manual-index li:not([hidden]) a').click();
  await page.goBack();assert.equal(await page.locator('#manual-section-filter').inputValue(),'2');assert.equal(await page.locator('#manual-search').inputValue(),'man 2 open');
  assert.equal(await page.locator('#manual-count').textContent(),'1 entry');assert.equal(await page.locator('#manual-index li:not([hidden]) a').textContent(),'open(2)');
  await page.goBack();assert.equal(await page.locator('#editor').inputValue(),draft);assert.equal(await page.locator('[data-lesson-complete]').isChecked(),true);
  await page.reload();assert.equal(await page.locator('#editor').inputValue(),draft);assert.equal(await page.locator('[data-lesson-complete]').isChecked(),true);
  // A new header entry starts at section 3, not the previous history entry.
  await manual.tap();assert.equal(await page.locator('#manual-section-filter').inputValue(),'3');assert.equal(await page.locator('#manual-search').inputValue(),'');
  await page.setViewportSize({width:390,height:900});
  await page.goto(url+'#/chapter/first-program/6');await page.locator('#help-open-manual').tap();await page.locator('#help-manual-section').selectOption('EXAMPLES');
  await checkCodeSpacing(page.locator('#help-manual-content pre').filter({hasText:'Determine required size'}));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  // Offline actual ATTRIBUTES lookup and authored cross-reference, without
  // editing the imported body or requiring the original attributes(7) page.
  await page.locator('#help-manual-section').selectOption('ATTRIBUTES');assert.match(await page.locator('#help-manual-content').innerText(),/Thread safety[\s\S]+MT-Safe locale/);
  await page.locator('#help-attributes-note a').tap();assert.match(await page.locator('.manual-reader h1').textContent(),/Course notes: attributes\(7\)/);assert.match(await page.locator('.manual-reader').innerText(),/not a copy of the original/);assert.match(await page.locator('.manual-reader').innerText(),/async-signal safety/);
  await page.locator('.manual-reader a[href="#/manual/printf.3"]').tap();assert.match(await page.locator('.manual-reader h1').textContent(),/printf\(3\)/);await page.locator('.manual-attributes-link a').tap();assert.match(await page.locator('.manual-reader h1').textContent(),/attributes\(7\)/);
  await page.locator('.manual-reader a[href="#/chapter/first-program/6"]').tap();const savedDraft=await page.locator('#editor').inputValue();
  await page.locator('#help-attribute-value').selectOption('safe');await page.locator('#help-attribute-claim').selectOption('atomic');await page.locator('#help-check-attributes').tap();assert.match(await page.locator('#help-attributes-feedback').textContent(),/Not yet/);
  await page.locator('#help-attribute-claim').selectOption('call');await page.locator('#help-check-attributes').tap();assert.match(await page.locator('#help-attributes-feedback').textContent(),/Correct/);
  for(const width of [320,390,768]){await page.setViewportSize({width,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);const fits=await page.locator('.help-attributes select').evaluateAll(selects=>selects.every(select=>{const style=getComputedStyle(select),ctx=document.createElement('canvas').getContext('2d');ctx.font=style.font;return [...select.options].every(option=>ctx.measureText(option.textContent).width<=select.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-18)}));assert.equal(fits,true,'attribute select options fit at '+width);await page.locator('.help-attributes').screenshot({path:`test-results/manual-attributes-${width}.png`});}
  await page.reload();assert.equal(await page.locator('#help-attribute-value').inputValue(),'safe');assert.equal(await page.locator('#help-attribute-claim').inputValue(),'call');assert.equal(await page.locator('#editor').inputValue(),savedDraft);assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
  await page.locator('.help-attributes a[href="#/reference/manual-attributes"]').tap();await page.screenshot({path:'test-results/manual-attributes-offline-note.png',fullPage:true});
  const advanced=page.locator('.attributes-part8-exercise');
  assert.equal(await advanced.evaluate(el=>el.open),false,'keep beginner note collapsed');
  await advanced.locator(':scope > summary').tap();
  assert.equal(await page.locator('#attributes-demo-source').textContent(),fs.readFileSync('native/demos/thread-attributes.c','utf8'));
  const answer=advanced.locator('.attributes-transfer-answer');
  assert.equal(await answer.evaluate(el=>el.open),false);
  await answer.locator('summary').tap();
  assert.match(await answer.innerText(),/accepted=0 records=0/);
  assert.match(await answer.innerText(),/log id=1 value=17/);
  assert.match(await advanced.innerText(),/possible interleaving, not an executed data race/);
  for(const width of [320,390,768]){
   await page.setViewportSize({width,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.screenshot({path:`test-results/attributes-part8-${width}.png`,fullPage:true});
  }
  for(const route of ['threads/3','coordination/1','atomics/1']){
   await page.goto(url+'#/chapter/'+route);await page.locator('.topic-content').waitFor();
   await page.locator('.topic-content a[href="#/reference/manual-attributes"]').tap();
   await page.locator('.attributes-part8-exercise').waitFor();
   assert.match(await page.locator('.manual-reader h1').textContent(),/Course notes: attributes/);
   await page.goBack();await page.locator('.topic-content').waitFor();
   assert.equal(new URL(page.url()).hash,'#/chapter/'+route);
  }
  await page.goto(url+'#/chapter/first-program/6');assert.equal(await page.locator('#editor').inputValue(),savedDraft);

  const readingMap=page.locator('.help-manual-map');
  assert.equal(await readingMap.evaluate(el=>el.open),false);
  await readingMap.locator(':scope > summary').tap();
  assert.equal(await readingMap.locator('.help-manual-map-answer').evaluate(el=>el.open),false);
  await page.locator('#help-open-manual').tap();
  await page.locator('#help-manual-section').selectOption('SEE_ALSO');
  await page.locator('#help-see-also-note a').tap();
  assert.match(await page.locator('.manual-reader h1').textContent(),/puts\(3\)/);
  assert.match(await page.locator('.manual-reader').innerText(),/nonnegative number on success/);
  await page.goBack();
  assert.equal(await page.locator('#editor').inputValue(),savedDraft);
  console.log('PASS offline manual reading map and included puts cross-reference');


  assert.deepEqual(errors,[]);await context.close();console.log('PASS header manual lookup via keyboard/touch, mobile/desktop both themes, standalone and embedded code spacing, offline service-worker lookup and preserved editor draft/completion');
 }finally{await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
