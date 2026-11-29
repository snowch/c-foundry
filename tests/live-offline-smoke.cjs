const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}),context=await browser.newContext(),page=await context.newPage();
 const base='https://snowch.github.io/c-foundry/'; // Public deployed course, fresh isolated browser context.
 try{
  await page.goto(base+'#/course',{waitUntil:'domcontentloaded',timeout:90000});
  const release=await page.locator('meta[name="gpu-release"]').getAttribute('content');assert.match(release,/^[a-f0-9]{64}$/);console.log('Live release',release);
  await page.locator('#app-status-open').click();await page.locator('#download-update').waitFor();console.log('Action',await page.locator('#download-update').textContent());
  await page.locator('#download-update').click();
  await page.waitForFunction(()=>document.querySelector('#version-status').textContent.includes('Downloaded and ready')||!document.querySelector('#restart-update').hidden||!!document.querySelector('#app-status-error').textContent.trim(),null,{timeout:360000});
  assert.equal(await page.locator('#app-status-error').textContent(),'');
  if(await page.locator('#restart-update').isVisible()){await page.locator('#restart-update').click();await page.waitForLoadState('domcontentloaded');}else{console.log(await page.locator('#version-status').textContent());await page.locator('#app-status-close').click();}
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
  await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});
  await page.goto(base+'#/linux');await page.locator('#linux-start').click();
  const frame=await page.locator('#linux-terminal iframe').elementHandle().then(x=>x.contentFrame());
  await frame.waitForFunction(()=>document.querySelector('#status').textContent==='Linux is ready.',null,{timeout:300000});
  await page.evaluate(()=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command:'cd /root/work/c-foundry && make example EXAMPLE=threads-1 && echo __OFFLINE_LIVE_C_OK__'},location.origin));
  await frame.waitForFunction(()=>/(?:^|[\r\n])__OFFLINE_LIVE_C_OK__\r?(?:\n|$)/.test(foundryLinux.getTranscript()),null,{timeout:180000});
  console.log('PASS live release actual fresh Browser Linux guest with network disabled and C thread example');
  console.log((await frame.evaluate(()=>foundryLinux.getTranscript())).slice(-1600));
 }catch(e){console.error(e);try{console.error(await page.locator('#app-status-dialog').innerText());}catch{}process.exitCode=1;}finally{await context.close();await browser.close();}
})();
