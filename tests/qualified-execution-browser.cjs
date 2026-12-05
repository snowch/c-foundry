const {chromium,expect}=require('playwright/test'),{start}=require('./server.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');

const directory='native/qualified-execution';
const editSource=(file,original)=>{
  const edits={
    'driver.c':[['{-7, 0, 8, -1, 3, 0, -4, 5, 8}','{0, 0, 8, -1, 3, 0, -4, 5, 8}']],
    'leak.c':[['/* Repair: release the owned allocation here, after its last use. */','free(values);']],
    'arithmetic.c':[
      ['int add_one(int value)','int add_one(int value, int *result)'],
      ['return value + 1; /* Repair: reject INT_MAX before adding. */','if (value == INT_MAX) return 0;\n    *result = value + 1;\n    return 1;'],
      ['printf("normal=%d\\n", add_one(7));','int result;\n    if (!add_one(7, &result)) return 1;\n    printf("normal=%d\\n", result);'],
      ['printf("maximum=%d\\n", add_one(INT_MAX));','if (add_one(INT_MAX, &result)) printf("maximum=%d\\n", result);\n    else puts("maximum=rejected");']],
    'sync.c':[['second = 7','second = 5']]
  };
  for(const [before,after] of edits[file]||[]) {
    assert.equal(original.split(before).length,2,'unique student edit: '+file);
    original=original.replace(before,after);
  }
  return original;
};

(async()=>{
  const {server,url}=await start({root:process.env.QUALIFIED_SITE_ROOT||'.build/site'});
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath())});
  const external=fs.mkdtempSync(path.join(os.tmpdir(),'cf-qualified-export-'));
  let originClosed=false;
  try {
    fs.cpSync(directory,external,{recursive:true});
    const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    for(const [route,text] of [
      ['simd-dispatch/2','external QEMU, not the i586 guest'],
      ['files-bytes/5','Current i586 and inline browser runners are not qualified']
    ]) {
      await page.goto(url+'#/chapter/'+route);
      const content=page.locator('.topic-content');
      await expect(content).toContainText('c-foundry/docs/qualified-execution.md');
      await expect(content).toContainText('While online, open Browser Linux only to choose Download course source bundle (optional); do not start the guest');
      await expect(content.getByRole('link',{name:'Read the standalone guide'})).toBeVisible();
      await expect(content).toContainText('Download edited file, not Run edited source in Linux');
      await expect(content).toContainText('browser Back returns to this lesson');
      await expect(content).toContainText(text);
      const link=content.locator('a[href="#/linux"]').first();
      await expect(link).toHaveText('Browser Linux');
      for(const width of [320,390,820,1440]) {
        await page.setViewportSize({width,height:900});
        for(const theme of ['light','dark']) {
          await page.emulateMedia({colorScheme:theme});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'reading overflow, '+route+' '+width+' '+theme);
        }
      }
      await link.focus();await page.keyboard.press('Enter');
      await expect(page.locator('#linux-source-tools')).toBeVisible();
      await expect(page.locator('#linux-bundle')).toHaveText('Download course source bundle (optional)');
      assert.equal(await page.locator('iframe').count(),0,'opening guide must not auto-run guest');
      await page.goBack();
      await expect(content).toContainText(text);
      await link.focus();await page.keyboard.press('Enter');
      await expect(page.locator('#linux-bundle')).toBeVisible();
    }
    const onlineArchive=page.waitForEvent('download');
    await page.locator('#linux-bundle').click();
    assert.deepEqual(fs.readFileSync(await(await onlineArchive).path()),fs.readFileSync('dist/assets/c-foundry-browser.tar.gz'));
    console.log('PASS exact online source archive download without guest boot');
    await page.setViewportSize({width:390,height:900});
    const tools=page.locator('#linux-source-tools'),select=page.locator('#linux-source-file'),editor=page.locator('#linux-source-code'),status=page.locator('#linux-source-status');
    if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').tap();
    for(const file of ['driver.c','neon.c','sve.c','packed.h','leak.c','arithmetic.c','sync.c']) {
      const source=directory+'/'+file,original=fs.readFileSync(source,'utf8');
      await select.selectOption(source);assert.equal(await editor.inputValue(),original);
    }
    // Edit all four current source drafts and preserve independent companions.
    for(const file of ['driver.c','leak.c','arithmetic.c','sync.c']) {
      const source=directory+'/'+file;
      await select.selectOption(source);
      const original=fs.readFileSync(source,'utf8'),edited=editSource(file,original);
      await editor.fill(edited);
      await expect(status).toContainText('saved');
      await editor.focus();await page.keyboard.press('Tab');
      await expect(page.locator('#linux-source-download')).toBeFocused();
      const download=page.waitForEvent('download');await page.keyboard.press('Enter');
      const data=fs.readFileSync(await(await download).path());
      assert.equal(data.toString(),edited,'exact current draft bytes: '+file);
      fs.writeFileSync(path.join(external,file),data);
    }
    console.log("PASS four exact browser draft exports and seven source companions");
    await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
    console.log("PASS active current service worker");
    await page.locator('#app-status-open').click();
    await page.locator('#download-update').click();
    await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});
    await page.locator('#app-status-close').click();
    // Stop the actual local origin, independently verify it is refused,
    // then load from the current release cache rather than a warm server.
    server.closeAllConnections();await new Promise(r=>server.close(r));originClosed=true;
    await assert.rejects(fetch(url));
    await context.setOffline(true);
    await page.reload();
    if(!await tools.evaluate(e=>e.open))await tools.locator(':scope > summary').tap();
    for(const file of ['driver.c','leak.c','arithmetic.c','sync.c']) {
      await select.selectOption(directory+'/'+file);
      await expect(editor).toHaveValue(fs.readFileSync(path.join(external,file),'utf8'));
      await expect(status).toContainText('Browser draft restored');
    }
    // Navigate to the actual small guide asset from the saved course;
    // ordinary browser download links need not work with a refused origin.
    await page.goto(url+'#/chapter/simd-dispatch/2');
    await expect(page.locator('.topic-content')).toContainText('external QEMU, not the i586 guest');
    await page.getByRole('link',{name:'Read the standalone guide'}).click();
    await expect(page.locator('body')).toContainText('Optional practical experiments: qualified AArch64 SIMD and C diagnostics');
    assert.equal((await page.locator('body').innerText()).trim(),fs.readFileSync('docs/qualified-execution.md','utf8').trim());
    assert.equal(await page.locator('iframe').count(),0);
    console.log('PASS exact standalone guide read with refused origin and no guest boot');
    await page.goBack();
    await expect(page.locator('.topic-content')).toContainText('external QEMU, not the i586 guest');
    assert.deepEqual(errors,[]);
    await context.close();
    console.log('PASS reading links, honest target guidance, responsive load, keyboard export of four exact saved drafts, all seven companion files and offline restoration with refused origin');
    // Optional on an explicitly qualified external Linux host, not on the browser guest.
    if(process.env.QUALIFIED_EXTERNAL==='1') {
      for(const mode of ['scalar','diagnostics']) {
        execFileSync('python3',['tools/check_qualified_execution.py',mode,'--source-dir',external,'--variant','edited'],{stdio:'inherit'});
      }
      if(process.env.QUALIFIED_ARM_TOOLCHAIN)execFileSync('python3',['tools/check_qualified_execution.py','arm','--source-dir',external,'--variant','edited','--arm-toolchain',process.env.QUALIFIED_ARM_TOOLCHAIN,'--clang',process.env.QUALIFIED_CLANG||'clang'],{stdio:'inherit'});
      const sync=path.join(external,'sync.c');
      fs.writeFileSync(sync,fs.readFileSync(sync,'utf8').replace('second = 5','second = 6'));
      assert.throws(()=>execFileSync('python3',['tools/check_qualified_execution.py','diagnostics','--source-dir',external,'--variant','edited'],{encoding:'utf8'}),e=>e.status===1&&e.stdout.includes('wrong synchronized result'));
      console.log('PASS defined wrong synchronization result rejected even after clean diagnostics');
    }
  }finally{
    fs.rmSync(external,{recursive:true,force:true});
    await browser.close();if(!originClosed){server.closeAllConnections();await new Promise(r=>server.close(r));}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
