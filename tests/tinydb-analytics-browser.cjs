// Actual inline C execution of all six original and transferred examples;
// actual learner command/source routes and separate checkpoint predictions.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const cases={
 'columnar-pipeline/1':['5 & ~0 = 5\n11 & ~1 = 10\n1 & ~0 = 1',[['hi=90','hi=100']],'5 & ~0 = 5\n11 & ~0 = 11\n1 & ~0 = 1'],
 'columnar-pipeline/2':['0:30 2:50 5:60 7:80 8:90\ncount=5',[['{5,10,1}','{7,10,1}']],'0:30 1:10 2:50 5:60 7:80 8:90\ncount=6'],
 'columnar-pipeline/3':['row_count=5 ordered_match=1',[['{0,2,5,7,8}','{2,0,5,7,8}']],'row_count=5 ordered_match=0'],
 'columnar-aggregates/1':['count=5 sum=425 min=80 max=90 has_rows=1',[['count=5','count=0']],'count=0 sum=0 min=0 max=0 has_rows=0'],
 'columnar-aggregates/2':['retained 10:20 selected=0\nfresh 10:88 selected=1',[['live.score=88','live.score=100']],'retained 10:20 selected=0\nfresh 10:100 selected=0'],
 'columnar-aggregates/3':['rows=9 filter_calls=2 logical_threshold_tests=18\nmask_intersections=3 lane_checks=9 reductions=5\npayload_elements=18',[['hi=90','hi=100'],['selected=5','selected=6']],'rows=9 filter_calls=1 logical_threshold_tests=9\nmask_intersections=3 lane_checks=9 reductions=6\npayload_elements=18']
};
const answers={'columnar-pipeline/1':1,'columnar-pipeline/2':2,'columnar-pipeline/3':1,'columnar-aggregates/1':0,'columnar-aggregates/2':2,'columnar-aggregates/3':1};
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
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
   // On the first aggregate lesson the actual packed SUM table traces the
   // two full masked batches and scalar tail, while the inline code is scalar.
   if(route==='columnar-aggregates/1'){
    await expect(page.locator('.topic-content a[href="#/chapter/simd-reductions/1"]')).toHaveText('horizontal SIMD reduction');
    const table=page.locator('.topic-content .lesson-table');
    await expect(table.locator('caption')).toHaveText('Actual TinyDB range [80,90]: zero rejected lanes, reduce full batches, then add the live tail');
    assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.querySelectorAll('th,td')].map(cell=>cell.textContent))),[
     ['Base 0, mask 5','90, 0, 90, 0','180'],
     ['Base 4, mask 10','0, 80, 0, 85','165'],
     ['Base 8, mask 1','80 (scalar tail)','80']
    ]);
    await editor.fill(source.replace('{0,2,5,7,8}','{3}').replace('count=5','count=1'));await run('count=1 sum=0 min=0 max=0 has_rows=1');
    await editor.fill(changed);
   }
   for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' overflow '+width);
   }
   const correct=answers[route],wrong=(correct+1)%3;
   const marker=page.locator('[data-columnar-transfer]'),otherMarker=other.locator('[data-columnar-transfer]');
   await other.goto(url+'#/chapter/'+route);
   await expect(marker).toHaveAttribute('data-columnar-transfer',route);
   await expect(marker).toHaveText('No transfer check recorded.');
   await other.locator('input[name="topic-check"][value="'+wrong+'"]').check();await other.locator('[data-topic-check]').click();
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');
   await expect(otherMarker).toHaveText('No transfer check recorded.');
   assert.equal(await other.evaluate(route=>localStorage.getItem('c-foundry:columnar-transfer:v1:'+route),route),null);
   await page.locator('input[name="topic-check"][value="'+correct+'"]').check();await page.locator('[data-topic-check]').click();
   await expect(page.locator('#topic-feedback')).toContainText('Correct.');
   await expect(marker).toHaveText('Transfer checked previously in this browser.');
   await expect(otherMarker).toHaveText('Transfer checked previously in this browser.');
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');
   assert.equal(await other.locator('input[name="topic-check"]:checked').getAttribute('value'),String(wrong));
   assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false,'Transfer must not mark completion');
   assert.equal(await other.locator('[data-lesson-complete]').isChecked(),false);
   assert.equal(await page.evaluate(route=>localStorage.getItem('c-foundry:columnar-transfer:v1:'+route),route),'true');
   await page.reload();await expect(editor).toHaveValue(changed);
   await expect(marker).toHaveText('Transfer checked previously in this browser.');
   await expect(prediction).toHaveValue('Independent prediction: '+expected);
   const link=page.locator('.topic-content a[href="#/capstone/tinydb-checkpoint-ten"]');
   await expect(link).toBeVisible();await link.click();await expect(page.locator('#tinydb-checkpoint-ten')).toBeFocused();
   console.log('PASS original, edited, prediction, question, retained draft and checkpoint link '+route);
  }
  const checkpoint=page.locator('[aria-labelledby=tinydb-checkpoint-ten]');
  await expect(checkpoint).toContainText('masked horizontal SUM of complete four-lane batches, with scalar tails');
  await expect(checkpoint).toContainText('Optional native packed SUM experiment:');
  await expect(checkpoint).toContainText('export your verified current work archive');
  await expect(checkpoint).toContainText('downloading the original course source bundle does not carry your learner edits');
  await expect(checkpoint.locator('a[href="#/chapter/simd-reductions/1"]')).toHaveText('horizontal SIMD reduction');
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
  await page.goto(url+'#/chapter/columnar-aggregates/3');await expect(page.locator('[data-columnar-transfer]')).toHaveText('Transfer checked previously in this browser.');
  assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
  await page.goto(url+'#/chapter/columnar-pipeline/practice');
  await expect(page.getByRole('heading',{name:'Inline warm-up (not the checkpoint)'})).toBeVisible();
  await expect(page.locator('.practice-content')).toContainText('not your TinyDB project');
  await expect(page.locator('.practice-content')).toContainText('native/projects/tinydb/analytics.c');
  await expect(page.locator('.practice-content')).toContainText('make project PROJECT=tinydb-analytics');
  await expect(page.locator('.practice-content')).toContainText('The inline output is not a checkpoint check.');
  await page.goto(url+'#/chapter/columnar-aggregates/practice');
  await expect(page.locator('.practice-content')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Inline warm-up (not the checkpoint)'})).toBeVisible();
  await expect(page.locator('.practice-content')).toContainText('The inline output is not a checkpoint check.');
  await expect(page.locator('.practice-content .execution-panel')).toContainText('Run the actual checkpoint 10 learner contract, not the inline illustration.');
  await expect(page.locator('.practice-content .execution-panel')).toContainText('native/projects/tinydb/analytics.c');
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
