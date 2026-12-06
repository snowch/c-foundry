// Actual inline C originals/transfers, exact learner source, checkpoint and offline route.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const cases={
 'typed-selection/1':['30 Ada 90\n50 Eve 90\n60 Kai 80\n80 Ali 85\ncount=4',[['score_hi=90','score_hi=100']],'30 Ada 90\n40 Mia 100\n50 Eve 90\n60 Kai 80\n80 Ali 85\ncount=5'],
 'typed-selection/2':['ID first=7 score first=5 final=4',[['score_hi=90','score_hi=100']],'ID first=7 score first=6 final=5'],
 'typed-selection/3':['ID estimate=9 score estimate=1 AUTO=score\nfull domains: ID=9 score=9 AUTO=ID',[['id_lo=20,id_hi=80','id_lo=30,id_hi=30']],'ID estimate=1 score estimate=1 AUTO=ID\nfull domains: ID=9 score=9 AUTO=ID'],
 'typed-joins/1':['30,7:90\n30,9:90\n50,7:90\n50,9:90\n60,2:80\n80,6:85\npairs=6 comparisons=20',[['{30,90}','{30,88}']],'50,7:90\n50,9:90\n60,2:80\n80,6:85\npairs=4 comparisons=20'],
 'typed-joins/2':['60,2:80\n80,6:85\n30,7:90\n30,9:90\n50,7:90\n50,9:90\npairs=6 run heads=4',[['{7,90}','{7,88}']],'60,2:80\n80,6:85\n30,9:90\n50,9:90\npairs=4 run heads=5'],
 'typed-joins/3':['10,7:84\n20,6:100\n30,2:80\n40,2:80\nbuild=5 probes=16 pairs=4 index_slots=20',[['{9,88}','{9,80}']],'10,7:84\n20,6:100\n30,9:80\n30,2:80\n40,9:80\n40,2:80\nbuild=5 probes=16 pairs=6 index_slots=20'],
 'typed-joins/4':['selected=4,5 pairs=6 nested=20\nmerge heads=4 row sort=10 pair sort=12\nmaximum bounded pairs=256',[['left=4,right=5,pairs=6','left=16,right=16,pairs=256'],['heads=4,row_sort=10,pair_sort=12','heads=1,row_sort=30,pair_sort=255']],'selected=16,16 pairs=256 nested=256\nmerge heads=1 row sort=30 pair sort=255\nmaximum bounded pairs=256']
};
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),other=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));other.on('pageerror',e=>errors.push(e.message));
  const correctAnswers={'typed-selection/1':1,'typed-selection/2':2,'typed-selection/3':0,'typed-joins/1':2,'typed-joins/2':1,'typed-joins/3':0,'typed-joins/4':1};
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
   for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' overflow '+width);
   }
   const correct=correctAnswers[route],wrong=(correct+1)%3;
   const marker=page.locator('[data-operators-transfer]'),otherMarker=other.locator('[data-operators-transfer]');
   await expect(page.locator('input[name="topic-check"]')).toHaveCount(3);
   await expect(marker).toHaveText('No transfer check recorded.');
   await other.goto(url+'#/chapter/'+route);
   await expect(otherMarker).toHaveText('No transfer check recorded.');
   await other.locator('input[name="topic-check"][value="'+wrong+'"]').check();await other.locator('[data-topic-check]').click();
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');
   await expect(otherMarker).toHaveText('No transfer check recorded.');
   assert.equal(await other.evaluate(route=>localStorage.getItem('c-foundry:operators-transfer:v1:'+route),route),null);
   await page.locator('input[name="topic-check"][value="'+correct+'"]').check();await page.locator('[data-topic-check]').click();
   await expect(page.locator('#topic-feedback')).toContainText('Correct.');
   await expect(marker).toHaveText('Transfer checked previously in this browser.');
   await expect(otherMarker).toHaveText('Transfer checked previously in this browser.');
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');
   assert.equal(await other.locator('input[name="topic-check"]:checked').getAttribute('value'),String(wrong));
   assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
   assert.equal(await other.locator('[data-lesson-complete]').isChecked(),false);
   assert.equal(await page.evaluate(route=>localStorage.getItem('c-foundry:operators-transfer:v1:'+route),route),'true');
   await page.reload();await expect(editor).toHaveValue(changed);
   await expect(marker).toHaveText('Transfer checked previously in this browser.');
   await expect(prediction).toHaveValue('Independent prediction: '+expected);
   const link=page.locator('.topic-content a[href="#/capstone/tinydb-checkpoint-eleven"]');
   await expect(link).toBeVisible();await link.click();await expect(page.locator('#tinydb-checkpoint-eleven')).toBeFocused();
   console.log('PASS original, transferred, independent prediction, question, draft and actual checkpoint route '+route);
  }
  const checkpoint=page.locator('[aria-labelledby=tinydb-checkpoint-eleven]');
  const first=checkpoint.getByText('Compare typed selection',{exact:true}),second=checkpoint.getByText('Compare ordered join pairs',{exact:true});
  const answer=checkpoint.getByText('IDs 30, 50, 60, 80; scores',{exact:false}),pairs=checkpoint.getByText('(30,7,90), (30,9,90)',{exact:false});
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   for(const [summary,result] of [[first,answer],[second,pairs]]){
    await expect(result).toBeHidden();await summary.focus();await summary.press('Enter');await expect(result).toBeVisible();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await summary.tap();await expect(result).toBeHidden();
   }
  }
  const path='native/projects/tinydb/operators.c',tools=page.locator('#linux-source-tools'),editor=page.locator('#linux-source-code'),select=page.locator('#linux-source-file');
  const open=async()=>{
   await checkpoint.getByRole('link',{name:'Browser Linux'}).click();
   await page.waitForURL('**/#/linux/typed-joins/make%20project%20PROJECT%3Dtinydb-operators');
   await expect(page.locator('#linux-command')).toHaveText('make project PROJECT=tinydb-operators');
   if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
   await expect(select).toHaveValue(path);
  };
  await open();const starter=fs.readFileSync(path,'utf8');await expect(editor).toHaveValue(starter);
  const changed=starter+'\n/* own operators draft */\n';await editor.fill(changed);
  const download=page.waitForEvent('download');await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await(await download).path(),'utf8'),changed);
  await page.goto(url+'#/capstone/tinydb-checkpoint-eleven');await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});
  await page.locator('#app-status-close').click();await context.setOffline(true);await page.reload();await expect(page.locator('#tinydb-checkpoint-eleven')).toBeFocused();
  await open();await expect(editor).toHaveValue(changed);
  for(const route of ['typed-selection/2','typed-joins/4']){
   await page.goto(url+'#/chapter/'+route);
   await expect(page.locator('[data-operators-transfer]')).toHaveText('Transfer checked previously in this browser.');
   assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
  }
  for(const chapter of ['typed-selection','typed-joins']){
   const selection=chapter==='typed-selection';
   const route=chapter+'/'+(selection?'3':'4');
   await page.goto(url+'#/chapter/'+chapter+'/practice');
   const practice=page.locator('.practice-content'),panel=practice.locator('.execution-panel');
   await expect(practice).toBeVisible();
   await expect(practice.getByRole('heading',{name:'Inline warm-up (not the checkpoint)'})).toBeVisible();
   await expect(practice.getByRole('heading',{name:'Implement your changes'})).toHaveCount(0);
   await expect(practice).toContainText('This is not your TinyDB project and the inline output is not a checkpoint check.');
   await expect(practice).toContainText(path);
   await expect(practice.getByRole('link',{name:'checkpoint 11',exact:true})).toHaveAttribute('href','#/capstone/tinydb-checkpoint-eleven');
   await expect(practice.getByRole('link',{name:selection?'the next practice':'the preceding practice'})).toHaveAttribute('href','#/chapter/'+(selection?'typed-joins':'typed-selection')+'/practice');
   if(selection){
    const oracle=practice.getByRole('link',{name:'row oracle in lesson 1'});
    await expect(oracle).toHaveAttribute('href','#/chapter/typed-selection/1');
    await expect(practice.getByRole('link',{name:'lesson 3'})).toHaveAttribute('href','#/chapter/typed-selection/3');
    await expect(practice).toContainText('estimator draft');
    await oracle.focus();await oracle.press('Enter');
    await expect(page.locator('h1:visible')).toBeFocused();
    await expect(page.locator('#editor')).toHaveValue(fs.readFileSync('native/examples/typed-selection-1.c','utf8').replace('score_hi=90','score_hi=100'));
    await page.goBack();await expect(practice).toBeVisible();
    await expect(panel).toContainText('expect failures until the next practice is implemented');
   }else{
    await expect(practice).toContainText('Changing constants does not run or measure the actual joins');
    await expect(panel).toContainText('both selection orders and all three actual joins against independent fixtures');
   }
   await expect(panel).toContainText('retain your ten prior edited modules');
   await expect(panel).toContainText('restore your work archive first if starting a fresh guest');
   await expect(panel).toContainText('Edit a course file in this browser');
   await expect(panel).toContainText('Run edited source in Linux');
   await expect(panel.locator('.launch-command')).toHaveText('make project PROJECT=tinydb-operators');
   const practiceEditor=page.locator('#editor');
   let practiceSource=fs.readFileSync('native/examples/'+route.replace('/','-')+'.c','utf8');
   for(const [before,after] of cases[route][1])practiceSource=practiceSource.replace(before,after);
   await expect(practiceEditor).toHaveValue(practiceSource);
   await page.locator('#run-button').click();await page.waitForFunction(()=>!document.querySelector('#editor').readOnly);
   assert.equal(await page.locator('#engine-status').textContent(),'Run finished');
   assert.equal((await page.locator('#output').textContent()).trim(),cases[route][2]);
   const launch=panel.getByRole('link',{name:'Open Browser Linux'});
   for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),chapter+' practice overflow '+width+' '+theme);
    await expect(launch).toBeVisible();
   }
   await launch.focus();await expect(launch).toBeFocused();await launch.press('Enter');
   await page.waitForURL('**/#/linux/'+chapter+'/make%20project%20PROJECT%3Dtinydb-operators/practice');
   await expect(page.locator('#linux-command')).toHaveText('make project PROJECT=tinydb-operators');
   if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
   await expect(select).toHaveValue(path);
   await expect(editor).toHaveValue(changed);
   await expect(page.getByRole('button',{name:'Run edited source in Linux'})).toBeEnabled();
   await expect(page.locator('#linux-return')).toHaveAttribute('href','#/chapter/'+chapter+'/practice');
   await page.locator('#linux-return').focus();await page.keyboard.press('Enter');
   await expect(practice).toBeVisible();
   await expect(practiceEditor).toHaveValue(practiceSource);
   assert.equal(await page.locator('[data-project-complete]').isChecked(),false);
  }
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS actual checkpoint 11 responsive predictions, source selection/export, current offline retained source and both two-context keyboard practice launches');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(error=>{console.error(error);process.exitCode=1});
