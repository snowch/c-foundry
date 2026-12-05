const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const edits=require('./fixtures/g4b-tree-graph-edits.json');
const tasks=[
 {chapter:'trees-heaps',last:'6',workshop:'6',prerequisite:'5',id:'task-choice',function:'bool choose_task',cases:8,starter:2,answer:2,starterOutput:'found=0 id=-999 priority=999 sequence=101 active=0 input_unchanged=1 rejected_unchanged=1',sampleOutput:'found=1 id=40 priority=1 sequence=3 active=1 input_unchanged=1 rejected_unchanged=1',wrong:['candidate->active &&','true &&']},
 {chapter:'graphs',last:'6',workshop:'6',prerequisite:'4',id:'ready-order',function:'bool ready_order',cases:8,starter:2,answer:0,starterOutput:'ok=0 order=- order_valid=0 guard_unchanged=1 graph_unchanged=1',sampleOutput:'ok=1 order=0,1,2,3,4 order_valid=1 guard_unchanged=1 graph_unchanged=1',wrong:['if (ready) { chosen=v; break; }','if (ready) { chosen=v; }']}
];
function learnerEdit(source,task){
 const begin=source.indexOf(task.function),end=source.indexOf('\n}',begin)+3;
 assert.ok(begin>=0&&end>begin);return source.slice(0,begin)+edits[task.id]+source.slice(end);
}
exports.checkTreeGraphTransfer=async function(browser,url){
 fs.mkdirSync('test-results/g4b-tree-graph',{recursive:true});
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
 try{
  const editor=page.locator('#editor'),runner=page.locator('#code-runner-open'),check=page.locator('#check-button'),count=page.locator('#test-count');
  const run=async (expected,keyboard=false)=>{
   if(keyboard){await check.focus();await page.keyboard.press('Enter');}else await check.tap();
   await expect(check).toBeEnabled({timeout:120000});
   await expect(count).toHaveText(expected,{timeout:120000});
  };
  // A real manual run must show the literal output without warning clutter.
  const manual=async expected=>{
   await page.locator('#run-button').tap();
   await page.waitForFunction(()=>document.querySelector('#engine-status').textContent==='Run finished',null,{timeout:120000});
   await expect(page.locator('#output')).toHaveText(expected);
   await expect(page.locator('#run-diagnostics')).toBeHidden();
  };
  const savedEdits=new Map();
  for(const task of tasks){
   const prerequisiteDraft='// separate prerequisite '+task.chapter+' source\nint main(void){return 0;}';
   await page.goto(url+'#/chapter/'+task.chapter+'/'+task.prerequisite);await editor.fill(prerequisiteDraft);
   const workshopDraft='// retained '+task.chapter+' workshop source\nint main(void){return 0;}';
   await page.goto(url+'#/chapter/'+task.chapter+'/'+task.workshop);await editor.fill(workshopDraft);
   const readingDraft=task.workshop===task.last?workshopDraft:'// separate '+task.chapter+' reading source\nint main(void){return 0;}';
   await page.goto(url+'#/chapter/'+task.chapter+'/'+task.last);await editor.fill(readingDraft);
   const practiceLink=page.locator('[data-course-paging] a[href="#/lesson/'+task.id+'"]');
   if(task.id==='task-choice'){await practiceLink.focus();await page.keyboard.press('Enter');}else await practiceLink.tap();
   await expect(page).toHaveURL(new RegExp('#/lesson/'+task.id+'$'));
   await require('./collection-transfer-browser.cjs').assertOwnerPracticeNavigation(page,task);
   const starter=await editor.inputValue(),edited=learnerEdit(starter,task);savedEdits.set(task.id,edited);
   assert.notEqual(edited,await page.evaluate(id=>LESSONS.find(l=>l.id===id).solution,task.id));
   await expect(page.locator('#practice-complete')).not.toBeChecked();
   await expect(page.locator('#practice-reading-complete')).not.toBeChecked();
   await expect(page.locator('#worked-title')).toHaveText('Prediction fixture');
   await expect(page.locator('.example-note')).toContainText('different from the graded sample');
   // Unseen retrieval case: learners predict before running the editable TODO.
   await page.locator('#prediction-options input').nth((task.answer+1)%3).check();await page.locator('#prediction-check').tap();
   await expect(page.locator('#prediction-feedback')).toContainText('Not quite');
   await page.locator('#prediction-options input').nth(task.answer).check();await page.locator('#prediction-check').tap();
   await expect(page.locator('#prediction-feedback')).toContainText('Correct.');
   await expect(page.locator('.reference-solution')).not.toHaveAttribute('open','');
   await manual(task.starterOutput);
   await run(task.starter+'/'+task.cases,task.id==='task-choice');await expect(page.locator('.test-row.fail').first()).toBeVisible();
   await expect(page.locator('#run-diagnostics')).toBeHidden();
   await editor.fill(edited);await manual(task.sampleOutput);await run(task.cases+'/'+task.cases);
   const header=page.locator('#lesson-status'),testContext=page.locator('#test-context'),pane=page.locator('#tests-pane');
   await expect(header).toHaveText('✓ Current draft output checks passed');
   await expect(header).toHaveAttribute('role','status');await expect(testContext).toHaveAttribute('role','status');
   await expect(testContext).toContainText('Current draft checked:');
   const currentColor=await page.locator('.test-row.pass').first().evaluate(e=>getComputedStyle(e).color);
   await expect(page.locator('#practice-complete')).not.toBeChecked();
   await expect(page.locator('#practice-reading-complete')).not.toBeChecked();
   // Editing even only the manual input invalidates current-check evidence.
   await page.locator('[data-console="input"]').tap();const stdin=page.locator('#stdin'),priorInput=await stdin.inputValue();
   await stdin.fill(priorInput+' ');await expect(header).toContainText('Earlier output check passed · Current draft not checked');
   await expect(count).toHaveText(task.cases+'/'+task.cases+' previous');
   await stdin.fill(priorInput);await page.locator('[data-console="tests"]').tap();
   await expect(testContext).toContainText('Previous check results below');await expect(pane).toHaveAttribute('data-check-state','stale');
   await run(task.cases+'/'+task.cases);
   assert.ok(edited.includes(task.wrong[0]));const wrong=edited.replace(...task.wrong);await editor.fill(wrong);
   await expect(header).toHaveText('Earlier output check passed · Current draft not checked');
   await expect(testContext).toContainText('Current draft not checked');await expect(pane).toHaveAttribute('data-check-state','stale');
   await expect(page.locator('#toast')).toBeHidden();await expect(page.locator('#engine-status')).toHaveText('Previous practice check');
   await expect(count).toHaveText(task.cases+'/'+task.cases+' previous');
   await expect(page.locator('.test-row.pass')).toHaveCount(task.cases);
   assert.notEqual(await page.locator('.test-row.pass').first().evaluate(e=>getComputedStyle(e).color),currentColor);
   await page.locator('#tests-pane').scrollIntoViewIfNeeded();
   await page.screenshot({path:'test-results/g4b-tree-graph/'+task.id+'-stale-phone.png'});
   await check.tap();await expect(check).toBeEnabled({timeout:120000});
   assert.notEqual(await count.textContent(),task.cases+'/'+task.cases);
   await expect(page.locator('.test-row.fail').first()).toBeVisible();
   await expect(header).toHaveText('Earlier output check passed · Current draft checks failed');
   await expect(testContext).toContainText('Current draft checks failed');await expect(pane).toHaveAttribute('data-check-state','failed');
   await expect(page.locator('#practice-complete')).not.toBeChecked();
   await page.reload();await expect(editor).toHaveValue(wrong);
   await expect(header).toHaveText('Earlier output check passed · Current draft not checked');
   await page.locator('[data-console="tests"]').tap();await expect(testContext).toContainText('Current draft not checked');
   await expect(count).toHaveText('');await expect(page.locator('.test-row')).toHaveCount(0);
   await expect(page.locator('#practice-complete')).not.toBeChecked();
   await editor.fill(edited);await run(task.cases+'/'+task.cases);
   await page.locator('#tests-pane').scrollIntoViewIfNeeded();await page.screenshot({path:'test-results/g4b-tree-graph/'+task.id+'-checked-phone.png'});
   // Explicit mark remains independent of the finite output checks.
   await page.locator('#practice-complete').check();await expect(page.locator('#practice-reading-complete')).not.toBeChecked();
   await page.locator('#editor-tools summary').tap();
   const downloaded=page.waitForEvent('download');await page.locator('#download-button').tap();
   const file=await downloaded;assert.equal(fs.readFileSync(await file.path(),'utf8'),edited);
   await page.reload();await expect(editor).toHaveValue(edited);await expect(page.locator('#practice-complete')).toBeChecked();
   await page.locator('#next-button').tap();await expect(page).toHaveURL(new RegExp('#/chapter/'+task.chapter+'/practice$'));
   await expect(editor).toHaveValue(workshopDraft);await expect(page.locator('[data-project-complete]')).not.toBeChecked();
   await page.locator('[data-course-paging] a[href="#/lesson/'+task.id+'"]').tap();await expect(editor).toHaveValue(edited);
   await page.locator('#practice-return').tap();await expect(editor).toHaveValue(readingDraft);
   await expect(page.locator('[data-lesson-complete]')).not.toBeChecked();
   await page.goto(url+'#/chapter/'+task.chapter+'/'+task.prerequisite);await expect(editor).toHaveValue(prerequisiteDraft);await expect(page.locator('[data-lesson-complete]')).not.toBeChecked();
   console.log('PASS actual '+task.id+' starter, independent edit, stale source/input, fresh failure/reload, retrieval, export, separate marks and workshop/reading/practice drafts');
  }
  await page.goto(url+'#/lesson/ready-order');
  for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
   await page.setViewportSize({width,height:900});if(await page.locator('html').getAttribute('data-theme')!==theme)await page.locator('#theme').tap();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' '+theme);
   for(const control of [check,page.locator('#prediction-check'),page.locator('#practice-complete')]){
    await control.scrollIntoViewIfNeeded();const r=await control.boundingBox();assert.ok(r&&r.x>=0&&r.x+r.width<=width+1);
   }
   if(width===320||width===1440)await page.screenshot({path:'test-results/g4b-tree-graph/order-'+width+'-'+theme+'.png'});
  }
  // Current exact release download and fresh offline reload, no guest launch.
  await page.locator('#app-status-open').tap();await page.locator('#download-update').tap();
  await page.waitForFunction(()=>document.querySelector('#version-status').textContent.includes('Downloaded and ready'),null,{timeout:120000});
  await page.locator('#app-status-close').tap();await context.setOffline(true);await page.reload();
  for(const task of tasks){
   await page.goto(url+'#/lesson/'+task.id);await expect(editor).toHaveValue(savedEdits.get(task.id));
   await run('8/8');await expect(page.locator('#practice-complete')).toBeChecked();
   await expect(page.locator('#practice-reading-complete')).not.toBeChecked();
  }
  await context.setOffline(false);
  assert.deepEqual(errors,[]);console.log('PASS actual G4B tree/graph practice in both themes/narrow and desktop, verified current offline download and editable rerun without starting Browser Linux');
 }finally{await context.close();}
};
if(require.main===module)(async()=>{const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});try{await exports.checkTreeGraphTransfer(browser,url);}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
