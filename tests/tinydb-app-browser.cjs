const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium,expect}=require('playwright/test');
const {start}=require('./server.cjs');
async function verifyApp(){
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({
  headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())
 });
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url+'#/part/6');
  const entry=page.getByRole('link',{name:'Continue your TinyDB project',exact:true});await entry.focus();await entry.press('Enter');await page.waitForURL('**/#/capstone');
  const checkpoint=page.locator('[aria-labelledby=tinydb-checkpoint-eight]');
  await expect(checkpoint).toBeVisible();
  const sql=checkpoint.getByRole('table',{name:'Actual logical results and outer operation counts'});
  const replay=checkpoint.getByRole('table',{name:'Rows published by the independent log fixture'});
  const sqlReveal=checkpoint.getByText('Compare SQL and range predictions',{exact:true});
  const replayReveal=checkpoint.getByText('Compare recovery journey predictions',{exact:true});
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(value=>document.documentElement.dataset.theme=value,theme);
   for(const [reveal,table] of [[sqlReveal,sql],[replayReveal,replay]]){
    await expect(table).toBeHidden();await reveal.focus();await reveal.press('Enter');await expect(table).toBeVisible();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal page overflow while prediction is open');
    await reveal.tap();await expect(table).toBeHidden();
   }
  }
  await sqlReveal.click();await replayReveal.click();
  const actualRows=table=>table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.textContent)));
  assert.deepEqual(await actualRows(sql),[
   ['INSERTs','30/Ada90, 10/Lin80, 50/Eve70','DB_OK'],
   ['SELECT 10','10/Lin80','DB_OK'],
   ['Rejected SQL','Table and previous result unchanged','DB_DUPLICATE, DB_INVALID, DB_NOT_FOUND'],
   ['SCAN [10,30]','10/Lin80, 30/Ada90','3 scan rows, 0 index calls'],
   ['INDEX [10,30]','10/Lin80, 30/Ada90','0 scan rows, 1 index call'],
   ['AUTO','Same sorted rows; SCAN','Estimates 3 versus 8']
  ]);
  assert.deepEqual(await actualRows(replay),[
   ['44','Open tail','1, 44','30/Ada91, 50/Eve70'],
   ['46','Short tail','1, 44','30/Ada91, 50/Eve70'],
   ['47','OK','2, 47','30/Ada91, 50/Eve70, 42/Eve70']
  ]);
  const transfer=checkpoint.getByText('Compare the new transaction prediction',{exact:true}),answer=checkpoint.getByText('One complete commit publishes',{exact:false});
  await expect(answer).toBeHidden();await transfer.click();await expect(answer).toContainText('10/Lin80, 50/Eve72, 22/Bo88 in insertion order');await expect(answer).toContainText('10/Lin80, 22/Bo88, 50/Eve72 with one index API call');
  const commands=await checkpoint.locator('pre').allTextContents();
  for(const name of ['table','query','persistence','pager','index','planner','recovery','app'])assert.ok(commands.some(s=>s.includes('export_file ~/work/c-foundry/native/projects/tinydb/'+name+'.c')));
  assert.ok(commands.some(s=>s.includes('make project PROJECT=tinydb-app')));
  await checkpoint.getByRole('link',{name:'end-to-end SQL tests'}).click();await page.waitForURL('**/#/chapter/ship/1');await expect(page.locator('.topic-content')).toContainText('independent assembled application caller');
  await page.locator('#editor').fill('// isolated Chapter 30 draft\nint main(void){return 0;}');
  const readingDraft=await page.locator('#editor').inputValue();
  await page.goto(url+'#/capstone');
  await checkpoint.getByRole('link',{name:'Browser Linux'}).click();
  const path='native/projects/tinydb/app.c',tools=page.locator('#linux-source-tools'),select=page.locator('#linux-source-file'),editor=page.locator('#linux-source-code');
  async function openSource(){
   await page.waitForURL('**/#/linux/ship/make%20project%20PROJECT%3Dtinydb-app');
   await expect(page.locator('#linux-context')).toContainText('Chapter 30:');
   await expect(page.locator('#linux-command')).toHaveText('make project PROJECT=tinydb-app');
   if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
   await expect(select).toHaveValue(path);
  }
  await openSource();const starter=fs.readFileSync(path,'utf8');await expect(editor).toHaveValue(starter);
  const draft=starter+'\n/* isolated application draft */\n';await editor.fill(draft);
  const download=page.waitForEvent('download');await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await(await download).path(),'utf8'),draft);
  await page.goto(url+'#/capstone');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});await page.locator('#app-status-close').click();
  await context.setOffline(true);await page.reload();await expect(checkpoint).toBeVisible();
  await checkpoint.getByRole('link',{name:'Browser Linux'}).click();await openSource();await expect(editor).toHaveValue(draft);
  await page.goto(url+'#/chapter/ship/1');await expect(page.locator('#editor')).toHaveValue(readingDraft);
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS checkpoint 8 actual routes, literal SQL/range/replay/transfer predictions, responsive keyboard/touch, offline reading and app drafts, exact app export');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
}
module.exports=verifyApp;
if(require.main===module)verifyApp().catch(error=>{console.error(error);process.exitCode=1});
