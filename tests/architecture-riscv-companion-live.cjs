// Opt-in, actual published companion smoke. Not part of offline/default CI.
// First run architecture-riscv-browser.cjs with RISCV_EXPORT_DIR to obtain the two exact files.
const {chromium,expect}=require('playwright/test');
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
const folder=process.env.RISCV_EXPORT_DIR;
if(!folder)throw Error('Set RISCV_EXPORT_DIR to the two files saved by architecture-riscv-browser.cjs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
  const page=await context.newPage();
  await page.goto('https://snowch.github.io/riscv-assembly-lab/playground/',{timeout:90000,waitUntil:'domcontentloaded'});
  let firstImport=true;
  const importSource=async(file)=>{
   if(firstImport){
    firstImport=false;
    await page.getByText('Tools',{exact:true}).first().click();
    await page.getByText('Projects',{exact:true}).first().click();
    await page.getByText('Project actions',{exact:true}).first().click();
    await expect(page.locator('#import-file')).toBeVisible();
    const chooser=page.waitForEvent('filechooser');
    await page.locator('#import-file').click();await (await chooser).setFiles(file);
   }else await page.locator('#project-file').setInputFiles(file);await expect(page.locator('#import-project-kind')).toHaveValue('c');await page.locator('#import-project-form button[type=submit]').click();};
  const run=async(first)=>{
   await page.locator('#run').click();
   if(first){const cont=page.getByRole('button',{name:'Continue run',exact:true});await cont.waitFor({state:'visible',timeout:10000});await cont.click();}
   await page.getByText('Run finished. Inspect Registers, then change your code or Starting setup and run again.',{exact:true}).waitFor({timeout:180000});
   await page.locator('#compiled-listing').evaluate(d=>d.open=true);
  };
  const observedResult=async()=>{const body=await page.locator('body').innerText();return body.match(/Captured after your code, before supplied reporting\.\n\nInspect registers\n\nSigned reading\na0\n(\d+)\n/)?.[1];};
  let edited;
  for(const [i,name] of ['original.c','edited.c'].entries()){
   const source=fs.readFileSync(path.join(folder,name),'utf8');if(i)edited=source;
   await importSource(path.join(folder,name));await expect(page.locator('#source')).toHaveValue(source);
   await run(!i);
   const listing=await page.locator('#compiled-assembly').innerText();
   assert.equal((await page.locator('#compiled-source').textContent()).trim(),source.trim());
   assert.match(listing,i?/\bmul\b/:/slli/);assert.match(listing,/addi.*3/);
   assert.equal(await observedResult(),i?'25':'20');
   console.log(name,'SHA256',crypto.createHash('sha256').update(source).digest('hex'),'actual captured a0',await observedResult(),'\n'+listing);
  }
  // New project retains previous builds; change the setup only for the independent transfer.
  await importSource({name:'transfer.c',mimeType:'text/x-c',buffer:Buffer.from(edited)});
  if(!await page.locator('#project-inputs').isVisible()){
   const setup=page.locator('#tab-setup');if(!await setup.isVisible())await page.getByText('Tools',{exact:true}).first().click();await setup.click();
  }
  await page.locator('#project-inputs').fill('a0 = 2\na1 = 9');await page.getByRole('button',{name:'Apply setup'}).click();
  await run(false);assert.equal(await observedResult(),'32');console.log('Independent changed setup, same edited source: actual captured a0=32');
  // Invalid copy must not produce an apparent successful current-source listing.
  const invalid=edited.replace('adjusted + 3;','adjusted + 3');
  await importSource({name:'invalid.c',mimeType:'text/x-c',buffer:Buffer.from(invalid)});
  await page.locator('#run').click();
  await page.getByText('Inspect Diagnostics for the error.',{exact:true}).waitFor({timeout:180000});
  const body=await page.locator('body').innerText();
  assert.doesNotMatch(body,/Run finished\. Inspect Registers/);
  assert.match(body,/error:/i);assert.equal((await page.locator('#compiled-source').textContent()).trim(),'Not compiled yet.');assert.equal((await page.locator('#compiled-assembly').textContent()).trim(),'Not compiled yet.');
  console.log('Invalid C: no successful current-source listing; actual run status:',body.slice(0,1800));
  console.log('PASS live published RISC-V companion, original/edited source and real disassembly/results, independent transfer and negative control');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
