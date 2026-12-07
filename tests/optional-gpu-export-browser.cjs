// Actual source-only built release online and saved-offline download test.
// No guest boot, no GPU launch, no external network.
const { chromium, expect } = require('playwright/test');
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os');
const path = require('node:path'), crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { start } = require('./server.cjs');
const names = [
  'optional-tinydb-gpu-source.tar.gz',
  'optional-tinydb-gpu-source-manifest.json',
  'optional-tinydb-gpu-unpack.py',
  'c-foundry-browser.tar.gz',
];
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
(async () => {
  const { server, url } = await start({ root: process.env.P12_SITE || '.build/site' });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH ||
    (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath()) });
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'optional-gpu-actual-download-'));
  try {
    const c = await browser.newContext({viewport:{width:390,height:844}, hasTouch:true, acceptDownloads:true});
    await c.addInitScript(() => {
      if (typeof ServiceWorkerRegistration !== 'undefined')
        Object.defineProperty(ServiceWorkerRegistration.prototype,'backgroundFetch',{configurable:true,value:undefined});
    });
    const errors = [], external = [];
    c.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    c.on('request',r=>{
      const target=new URL(r.url());
      if (['http:','https:'].includes(target.protocol) && target.origin !== new URL(url).origin) external.push(r.url());
    });
    async function openEvidence(owner){
      await owner.goto(url+'#/course/contents');
      await owner.locator('#contents-search').fill('WebGPU');
      const link=owner.locator('#contents-results a[data-part12-link]').filter({hasText:'External simulator evidence and WebGPU/WGSL limits'});
      await expect(link).toHaveCount(1);await expect(link).toContainText('WebGPU/WGSL not verified');
      const release=await owner.locator('meta[name="gpu-release"]').getAttribute('content');
      const opening=c.waitForEvent('page');await link.focus();await link.press('Enter');const page=await opening;
      await page.waitForLoadState('load');
      await expect(page.locator('#evidence > h2')).toBeInViewport();
      await expect(page.locator('#evidence')).toContainText('Prior simulator evidence is not fresh qualification');
      assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release);
      return [page,release];
    }
    async function download(page, release, output, method){
      fs.mkdirSync(output);
      for(const name of names){
        const link=page.locator('#evidence a[download="'+name+'"]');
        await expect(link).toHaveCount(1);await expect(link).toBeVisible();
        const href=new URL(await link.getAttribute('href'),page.url());
        assert.equal(href.pathname,new URL('releases/'+release+'/assets/'+name,url).pathname);
        const promise=page.waitForEvent('download');
        if(method==='touch')await link.tap();else {await link.focus();await link.press('Enter');}
        const d=await promise;assert.equal(d.suggestedFilename(),name);
        const bytes=fs.readFileSync(await d.path());
        const exact=fs.readFileSync(path.join('dist','assets',name));
        assert.deepEqual(bytes,exact,name);
        await d.saveAs(path.join(output,name));
      }
      const m=JSON.parse(fs.readFileSync(path.join(output,names[1]),'utf8'));
      assert.equal(m.archive.sha256,digest(fs.readFileSync(path.join(output,names[0]))));
      assert.equal(m.unpack_helper.sha256,digest(fs.readFileSync(path.join(output,names[2]))));
      assert.equal(m.historical_files,54);
      return m;
    }
    const home=await c.newPage(), [page,release]=await openEvidence(home);
    const online=await download(page,release,path.join(temp,'online'),'keyboard');
    for (const width of [320,390,820,1440])
      for (const theme of ['light','dark']) {
        await page.setViewportSize({width,height:844});await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      }
    console.log('PASS actual online keyboard downloads of exact release-pinned optional source/manifest/unpack helper and unchanged core archive; widths/themes');
    await page.locator('#app-status-open').click();await expect(page.locator('#download-update')).toBeVisible({timeout:120000});
    await page.locator('#download-update').click();await expect(page.locator('#version-status')).toContainText('Downloaded and ready',{timeout:120000});
    await page.locator('#app-status-close').click();
    await c.setOffline(true);
    const fresh=await c.newPage(),[offline,offRelease]=await openEvidence(fresh);
    assert.equal(offRelease,release);
    const folder=path.join(temp,'offline'), off=await download(offline,offRelease,folder,'touch');
    assert.deepEqual(off,online);
    assert.equal(await offline.evaluate(()=>navigator.onLine),false);
    assert.deepEqual(external,[]);
    console.log('PASS fresh verified offline same-origin source export and core archive exact bytes; no external page network requests or GPU launch');
    // Use actual downloaded bytes to prove usable source package and native
    // reference helper, not a mocked download or another checkout.
    const pkg=path.join(temp,'extracted'),qual=path.join(temp,'prepared');
    const unpack=execFileSync('python3',[path.join(folder,names[2]),path.join(folder,names[0]),path.join(folder,names[1]),pkg],{encoding:'utf8',timeout:30000});
    assert.ok(unpack.includes('PASS verified optional GPU archive'));
    const prepare=execFileSync('python3',[path.join(pkg,'prepare_qualification.py'),'--core-archive',path.join(folder,names[3]),'--destination',qual],{encoding:'utf8',timeout:30000});
    assert.ok(prepare.includes('PASS prepared NEW qualification root'));
    const output=execFileSync('sh',[path.join(qual,'native/projects/tinydb/run-gpu-cpu.sh'),'reference'],{encoding:'utf8',timeout:120000});
    assert.ok(output.includes('PASS TinyDB optional GPU milestone: CPU + explicit unavailable'));
    assert.ok(output.includes('PASS TinyDB host-only injected device fault controls'));
    assert.deepEqual(errors,[]);
    console.log('PASS actual downloaded offline source bytes verified/unpacked, exact core prepared, actual native CPU filter reference compiled and passed; no page errors');
  } finally {
    await browser.close(); server.closeAllConnections(); await new Promise(resolve=>server.close(resolve));
    fs.rmSync(temp,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
