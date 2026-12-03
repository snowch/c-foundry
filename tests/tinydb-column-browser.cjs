const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs');
async function verifyColumn(){
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try {
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  for(const topic of ['1','2','3']){
   await page.goto(url+'#/chapter/richer-queries/'+topic);
   const link=page.locator('.topic-content a[href="#/capstone/tinydb-checkpoint-nine"]');
   await expect(link).toBeVisible();await link.click();await expect(page.locator('#tinydb-checkpoint-nine')).toBeFocused();
  }
  const checkpoint=page.locator('[aria-labelledby=tinydb-checkpoint-nine]');
  await expect(checkpoint.getByText('The ordinary learner command accepts a truthful scalar-only AUTO implementation',{exact:false})).toBeVisible();
  const rows=checkpoint.getByRole('table',{name:'Nine copied input rows'}).locator('tbody tr');
  assert.deepEqual(await rows.evaluateAll(rs=>rs.map(r=>[...r.cells].map(c=>c.textContent))),[['0','30','90'],['1','10','20'],['2','50','90'],['3','20','0'],['4','40','100'],['5','60','80'],['6','70','79'],['7','80','85'],['8','90','80']]);
  const first=checkpoint.getByText('Compare the mask and row prediction',{exact:true}),second=checkpoint.getByText('Compare the fresh action and transfer',{exact:true});
  const answer=checkpoint.getByText('Masks 0x5, 0xb, 0x1',{exact:false}),transfer=checkpoint.getByText('The old snapshot still returns six IDs',{exact:false});
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
   for(const [summary,result] of [[first,answer],[second,transfer]]){
    await expect(result).toBeHidden();await summary.focus();await summary.press('Enter');await expect(result).toBeVisible();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await summary.tap();await expect(result).toBeHidden();
   }
  }
  await first.click();await second.click();
  await expect(answer).toContainText('indices 0, 2, 4, 5, 7, 8; IDs 30, 50, 40, 60, 80, 90; count 6, sum 525');
  await expect(transfer).toContainText('count 7 and sum 625');await expect(transfer).toContainText('sum 199');
  const path='native/projects/tinydb/column.c',tools=page.locator('#linux-source-tools'),editor=page.locator('#linux-source-code'),select=page.locator('#linux-source-file');
  async function open(){
   await checkpoint.getByRole('link',{name:'Browser Linux'}).click();
   await page.waitForURL('**/#/linux/richer-queries/make%20project%20PROJECT%3Dtinydb-column');
   await expect(page.locator('#linux-command')).toHaveText('make project PROJECT=tinydb-column');
   if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').click();
   await expect(select).toHaveValue(path);
  }
  await open();const starter=fs.readFileSync(path,'utf8');await expect(editor).toHaveValue(starter);
  const draft=starter+'\n/* isolated column learner draft */\n';await editor.fill(draft);
  const download=page.waitForEvent('download');await page.locator('#linux-source-download').click();assert.equal(fs.readFileSync(await(await download).path(),'utf8'),draft);
  await page.goto(url+'#/capstone/tinydb-checkpoint-nine');await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await page.locator('#app-status-open').click();await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});await page.locator('#app-status-close').click();
  await context.setOffline(true);await page.reload();await expect(page.locator('#tinydb-checkpoint-nine')).toBeFocused();
  await open();await expect(editor).toHaveValue(draft);assert.deepEqual(errors,[]);
  await context.close();console.log('PASS checkpoint 9 actual lesson/deep links, literal rows and predictions, responsive keyboard/touch, offline draft and exact export');
 } finally {await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
}
module.exports=verifyColumn;
if(require.main===module)verifyColumn().catch(e=>{console.error(e);process.exitCode=1});
