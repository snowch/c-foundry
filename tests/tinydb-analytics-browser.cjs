// Actual inline C execution of all six original and transferred examples;
// actual learner command/source routes and separate checkpoint predictions.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const cases={
 'columnar-pipeline/1':['5 & ~0 = 5\n11 & ~1 = 10\n1 & ~0 = 1',[['hi=90','hi=100']],'5 & ~0 = 5\n11 & ~0 = 11\n1 & ~0 = 1'],
 'columnar-pipeline/2':['0:30 2:50 5:60 7:80 8:90 \ncount=5',[['{5,10,1}','{7,10,1}']],'0:30 1:10 2:50 5:60 7:80 8:90 \ncount=6'],
 'columnar-pipeline/3':['row_count=5 ordered_match=1',[['{0,2,5,7,8}','{2,0,5,7,8}']],'row_count=5 ordered_match=0'],
 'columnar-aggregates/1':['count=5 sum=425 min=80 max=90 has_rows=1',[['count=5','count=0']],'count=0 sum=0 min=0 max=0 has_rows=0'],
 'columnar-aggregates/2':['retained 10:20 selected=0\nfresh 10:88 selected=1',[['live.score=88','live.score=100']],'retained 10:20 selected=0\nfresh 10:100 selected=0'],
 'columnar-aggregates/3':['rows=9 filter_calls=2 logical_threshold_tests=18\nmask_intersections=3 lane_checks=9 reductions=5\npayload_elements=18',[['hi=90','hi=100'],['selected=5','selected=6']],'rows=9 filter_calls=1 logical_threshold_tests=9\nmask_intersections=3 lane_checks=9 reductions=6\npayload_elements=18']
};
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  for(const [route,[original,edits,expected]] of Object.entries(cases)){
   await page.goto(url+'#/chapter/'+route);
   const editor=page.locator('#editor'),prediction=page.locator('#course-prediction');
   const source=fs.readFileSync('native/examples/'+route.replace('/','-')+'.c','utf8');
   await expect(editor).toHaveValue(source);await prediction.fill('Independent prediction: '+expected);
   const run=async text=>{
    await page.locator('#run-button').click();
    await page.waitForFunction(()=>!document.querySelector('#editor').readOnly);
    assert.equal(await page.locator('#engine-status').textContent(),'Run finished',route);
    assert.equal((await page.locator('#output').textContent()).trim(),text,route);
   };
   await run(original);
   let changed=source;for(const [a,b] of edits){assert.ok(changed.includes(a));changed=changed.replace(a,b);}
   await editor.fill(changed);await run(expected);
   // On the first aggregate lesson a zero-valued row must not look empty.
   if(route==='columnar-aggregates/1'){
    await editor.fill(source.replace('{0,2,5,7,8}','{3}').replace('count=5','count=1'));await run('count=1 sum=0 min=0 max=0 has_rows=1');
    await editor.fill(changed);
   }
   for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' overflow '+width);
   }
   await page.locator('input[name="topic-check"][value="1"]').check();await page.locator('[data-topic-check]').click();
   await expect(page.locator('#topic-feedback')).toContainText('Not quite.');
   await page.locator('input[name="topic-check"][value="0"]').check();await page.locator('[data-topic-check]').click();
   await expect(page.locator('#topic-feedback')).toContainText('Correct.');
   await page.reload();await expect(editor).toHaveValue(changed);
   await expect(prediction).toHaveValue('Independent prediction: '+expected);
   const link=page.locator('.topic-content a[href="#/capstone/tinydb-checkpoint-ten"]');
   await expect(link).toBeVisible();await link.click();await expect(page.locator('#tinydb-checkpoint-ten')).toBeFocused();
   console.log('PASS original, edited, prediction, question, retained draft and checkpoint link '+route);
  }
  const checkpoint=page.locator('[aria-labelledby=tinydb-checkpoint-ten]');
  const first=checkpoint.getByText('Compare the composed prediction',{exact:true}),second=checkpoint.getByText('Compare old and fresh analytics',{exact:true});
  const answer=checkpoint.getByText('Lower masks 5, 11, 1',{exact:false}),transfer=checkpoint.getByText('The old snapshot still returns count 5',{exact:false});
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   for(const [summary,result] of [[first,answer],[second,transfer]]){
    await expect(result).toBeHidden();await summary.focus();await summary.press('Enter');await expect(result).toBeVisible();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await summary.tap();await expect(result).toBeHidden();
   }
  }
  const path='native/projects/tinydb/analytics.c',tools=page.locator('#linux-source-tools'),editor=page.locator('#linux-source-code'),select=page.locator('#linux-source-file');
  const open=async()=>{
   await checkpoint.getByRole('link',{name:'Browser Linux'}).click();
   await page.waitForURL('**/#/linux/columnar-aggregates/make%20project%20PROJECT%3Dtinydb-analytics');
   await expect(page.locator('#linux-command')).toHaveText('make project PROJECT=tinydb-analytics');
   if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
   await expect(select).toHaveValue(path);
  };
  await open();const starter=fs.readFileSync(path,'utf8');await expect(editor).toHaveValue(starter);
  const changed=starter+'\n/* isolated learner draft */\n';await editor.fill(changed);
  const download=page.waitForEvent('download');await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await(await download).path(),'utf8'),changed);
  await page.goto(url+'#/capstone/tinydb-checkpoint-ten');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});
  await page.locator('#app-status-close').click();await context.setOffline(true);await page.reload();await expect(page.locator('#tinydb-checkpoint-ten')).toBeFocused();
  await open();await expect(editor).toHaveValue(changed);
  await page.goto(url+'#/chapter/columnar-aggregates/practice');
  await expect(page.locator('.practice-content')).toBeVisible();
  await expect(page.locator('.launch-command')).toHaveText('make project PROJECT=tinydb-analytics');
  // The practice uses the same saved inline draft as its last lesson.
  const practiceEditor=page.locator('#editor');
  await expect(practiceEditor).toHaveValue(fs.readFileSync('native/examples/columnar-aggregates-3.c','utf8').replace('hi=90','hi=100').replace('selected=5','selected=6'));
  await page.locator('#run-button').click();await page.waitForFunction(()=>!document.querySelector('#editor').readOnly);
  assert.equal(await page.locator('#engine-status').textContent(),'Run finished');
  assert.equal((await page.locator('#output').textContent()).trim(),cases['columnar-aggregates/3'][2]);
  assert.deepEqual(errors,[]);
  await context.close();console.log('PASS checkpoint 10 responsive keyboard/touch folded predictions, source editor, exact export, verified offline draft');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(error=>{console.error(error);process.exitCode=1});
