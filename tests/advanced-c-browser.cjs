const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
// Fixed independent oracle shared conceptually with the native test.
const cases={
  "advanced-declarations/1": [
    "row=6 indirect=4 result=6 ok=1\nrow stride equals row size=1\nempty=0 retained=6",
    "{4,5,6}",
    "{8,9,10}",
    "row=10 indirect=8 result=10 ok=1\nrow stride equals row size=1\nempty=0 retained=10"
  ],
  "advanced-declarations/2": [
    "before=12 first=2\nafter=16 suffix=14 q=8",
    "*q=8",
    "*q=10",
    "before=12 first=2\nafter=18 suffix=16 q=10"
  ],
  "advanced-objects/1": [
    "len=4 bytes=aabc\noverflow=1 retained=1\nempty=0",
    "\"abcd\"",
    "\"wxyz\"",
    "len=4 bytes=wwxy\noverflow=1 retained=1\nempty=0"
  ],
  "advanced-objects/2": [
    "encoded=1,5 copy_equal=1 zero=0,0\nafter_edit_equal=0",
    ".level=5",
    ".level=3",
    "encoded=1,3 copy_equal=1 zero=0,0\nafter_edit_equal=0"
  ],
  "advanced-interfaces/1": [
    "generic=6 i=4 double=2.5\ntoken=row2 value=7",
    "int i=3",
    "int i=5",
    "generic=10 i=6 double=2.5\ntoken=row2 value=7"
  ],
  "advanced-interfaces/2": [
    "ok=1 total=3.75\nwrong count=0 retained=3.75\npromoted float total=3.75",
    "1.25,2.5",
    "1.25,3.5",
    "ok=1 total=4.75\nwrong count=0 retained=4.75\npromoted float total=3.75"
  ]
};
const answers=[1,1,0,1,1,0];
const tableRows={"advanced-declarations/1": [["int (*row)[3]", "Pointer to whole row", "row[1][2] → 6"], ["int *items[3]", "Array of three pointers", "*items[1] → 4"]], "advanced-declarations/2": [["const int *", "Yes", "No"], ["int *const", "No", "Yes"], ["const int *const", "No", "No"]]};
(async()=>{
 const {server,url}=await start({root:'.build/site'}),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true});
  await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));
  const page=await context.newPage(),other=await context.newPage(),errors=[];
  for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'#/part/7');await expect(page.getByRole('heading',{name:'Writing portable C'})).toBeVisible();
  for(const [i,[route,[original,old,replacement,editedResult]]] of Object.entries(cases).entries()){
   await page.goto(url+'#/chapter/'+route);
   const editor=page.locator('#editor'),prediction=page.locator('#course-prediction');
   await editor.waitFor();const source=fs.readFileSync('native/examples/'+route.replace('/','-')+'.c','utf8');
   assert.equal(await editor.inputValue(),source);
   await prediction.fill('Independent prediction: '+editedResult.split('\n').at(-1));
   async function run(expected){
    await page.locator('#run-button').click();await page.waitForFunction(()=>!document.querySelector('#editor').readOnly);
    assert.equal(await page.locator('#engine-status').textContent(),'Run finished',route);
    assert.equal((await page.locator('#output').textContent()).trim(),expected,route);
   }
   await run(original);assert.equal(source.split(old).length,2);
   const edited=source.replace(old,replacement);await editor.fill(edited);await run(editedResult);
   if(Object.hasOwn(tableRows,route)){
    const table=page.locator('.topic-content table').first();
    await expect(table).toBeVisible();await expect(table.locator('caption')).toContainText(/Declarator|Qualifiers/i);
    assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.textContent))),tableRows[route]);
    for(const theme of ['light','dark'])for(const width of [320,390,820,1440]){
     await page.setViewportSize({width,height:900});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    }
   }
   await page.setViewportSize({width:390,height:900});
   const correct=answers[i],wrong=correct===0?1:0;
   await other.goto(url+'#/chapter/'+route);
   if(route==='advanced-declarations/1'){await other.locator('input[name="topic-check"][value="'+wrong+'"]').tap();await other.locator('[data-topic-check]').tap();}
   else {await other.locator('input[name="topic-check"][value="'+wrong+'"]').check();await other.locator('[data-topic-check]').click();}
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');await expect(other.locator('[data-advanced-transfer]')).toHaveText('No transfer check recorded.');
   if(route==='advanced-declarations/1'){await page.locator('input[name="topic-check"][value="'+correct+'"]').focus();await page.keyboard.press('Space');await page.locator('[data-topic-check]').focus();await page.keyboard.press('Enter');}
   else {await page.locator('input[name="topic-check"][value="'+correct+'"]').check();await page.locator('[data-topic-check]').click();}
   await expect(page.locator('#topic-feedback')).toContainText('Correct.');await expect(other.locator('[data-advanced-transfer]')).toHaveText('Transfer checked previously in this browser.');
   await expect(other.locator('#topic-feedback')).toContainText('Not quite.');assert.equal(await page.locator('[data-lesson-complete]').isChecked(),false);
   await page.reload();assert.equal(await editor.inputValue(),edited);await expect(page.locator('[data-advanced-transfer]')).toHaveText('Transfer checked previously in this browser.');
   if(route==='advanced-interfaces/2'){
    const tools=page.locator('#editor-tools');if(!await tools.evaluate(e=>e.open))await tools.locator('summary').click();
    const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#download-button').click()]);assert.equal(fs.readFileSync(await dl.path(),'utf8'),edited);
   }
   console.log('PASS E1 browser original/edit/transfer/draft: '+route);
  }
  await page.goto(url+'#/chapter/advanced-interfaces/2');await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload();await expect(page.locator('[data-advanced-transfer]')).toHaveText('Transfer checked previously in this browser.');
  assert.match(await page.locator('#editor').inputValue(),/1.25,3.5/);await page.goto(url+'#/chapter/advanced-interfaces/practice');await expect(page.locator('.practice-content')).toBeVisible();
  assert.deepEqual(errors,[]);await context.close();console.log('PASS E1 responsive declarator/qualifier tables and current offline draft/export, transfer separate from completion');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1});
