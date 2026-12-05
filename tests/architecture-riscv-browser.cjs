const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const starter='unsigned long lesson(unsigned long a, unsigned long b) {\n    unsigned long adjusted = b * 2;\n    return a + adjusted + 3;\n}\n';
const targets={
 build:['c-assembly-interoperability'],pointer:['load-store-eight-bytes'],stride:['array-indexing'],width:['load-store-eight-bytes'],
 branch:['branch-next-pc'],loop:['loop-sum'],call:['argument-return-convention','c-assembly-interoperability'],layout:['aggregate-layout-abi'],
 predictor:['branch-prediction-model'],pipeline:['five-stage-pipeline'],locality:['cache-mapping-lru'],'cache-geometry':['cache-mapping-lru'],simd:['vector-mask-strip-mining']
};
async function verifyRiscv(){
 const {server,url}=await start({root:process.env.SITE_ROOT||'.build/site'}),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,acceptDownloads:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url+'#/architecture');await page.getByRole('link',{name:'Edit and export a small C function and inspect actual generated RISC-V instructions'}).click();
  const editor=page.getByLabel('C function to export (current draft)'),download=page.getByRole('button',{name:'Download current C source (.c)'});
  await expect(page.getByRole('heading',{name:'Current C to real RISC-V listings'})).toBeVisible();
  await expect(editor).toHaveValue(starter);
  const verifyDownload=async(source,name,touch=false)=>{
   const pending=page.waitForEvent('download');
   if(touch)await download.tap();else{await download.focus();await download.press('Enter');}
   const file=await pending;assert.equal(file.suggestedFilename(),'riscv-listing.c');
   const dest=process.env.RISCV_EXPORT_DIR;const actual=await file.path();
   assert.equal(fs.readFileSync(actual,'utf8'),source);if(dest)fs.copyFileSync(actual,require('node:path').join(dest,name));
  };
  await verifyDownload(starter,'original.c',true);
  const edited=starter.replace('b * 2','b * 3');await editor.fill(edited);
  await verifyDownload(edited,'edited.c');
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});
   await expect(download).toBeVisible();assert.ok((await download.boundingBox()).height>=44);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const lab=page.getByRole('link',{name:'Open RISC-V Assembly Lab Playground (new tab)'});
   await expect(lab).toHaveAttribute('href','https://snowch.github.io/riscv-assembly-lab/playground/');await expect(lab).toHaveAttribute('target','_blank');await expect(lab).toHaveAttribute('rel','noopener noreferrer');assert.ok((await lab.boundingBox()).height>=44);
   await expect(page.getByText('Return to chapter contents',{exact:true})).toBeVisible();
  }
  // Navigation and reload retain the exact edited source, independently of transfer and lesson completion progress.
  await page.getByRole('link',{name:'Return to the recorded function-call model'}).click();await expect(page.locator('[data-machine-model=call]')).toBeVisible();
  const progress=await page.locator('[data-machine-progress]').textContent();
  await page.locator('.machine-riscv-context a[href="#/architecture/riscv-listings"]').click();await expect(editor).toHaveValue(edited);
  await page.reload();await expect(editor).toHaveValue(edited);
  // Leading newline and markup are literal draft bytes, not injected HTML.
  const unusual='\n'+edited+'/* </textarea><img src=x> */\n';
  await editor.fill(unusual);await page.goto(url+'#/architecture/branch');await page.goto(url+'#/architecture/riscv-listings');await expect(editor).toHaveValue(unusual);await verifyDownload(unusual,'literal.c');
  assert.equal(await page.locator('#preview-content img[src=x]').count(),0);
  await editor.fill(edited);
  // With offline transport, local navigation, export, and models remain usable.
  await context.setOffline(true);
  await page.getByRole('link',{name:'Return to the recorded function-call model'}).click();await expect(page.locator('[data-machine-progress]')).toHaveText(progress);
  await page.locator('.machine-riscv-context a[href="#/architecture/riscv-listings"]').click();await expect(editor).toHaveValue(edited);
  await expect(page.getByText(/If you cannot reach the external site offline/)).toBeVisible();await verifyDownload(edited,'offline.c');
  await context.setOffline(false);
  for(const width of [390,1280]){
   await page.setViewportSize({width,height:900});
   for(const [id,slugs] of Object.entries(targets)){
    await page.goto(url+'#/architecture/'+id);
    const card=page.locator('.machine-riscv-context');await expect(card).toBeVisible();
    await expect(card).toContainText('No assembly-course completion is required');await expect(card).toContainText('independent experiment, not your current C lesson source');
    const links=await card.locator('a[target="_blank"]').evaluateAll(nodes=>nodes.map(a=>[a.href,a.rel]));
    assert.deepEqual(links,slugs.map(slug=>['https://snowch.github.io/riscv-assembly-lab/lessons/'+slug+'/','noopener noreferrer']));assert.ok(await card.locator('a').evaluateAll(nodes=>nodes.every(a=>a.getBoundingClientRect().height>=44)));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,id+' '+width);
   }
  }
  await page.goto(url+'#/chapter/functions/2');await expect(page.locator('.machine-riscv-context')).toContainText('Argument and return convention');
  const cDraft=page.locator('#editor');await cDraft.waitFor();const cText=(await cDraft.inputValue())+'\n/* retained C lesson draft */\n';await cDraft.fill(cText);
  await page.locator('.machine-riscv-context a[href="#/architecture/riscv-listings"]').tap();await expect(editor).toHaveValue(edited);
  await page.goBack();await expect(cDraft).toHaveValue(cText);await page.locator('.machine-riscv-context a[href="#/architecture/riscv-listings"]').tap();await expect(editor).toHaveValue(edited);
  await page.locator('#preview-content a[href="#/chapter/functions/2"]').first().click();await expect(cDraft).toHaveValue(cText);
  await page.locator('.machine-riscv-context a[href="#/architecture/riscv-listings"]').tap();await expect(editor).toHaveValue(edited);
  // On failed storage, do not drop the in-memory draft on route navigation.
  await page.evaluate(()=>{window.rvTestOriginalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='c-foundry:riscv-listing-draft:v1')throw Error('blocked');return window.rvTestOriginalSet.call(this,key,value);};});
  await editor.fill(edited+'// unsaved\n');await expect(page.locator('[data-rv-draft-status]')).toContainText('Browser storage is unavailable');
  await page.getByRole('link',{name:'Return to the recorded function-call model'}).click();await page.locator('.machine-riscv-context a[href="#/architecture/riscv-listings"]').click();
  await expect(editor).toHaveValue(edited+'// unsaved\n');await verifyDownload(edited+'// unsaved\n','unsaved.c');
  // The real restart adapter must refuse to reload even after leaving the
  // editor route. The draft is not among the currently-visible controls.
  await page.getByRole('link',{name:'Return to the recorded function-call model'}).click();
  const refusal=await page.evaluate(()=>{try{window.cFoundryReadingState.save();return '';}catch(error){return error.message;}});
  assert.match(refusal,/RISC-V C draft could not be saved/);
  const prepared=await page.evaluate(async()=>{const channel=new MessageChannel();const reply=new Promise(resolve=>channel.port1.onmessage=event=>resolve(event.data));navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{data:{type:'PREPARE_RESTART',token:'riscv-draft-test'},ports:[channel.port2]}));return reply;});
  assert.equal(prepared.ready,false);assert.match(prepared.error,/RISC-V C draft could not be saved/);
  assert.equal(await page.evaluate(()=>{const event=new Event('beforeunload',{cancelable:true});window.dispatchEvent(event);return event.defaultPrevented;}),true);
  await page.locator('.machine-riscv-context a[href="#/architecture/riscv-listings"]').click();await expect(editor).toHaveValue(edited+'// unsaved\n');
  await page.getByRole('link',{name:'Return to the recorded function-call model'}).click();
  await page.evaluate(()=>{Storage.prototype.setItem=window.rvTestOriginalSet;window.cFoundryReadingState.save();});
  await page.reload();await page.locator('.machine-riscv-context a[href="#/architecture/riscv-listings"]').click();await expect(editor).toHaveValue(edited+'// unsaved\n');
  assert.deepEqual(errors,[]);
  console.log('PASS RISC-V route, 13 targeted lesson sets, responsive links, independent progress, byte-exact edited source download, reload, offline and blocked-storage recovery');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
module.exports=verifyRiscv;
if(require.main===module)verifyRiscv().catch(error=>{console.error(error);process.exitCode=1;});
