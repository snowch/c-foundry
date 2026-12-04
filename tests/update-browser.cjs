const {chromium}=require('playwright'),{expect}=require('playwright/test'),{start}=require('./server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
(async()=>{const dir=await fs.mkdtemp(path.join(os.tmpdir(),'c-foundry-update-')),{buildOffline}=await import('../tools/offline.mjs');
 const fixture=async label=>{const root=path.join(dir,label);await fs.cp('dist',root,{recursive:true});const html=await fs.readFile(root+'/index.html','utf8');await fs.writeFile(root+'/index.html',html.replace('</head>',`<!-- ${label} --></head>`));return{root,release:await buildOffline(root,{commit:label.repeat(40),date:'2026-11-22'})};};
 const a=await fixture('a'),b=await fixture('b'),c=await fixture('c');await fs.cp(a.root+'/releases/'+a.release.id,b.root+'/releases/'+a.release.id,{recursive:true});for(const v of [a,b])await fs.cp(v.root+'/releases/'+v.release.id,c.root+'/releases/'+v.release.id,{recursive:true});const current=dir+'/current';await fs.symlink(a.root,current);const {server,url}=await start({root:current}),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(require('node:fs').existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),headless:true});
 try{
 // Verify actual service-worker responses, not synthetic badge states.
 // Use the supported foreground transfer path so a real response failure
 // can be reproduced without the browser's native download UI.
 await fs.mkdir('test-results',{recursive:true});
 const focused=await browser.newContext({viewport:{width:390,height:900}});
 await focused.addInitScript(()=>{if(typeof ServiceWorkerRegistration!=='undefined')Object.defineProperty(ServiceWorkerRegistration.prototype,'backgroundFetch',{configurable:true,value:undefined});});
 let faultRelease=a.release.id,fault='503',originDown=false,requests=0;
 const original=server.listeners('request')[0];server.removeListener('request',original);
 const handler=async(req,res)=>{
  if(originDown){req.socket.destroy();return;}
  if(fault&&req.url.includes('/releases/'+faultRelease+'/compiler/clang.gz')){
   requests++;
   if(fault==='503'){res.writeHead(503).end('Temporarily unavailable');return;}
   const root=faultRelease===a.release.id?a.root:b.root,stat=await fs.stat(root+'/releases/'+faultRelease+'/compiler/clang.gz');
   res.writeHead(200,{'Content-Type':'application/gzip','Content-Length':stat.size});res.end(Buffer.alloc(stat.size,120));return;
  }
  original(req,res);
 };
 server.on('request',handler);
 try{
  const fresh=await focused.newPage();await fresh.goto(url+'#/chapter/first-program/1');await fresh.locator('#editor').waitFor();
  const control=fresh.locator('#app-status-open'),badge=control.locator('.lab-header-badge');
  await expect(badge).toHaveAttribute('data-badge','neutral');
  await control.click();await expect(fresh.locator('#download-update')).toBeEnabled({timeout:60000});
  await fresh.locator('#download-update').click();await expect(badge).toHaveAttribute('data-badge','busy');
  await expect(fresh.locator('#app-status-error')).toContainText('Completed files are kept',{timeout:120000});
  await focused.setOffline(true);await expect(badge).toHaveAttribute('data-badge','paused',{timeout:60000});
  await fresh.screenshot({path:'test-results/availability-paused.png'});
  await fresh.locator('#cancel-download').click();await expect(badge).toHaveAttribute('data-badge','neutral',{timeout:60000});await fresh.screenshot({path:'test-results/availability-cancelled.png'});
  fault='hash';await focused.setOffline(false);await fresh.reload();await fresh.locator('#editor').waitFor();await control.click();await expect(fresh.locator('#download-update')).toBeVisible({timeout:60000});await expect(fresh.locator('#download-update')).toBeEnabled({timeout:60000});await fresh.locator('#download-update').click();
  await expect(fresh.locator('#app-status-error')).toContainText('match the release',{timeout:120000});
  await expect(badge).toHaveAttribute('data-badge','unavailable',{timeout:60000});await expect(control).toHaveAttribute('aria-label',/unavailable|needs repair/i);await fresh.screenshot({path:'test-results/availability-terminal-hash.png'});
  fault=null;await fresh.locator('#download-update').click();await expect(badge).toHaveAttribute('data-badge','ready',{timeout:120000});await fresh.locator('#app-status-close').click();
  await fs.unlink(current);await fs.symlink(b.root,current);
  const newer=await focused.newPage();await newer.goto(url+'#/chapter/first-program/1');await expect(newer.locator('meta[name=gpu-release]')).toHaveAttribute('content',b.release.id);
  const newerControl=newer.locator('#app-status-open'),newerBadge=newerControl.locator('.lab-header-badge');
  await newerControl.click();await expect(newer.locator('#offline-status')).toContainText('A different version is saved and ready to use offline.',{timeout:60000});
  await expect(newerBadge).toHaveAttribute('data-badge','ready',{timeout:60000});await expect(newerControl).toHaveAttribute('aria-label',/different version saved offline and ready/i);
  faultRelease=b.release.id;fault='hash';await newer.locator('#download-update').click();await expect(newer.locator('#app-status-error')).toContainText('match the release',{timeout:120000});
  await expect(newerBadge).toHaveAttribute('data-badge','ready',{timeout:60000});await expect(newerControl).toHaveAttribute('aria-label',/different version saved offline and ready/i);await newer.screenshot({path:'test-results/availability-older-copy.png'});
  originDown=true;await focused.setOffline(true);const plane=await focused.newPage();await plane.goto(url+'#/chapter/first-program/1');await expect(plane.locator('meta[name=gpu-release]')).toHaveAttribute('content',a.release.id);await expect(plane.locator('#app-status-open .lab-header-badge')).toHaveAttribute('data-badge','ready');
  assert.ok(requests>=3,'real fault responses must have been exercised');
  console.log('PASS actual offline availability: HTTP 503 pause, explicit cancel, terminal hash red, older verified copy green after failed update, actual unavailable-origin recovery');
 }finally{originDown=false;fault=null;await focused.close();server.removeListener('request',handler);server.on('request',original);await fs.unlink(current);await fs.symlink(a.root,current);}
 // The running A has never been saved. B is staged/consented/verified but
 // needs a restart, and publishing C must not remove that usable copy.
 const staged=await browser.newContext();await staged.addInitScript(()=>{localStorage.setItem('c-foundry:runner-intro:1','1');if(typeof ServiceWorkerRegistration!=='undefined')Object.defineProperty(ServiceWorkerRegistration.prototype,'backgroundFetch',{configurable:true,value:undefined});});
 try{
  const publish=async release=>{await fs.unlink(current);await fs.symlink(release.root,current);};
  const page=await staged.newPage();await page.goto(url+'#/chapter/first-program/1');
  await page.locator('#editor').fill('#include <stdio.h>\nint main(void){puts("saved B");return 0;}');
  await page.locator('#course-prediction').fill('Prints saved B.');await page.locator('[data-lesson-complete]').check();
  const control=page.locator('#app-status-open'),badge=control.locator('.lab-header-badge'),restart=page.locator('#restart-update'),download=page.locator('#download-update'),offlineStatus=page.locator('#offline-status');
  await control.click();await expect(download).toBeEnabled({timeout:60000});await expect(badge).toHaveAttribute('data-badge','neutral');await page.locator('#app-status-close').click();
  await publish(b);await control.click();await expect(page.locator('#version-status')).toHaveText('Update available',{timeout:60000});await download.click();await expect(restart).toBeEnabled({timeout:120000});
  await expect(restart).toBeVisible();await expect(badge).toHaveAttribute('data-badge','ready');await expect(control).toHaveAttribute('aria-label',/Update downloaded and checked; restart to use offline/);
  await publish(c);await page.locator('#app-status-details').evaluate(el=>el.open=true);await page.locator('#check-update').click();
  await expect(page.locator('#release-detail')).toContainText(c.release.commit.slice(0,7),{timeout:60000});await expect(page.locator('#version-status')).toHaveText('Update available',{timeout:60000});
  await expect(badge).toHaveAttribute('data-badge','ready',{timeout:60000});await expect(control).toHaveAttribute('aria-label',/Different update downloaded and checked; restart to use it offline/);
  await expect(offlineStatus).toBeVisible();await expect(offlineStatus).toContainText(b.release.id.slice(0,12));await expect(restart).toHaveText('Restart to use saved update');await expect(restart).toBeEnabled();
  await expect(download).toHaveText('Update offline copy');await expect(download).toBeEnabled();await expect(page.locator('#restart-note')).toContainText('not the latest published version');await page.screenshot({path:'test-results/availability-staged-newer-published.png'});
  await staged.setOffline(true);await expect(badge).toHaveAttribute('data-badge','ready',{timeout:60000});await expect(control).toHaveAttribute('aria-label',/Update downloaded and checked; restart to use offline/);await expect(restart).toBeEnabled();await expect(download).toBeHidden();
  // Return online and recheck, then restart the saved B rather than silently
  // navigating to the online C. Learner data and the offline compiler survive.
  await staged.setOffline(false);await expect(page.locator('#release-detail')).toContainText(c.release.commit.slice(0,7),{timeout:60000});await expect(badge).toHaveAttribute('data-badge','ready',{timeout:60000});await expect(restart).toHaveText('Restart to use saved update');await expect(restart).toBeEnabled();await restart.click();
  await page.waitForFunction(id=>document.querySelector('meta[name="gpu-release"]')?.content===id&&document.readyState==='complete'&&typeof window.cFoundryApp?.snapshot==='function'&&sessionStorage.getItem('c-foundry:reading-snapshot')===null,b.release.id,{timeout:60000});
  await expect(page.locator('#editor')).toHaveValue(/saved B/);await expect(page.locator('#course-prediction')).toHaveValue('Prints saved B.');await expect(page.locator('[data-lesson-complete]')).toBeChecked();
  await staged.setOffline(true);await page.reload();await expect(page.locator('meta[name="gpu-release"]')).toHaveAttribute('content',b.release.id);await expect(badge).toHaveAttribute('data-badge','ready',{timeout:60000});await page.locator('#run-button').click();await page.waitForFunction(()=>!document.querySelector('#editor').readOnly,null,{timeout:120000});await expect(page.locator('#output')).toHaveText('saved B');
  console.log('PASS unsaved A, verified staged B, published C: retained offline readiness, explicit B restart, separate C download action, reconnection and learner work/offline execution preserved');
 }finally{await staged.close();await fs.unlink(current);await fs.symlink(a.root,current);}
 const context=await browser.newContext();await context.addInitScript(()=>localStorage.setItem('c-foundry:runner-intro:1','1'));const page=await context.newPage(),other=await context.newPage(),manual=await context.newPage();await page.goto(url+'#/chapter/first-program/1');await page.locator('#editor').fill('#include <stdio.h>\nint main(void){puts("73");return 0;}');await page.locator('#course-prediction').fill('Prints 73.');await page.locator('[data-lesson-complete]').check();await other.goto(url+'#/chapter/values/1');await other.locator('#editor').fill('#include <stdio.h>\nint main(void){puts("other draft");return 0;}');
 await manual.goto(url+'#/manual/3');await manual.locator('#manual-section-filter').selectOption('2');await manual.locator('#manual-search').fill('man 2 open');
 assert.equal(await manual.locator('#manual-count').textContent(),'1 entry');assert.equal(await manual.locator('#manual-index li:not([hidden]) a').textContent(),'open(2)');
 await page.locator('#app-status-open').click();await page.locator('#download-update').click();await page.waitForFunction(()=>document.querySelector('#version-status').textContent.includes('Downloaded and ready'),null,{timeout:120000});await page.locator('#app-status-close').click();
 await fs.unlink(current);await fs.symlink(b.root,current);await page.locator('#run-button').click();await page.waitForFunction(()=>!document.querySelector('#editor').readOnly,null,{timeout:120000});assert.equal(await page.locator('#output').textContent(),'73');
 await page.locator('#app-status-open').click();await page.locator('#app-status-details').evaluate(el=>el.open=true);await page.locator('#check-update').click();await page.waitForFunction(()=>document.querySelector('#download-update').textContent==='Update offline copy');await page.locator('#download-update').click();await page.locator('#restart-update').waitFor({timeout:120000});
 await other.evaluate(()=>{window.originalStorageSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('blocked storage');};});await page.locator('#restart-update').click();await page.waitForFunction(()=>document.querySelector('#app-status-error').textContent.length>0);assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),a.release.id);await other.evaluate(()=>Storage.prototype.setItem=window.originalStorageSet);
 await page.locator('#restart-update').click();
 // The release meta tag and empty static textarea are available while the
 // updated document is still parsing. Wait for both tabs' app initialization
 // and the load-event restart restoration to finish, not for expected values.
 for(const tab of [page,other,manual])await tab.waitForFunction(id=>
   document.querySelector('meta[name="gpu-release"]')?.content===id &&
   document.readyState==='complete' && typeof window.cFoundryApp?.snapshot==='function' &&
   sessionStorage.getItem('c-foundry:reading-snapshot')===null,
   b.release.id,{timeout:60000});
 await page.locator('#editor').waitFor();assert.match(await page.locator('#editor').inputValue(),/73/);assert.equal(await page.locator('#course-prediction').inputValue(),'Prints 73.');assert.equal(await page.locator('#output').textContent(),'73');assert.equal(await page.locator('[data-lesson-complete]').isChecked(),true);assert.match(await other.locator('#editor').inputValue(),/other draft/);
 assert.equal(await manual.locator('#manual-section-filter').inputValue(),'2');assert.equal(await manual.locator('#manual-search').inputValue(),'man 2 open');
 assert.equal(await manual.locator('#manual-count').textContent(),'1 entry');assert.equal(await manual.locator('#manual-index li:not([hidden])').count(),1);
 assert.equal(await manual.locator('#manual-index li:not([hidden]) a').textContent(),'open(2)');
 await context.setOffline(true);await page.reload();await page.locator('#run-button').click();await page.waitForFunction(()=>!document.querySelector('#editor').readOnly,null,{timeout:120000});assert.equal(await page.locator('#output').textContent(),'73');await context.close();console.log('PASS old-tab Run, three-tab A→B download/restart, failed-save veto, independent drafts, prediction/result/completion and manual filter preservation, and updated offline execution');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));await fs.rm(dir,{recursive:true,force:true});}})().catch(error=>{console.error(error);process.exitCode=1;});
