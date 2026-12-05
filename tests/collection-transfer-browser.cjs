const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const edits=require('./fixtures/g4-collection-edits.json');
const tasks=[
 {chapter:'lists',last:'5',workshop:'3',id:'list-extract',function:'Node *detach_first',cases:7,starter:2,answer:1,wrong:['    at->next = NULL;','    /* wrong: retained link */']},
 {chapter:'queues',last:'5',workshop:'2',id:'queue-move',function:'bool move_front',cases:6,starter:3,answer:2,wrong:['    if (!source->count || destination->count >= CAPACITY) return false;','    if (!source->count) return false;\n    if (destination->count >= CAPACITY) { source->head = (source->head + 1) % CAPACITY; source->count--; return false; }']},
 {chapter:'hash-tables',last:'6',workshop:'6',id:'probe-lookup',function:'bool probe_lookup',cases:8,starter:0,answer:0,wrong:['if (table[at].state == EMPTY) break;','if (table[at].state != LIVE) break;']}
];
// Owner navigation remains unchanged: each new graded practice is a sibling
// of its original workshop in the browsable full course index. The local
// Jump to code action changes focus, not the route or the saved practice.
exports.assertOwnerPracticeNavigation=async function(page,task){
 const route='#/lesson/'+task.id,editor=page.locator('#editor'),draft=await editor.inputValue();
 await expect(page.locator('#course-breadcrumbs [aria-current="page"]')).toHaveText('Practice');
 await page.locator('#course-menu-button').tap();
 const contents=page.locator('#course-contents');
 const full=contents.getByRole('link',{name:'Open full course contents'});
 await expect(full).toHaveAttribute('href','#/course/contents/4/'+task.chapter);
 await full.click();
 await expect(page).toHaveURL(new RegExp('#/course/contents/4/'+task.chapter+'$'));
 const chapter=page.locator('#course-catalogue [data-outline-chapter="'+task.chapter+'"]');
 await expect(chapter).toHaveAttribute('open','');
 const graded=chapter.locator('a[href="'+route+'"]'),workshop=chapter.locator('a[href="#/chapter/'+task.chapter+'/practice"]');
 await expect(graded).toBeVisible();await expect(workshop).toBeVisible();
 await graded.click();await expect(page).toHaveURL(new RegExp(route+'$'));
 await expect(editor).toHaveValue(draft);
 const jump=page.getByRole('button',{name:'Jump to code'});
 await expect(jump).toHaveAttribute('aria-controls','editor');
 await jump.focus();await page.keyboard.press('Enter');
 await expect(editor).toBeFocused();await expect(page).toHaveURL(new RegExp(route+'$'));
 console.log('PASS owner full contents, graded/workshop sibling routes and Jump to code '+task.id);
};
function learnerEdit(source,task){
 const begin=source.indexOf(task.function),end=source.indexOf('\n}',begin)+3;
 assert.ok(begin>=0&&end>begin);return source.slice(0,begin)+edits[task.id]+source.slice(end);
}
// Hold one real compiler asset while a separate tab saves a different
// draft. The actual returned check may be historical but not current.
async function checkAdoptedDuringRealCheck(browser,url){
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:900}});
 let release,requestSeen;
 const gate=new Promise(r=>{release=r;}),requested=new Promise(r=>{requestSeen=r;});
 await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
 await context.route('**/compiler/*.gz',async route=>{requestSeen();await gate;return route.continue();});
 try{
  const page=await context.newPage(),other=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));other.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'#/lesson/hello');const editor=page.locator('#editor'),check=page.locator('#check-button');
  const solution=await page.evaluate(()=>LESSONS.find(l=>l.id==='hello').solution),starter=await editor.inputValue();
  await editor.fill(solution);await check.click();
  let timeout;try{await Promise.race([requested,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('No actual compiler request')),120000);})]);}finally{clearTimeout(timeout);}
  await expect(check).toBeDisabled();
  await other.goto(url+'#/lesson/hello');await other.locator('#editor').fill(starter);
  assert.equal(await other.evaluate(()=>JSON.parse(localStorage.getItem('c-foundry-v1')).drafts.hello),starter);
  release();
  await expect(check).toBeEnabled({timeout:120000});await expect(editor).toHaveValue(starter);
  await expect(page.locator('#lesson-status')).toHaveText('Earlier output check passed · Current draft not checked');
  await expect(page.locator('#engine-status')).toHaveText('Previous practice check');
  await expect(page.locator('#test-count')).toHaveText('1/1 previous');
  await expect(page.locator('#test-context')).toContainText('Previous check results below');
  await expect(page.locator('#practice-complete')).not.toBeChecked();
  // A true current pass announces success; ordinary brand and reading links
  // must dismiss that obsolete check toast on the destination route.
  await editor.fill(solution);await check.click();await expect(check).toBeEnabled({timeout:120000});
  await expect(page.locator('#lesson-status')).toHaveText('✓ Current draft output checks passed');
  await expect(page.locator('#toast')).toBeVisible();await expect(page.locator('#toast')).toContainText('Output checks passed');
  await page.locator('a.brand[href="#/course"]').click();await expect(page).toHaveURL(/#\/course$/);await expect(page.locator('#toast')).toBeHidden();
  await page.goto(url+'#/lesson/hello');await expect(page.locator('#editor')).toHaveValue(solution);
  await page.locator('#check-button').click();await expect(page.locator('#check-button')).toBeEnabled({timeout:120000});
  await expect(page.locator('#toast')).toBeVisible();
  await page.locator('#practice-return').click();await expect(page).toHaveURL(/#\/chapter\/first-program\/6$/);await expect(page.locator('#toast')).toBeHidden();
  assert.deepEqual(errors,[]);console.log('PASS real held compiler, adopted cross-tab draft historical engine/test status, actual brand and reading route dismiss check success toast');
 }finally{release();await context.close();}
}
exports.checkCollectionTransfer=async function(browser,url){
 fs.mkdirSync('test-results/g4a-collection',{recursive:true});
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
 try{
  const editor=page.locator('#editor'),runner=page.locator('#code-runner-open'),check=page.locator('#check-button'),count=page.locator('#test-count');
  const run=async (expected,keyboard=false)=>{
   if(keyboard){await check.focus();await page.keyboard.press('Enter');}else await check.tap();
   await expect(check).toBeEnabled({timeout:120000});
   await expect(count).toHaveText(expected,{timeout:120000});
  };
  let lastEdit;
  for(const task of tasks){
   const workshopDraft='// retained '+task.chapter+' workshop source\nint main(void){return 0;}';
   await page.goto(url+'#/chapter/'+task.chapter+'/'+task.workshop);await editor.fill(workshopDraft);
   const readingDraft=task.workshop===task.last?workshopDraft:'// separate '+task.chapter+' reading source\nint main(void){return 0;}';
   await page.goto(url+'#/chapter/'+task.chapter+'/'+task.last);await editor.fill(readingDraft);
   const practiceLink=page.locator('[data-course-paging] a[href="#/lesson/'+task.id+'"]');
   if(task.id==='list-extract'){await practiceLink.focus();await page.keyboard.press('Enter');}else await practiceLink.tap();
   await expect(page).toHaveURL(new RegExp('#/lesson/'+task.id+'$'));
   await exports.assertOwnerPracticeNavigation(page,task);
   const starter=await editor.inputValue(),edited=learnerEdit(starter,task);lastEdit=edited;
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
   await run(task.starter+'/'+task.cases,task.id==='list-extract');await expect(page.locator('.test-row.fail').first()).toBeVisible();
   await expect(page.locator('#run-diagnostics')).toBeHidden();
   await editor.fill(edited);await run(task.cases+'/'+task.cases);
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
   await page.screenshot({path:'test-results/g4a-collection/'+task.id+'-stale-phone.png'});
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
   await page.locator('#tests-pane').scrollIntoViewIfNeeded();await page.screenshot({path:'test-results/g4a-collection/'+task.id+'-checked-phone.png'});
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
   console.log('PASS actual '+task.id+' starter, independent edit, stale source/input, fresh failure/reload, retrieval, export, separate marks and workshop/reading/practice drafts');
  }
  await page.goto(url+'#/lesson/probe-lookup');
  for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
   await page.setViewportSize({width,height:900});if(await page.locator('html').getAttribute('data-theme')!==theme)await page.locator('#theme').tap();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' '+theme);
   for(const control of [check,page.locator('#prediction-check'),page.locator('#practice-complete')]){
    await control.scrollIntoViewIfNeeded();const r=await control.boundingBox();assert.ok(r&&r.x>=0&&r.x+r.width<=width+1);
   }
   if(width===320||width===1440)await page.screenshot({path:'test-results/g4a-collection/probe-'+width+'-'+theme+'.png'});
  }
  // Current exact release download and fresh offline reload, no guest launch.
  await page.locator('#app-status-open').tap();await page.locator('#download-update').tap();
  await page.waitForFunction(()=>document.querySelector('#version-status').textContent.includes('Downloaded and ready'),null,{timeout:120000});
  await page.locator('#app-status-close').tap();await context.setOffline(true);await page.reload();
  await expect(editor).toHaveValue(lastEdit);await run('8/8');await expect(page.locator('#practice-complete')).toBeChecked();
  await expect(page.locator('#practice-reading-complete')).not.toBeChecked();await context.setOffline(false);
  assert.deepEqual(errors,[]);console.log('PASS actual G4A collection practice in both themes/narrow and desktop, verified current offline download and editable rerun without starting Browser Linux');
 }finally{await context.close();}
 await checkAdoptedDuringRealCheck(browser,url);
};
if(require.main===module)(async()=>{const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});try{await exports.checkCollectionTransfer(browser,url);}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
