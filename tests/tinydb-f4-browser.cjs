// Actual F4 examples, independent transfer markers, real source mapping/export
// and saved-offline current course. No emulated guest launch needed here.
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const cases={
 'retained-versions/1':['g0 sum=170\ng1 sum=179',[['{42,88}','{42,75}']],'g0 sum=170\ng1 sum=91',1],
 'retained-versions/2':['horizon=0 reclaim=0 allow_next=0',[['active[]={1,1}','active[]={0,1}']],'horizon=1 reclaim=1 allow_next=1',2],
 'retained-versions/3':['committed=0 generation=2 log=47',[['limit=64','limit=65']],'committed=1 generation=3 log=65',0],
 'journal-replay/1':['54 44 4c 31 01 01 00 03 01 00 2a 00 00 00 47 03 45 76 65 05 01 00\nlength=22',[['score=71','score=72']],'54 44 4c 31 01 01 00 03 01 00 2a 00 00 00 48 03 45 76 65 05 01 00\nlength=22',1],
 'journal-replay/2':['length=44 status=OPEN_TAIL commits=1 stop=44',[['length=44','length=46']],'length=46 status=SHORT_TAIL commits=1 stop=44',2],
 'journal-replay/3':['complete commit match=1',[['recovered[]={{1,"Ada",91},{42,"Eve",70}}','recovered[]={{1,"Ada",91},{42,"Eve",71}}']],'complete commit match=0',0],
 'verified-checkpoint/1':['verified=0 selected=old log=47',[['candidate={42,71,"Eve"}','candidate={42,70,"Eve"}']],'verified=1 selected=candidate log=4',1],
 'verified-checkpoint/2':['base=2 generation=2 log=4 next_id=1\nlater base=2 generation=3 log=22 next_id=2',[['verified=1','verified=0']],'base=0 generation=2 log=47 next_id=3\nlater base=0 generation=2 log=47 next_id=3',2]
};
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const tab of [page,other])tab.on('pageerror',e=>errors.push(e.message));
  for(const [route,[original,edits,changedOutput,correct]] of Object.entries(cases)){
   await page.goto(url+'#/chapter/'+route);
   const source=fs.readFileSync('native/examples/'+route.replace('/','-')+'.c','utf8'),editor=page.locator('#editor'),prediction=page.locator('#course-prediction');
   await expect(editor).toHaveValue(source);await prediction.fill('Independent prediction: '+changedOutput);
   const run=async output=>{
    await page.locator('#run-button').click();await page.waitForFunction(()=>!document.querySelector('#editor').readOnly);
    assert.equal(await page.locator('#engine-status').textContent(),'Run finished',route);
    assert.equal((await page.locator('#output').textContent()).trim(),output,route);
   };
   await run(original);let changed=source;for(const [a,b] of edits){assert.ok(changed.includes(a));changed=changed.replace(a,b);}
   await editor.fill(changed);await run(changedOutput);
   for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' overflow');
   }
   const marker=page.locator('[data-journal-transfer]'),otherMarker=other.locator('[data-journal-transfer]'),wrong=(correct+1)%3;
   await expect(page.locator('input[name="topic-check"]')).toHaveCount(3);
   await expect(marker).toHaveText('No transfer check recorded.');
   await other.goto(url+'#/chapter/'+route);await expect(otherMarker).toHaveText('No transfer check recorded.');
   await other.locator('input[name="topic-check"][value="'+wrong+'"]').check();await other.locator('[data-topic-check]').click();
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');await expect(otherMarker).toHaveText('No transfer check recorded.');
   assert.equal(await other.evaluate(route=>localStorage.getItem('c-foundry:journal-transfer:v1:'+route),route),null);
   await page.locator('input[name="topic-check"][value="'+correct+'"]').check();await page.locator('[data-topic-check]').click();
   await expect(page.locator('#topic-feedback')).toContainText('Correct.');
   await expect(marker).toHaveText('Transfer checked previously in this browser.');await expect(otherMarker).toHaveText('Transfer checked previously in this browser.');
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');
   assert.equal(await other.locator('input[name="topic-check"]:checked').getAttribute('value'),String(wrong));
   for(const tab of [page,other])assert.equal(await tab.locator('[data-lesson-complete]').isChecked(),false);
   await page.reload();await expect(editor).toHaveValue(changed);await expect(marker).toHaveText('Transfer checked previously in this browser.');
   await expect(prediction).toHaveValue('Independent prediction: '+changedOutput);
   const checkpoint=route.startsWith('retained-')?'fourteen':'fifteen';
   const link=page.locator('.topic-content a[href="#/capstone/tinydb-checkpoint-'+checkpoint+'"]');
   await expect(link).toBeVisible();await link.click();await expect(page.locator('#tinydb-checkpoint-'+checkpoint)).toBeFocused();
   console.log('PASS actual original/edit, transfer and checkpoint route '+route);
  }
  const disclosures=[['fourteen','Compare retained versions and horizon','A sees g0 sum170'],['fifteen','Compare journal boundary and verified reset','Complete commits at lengths34 and47.']];
  for(const [id,label,answerText] of disclosures){
   await page.goto(url+'#/capstone/tinydb-checkpoint-'+id);
   const section=page.locator('[aria-labelledby=tinydb-checkpoint-'+id+']');
   const summary=section.getByText(label,{exact:true}),answer=section.getByText(answerText,{exact:false});
   for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    await expect(answer).toBeHidden();await summary.focus();await summary.press('Enter');await expect(answer).toBeVisible();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await summary.tap();await expect(answer).toBeHidden();
   }
  }
  const sources=[
   ['fourteen','Browser Linux','retained-versions','tinydb-versions','versions.c'],
   ['fifteen','Browser Linux (portable journal)','verified-checkpoint','tinydb-journal','journal.c'],
   ['fifteen','Browser Linux (actual POSIX journal owner)','verified-checkpoint','tinydb-journal-owner','coordinator.c']
  ];
  async function sourceRoute([id,label,chapter,command,name],offline){
   await page.goto(url+'#/capstone/tinydb-checkpoint-'+id);
   await page.locator('[aria-labelledby=tinydb-checkpoint-'+id+']').getByRole('link',{name:label,exact:true}).click();
   await page.waitForURL('**/#/linux/'+chapter+'/make%20project%20PROJECT%3D'+command);
   await expect(page.locator('#linux-command')).toHaveText('make project PROJECT='+command);
   const tools=page.locator('#linux-source-tools'),select=page.locator('#linux-source-file'),edit=page.locator('#linux-source-code');
   if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
   const path='native/projects/tinydb/'+name,original=fs.readFileSync(path,'utf8'),changed=original+'\n/* retained F4 learner draft */\n';
   await expect(select).toHaveValue(path);await expect(edit).toHaveValue(offline?changed:original);
   if(!offline){
    await edit.fill(changed);const download=page.waitForEvent('download');
    await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await(await download).path(),'utf8'),changed);
   }
  }
  for(const source of sources)await sourceRoute(source,false);
  await page.goto(url+'#/capstone/tinydb-checkpoint-fifteen');await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();
  await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});
  await page.locator('#app-status-close').click();await context.setOffline(true);await page.reload();
  for(const source of sources)await sourceRoute(source,true);
  for(const route of ['retained-versions/2','journal-replay/2','verified-checkpoint/2']){
   await page.goto(url+'#/chapter/'+route);
   await expect(page.locator('[data-journal-transfer]')).toHaveText('Transfer checked previously in this browser.');
   assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
  }
  for(const [chapter,module,checkpoint,prior,route,guide] of [['retained-versions','versions',14,'thirteen','retained-versions/3','two-field capacity model'],['journal-replay','journal',15,'fourteen','journal-replay/3','full-row comparison model'],['verified-checkpoint','journal',15,'fourteen','verified-checkpoint/2','metadata reset model']]){
   await page.goto(url+'#/chapter/'+chapter+'/practice');
   const practice=page.locator('.practice-content'),panel=practice.locator('.execution-panel');
   await expect(practice).toContainText('Inline warm-up (not the checkpoint)');
   await expect(practice).toContainText(guide);
   await expect(practice).toContainText('This is not your TinyDB project');
   await expect(panel).toContainText('actual checkpoint '+checkpoint+' learner contract');
   await expect(panel).toContainText('native/projects/tinydb/'+module+'.c');
   await expect(panel).toContainText(prior+' prior edited modules');
   await expect(practice).not.toContainText('Run the portable audit');
   await expect(practice.getByRole('link',{name:'checkpoint '+checkpoint,exact:true})).toHaveAttribute('href','#/capstone/tinydb-checkpoint-'+(checkpoint===14?'fourteen':'fifteen'));
   await expect(panel.locator('.launch-command')).toHaveText('make project PROJECT=tinydb-'+module);
   if(chapter==='verified-checkpoint')await expect(practice).toContainText('make project PROJECT=tinydb-journal-owner');
   let source=fs.readFileSync('native/examples/'+route.replace('/','-')+'.c','utf8');
   for(const [a,b] of cases[route][1])source=source.replace(a,b);
   await expect(page.locator('#editor')).toHaveValue(source);
   await page.locator('#run-button').click();await page.waitForFunction(()=>!document.querySelector('#editor').readOnly);
   assert.equal((await page.locator('#output').textContent()).trim(),cases[route][2]);
   const launch=panel.getByRole('link',{name:'Open Browser Linux'});
   for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),chapter+' practice overflow '+width+' '+theme);
   }
   await launch.focus();await launch.press('Enter');
   await expect(page.locator('#linux-command')).toHaveText('make project PROJECT=tinydb-'+module);
   const tools=page.locator('#linux-source-tools');if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
   const path='native/projects/tinydb/'+module+'.c';
   await expect(page.locator('#linux-source-file')).toHaveValue(path);
   await expect(page.locator('#linux-source-code')).toHaveValue(fs.readFileSync(path,'utf8')+'\n/* retained F4 learner draft */\n');
   await expect(page.locator('#linux-return')).toHaveAttribute('href','#/chapter/'+chapter+'/practice');
   await expect(page.getByRole('button',{name:'Run edited source in Linux'})).toBeEnabled();
   console.log('PASS actual F4 practice model distinct from cumulative learner, responsive keyboard source launch '+chapter);
  }
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS checkpoints 14/15 responsive disclosures, all three actual source exports, current offline retained drafts, transfer and practice');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
})().catch(error=>{console.error(error);process.exitCode=1});
