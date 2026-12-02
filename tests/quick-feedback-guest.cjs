// Advisory real guest smoke; full guest journeys remain mandatory on PR/main.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {start}=require('./server.cjs');
const {runTinydbStage}=require('./tinydb-guest-evidence.cjs');

(async()=>{
 const {server,url}=await start({root:'.build/site'});
 let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const context=await browser.newContext();
  const blocked=[];
  await context.route('**/*',route=>{
   if(!route.request().url().startsWith(url)){blocked.push(route.request().url());return route.abort();}
   return route.continue();
  });
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url+'#/linux');
  await page.locator('#linux-start').click();
  const frame=await (await page.locator('#linux-terminal iframe').elementHandle()).contentFrame();
  await frame.waitForFunction(()=>document.querySelector('#status').textContent==='Linux is ready.',null,{timeout:180000});
  const send=command=>page.evaluate(command=>document.querySelector('#linux-terminal iframe').contentWindow.postMessage({channel:'foundry-linux',type:'command',command},location.origin),command);
  const report={stages:[],lastCompleted:null};
  for(const cc of ['gcc','clang']){
   const expected=cc==='gcc'?'41':'43';
   const command="printf '#include <stdio.h>\\nint main(void){printf(\"%d\\\\n\", "+expected+");return 0;}\\n' >/tmp/feedback.c && "+cc+" -std=c17 -Wall -Wextra -Wpedantic -Werror /tmp/feedback.c -o /tmp/feedback && test \"$(/tmp/feedback)\" = "+expected+" && /tmp/feedback";
   // printf's format string must keep the C %d literal.
   const safe=command.replace('%d','%%d');
   await runTinydbStage(send,frame,report,'feedback_'+cc,safe,90000,{compiler:cc},'test-results/advisory-guest-smoke.json',lines=>assert.equal(lines.filter(line=>line===expected).length,1,'real compiler output'));
  }
  assert.deepEqual(blocked,[]);assert.deepEqual(errors,[]);
  console.log('PASS advisory real Linux guest GCC and Clang literal smoke; not full guest coverage');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1});
